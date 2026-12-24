$ErrorActionPreference = "Stop"
$outPath = $args[0]
if (-not $outPath) { $outPath = "win25-dwrite-fallback.json" }

$cs = @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

public static class DWriteDumper {
    [DllImport("dwrite.dll", ExactSpelling = true)]
    private static extern int DWriteCreateFactory(
        int factoryType,
        [MarshalAs(UnmanagedType.LPStruct)] Guid iid,
        [MarshalAs(UnmanagedType.IUnknown)] out object factory);

    [ComImport, Guid("0439fc60-ca44-4994-8dee-3a9af7b732ec"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IDWriteFactory2 {
        // IDWriteFactory (vtable 3..22 = 20 methods)
        int GetSystemFontCollection(out IntPtr fontCollection, [MarshalAs(UnmanagedType.Bool)] bool checkForUpdates);
        void _m04(); void _m05(); void _m06(); void _m07(); void _m08();
        void _m09(); void _m10(); void _m11(); void _m12(); void _m13();
        void _m14(); void _m15(); void _m16(); void _m17(); void _m18();
        void _m19(); void _m20(); void _m21(); void _m22();
        // IDWriteFactory1 (vtable 23..24)
        void _m23(); void _m24();
        // IDWriteFactory2 (vtable 25..29)
        int GetSystemFontFallback(out IntPtr fontFallback);
        void _m26(); void _m27(); void _m28(); void _m29();
    }

    [ComImport, Guid("688e1a58-5094-47c8-adc8-fbcea60ae92b"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IDWriteTextAnalysisSource {
        int GetTextAtPosition(uint textPosition, out IntPtr textString, out uint textLength);
        int GetTextBeforePosition(uint textPosition, out IntPtr textString, out uint textLength);
        int GetParagraphReadingDirection();
        int GetLocaleName(uint textPosition, out uint textLength, out IntPtr localeName);
        int GetNumberSubstitution(uint textPosition, out uint textLength, out IntPtr numberSubstitution);
    }

    [ComVisible(true)]
    private class SimpleSource : IDWriteTextAnalysisSource, IDisposable {
        private IntPtr _textPtr;
        private uint _textLen;
        private IntPtr _localePtr;
        public SimpleSource(string text, string locale) {
            _textPtr = Marshal.StringToHGlobalUni(text);
            _textLen = (uint)text.Length;
            _localePtr = Marshal.StringToHGlobalUni(locale);
        }
        public int GetTextAtPosition(uint pos, out IntPtr textString, out uint textLength) {
            if (pos >= _textLen) { textString = IntPtr.Zero; textLength = 0; return 0; }
            textString = IntPtr.Add(_textPtr, (int)(pos * 2));
            textLength = _textLen - pos;
            return 0;
        }
        public int GetTextBeforePosition(uint pos, out IntPtr textString, out uint textLength) {
            if (pos == 0 || pos > _textLen) { textString = IntPtr.Zero; textLength = 0; return 0; }
            textString = _textPtr;
            textLength = pos;
            return 0;
        }
        public int GetParagraphReadingDirection() { return 0; }
        public int GetLocaleName(uint pos, out uint textLength, out IntPtr localeName) {
            localeName = _localePtr;
            textLength = pos < _textLen ? (_textLen - pos) : 0;
            return 0;
        }
        public int GetNumberSubstitution(uint pos, out uint textLength, out IntPtr numberSubstitution) {
            numberSubstitution = IntPtr.Zero;
            textLength = pos < _textLen ? (_textLen - pos) : 0;
            return 0;
        }
        public void Dispose() {
            if (_textPtr != IntPtr.Zero) { Marshal.FreeHGlobal(_textPtr); _textPtr = IntPtr.Zero; }
            if (_localePtr != IntPtr.Zero) { Marshal.FreeHGlobal(_localePtr); _localePtr = IntPtr.Zero; }
        }
    }

    [UnmanagedFunctionPointer(CallingConvention.StdCall)]
    private delegate int MapCharactersFn(
        IntPtr self,
        [MarshalAs(UnmanagedType.Interface)] IDWriteTextAnalysisSource analysisSource,
        uint textPosition,
        uint textLength,
        IntPtr baseFontCollection,
        [MarshalAs(UnmanagedType.LPWStr)] string baseFamilyName,
        int baseWeight,
        int baseStyle,
        int baseStretch,
        out uint mappedLength,
        out IntPtr mappedFont,
        out float scale);

    [UnmanagedFunctionPointer(CallingConvention.StdCall)]
    private delegate int GetFontFamilyFn(IntPtr font, out IntPtr fontFamily);

    [UnmanagedFunctionPointer(CallingConvention.StdCall)]
    private delegate int GetFamilyNamesFn(IntPtr fontFamily, out IntPtr names);

    [UnmanagedFunctionPointer(CallingConvention.StdCall)]
    private delegate int FindLocaleNameFn(IntPtr names, [MarshalAs(UnmanagedType.LPWStr)] string locale, out uint index, [MarshalAs(UnmanagedType.Bool)] out bool exists);

    [UnmanagedFunctionPointer(CallingConvention.StdCall)]
    private delegate int GetStringLengthFn(IntPtr names, uint index, out uint length);

    [UnmanagedFunctionPointer(CallingConvention.StdCall)]
    private delegate int GetStringFn(IntPtr names, uint index, [Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder buf, uint size);

    [UnmanagedFunctionPointer(CallingConvention.StdCall)]
    private delegate uint GetFontFamilyCountFn(IntPtr coll);

    [UnmanagedFunctionPointer(CallingConvention.StdCall)]
    private delegate int GetFontFamilyAtFn(IntPtr coll, uint index, out IntPtr fam);

    [UnmanagedFunctionPointer(CallingConvention.StdCall)]
    private delegate int FindFamilyNameFn(IntPtr coll, [MarshalAs(UnmanagedType.LPWStr)] string name, out uint index, [MarshalAs(UnmanagedType.Bool)] out bool exists);

    private static T GetVtbl<T>(IntPtr comObj, int index) {
        IntPtr vtbl = Marshal.ReadIntPtr(comObj);
        IntPtr fnPtr = Marshal.ReadIntPtr(vtbl, index * IntPtr.Size);
        return Marshal.GetDelegateForFunctionPointer<T>(fnPtr);
    }

    private static string ReadFamilyName(IntPtr famPtr) {
        IntPtr namesPtr = IntPtr.Zero;
        try {
            int hr = GetVtbl<GetFamilyNamesFn>(famPtr, 6)(famPtr, out namesPtr);
            if (hr < 0 || namesPtr == IntPtr.Zero) return null;
            uint idx = 0; bool exists = false;
            GetVtbl<FindLocaleNameFn>(namesPtr, 4)(namesPtr, "en-us", out idx, out exists);
            if (!exists) idx = 0;
            uint len = 0;
            if (GetVtbl<GetStringLengthFn>(namesPtr, 7)(namesPtr, idx, out len) < 0) return null;
            var sb = new StringBuilder((int)len + 2);
            if (GetVtbl<GetStringFn>(namesPtr, 8)(namesPtr, idx, sb, len + 1) < 0) return null;
            return sb.ToString();
        } finally {
            if (namesPtr != IntPtr.Zero) Marshal.Release(namesPtr);
        }
    }

    public static Dictionary<string, object> Dump() {
        var result = new Dictionary<string, object>();
        Guid iidFactory2 = new Guid("0439fc60-ca44-4994-8dee-3a9af7b732ec");
        object obj;
        int hr = DWriteCreateFactory(0, iidFactory2, out obj);
        if (hr < 0) throw new Exception("DWriteCreateFactory failed: 0x" + hr.ToString("X"));
        var f2 = (IDWriteFactory2)obj;

        IntPtr collPtr = IntPtr.Zero;
        hr = f2.GetSystemFontCollection(out collPtr, false);
        if (hr < 0) throw new Exception("GetSystemFontCollection failed: 0x" + hr.ToString("X"));

        var families = new List<string>();
        uint famCount = GetVtbl<GetFontFamilyCountFn>(collPtr, 3)(collPtr);
        var getFamAt = GetVtbl<GetFontFamilyAtFn>(collPtr, 4);
        for (uint i = 0; i < famCount; i++) {
            IntPtr fp = IntPtr.Zero;
            if (getFamAt(collPtr, i, out fp) == 0 && fp != IntPtr.Zero) {
                families.Add(ReadFamilyName(fp));
                Marshal.Release(fp);
            }
        }
        families.Sort(StringComparer.OrdinalIgnoreCase);
        result["systemFamilies"] = families;

        // Probe specific family names via FindFamilyName (WSS collection)
        string[] probeNames = new[] {
            "Dotum", "DotumChe", "Gulim", "GulimChe", "Batang", "BatangChe",
            "Segoe UI Variable", "Segoe UI Variable Display", "Segoe UI Variable Small", "Segoe UI Variable Text",
            "Sitka", "Sitka Banner", "Sitka Display", "Sitka Heading", "Sitka Small", "Sitka Subheading", "Sitka Text",
            "Arial Narrow", "Franklin Gothic", "Franklin Gothic Heavy", "Franklin Gothic Medium",
            "MS Sans Serif", "MS Serif", "PMingLiU", "MingLiU"
        };
        var findFn = GetVtbl<FindFamilyNameFn>(collPtr, 5);
        var probeFound = new Dictionary<string, bool>();
        foreach (var pn in probeNames) {
            uint idx; bool ex;
            findFn(collPtr, pn, out idx, out ex);
            probeFound[pn] = ex;
        }
        result["findFamilyName"] = probeFound;

        IntPtr fbPtr = IntPtr.Zero;
        hr = f2.GetSystemFontFallback(out fbPtr);
        if (hr < 0) throw new Exception("GetSystemFontFallback failed: 0x" + hr.ToString("X"));
        var mapChars = GetVtbl<MapCharactersFn>(fbPtr, 3);

        // Scan ALL BMP (0x0020..0xFFFF excluding surrogates) + SMP (0x10000..0x1FAFF) for baseFamily=null and Arial/Times New Roman/Consolas
        string[] baseFams = new[] { "", "Arial", "Times New Roman", "Consolas" };
        var fallbackRanges = new Dictionary<string, List<object>>();

        foreach (var bf in baseFams) {
            string key = bf == "" ? "_SYSTEM_" : bf;
            var ranges = new List<object>();
            string curFam = null;
            float curScale = 1.0f;
            int startCp = -1, prevCp = -1;

            Action<int> visit = (cp) => {
                string s = char.ConvertFromUtf32(cp);
                string mappedName = null;
                float sc = 1.0f;
                using (var src = new SimpleSource(s, "en-US")) {
                    uint mappedLen;
                    IntPtr fontPtr;
                    int r = mapChars(fbPtr, src, 0, (uint)s.Length, collPtr, bf == "" ? null : bf, 400, 0, 5, out mappedLen, out fontPtr, out sc);
                    if (r == 0 && fontPtr != IntPtr.Zero) {
                        IntPtr famPtr = IntPtr.Zero;
                        if (GetVtbl<GetFontFamilyFn>(fontPtr, 3)(fontPtr, out famPtr) == 0 && famPtr != IntPtr.Zero) {
                            mappedName = ReadFamilyName(famPtr);
                            Marshal.Release(famPtr);
                        }
                        Marshal.Release(fontPtr);
                    }
                }
                if (mappedName == curFam && Math.Abs(sc - curScale) < 0.001f && prevCp == cp - 1) {
                    prevCp = cp;
                } else {
                    if (curFam != null) {
                        ranges.Add(new object[] {
                            "0x" + startCp.ToString("X4"),
                            "0x" + prevCp.ToString("X4"),
                            curFam,
                            Math.Round(curScale, 4)
                        });
                    }
                    curFam = mappedName;
                    curScale = sc;
                    startCp = cp;
                    prevCp = cp;
                }
            };

            for (int cp = 0x0020; cp <= 0xD7FF; cp++) visit(cp);
            for (int cp = 0xE000; cp <= 0xFFFD; cp++) visit(cp);
            for (int cp = 0x10000; cp <= 0x1FAFF; cp += 1) {
                // Step by 1 inside emoji/math/historic ranges, step by 16 outside to keep runtime ~3s
                visit(cp);
                if (cp >= 0x10500 && cp < 0x1D400) cp += 15;
                else if (cp >= 0x1D800 && cp < 0x1F000) cp += 15;
            }
            if (curFam != null) {
                ranges.Add(new object[] {
                    "0x" + startCp.ToString("X4"),
                    "0x" + prevCp.ToString("X4"),
                    curFam,
                    Math.Round(curScale, 4)
                });
            }
            fallbackRanges[key] = ranges;
        }
        result["fallbackRanges"] = fallbackRanges;

        Marshal.Release(fbPtr);
        Marshal.Release(collPtr);
        return result;
    }
}
'@

Add-Type -TypeDefinition $cs -Language CSharp
$data = [DWriteDumper]::Dump()

$subs = @{}
try {
    $k = Get-ItemProperty "HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\FontSubstitutes"
    foreach ($p in $k.PSObject.Properties) {
        if ($p.Name -notlike "PS*") { $subs[$p.Name] = $p.Value }
    }
} catch {}
$data["fontSubstitutes"] = $subs

$links = @{}
try {
    $k = Get-ItemProperty "HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\FontLink\SystemLink"
    foreach ($p in $k.PSObject.Properties) {
        if ($p.Name -notlike "PS*") { $links[$p.Name] = $p.Value }
    }
} catch {}
$data["systemLink"] = $links

$json = $data | ConvertTo-Json -Depth 6 -Compress
[System.IO.File]::WriteAllText($outPath, $json, [System.Text.Encoding]::UTF8)
Write-Host "Wrote $outPath ($($json.Length) chars), systemFamilies=$($data['systemFamilies'].Count)"
