#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <dwrite_2.h>
#include <cstdio>
#include <cstdint>
#include <cstring>
#include <string>
#include <vector>
#include <algorithm>
#include <cmath>

class SimpleSource : public IDWriteTextAnalysisSource {
    std::wstring text_;
    std::wstring locale_;
public:
    SimpleSource(std::wstring t, std::wstring loc) : text_(std::move(t)), locale_(std::move(loc)) {}
    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void** ppv) override {
        if (riid == __uuidof(IUnknown) || riid == __uuidof(IDWriteTextAnalysisSource)) { *ppv = this; return S_OK; }
        *ppv = nullptr; return E_NOINTERFACE;
    }
    ULONG STDMETHODCALLTYPE AddRef() override { return 1; }
    ULONG STDMETHODCALLTYPE Release() override { return 1; }
    HRESULT STDMETHODCALLTYPE GetTextAtPosition(UINT32 pos, const WCHAR** str, UINT32* len) override {
        if (pos >= text_.size()) { *str = nullptr; *len = 0; return S_OK; }
        *str = text_.c_str() + pos; *len = (UINT32)(text_.size() - pos); return S_OK;
    }
    HRESULT STDMETHODCALLTYPE GetTextBeforePosition(UINT32 pos, const WCHAR** str, UINT32* len) override {
        if (pos == 0 || pos > text_.size()) { *str = nullptr; *len = 0; return S_OK; }
        *str = text_.c_str(); *len = pos; return S_OK;
    }
    DWRITE_READING_DIRECTION STDMETHODCALLTYPE GetParagraphReadingDirection() override {
        return DWRITE_READING_DIRECTION_LEFT_TO_RIGHT;
    }
    HRESULT STDMETHODCALLTYPE GetLocaleName(UINT32 pos, UINT32* len, const WCHAR** loc) override {
        *loc = locale_.c_str(); *len = pos < text_.size() ? (UINT32)(text_.size() - pos) : 0; return S_OK;
    }
    HRESULT STDMETHODCALLTYPE GetNumberSubstitution(UINT32 pos, UINT32* len, IDWriteNumberSubstitution** sub) override {
        *sub = nullptr; *len = pos < text_.size() ? (UINT32)(text_.size() - pos) : 0; return S_OK;
    }
};

static std::string to_utf8(const std::wstring& w) {
    if (w.empty()) return "";
    int n = WideCharToMultiByte(CP_UTF8, 0, w.data(), (int)w.size(), nullptr, 0, nullptr, nullptr);
    std::string s(n, '\0');
    WideCharToMultiByte(CP_UTF8, 0, w.data(), (int)w.size(), &s[0], n, nullptr, nullptr);
    return s;
}

static std::string json_esc(const std::string& s) {
    std::string o = "\"";
    for (unsigned char c : s) {
        if (c == '"') o += "\\\"";
        else if (c == '\\') o += "\\\\";
        else if (c < 0x20) { char b[8]; snprintf(b, sizeof(b), "\\u%04x", c); o += b; }
        else o.push_back((char)c);
    }
    o += "\"";
    return o;
}

static std::string get_family_name(IDWriteFontFamily* fam) {
    IDWriteLocalizedStrings* names = nullptr;
    if (FAILED(fam->GetFamilyNames(&names)) || !names) return "";
    UINT32 idx = 0; BOOL exists = FALSE;
    names->FindLocaleName(L"en-us", &idx, &exists);
    if (!exists) idx = 0;
    UINT32 len = 0;
    std::wstring w;
    if (SUCCEEDED(names->GetStringLength(idx, &len)) && len > 0) {
        w.resize(len + 1);
        if (SUCCEEDED(names->GetString(idx, &w[0], len + 1))) w.resize(len);
        else w.clear();
    }
    names->Release();
    return to_utf8(w);
}

static std::wstring cp_to_utf16(uint32_t cp) {
    if (cp <= 0xFFFF) return std::wstring(1, (wchar_t)cp);
    cp -= 0x10000;
    wchar_t buf[2] = { (wchar_t)(0xD800 + (cp >> 10)), (wchar_t)(0xDC00 + (cp & 0x3FF)) };
    return std::wstring(buf, 2);
}

