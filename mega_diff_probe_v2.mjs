export const MEGA_DIFF_PROBE_V2 = async function () {
  const t0 = performance.now();
  const out = {};
  const r4 = (x) => (Number.isFinite(x) ? Math.round(x * 10000) / 10000 : String(x));

  // =========================================================================
  // 1. EXPANDED WebIDL Surface (~130 additional interfaces, ~10,000+ descriptors)
  // =========================================================================
  try {
    const descOf = (obj) => {
      if (!obj) return null;
      const res = {};
      for (const k of Object.getOwnPropertyNames(obj).sort()) {
        if (k.startsWith("__pw") || k.startsWith("__playwright")) continue;
        try {
          const d = Object.getOwnPropertyDescriptor(obj, k);
          res[k] = `${d.enumerable ? "E" : ""}${d.configurable ? "C" : ""}${d.writable ? "W" : ""}${d.get ? "G" : ""}${d.set ? "S" : ""}:${d.get || d.set ? "acc" : typeof d.value}`;
        } catch {
          res[k] = "ERR";
        }
      }
      return res;
    };
    const extraInterfaces = [
      "Node", "CharacterData", "Text", "Comment", "DocumentFragment", "DocumentType",
      "Attr", "NamedNodeMap", "DOMTokenList", "DOMStringMap", "NodeList", "HTMLCollection",
      "HTMLDocument", "HTMLHtmlElement", "HTMLHeadElement", "HTMLBodyElement", "HTMLAnchorElement",
      "HTMLButtonElement", "HTMLFormElement", "HTMLIFrameElement", "HTMLImageElement",
      "HTMLMediaElement", "HTMLVideoElement", "HTMLAudioElement", "HTMLTextAreaElement",
      "HTMLTableElement", "HTMLOptionElement", "HTMLDetailsElement", "HTMLDialogElement",
      "HTMLTemplateElement", "HTMLSlotElement", "HTMLProgressElement", "HTMLMeterElement",
      "SVGElement", "SVGSVGElement", "SVGTextContentElement", "SVGPathElement", "SVGGeometryElement",
      "MathMLElement",
      "CSSStyleDeclaration", "CSSStyleSheet", "CSSRule", "CSSStyleRule", "CSSMediaRule",
      "CSSFontFaceRule", "CSSKeyframesRule", "StyleSheetList", "MediaQueryList", "Animation",
      "KeyframeEffect", "DocumentTimeline", "ViewTransition",
      "DOMRect", "DOMRectReadOnly", "DOMPoint", "DOMPointReadOnly", "DOMMatrix", "DOMMatrixReadOnly",
      "MutationObserver", "IntersectionObserver", "ResizeObserver", "PerformanceObserver", "ReportingObserver",
      "URL", "URLSearchParams", "URLPattern", "Headers", "Request", "Response", "FormData",
      "XMLHttpRequest", "XMLHttpRequestEventTarget", "EventSource", "WebSocket", "WebTransport",
      "Blob", "File", "FileList", "FileReader", "FileSystemHandle", "FileSystemFileHandle",
      "FileSystemDirectoryHandle", "FileSystemWritableFileStream",
      "ReadableStream", "WritableStream", "TransformStream", "ReadableStreamDefaultReader",
      "CompressionStream", "DecompressionStream", "TextEncoder", "TextDecoder",
      "AudioNode", "AudioParam", "AudioBuffer", "AudioBufferSourceNode", "OscillatorNode",
      "GainNode", "BiquadFilterNode", "AnalyserNode", "DynamicsCompressorNode", "PannerNode",
      "AudioWorklet", "AudioWorkletNode", "MediaStream", "MediaStreamTrack", "CanvasCaptureMediaStreamTrack",
      "RTCSessionDescription", "RTCIceCandidate", "RTCDataChannel", "RTCStatsReport",
      "Crypto", "CryptoKey", "AbortController", "AbortSignal", "MessageChannel", "MessagePort",
      "BroadcastChannel", "History", "Location", "BarProp", "Storage", "Cache", "CacheStorage",
      "LockManager", "Lock", "WakeLock", "ScreenOrientation", "BatteryManager", "NetworkInformation",
      "Gamepad", "GamepadButton", "MIDIAccess", "CredentialsContainer", "PublicKeyCredential",
      "PaymentRequest", "Presentation", "Sensor", "ImageBitmap", "ImageData", "Path2D",
      "TextMetrics", "CanvasGradient", "CanvasPattern", "OffscreenCanvasRenderingContext2D",
      "WebGLVertexArrayObject", "WebGLSync", "WebGLQuery", "WebGLTransformFeedback",
      "GPUBuffer", "GPUTexture", "GPUShaderModule", "GPUCommandEncoder", "GPUQueue",
      "DOMParser", "XMLSerializer", "XPathEvaluator", "TreeWalker", "NodeIterator",
      "CustomElementRegistry", "ElementInternals", "Highlight", "HighlightRegistry",
      "Navigation", "NavigationHistoryEntry", "Scheduler", "TaskController", "CookieStore",
    ];
    const webidl2 = {};
    for (const name of extraInterfaces) {
      const ctor = window[name];
      webidl2[name] = ctor ? descOf(ctor.prototype) : "__MISSING__";
    }
    out.webidl2 = webidl2;
  } catch (e) {
    out.webidl2 = { err: String(e) };
  }

  // =========================================================================
  // 2. MASSIVE CSS.supports Matrix (~320 properties, selectors, at-rules, color spaces)
  // =========================================================================
  try {
    const cssTests = [
      "display: grid", "display: subgrid", "grid-template-columns: subgrid", "display: contents",
      "display: flow-root", "display: flex", "display: math", "display: ruby", "display: masonry",
      "container-type: inline-size", "container-type: size", "container-type: scroll-state",
      "anchor-name: --a", "position-anchor: --a", "position-area: top left", "position-try-fallbacks: flip-block",
      "backdrop-filter: blur(4px)", "mix-blend-mode: plus-lighter", "isolation: isolate",
      "color: oklch(0.6 0.2 240)", "color: oklab(0.6 0.1 -0.1)", "color: lab(50% 40 59.5)",
      "color: lch(52.2% 72.2 50)", "color: hwb(194 0% 0%)", "color: color(display-p3 1 0.5 0)",
      "color: color(rec2020 0.5 0.5 0.5)", "color: color(srgb-linear 0.5 0.5 0.5)",
      "color: color-mix(in oklch, red 50%, blue)", "color: light-dark(white, black)",
      "color: rgb(from red r g b / 0.5)", "color: AccentColor", "color: SelectedItem",
      "color: CanvasText", "color: FieldText", "color: Mark", "color: MarkText",
      "accent-color: auto", "color-scheme: light dark", "forced-color-adjust: none",
      "scrollbar-width: thin", "scrollbar-color: red blue", "scrollbar-gutter: stable both-edges",
      "overscroll-behavior: contain", "scroll-snap-type: x mandatory", "scroll-behavior: smooth",
      "animation-timeline: scroll()", "animation-timeline: view()", "scroll-timeline-name: --t",
      "view-timeline-name: --v", "animation-range: entry 0% exit 100%", "timeline-scope: --t",
      "view-transition-name: main", "view-transition-class: card",
      "text-wrap: balance", "text-wrap: pretty", "text-wrap-mode: wrap", "text-wrap-style: balance",
      "text-box-trim: trim-both", "text-box-edge: cap alphabetic", "text-spacing-trim: space-all",
      "text-autospace: normal", "hanging-punctuation: first", "hyphenate-character: '-'",
      "hyphenate-limit-chars: 6 3 2", "initial-letter: 2", "line-clamp: 3",
      "font-palette: normal", "font-variant-emoji: text", "font-synthesis-position: none",
      "font-size-adjust: ex-height 0.5", "font-optical-sizing: auto", "font-variation-settings: 'wght' 500",
      "field-sizing: content", "interpolate-size: allow-keywords", "calc-size(auto, size)",
      "width: calc-size(auto, size + 10px)", "width: anchor-size(width)", "width: fit-content",
      "width: stretch", "width: -webkit-fill-available", "aspect-ratio: 16 / 9",
      "contain: layout paint style size", "content-visibility: auto", "contain-intrinsic-size: auto 300px",
      "offset-path: path('M0 0 L10 10')", "offset-path: ray(45deg)", "clip-path: shape(from 0 0, line to 10px 10px)",
      "mask-composite: intersect", "mask-mode: alpha", "paint-order: stroke fill",
      "touch-action: pan-x pinch-zoom", "user-select: all", "pointer-events: bounding-box",
      "writing-mode: vertical-rl", "writing-mode: sideways-rl", "text-orientation: upright",
      "math-style: compact", "math-depth: auto-add", "math-shift: compact",
      "overlay: auto", "transition-behavior: allow-discrete", "reading-flow: grid-rows",
      "interactivity: inert", "appearance: base-select", "appearance: none",
      "print-color-adjust: exact", "zoom: 1.5", "d: path('M0,0 L10,10')",
      "width: sin(45deg) * 10px", "width: round(up, 13px, 5px)", "width: mod(18px, 5px)",
      "width: rem(18px, 5px)", "width: abs(-10px)", "width: sign(-10px) * 1px",
      "width: hypot(3px, 4px)", "width: clamp(10px, 5vw, 100px)", "width: if(style(--a: 1): 10px; else: 20px)",
      "selector(:has(> a))", "selector(:is(a, b))", "selector(:where(a, b))",
      "selector(:focus-visible)", "selector(:user-valid)", "selector(:user-invalid)",
      "selector(:popover-open)", "selector(:modal)", "selector(:open)", "selector(:state(foo))",
      "selector(::backdrop)", "selector(::picker(select))", "selector(::scroll-button(up))",
      "selector(::scroll-marker)", "selector(::details-content)", "selector(::highlight(foo))",
      "selector(::view-transition-new(root))", "selector(::target-text)", "selector(::file-selector-button)",
      "selector(&)", "font-tech(color-COLRv1)", "font-tech(color-CBDT)", "font-tech(color-sbix)",
      "font-tech(color-SVG)", "font-tech(variations)", "font-tech(palettes)", "font-tech(incremental)",
      "font-format(woff2)", "font-format(opentype)", "font-format(truetype)",
    ];
    const cssSupports = {};
    for (const t of cssTests) {
      cssSupports[t] = CSS.supports(t);
    }
    out.cssSupports = cssSupports;
  } catch (e) {
    out.cssSupports = { err: String(e) };
  }

  // =========================================================================
  // 3. Canvas 2D Font Size x Core Windows Family Sweep (11 sizes x 14 families x 5 metrics = 770)
  // =========================================================================
  try {
    const c = document.createElement("canvas");
    c.width = 1600;
    c.height = 160;
    const ctx = c.getContext("2d");
    const sizes = [9, 10, 11, 12, 13, 14, 16, 20, 24, 36, 72];
    const fams = [
      "Arial", "Times New Roman", "Consolas", "Courier New", "Segoe UI",
      "Cambria", "Cambria Math", "Calibri", "Verdana", "Tahoma",
      "Georgia", "Trebuchet MS", "Impact", "Comic Sans MS",
    ];
    const str = "Sphinx of black quartz, judge my vow 0123456789";
    const sizeMatrix = {};
    for (const fam of fams) {
      const row = {};
      for (const sz of sizes) {
        ctx.font = `${sz}px "${fam}"`;
        const m = ctx.measureText(str);
        row[sz] = [
          r4(m.width),
          r4(m.fontBoundingBoxAscent),
          r4(m.fontBoundingBoxDescent),
          r4(m.actualBoundingBoxAscent),
          r4(m.actualBoundingBoxDescent),
        ];
      }
      sizeMatrix[fam] = row;
    }
    out.fontSizeMatrix = sizeMatrix;
  } catch (e) {
    out.fontSizeMatrix = { err: String(e) };
  }

  // =========================================================================
  // 4. Expanded Layout + Computed Style Matrix (35 more HTML/SVG/MathML elements, ~14,000 values)
  // =========================================================================
  try {
    const host = document.createElement("div");
    host.style.cssText = "position:fixed;left:-9999px;top:0;width:500px;font:16px serif;";
    document.body.appendChild(host);

    const elements = [
      ["h1", "<h1>Heading 1</h1>"],
      ["h2", "<h2>Heading 2</h2>"],
      ["h3", "<h3>Heading 3</h3>"],
      ["h6", "<h6>Heading 6</h6>"],
      ["p", "<p>Paragraph text</p>"],
      ["pre", "<pre>Preformatted text</pre>"],
      ["code", "<code>code()</code>"],
      ["kbd", "<kbd>Ctrl+C</kbd>"],
      ["samp", "<samp>output</samp>"],
      ["blockquote", "<blockquote>Quote</blockquote>"],
      ["hr", "<hr>"],
      ["ul", "<ul><li>Item</li></ul>"],
      ["ol", "<ol><li>Item</li></ol>"],
      ["dl", "<dl><dt>Term</dt><dd>Desc</dd></dl>"],
      ["table", "<table><thead><tr><th>H</th></tr></thead><tbody><tr><td>D</td></tr></tbody></table>"],
      ["fieldset", "<fieldset><legend>Title</legend>Body</fieldset>"],
      ["details_closed", "<details><summary>Sum</summary>Inner</details>"],
      ["details_open", "<details open><summary>Sum</summary>Inner</details>"],
      ["mark", "<mark>Hi</mark>"],
      ["del", "<del>Del</del>"],
      ["ins", "<ins>Ins</ins>"],
      ["sub", "<span>H<sub>2</sub>O</span>"],
      ["sup", "<span>x<sup>2</sup></span>"],
      ["ruby", "<ruby>漢<rt>かん</rt></ruby>"],
      ["input_number", '<input type="number" value="42">'],
      ["input_time", '<input type="time" value="12:30">'],
      ["input_month", '<input type="month" value="2026-12">'],
      ["input_week", '<input type="week" value="2026-W50">'],
      ["input_password", '<input type="password" value="secret">'],
      ["input_email", '<input type="email" value="a@b.c">'],
      ["input_submit", '<input type="submit">'],
      ["input_reset", '<input type="reset">'],
      ["output", "<output>42</output>"],
      ["math_frac", '<math><mfrac><mi>a</mi><mi>b</mi></mfrac><mo>+</mo><msqrt><mi>x</mi></msqrt></math>'],
      ["svg_text", '<svg width="300" height="40"><text x="0" y="20" font-family="Arial" font-size="16">Hello SVG 123</text></svg>'],
    ];

    const skipGeom = new Set(["width", "height", "inline-size", "block-size", "perspective-origin", "transform-origin"]);
    const elemStyles = {};
    const elemRects = {};
    for (const [name, html] of elements) {
      const wrap = document.createElement("div");
      wrap.innerHTML = html;
      host.appendChild(wrap);
      const el = wrap.firstElementChild;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      elemRects[name] = [r4(r.width), r4(r.height)];
      if (name === "svg_text") {
        const t = el.querySelector("text");
        elemRects["svg_text_len"] = r4(t.getComputedTextLength());
        const tb = t.getBBox();
        elemRects["svg_text_bbox"] = [r4(tb.x), r4(tb.y), r4(tb.width), r4(tb.height)];
      }
      const props = {};
      for (let i = 0; i < cs.length; i++) {
        const p = cs[i];
        if (skipGeom.has(p)) continue;
        props[p] = cs.getPropertyValue(p);
      }
      elemStyles[name] = props;
      wrap.remove();
    }
    host.remove();
    out.elemStyles = elemStyles;
    out.elemRects = elemRects;
  } catch (e) {
    out.elemStyles = { err: String(e) };
  }

  // =========================================================================
  // 5. Extra 18 Unicode Blocks Fallback Sweep (rare/historic/math/emoji scripts)
  // =========================================================================
  try {
    const c = document.createElement("canvas");
    c.width = 1200; c.height = 100;
    const ctx = c.getContext("2d");
    const extraBlocks = {
      latinExtAdd: "ḀḁḂḃḄḅḆḇḈḉḊḋḌḍḎḏḐḑḒḓḔḕḖḗḘḙḚḛḜḝ",
      greekExt: "ἀἁἂἃἄἅἆἇἈἉἊἋἌἍἎἏἐἑἒἓἔἕἘἙἚἛἜἝ",
      cyrillicSupp: "ԀԁԂԃԄԅԆԇԈԉԊԋԌԍԎԏԐԑԒԓԔԕԖԗ",
      arabicPresA: "ﭐﭑﭒﭓﭔﭕﭖﭗﭘﭙﭚﭛﭜﭝﭞﭟ",
      arabicPresB: "ﹰﹱﹲﹳﹴﹶﹷﹸﹹﹺﹻﹼﹽﹾﹿ",
      runic: "ᚠᚡᚢᚣᚤᚥᚦᚧᚨᚩᚪᚫᚬᚭᚮᚯᚰᚱᚲᚳᚴᚵᚶᚷ",
      ogham: " ᚁᚂᚃᚄᚅᚆᚇᚈᚉᚊᚋᚌᚍᚎᚏᚐᚑᚒᚓ",
      coptic: "ⲀⲁⲂⲃⲄⲅⲆⲇⲈⲉⲊⲋⲌⲍⲎⲏⲐⲑⲒⲓⲔⲕⲖⲗ",
      glagolitic: "ⰀⰁⰂⰃⰄⰅⰆⰇⰈⰉⰊⰋⰌⰍⰎⰏⰐⰑⰒⰓⰔⰕⰖⰗ",
      suppArrowsA: "⟰⟱⟲⟳⟴⟵⟶⟷⟸⟹⟺⟻⟼⟽⟾⟿",
      suppArrowsB: "⤀⤁⤂⤃⤄⤅⤆⤇⤈⤉⤊⤋⤌⤍⤎⤏⤐⤑⤒⤓",
      miscSymArrows: "⬀⬁⬂⬃⬄⬅⬆⬇⬈⬉⬊⬋⬌⬍⬎⬏⬐⬑⬒⬓⭐⭕",
      suppMathOps: "⨀⨁⨂⨃⨄⨅⨆⨇⨈⨉⨊⨋⨌⨍⨎⨏⨐⨑⨒⨓⨔⨕",
      mathAlphaSym: "𝐀𝐁𝐂𝐚𝐛𝐜𝐴𝐵𝐶𝑎𝑏𝑐𝒜ℬ𝒞𝒶𝒷𝒸𝔸𝔹ℂ𝕒𝕓𝕔",
      miscPictographs: "🌀🌁🌂🌃🌄🌅🌆🌇🌈🌉🌊🌋🌌🌍🌎🌏🌐🌑🌒🌓🌔🌕🌖🌗",
      javanese: "ꦀꦁꦂꦃꦄꦅꦆꦇꦈꦉꦊꦋꦌꦍꦎꦏꦐꦑꦒꦓꦔꦕꦖꦗ",
      taiLe: "ᥐᥑᥒᥓᥔᥕᥖᥗᥘᥙᥚᥛᥜᥝᥞᥟᥠᥡᥢᥣᥤᥥᥦᥧ",
      yiSyllables: "ꀀꀁꀂꀃꀄꀅꀆꀇꀈꀉꀊꀋꀌꀍꀎꀏꀐꀑꀒꀓꀔꀕꀖꀗ",
    };
    const extraUnicode = {};
    for (const [blk, txt] of Object.entries(extraBlocks)) {
      const e = {};
      for (const gen of ["sans-serif", "serif", "monospace"]) {
        ctx.font = `20px ${gen}`;
        const m = ctx.measureText(txt);
        e[gen] = [r4(m.width), r4(m.fontBoundingBoxAscent), r4(m.fontBoundingBoxDescent)];
      }
      extraUnicode[blk] = e;
    }
    out.extraUnicode = extraUnicode;
  } catch (e) {
    out.extraUnicode = { err: String(e) };
  }

  // =========================================================================
  // 6. Deep Runtime APIs: Worker, OffscreenCanvas, WebAudio DSP, Wasm, Intl, Permissions (~1,500)
  // =========================================================================
  try {
    const runtime = {};

    // 6a. WebAssembly proposal feature validation
    const wasmBytes = {
      mvp: [0,97,115,109,1,0,0,0],
      simd: [0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11],
      relaxedSimd: [0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,15,1,13,0,65,0,253,15,65,0,253,15,253,128,2,11],
      bulkMemory: [0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,5,3,1,0,1,10,14,1,12,0,65,0,65,0,65,0,252,11,0,11],
      referenceTypes: [0,97,115,109,1,0,0,0,1,4,1,96,0,0,4,4,1,111,0,1],
      tailCall: [0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,10,6,1,4,0,18,0,11],
      exceptions: [0,97,115,109,1,0,0,0,1,4,1,96,0,0,13,3,1,0,0],
      gc: [0,97,115,109,1,0,0,0,1,5,1,95,1,127,1],
      multiMemory: [0,97,115,109,1,0,0,0,5,6,2,0,1,0,1],
      memory64: [0,97,115,109,1,0,0,0,5,3,1,4,1],
      extendedConst: [0,97,115,109,1,0,0,0,6,8,1,127,0,65,1,65,2,106,11],
      threads: [0,97,115,109,1,0,0,0,5,4,1,3,1,1],
    };
    runtime.wasmFeatures = {};
    for (const [k, b] of Object.entries(wasmBytes)) {
      runtime.wasmFeatures[k] = WebAssembly.validate(new Uint8Array(b));
    }

    // 6b. OfflineAudioContext DSP parity (44100 Hz, Triangle + DynamicsCompressor + Biquad)
    try {
      const oac = new OfflineAudioContext(1, 5000, 44100);
      const osc = oac.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(10000, 0);
      const comp = oac.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-50, 0);
      comp.knee.setValueAtTime(40, 0);
      comp.ratio.setValueAtTime(12, 0);
      comp.attack.setValueAtTime(0, 0);
      comp.release.setValueAtTime(0.25, 0);
      osc.connect(comp);
      comp.connect(oac.destination);
      osc.start(0);
      const buf = await oac.startRendering();
      const ch = buf.getChannelData(0);
      let sum = 0;
      for (let i = 4500; i < 5000; i++) sum += Math.abs(ch[i]);
      runtime.audioDsp = {
        sum4500_5000: sum,
        samples: [ch[4500], ch[4600], ch[4700], ch[4800], ch[4999]],
      };
    } catch (e) {
      runtime.audioDsp = String(e);
    }

    // 6c. Deep Intl APIs across 10 locales
    const deepIntl = {};
    for (const loc of ["en-US", "de-DE", "fr-FR", "ja-JP", "ko-KR", "zh-CN", "ar-SA", "hi-IN", "uk-UA", "th-TH"]) {
      deepIntl[loc] = {
        rel: new Intl.RelativeTimeFormat(loc, { numeric: "auto" }).format(-2, "day"),
        plural: [0, 1, 2, 5, 21].map((n) => new Intl.PluralRules(loc).select(n)),
        dispLang: new Intl.DisplayNames(loc, { type: "language" }).of("en-US"),
        dispReg: new Intl.DisplayNames(loc, { type: "region" }).of("US"),
        dispCur: new Intl.DisplayNames(loc, { type: "currency" }).of("USD"),
        cur: new Intl.NumberFormat(loc, { style: "currency", currency: "USD" }).format(12345.67),
        unit: new Intl.NumberFormat(loc, { style: "unit", unit: "kilometer-per-hour" }).format(88.5),
        seg: Array.from(new Intl.Segmenter(loc, { granularity: "word" }).segment("Hello world! 123")).filter((x) => x.isWordLike).map((x) => x.segment),
        dur: typeof Intl.DurationFormat === "function" ? new Intl.DurationFormat(loc, { style: "short" }).format({ hours: 1, minutes: 30, seconds: 5 }) : "NO_DUR",
      };
    }
    runtime.deepIntl = deepIntl;

    // 6d. Permissions.query matrix
    const permNames = [
      "geolocation", "notifications", "push", "midi", "camera", "microphone",
      "background-fetch", "background-sync", "persistent-storage",
      "ambient-light-sensor", "accelerometer", "gyroscope", "magnetometer",
      "clipboard-read", "clipboard-write", "payment-handler", "screen-wake-lock",
      "storage-access", "window-management", "local-fonts", "display-capture",
    ];
    runtime.permissions = {};
    for (const pn of permNames) {
      try {
        const st = await navigator.permissions.query({ name: pn });
        runtime.permissions[pn] = st.state;
      } catch (e) {
        runtime.permissions[pn] = e.name;
      }
    }

    // 6e. CompressionStream / DecompressionStream formats
    runtime.compression = {};
    for (const fmt of ["gzip", "deflate", "deflate-raw", "brotli"]) {
      try { new CompressionStream(fmt); runtime.compression[fmt] = true; } catch (e) { runtime.compression[fmt] = e.name; }
    }

    // 6f. DedicatedWorker parity (self keys, Math UCRT, OffscreenCanvas font metrics, navigator)
    try {
      const wSrc = `self.onmessage = async () => {
        const res = {
          navKeys: Object.getOwnPropertyNames(Object.getPrototypeOf(navigator)).sort(),
          platform: navigator.platform,
          languages: [...navigator.languages],
          language: navigator.language,
          webdriver: navigator.webdriver,
          hasGPU: "gpu" in navigator,
          gpuFormat: navigator.gpu ? navigator.gpu.getPreferredCanvasFormat() : null,
          mathSin1: Math.sin(1.2345678901234567),
          mathTan1e5: Math.tan(1e5),
          mathExp1: Math.exp(1.2345678901234567),
          mathPow: Math.pow(1.0000001, 10000000),
          selfHasKeys: ["caches","crypto","indexedDB","isSecureContext","origin","performance","scheduler","WebAssembly"].map(k => k in self),
        };
        if (typeof OffscreenCanvas !== "undefined") {
          const oc = new OffscreenCanvas(400, 60);
          const ctx = oc.getContext("2d");
          ctx.font = '20px "Arial"';
          const m1 = ctx.measureText("ABCXYZabcxyz0123456789");
          ctx.font = '12px "Cambria"';
          const m2 = ctx.measureText("Cambria 12px test");
          res.offscreenMetrics = {
            arial20: [Math.round(m1.width*10000)/10000, m1.fontBoundingBoxAscent, m1.fontBoundingBoxDescent],
            cambria12: [Math.round(m2.width*10000)/10000, m2.fontBoundingBoxAscent, m2.fontBoundingBoxDescent],
          };
        }
        self.postMessage(res);
      };`;
      const blob = new Blob([wSrc], { type: "application/javascript" });
      const url = URL.createObjectURL(blob);
      const w = new Worker(url);
      runtime.worker = await new Promise((resolve, reject) => {
        const tm = setTimeout(() => reject(new Error("worker timeout")), 5000);
        w.onmessage = (e) => { clearTimeout(tm); w.terminate(); URL.revokeObjectURL(url); resolve(e.data); };
        w.onerror = (e) => { clearTimeout(tm); w.terminate(); URL.revokeObjectURL(url); reject(e); };
        w.postMessage(1);
      });
    } catch (e) {
      runtime.worker = String(e);
    }

    // 6g. RegExp Unicode property escapes & Unicode version check
    const rxTests = [
      ["Unicode16_egyp", "\\p{Script=Egyptian_Hieroglyphs}", "\u{13460}"],
      ["Unicode15_kawi", "\\p{Script=Kawi}", "\u{11F00}"],
      ["Emoji_RGI", "\\p{RGI_Emoji}", "😀"],
      ["v_flag_set", "[\\p{ASCII}--[0-9]]", "A"],
    ];
    runtime.regexUnicode = {};
    for (const [k, pat, s] of rxTests) {
      try {
        const re = new RegExp(pat, k === "v_flag_set" || k === "Emoji_RGI" ? "v" : "u");
        runtime.regexUnicode[k] = re.test(s);
      } catch (e) {
        runtime.regexUnicode[k] = e.name;
      }
    }

    // 6h. MediaCapabilities decodingInfo for 10 codec configs
    const mcConfigs = [
      ["h264_1080p", { type: "file", video: { contentType: 'video/mp4; codecs="avc1.640028"', width: 1920, height: 1080, bitrate: 5000000, framerate: 30 } }],
      ["vp9_1080p", { type: "file", video: { contentType: 'video/webm; codecs="vp09.00.10.08"', width: 1920, height: 1080, bitrate: 4000000, framerate: 30 } }],
      ["av1_1080p", { type: "file", video: { contentType: 'video/mp4; codecs="av01.0.04M.08"', width: 1920, height: 1080, bitrate: 3000000, framerate: 30 } }],
      ["hevc_1080p", { type: "file", video: { contentType: 'video/mp4; codecs="hvc1.1.6.L93.B0"', width: 1920, height: 1080, bitrate: 4000000, framerate: 30 } }],
      ["aac_stereo", { type: "file", audio: { contentType: 'audio/mp4; codecs="mp4a.40.2"', channels: 2, bitrate: 128000, samplerate: 48000 } }],
      ["opus_stereo", { type: "file", audio: { contentType: 'audio/webm; codecs="opus"', channels: 2, bitrate: 128000, samplerate: 48000 } }],
    ];
    runtime.mediaCapabilities = {};
    for (const [k, cfg] of mcConfigs) {
      try {
        const r = await navigator.mediaCapabilities.decodingInfo(cfg);
        runtime.mediaCapabilities[k] = [r.supported, r.smooth, r.powerEfficient];
      } catch (e) {
        runtime.mediaCapabilities[k] = e.name;
      }
    }

    out.runtime = runtime;
  } catch (e) {
    out.runtime = { err: String(e) };
  }

  out.elapsedMs = Math.round(performance.now() - t0);
  return out;
};
