export const PHASE5_DEEP_PROBE = async function () {
  const out = {};
  const r4 = (x) => Math.round(x * 10000) / 10000;

  // 1. Dark-mode CSS system colors (color-scheme: dark) + form controls in dark mode
  try {
    const colorNames = [
      "AccentColor", "AccentColorText", "ActiveText", "ButtonBorder", "ButtonFace",
      "ButtonText", "Canvas", "CanvasText", "Field", "FieldText", "GrayText",
      "Highlight", "HighlightText", "LinkText", "Mark", "MarkText",
      "SelectedItem", "SelectedItemText", "VisitedText",
      "ActiveBorder", "ActiveCaption", "AppWorkspace", "Background",
      "ButtonHighlight", "ButtonShadow", "CaptionText", "InactiveBorder",
      "InactiveCaption", "InactiveCaptionText", "InfoBackground", "InfoText",
      "Menu", "MenuText", "Scrollbar", "ThreeDDarkShadow", "ThreeDFace",
      "ThreeDHighlight", "ThreeDLightShadow", "ThreeDShadow", "Window",
      "WindowFrame", "WindowText",
    ];
    const darkHost = document.createElement("div");
    darkHost.style.cssText = "position:fixed;left:-9999px;top:0;color-scheme:dark;";
    document.body.appendChild(darkHost);
    const darkColors = {};
    for (const c of colorNames) {
      const el = document.createElement("span");
      el.style.color = c;
      darkHost.appendChild(el);
      darkColors[c] = getComputedStyle(el).color;
      el.remove();
    }
    const darkControls = {};
    for (const [k, html] of [
      ["select", "<select><option>One</option></select>"],
      ["range", '<input type="range">'],
      ["button", "<button>Btn</button>"],
      ["text", '<input type="text" value="a">'],
      ["checkbox", '<input type="checkbox">'],
      ["datetimeLocal", '<input type="datetime-local">'],
    ]) {
      const w = document.createElement("div");
      w.innerHTML = html;
      const el = w.firstElementChild;
      darkHost.appendChild(el);
      const cs = getComputedStyle(el);
      darkControls[k] = { color: cs.color, bg: cs.backgroundColor, border: cs.borderTopColor };
    }
    darkHost.remove();
    out.darkMode = { darkColors, darkControls };
  } catch (e) {
    out.darkMode = { err: String(e) };
  }

  // 2. Generic & UI font families + system font keywords + multi-line wrapping
  try {
    const host = document.createElement("div");
    host.style.cssText = "position:fixed;left:-9999px;top:0;";
    document.body.appendChild(host);
    const genericFonts = {};
    for (const fam of [
      "system-ui", "ui-serif", "ui-sans-serif", "ui-monospace", "ui-rounded",
      "serif", "sans-serif", "monospace", "cursive", "fantasy", "math", "fangsong",
      "-webkit-body", "-webkit-pictograph",
    ]) {
      const sp = document.createElement("span");
      sp.style.cssText = `font-family:${fam};font-size:20px;white-space:nowrap;`;
      sp.textContent = "Hello World 0123456789 Привіт";
      host.appendChild(sp);
      const r = sp.getBoundingClientRect();
      genericFonts[fam] = [r4(r.width), r4(r.height)];
      sp.remove();
    }

    const sysFontBoxes = {};
    for (const kw of ["caption", "icon", "menu", "message-box", "small-caption", "status-bar"]) {
      const sp = document.createElement("span");
      sp.style.cssText = `font:${kw};white-space:nowrap;`;
      sp.textContent = "System UI Font Test 123";
      host.appendChild(sp);
      const cs = getComputedStyle(sp);
      const r = sp.getBoundingClientRect();
      sysFontBoxes[kw] = {
        family: cs.fontFamily,
        size: cs.fontSize,
        lh: cs.lineHeight,
        w: r4(r.width),
        h: r4(r.height),
      };
      sp.remove();
    }

    // Multi-line wrapping rects
    const wrapTests = {};
    for (const [k, lang, txt] of [
      ["en", "en-US", "The quick brown fox jumps over the lazy dog while testing line wrapping fidelity across platforms 2026."],
      ["uk", "uk-UA", "Швидка бура лисиця стрибає через ледачого пса під час перевірки переносів рядків на різних платформах."],
      ["ja", "ja-JP", "素早い茶色の狐が怠け者の犬を飛び越えて、異なるプラットフォーム間での改行の一貫性をテストします。"],
      ["ar", "ar-SA", "الثعلب البني السريع يقفز فوق الكلب الكسول أثناء اختبار التفاف النص عبر المنصات المختلفة."],
      ["emoji", "en-US", "Test 😀😃😄 wrapping 🌍🚀🔥 with mixed text & symbols →⇒∞≠≤≥ across 180px box."],
    ]) {
      const div = document.createElement("div");
      div.lang = lang;
      if (lang.startsWith("ar")) div.dir = "rtl";
      div.style.cssText = "width:180px;font:16px sans-serif;";
      div.textContent = txt;
      host.appendChild(div);
      const rng = document.createRange();
      rng.selectNodeContents(div);
      const rects = Array.from(rng.getClientRects()).map((x) => [r4(x.width), r4(x.height)]);
      const br = div.getBoundingClientRect();
      wrapTests[k] = { lines: rects.length, box: [r4(br.width), r4(br.height)], rects };
      div.remove();
    }

    // Standard HTML elements default geometry
    const htmlElems = {};
    const specs = [
      ["h1", "<h1>Title</h1>"],
      ["h2", "<h2>Sub</h2>"],
      ["hr", "<hr>"],
      ["pre", "<pre>abc\ndef</pre>"],
      ["code", "<code>abc</code>"],
      ["kbd", "<kbd>Ctrl</kbd>"],
      ["blockquote", "<blockquote>Quote</blockquote>"],
      ["color", '<input type="color">'],
      ["time", '<input type="time" value="12:30">'],
      ["month", '<input type="month" value="2026-12">'],
      ["week", '<input type="week" value="2026-W52">'],
      ["number", '<input type="number" value="42">'],
      ["file", '<input type="file">'],
      ["details", "<details><summary>Open</summary><p>Body</p></details>"],
    ];
    for (const [k, html] of specs) {
      const wrap = document.createElement("div");
      wrap.style.width = "300px";
      wrap.innerHTML = html;
      host.appendChild(wrap);
      const el = wrap.firstElementChild;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      htmlElems[k] = { w: r4(r.width), h: r4(r.height), font: `${cs.fontSize} ${cs.fontFamily}` };
      wrap.remove();
    }
    host.remove();
    out.layout = { genericFonts, sysFontBoxes, wrapTests, htmlElems };
  } catch (e) {
    out.layout = { err: String(e) };
  }

  // 3. Canvas 2D pixel isolation (solid vs gradient vs opaque-text vs alpha-text)
  try {
    const hashCanvas = async (drawFn, opts) => {
      const c = document.createElement("canvas");
      c.width = 64;
      c.height = 64;
      const ctx = c.getContext("2d", opts);
      drawFn(ctx);
      const id = ctx.getImageData(0, 0, 64, 64).data;
      const rawDig = await crypto.subtle.digest("SHA-256", id);
      const rawSha = Array.from(new Uint8Array(rawDig)).map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 16);
      const b = await new Promise((r) => c.toBlob(r, "image/png"));
      const pngDig = await crypto.subtle.digest("SHA-256", await b.arrayBuffer());
      const pngSha = Array.from(new Uint8Array(pngDig)).map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 16);
      return { rawSha, pngSha, pngSize: b.size };
    };
    out.canvasIso = {
      solid: await hashCanvas((ctx) => {
        ctx.fillStyle = "#123456";
        ctx.fillRect(0, 0, 64, 64);
        ctx.fillStyle = "#fedcba";
        ctx.fillRect(10, 10, 44, 44);
      }),
      gradient: await hashCanvas((ctx) => {
        const g = ctx.createLinearGradient(0, 0, 64, 64);
        g.addColorStop(0, "#123456");
        g.addColorStop(1, "#fedcba");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 64, 64);
      }),
      textSolidBg: await hashCanvas((ctx) => {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, 64, 64);
        ctx.fillStyle = "#000000";
        ctx.font = "16px Arial";
        ctx.fillText("Win11", 8, 36);
      }),
      textOpaqueCtx: await hashCanvas((ctx) => {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, 64, 64);
        ctx.fillStyle = "#000000";
        ctx.font = "16px Arial";
        ctx.fillText("Win11", 8, 36);
      }, { alpha: false }),
      arc: await hashCanvas((ctx) => {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, 64, 64);
        ctx.beginPath();
        ctx.arc(32, 32, 24, 0, Math.PI * 1.5);
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#336699";
        ctx.stroke();
      }),
    };
  } catch (e) {
    out.canvasIso = { err: String(e) };
  }

  // 4. MediaSource.isTypeSupported + Audio decodingInfo + AudioEncoder AAC matrix
  try {
    const mseList = [
      'video/mp4; codecs="avc1.42E01E"',
      'video/mp4; codecs="avc1.4D401E"',
      'video/mp4; codecs="avc1.640028"',
      'video/mp4; codecs="hev1.1.6.L93.B0"',
      'video/mp4; codecs="hvc1.1.6.L93.B0"',
      'video/mp4; codecs="vp09.00.10.08"',
      'video/mp4; codecs="av01.0.04M.08"',
      'video/webm; codecs="vp8"',
      'video/webm; codecs="vp9"',
      'video/webm; codecs="av01.0.04M.08"',
      'audio/mp4; codecs="mp4a.40.2"',
      'audio/mp4; codecs="mp4a.40.5"',
      'audio/mp4; codecs="ac-3"',
      'audio/mp4; codecs="ec-3"',
      'audio/mp4; codecs="flac"',
      'audio/mp4; codecs="opus"',
      'audio/webm; codecs="opus"',
      'audio/webm; codecs="vorbis"',
      'audio/mpeg',
    ];
    const mse = {};
    for (const m of mseList) mse[m] = MediaSource.isTypeSupported(m);

    const audioDec = {};
    for (const [k, ct] of [
      ["aac", 'audio/mp4; codecs="mp4a.40.2"'],
      ["opus", 'audio/webm; codecs="opus"'],
      ["vorbis", 'audio/webm; codecs="vorbis"'],
      ["flac", 'audio/mp4; codecs="flac"'],
      ["mp3", "audio/mpeg"],
      ["ac3", 'audio/mp4; codecs="ac-3"'],
      ["ec3", 'audio/mp4; codecs="ec-3"'],
    ]) {
      const r = await navigator.mediaCapabilities.decodingInfo({
        type: "file",
        audio: { contentType: ct, channels: 2, bitrate: 128000, samplerate: 48000 },
      });
      audioDec[k] = { s: r.supported, sm: r.smooth, pe: r.powerEfficient };
    }

    const aacMatrix = {};
    for (const ch of [1, 2, 3, 4, 6, 8]) {
      for (const sr of [22050, 44100, 48000, 96000]) {
        const key = `ch${ch}_${sr}`;
        try {
          aacMatrix[key] = (await AudioEncoder.isConfigSupported({
            codec: "mp4a.40.2",
            sampleRate: sr,
            numberOfChannels: ch,
            bitrate: 128000,
          })).supported;
        } catch (e) {
          aacMatrix[key] = "ERR";
        }
      }
    }
    out.mediaDeep = { mse, audioDec, aacMatrix };
  } catch (e) {
    out.mediaDeep = { err: String(e) };
  }

  // 5. Intl formatters across locales + Plugins/MimeTypes + Error format
  try {
    const dt = new Date(Date.UTC(2026, 11, 24, 15, 45, 30));
    const intlDeep = {};
    for (const loc of ["en-US", "de-DE", "uk-UA", "ja-JP"]) {
      intlDeep[loc] = {
        dtFull: new Intl.DateTimeFormat(loc, { dateStyle: "full", timeStyle: "long", timeZone: "UTC" }).format(dt),
        num: new Intl.NumberFormat(loc, { style: "currency", currency: "USD" }).format(1234567.89),
        rel: new Intl.RelativeTimeFormat(loc).format(-2, "day"),
        list: new Intl.ListFormat(loc).format(["A", "B", "C"]),
        disp: new Intl.DisplayNames(loc, { type: "region" }).of("US"),
        plural: new Intl.PluralRules(loc).select(2),
      };
    }
    const plugins = Array.from(navigator.plugins).map((p) => ({
      n: p.name,
      f: p.filename,
      d: p.description,
      m: Array.from(p).map((x) => `${x.type}|${x.suffixes}|${x.description}`),
    }));
    const mimeTypes = Array.from(navigator.mimeTypes).map((m) => `${m.type}|${m.suffixes}|${m.description}|${m.enabledPlugin?.name}`);
    out.intlAndPlugins = { intlDeep, plugins, mimeTypes };
  } catch (e) {
    out.intlAndPlugins = { err: String(e) };
  }

  return out;
};