int main(int argc, char** argv) {
    const char* outPath = argc > 1 ? argv[1] : "win25-dwrite-fallback.json";
    IDWriteFactory2* f2 = nullptr;
    HRESULT hr = DWriteCreateFactory(DWRITE_FACTORY_TYPE_SHARED, __uuidof(IDWriteFactory2), (IUnknown**)&f2);
    if (FAILED(hr) || !f2) { fprintf(stderr, "DWriteCreateFactory hr=0x%lx\n", hr); return 1; }

    IDWriteFontCollection* coll = nullptr;
    hr = f2->GetSystemFontCollection(&coll, FALSE);
    if (FAILED(hr) || !coll) { fprintf(stderr, "GetSystemFontCollection hr=0x%lx\n", hr); return 2; }

    std::vector<std::string> fams;
    UINT32 fc = coll->GetFontFamilyCount();
    for (UINT32 i = 0; i < fc; i++) {
        IDWriteFontFamily* fam = nullptr;
        if (SUCCEEDED(coll->GetFontFamily(i, &fam)) && fam) {
            fams.push_back(get_family_name(fam));
            fam->Release();
        }
    }
    std::sort(fams.begin(), fams.end());

    const wchar_t* probes[] = {
        L"Dotum", L"DotumChe", L"Gulim", L"GulimChe", L"Batang", L"BatangChe",
        L"Segoe UI Variable", L"Segoe UI Variable Display", L"Segoe UI Variable Small", L"Segoe UI Variable Text",
        L"Sitka", L"Sitka Banner", L"Sitka Display", L"Sitka Heading", L"Sitka Small", L"Sitka Subheading", L"Sitka Text",
        L"Arial Narrow", L"Franklin Gothic", L"Franklin Gothic Heavy", L"Franklin Gothic Medium",
        L"MS Sans Serif", L"MS Serif", L"PMingLiU", L"MingLiU",
    };

    IDWriteFontFallback* fb = nullptr;
    hr = f2->GetSystemFontFallback(&fb);
    if (FAILED(hr) || !fb) { fprintf(stderr, "GetSystemFontFallback hr=0x%lx\n", hr); return 3; }

    FILE* fp = fopen(outPath, "wb");
    if (!fp) return 4;
    fprintf(fp, "{\"systemFamilies\":[");
    for (size_t i = 0; i < fams.size(); i++) {
        fprintf(fp, "%s%s", i ? "," : "", json_esc(fams[i]).c_str());
    }
    fprintf(fp, "],\"findFamilyName\":{");
    for (size_t i = 0; i < sizeof(probes)/sizeof(probes[0]); i++) {
        UINT32 idx = 0; BOOL ex = FALSE;
        coll->FindFamilyName(probes[i], &idx, &ex);
        fprintf(fp, "%s%s:%s", i ? "," : "", json_esc(to_utf8(probes[i])).c_str(), ex ? "true" : "false");
    }
    fprintf(fp, "},\"fallbackRanges\":{");

    struct BaseSpec { const char* key; const wchar_t* fam; const wchar_t* loc; };
    BaseSpec specs[] = {
        { "_SYSTEM_", nullptr, L"en-US" },
        { "Arial", L"Arial", L"en-US" },
        { "Times New Roman", L"Times New Roman", L"en-US" },
        { "Consolas", L"Consolas", L"en-US" },
    };

    for (size_t si = 0; si < sizeof(specs)/sizeof(specs[0]); si++) {
        fprintf(fp, "%s%s:[", si ? "," : "", json_esc(specs[si].key).c_str());
        std::string curFam;
        float curScale = 1.0f;
        uint32_t startCp = 0, prevCp = 0;
        bool active = false, firstRange = true;

        auto flush = [&]() {
            if (!active) return;
            fprintf(fp, "%s[\"0x%04X\",\"0x%04X\",%s,%.4f]",
                firstRange ? "" : ",", startCp, prevCp, json_esc(curFam).c_str(), curScale);
            firstRange = false;
            active = false;
        };

        auto visit = [&](uint32_t cp) {
            std::wstring s = cp_to_utf16(cp);
            SimpleSource src(s, specs[si].loc);
            UINT32 mappedLen = 0;
            IDWriteFont* font = nullptr;
            float scale = 1.0f;
            std::string mapped;
            HRESULT r = fb->MapCharacters(&src, 0, (UINT32)s.size(), coll, specs[si].fam,
                                          DWRITE_FONT_WEIGHT_NORMAL, DWRITE_FONT_STYLE_NORMAL, DWRITE_FONT_STRETCH_NORMAL,
                                          &mappedLen, &font, &scale);
            if (SUCCEEDED(r) && font) {
                IDWriteFontFamily* ff = nullptr;
                if (SUCCEEDED(font->GetFontFamily(&ff)) && ff) {
                    mapped = get_family_name(ff);
                    ff->Release();
                }
                font->Release();
            }
            if (!mapped.empty()) {
                if (active && mapped == curFam && std::fabs(scale - curScale) < 0.001f && prevCp + 1 == cp) {
                    prevCp = cp;
                } else {
                    flush();
                    curFam = mapped; curScale = scale; startCp = cp; prevCp = cp; active = true;
                }
            } else {
                flush();
            }
        };

        for (uint32_t cp = 0x0020; cp <= 0xD7FF; cp++) visit(cp);
        for (uint32_t cp = 0xE000; cp <= 0xFFFD; cp++) visit(cp);
        for (uint32_t cp = 0x10000; cp <= 0x1FAFF; cp++) {
            visit(cp);
            if (cp >= 0x10500 && cp < 0x1D400) cp += 15;
            else if (cp >= 0x1D800 && cp < 0x1F000) cp += 15;
        }
        flush();
        fprintf(fp, "]");
    }
    fprintf(fp, "}}\n");
    fclose(fp);
    fb->Release();
    coll->Release();
    f2->Release();
    printf("Dumped %zu system families to %s\n", fams.size(), outPath);
    return 0;
}
