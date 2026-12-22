export const XRAY_PROBE_FN = async () => {
  const out = {};

  // 1. Exact FingerprintJS canvas.text + canvas.geometry PNG dataURLs
  {
    const c = document.createElement("canvas");
    c.width = 240; c.height = 60;
    const ctx = c.getContext("2d");
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#f60";
    ctx.fillRect(100, 1, 62, 20);
    ctx.fillStyle = "#069";
    ctx.font = '11pt "Times New Roman"';
    const txt = "Cwm fjordbank gly " + String.fromCharCode(55357, 56835);
    ctx.fillText(txt, 2, 15);
    ctx.fillStyle = "rgba(102, 204, 0, 0.2)";
    ctx.font = "18pt Arial";
    ctx.fillText(txt, 4, 45);
    out.fpCanvasTextDataUrl = c.toDataURL();

    // Also test FPJS fallback text variant (11pt no-real-font-123)
    const c2 = document.createElement("canvas");
    c2.width = 240; c2.height = 60;
    const ctx2 = c2.getContext("2d");
    ctx2.textBaseline = "alphabetic";
    ctx2.fillStyle = "#f60";
    ctx2.fillRect(100, 1, 62, 20);
    ctx2.fillStyle = "#069";
    ctx2.font = "11pt no-real-font-123";
    ctx2.fillText(txt, 2, 15);
    ctx2.fillStyle = "rgba(102, 204, 0, 0.2)";
    ctx2.font = "18pt Arial";
    ctx2.fillText(txt, 4, 45);
    out.fpCanvasTextFallbackDataUrl = c2.toDataURL();

    // Emoji-only canvas
    const ec = document.createElement("canvas");
    ec.width = 48; ec.height = 48;
    const ectx = ec.getContext("2d");
    ectx.font = '32px "Times New Roman"';
    ectx.fillStyle = "#000";
    ectx.fillText(String.fromCharCode(55357, 56835), 4, 36);
    out.emojiCanvasDataUrl = ec.toDataURL();

    // FPJS geometry canvas
    const gc = document.createElement("canvas");
    gc.width = 122; gc.height = 110;
    const gctx = gc.getContext("2d");
    gctx.globalCompositeOperation = "multiply";
    for (const [color, x, y] of [["#f2f", 40, 40], ["#2ff", 80, 40], ["#ff2", 60, 80]]) {
      gctx.fillStyle = color;
      gctx.beginPath();
      gctx.arc(x, y, 40, 0, Math.PI * 2, true);
      gctx.closePath();
      gctx.fill();
    }
    gctx.fillStyle = "#f9c";
    gctx.arc(60, 60, 60, 0, Math.PI * 2, true);
    gctx.arc(60, 60, 20, 0, Math.PI * 2, true);
    gctx.fill("evenodd");
    out.fpCanvasGeomDataUrl = gc.toDataURL();
  }

  // 2. Complete Window & Prototype property lists
  out.windowOwnProps = Object.getOwnPropertyNames(window).sort();
  out.navProtoProps = Object.getOwnPropertyNames(Navigator.prototype).sort();
  out.screenProtoProps = Object.getOwnPropertyNames(Screen.prototype).sort();
  out.docProtoProps = Object.getOwnPropertyNames(Document.prototype).sort();
  out.cssStylePropsCount = getComputedStyle(document.documentElement).length;
  out.cssStylePropNames = Array.from(getComputedStyle(document.documentElement)).sort();

  // 3. MediaCapabilities decodingInfo matrix
  const mcTests = [
    { k: "h264_baseline", type: "file", video: { contentType: 'video/mp4; codecs="avc1.42E01E"', width: 1920, height: 1080, bitrate: 2000000, framerate: 30 } },
    { k: "h264_high", type: "file", video: { contentType: 'video/mp4; codecs="avc1.640028"', width: 1920, height: 1080, bitrate: 5000000, framerate: 60 } },
    { k: "vp8", type: "file", video: { contentType: 'video/webm; codecs="vp8"', width: 1280, height: 720, bitrate: 1500000, framerate: 30 } },
    { k: "vp9", type: "file", video: { contentType: 'video/webm; codecs="vp09.00.10.08"', width: 1920, height: 1080, bitrate: 2000000, framerate: 30 } },
    { k: "av1", type: "file", video: { contentType: 'video/mp4; codecs="av01.0.04M.08"', width: 1920, height: 1080, bitrate: 2000000, framerate: 30 } },
    { k: "hevc", type: "file", video: { contentType: 'video/mp4; codecs="hev1.1.6.L93.B0"', width: 1920, height: 1080, bitrate: 2000000, framerate: 30 } },
    { k: "aac", type: "file", audio: { contentType: 'audio/mp4; codecs="mp4a.40.2"', channels: 2, bitrate: 128000, samplerate: 48000 } },
    { k: "opus", type: "file", audio: { contentType: 'audio/webm; codecs="opus"', channels: 2, bitrate: 128000, samplerate: 48000 } },
  ];
  out.mediaCapabilities = {};
  for (const t of mcTests) {
    try {
      const q = t.video ? { type: t.type, video: t.video } : { type: t.type, audio: t.audio };
      const r = await navigator.mediaCapabilities.decodingInfo(q);
      out.mediaCapabilities[t.k] = { s: r.supported, sm: r.smooth, pe: r.powerEfficient };
    } catch (e) { out.mediaCapabilities[t.k] = String(e); }
  }

  // 4. DOMRect & SVG text measurements (subpixel)
  {
    const d = document.createElement("div");
    d.style.cssText = "position:absolute;left:0;top:0;width:300px;font-family:Arial;font-size:16px;transform:scale(1.01) rotate(0.5deg);";
    d.textContent = "mmmmmmmmmmlli 1234567890 😃";
    document.body.appendChild(d);
    const r = d.getBoundingClientRect();
    out.domRectTransformed = { x: r.x, y: r.y, w: r.width, h: r.height };
    d.remove();

    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("width", "500"); svg.setAttribute("height", "100");
    const st = document.createElementNS(ns, "text");
    st.setAttribute("x", "0"); st.setAttribute("y", "50");
    st.setAttribute("font-family", "Times New Roman"); st.setAttribute("font-size", "24");
    st.textContent = "Cwm fjordbank gly 😃";
    svg.appendChild(st);
    document.body.appendChild(svg);
    const bb = st.getBBox();
    out.svgText = { len: st.getComputedTextLength(), x: bb.x, y: bb.y, w: bb.width, h: bb.height };
    svg.remove();
  }

  // 5. Canvas measureText full metrics (every TextMetrics property)
  {
    const c = document.createElement("canvas");
    const ctx = c.getContext("2d");
    out.textMetrics = {};
    for (const [k, font] of [
      ["times16", '16px "Times New Roman"'],
      ["arial18pt", "18pt Arial"],
      ["segoe14", '14px "Segoe UI"'],
      ["consolas13", "13px Consolas"],
      ["emoji24", '24px "Segoe UI Emoji"'],
    ]) {
      ctx.font = font;
      const m = ctx.measureText("Cwm fjordbank gly 😃");
      out.textMetrics[k] = {
        w: m.width,
        aba: m.actualBoundingBoxAscent, abd: m.actualBoundingBoxDescent,
        abl: m.actualBoundingBoxLeft, abr: m.actualBoundingBoxRight,
        fba: m.fontBoundingBoxAscent, fbd: m.fontBoundingBoxDescent,
        eha: m.emHeightAscent, ehd: m.emHeightDescent,
        ab: m.alphabeticBaseline, hb: m.hangingBaseline, ib: m.ideographicBaseline,
      };
    }
  }

  // 6. All CSS default computed values on a plain element (filter to non-empty differences)
  {
    const el = document.createElement("div");
    el.textContent = "x";
    document.body.appendChild(el);
    const cs = getComputedStyle(el);
    out.defaultCssSample = {
      fontFamily: cs.fontFamily, fontSize: cs.fontSize, lineHeight: cs.lineHeight,
      color: cs.color, backgroundColor: cs.backgroundColor,
      scrollbarWidth: cs.scrollbarWidth, accentColor: cs.accentColor,
      caretColor: cs.caretColor,
    };
    el.remove();
  }

  // 7. WebGL1/2 shader precision formats + key parameters
  {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    if (gl) {
      const prec = {};
      for (const st of ["VERTEX_SHADER", "FRAGMENT_SHADER"]) {
        for (const pt of ["LOW_FLOAT", "MEDIUM_FLOAT", "HIGH_FLOAT", "LOW_INT", "MEDIUM_INT", "HIGH_INT"]) {
          const p = gl.getShaderPrecisionFormat(gl[st], gl[pt]);
          prec[`${st}_${pt}`] = p ? [p.rangeMin, p.rangeMax, p.precision] : null;
        }
      }
      out.webglPrec = prec;
      const dbg = gl.getExtension("WEBGL_debug_renderer_info");
      out.webglInfo = {
        vendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : null,
        renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null,
        extsCount: (gl.getSupportedExtensions() || []).length,
      };
    }
  }

  // 8. Error.stack + Math exact doubles + Performance + Misc
  {
    let stack = "";
    try { (null).foo(); } catch (e) { stack = String(e.stack || "").split("\n").slice(0, 3).join("\n"); }
    out.errorStack = stack;
    out.mathExact = {
      acos: Math.acos(0.123124234234234242),
      acosh: Math.acosh(1e308),
      asin: Math.asin(0.123124234234234242),
      asinh: Math.asinh(1),
      atanh: Math.atanh(0.5),
      atan: Math.atan(0.5),
      sin: Math.sin(-1e300),
      sinh: Math.sinh(1),
      cos: Math.cos(10.000000000123),
      cosh: Math.cosh(1),
      tan: Math.tan(-1e300),
      tanh: Math.tanh(1),
      exp: Math.exp(1),
      expm1: Math.expm1(1),
      log1p: Math.log1p(10),
      powPI: Math.pow(Math.PI, -100),
    };
    const samples = [];
    for (let i = 0; i < 20; i++) samples.push(performance.now());
    out.perfNowDeltas = samples.slice(1).map((v, i) => +(v - samples[i]).toFixed(6));
    out.perfMemory = performance.memory ? {
      jsHeapSizeLimit: performance.memory.jsHeapSizeLimit,
      totalJSHeapSize: performance.memory.totalJSHeapSize,
    } : null;
    out.miscChecks = {
      dpr: devicePixelRatio,
      colorDepth: screen.colorDepth,
      pixelDepth: screen.pixelDepth,
      isExtended: screen.isExtended,
      availLeft: screen.availLeft,
      availTop: screen.availTop,
      screenX: window.screenX,
      screenY: window.screenY,
      historyLength: history.length,
      clientInformationSame: window.clientInformation === window.navigator,
      documentCharset: document.characterSet,
    };
  }

  return out;
};
