export const MEGA_DIFF_PROBE_V3 = async function () {
  const t0 = performance.now();
  const out = {};
  const r4 = (x) => (Number.isFinite(x) ? Math.round(x * 10000) / 10000 : String(x));

  // =========================================================================
  // 1. ALL 42 CSS System Colors in BOTH light and dark color-scheme (84 values)
  // =========================================================================
  try {
    const colorNames = [
      "AccentColor", "AccentColorText", "ActiveText", "ButtonBorder", "ButtonFace", "ButtonText",
      "Canvas", "CanvasText", "Field", "FieldText", "GrayText", "Highlight", "HighlightText",
      "LinkText", "Mark", "MarkText", "SelectedItem", "SelectedItemText", "VisitedText",
      "ActiveBorder", "ActiveCaption", "AppWorkspace", "Background", "ButtonHighlight",
      "ButtonShadow", "CaptionText", "InactiveBorder", "InactiveCaption", "InactiveCaptionText",
      "InfoBackground", "InfoText", "Menu", "MenuText", "Scrollbar", "ThreeDDarkShadow",
      "ThreeDFace", "ThreeDHighlight", "ThreeDLightShadow", "ThreeDShadow", "Window",
      "WindowFrame", "WindowText",
    ];
    const sysColors = { light: {}, dark: {} };
    for (const scheme of ["light", "dark"]) {
      const box = document.createElement("div");
      box.style.colorScheme = scheme;
      document.body.appendChild(box);
      for (const cn of colorNames) {
        const el = document.createElement("span");
        el.style.color = cn;
        box.appendChild(el);
        sysColors[scheme][cn] = getComputedStyle(el).color;
      }
      box.remove();
    }
    out.sysColors = sysColors;
  } catch (e) { out.sysColors = { err: String(e) }; }

  // =========================================================================
  // 2. Dark-mode Full Computed Style Matrix on 20 Form/HTML Elements (~8,000 values)
  // =========================================================================
  try {
    const host = document.createElement("div");
    host.style.cssText = "position:fixed;left:-9999px;top:0;width:400px;color-scheme:dark;";
    document.body.appendChild(host);
    const darkElems = [
      ["a", '<a href="https://example.com/">link</a>'],
      ["input_search", '<input type="search" value="abc">'],
      ["input_checkbox", '<input type="checkbox" checked>'],
      ["input_radio", '<input type="radio" checked>'],
      ["input_color", '<input type="color" value="#123456">'],
      ["input_date", '<input type="date" value="2026-12-24">'],
      ["input_dtlocal", '<input type="datetime-local" value="2026-12-24T12:30">'],
      ["input_month", '<input type="month" value="2026-12">'],
      ["input_week", '<input type="week" value="2026-W50">'],
      ["input_time", '<input type="time" value="12:30">'],
      ["input_number", '<input type="number" value="42">'],
      ["input_file", '<input type="file">'],
      ["select_multi", "<select multiple><option selected>One</option><option>Two</option></select>"],
      ["textarea", "<textarea>abc</textarea>"],
      ["meter", '<meter value="0.5"></meter>'],
      ["progress", '<progress value="0.5"></progress>'],
      ["fieldset", "<fieldset><legend>L</legend>B</fieldset>"],
      ["details", "<details open><summary>S</summary>I</details>"],
      ["mark", "<mark>Hi</mark>"],
      ["hr", "<hr>"],
    ];
    const skipGeom = new Set(["width", "height", "inline-size", "block-size", "perspective-origin", "transform-origin"]);
    const darkStyles = {};
    for (const [name, html] of darkElems) {
      const wrap = document.createElement("div");
      wrap.style.colorScheme = "dark";
      wrap.innerHTML = html;
      host.appendChild(wrap);
      const el = wrap.firstElementChild;
      const cs = getComputedStyle(el);
      const props = {};
      for (let i = 0; i < cs.length; i++) {
        const p = cs[i];
        if (skipGeom.has(p)) continue;
        props[p] = cs.getPropertyValue(p);
      }
      darkStyles[name] = props;
      wrap.remove();
    }
    host.remove();
    out.darkStyles = darkStyles;
  } catch (e) { out.darkStyles = { err: String(e) }; }

  // =========================================================================
  // 3. ALL 19 CSS System & Generic Font Keywords (computed font + size + metrics)
  // =========================================================================
  try {
    const sysKeywords = ["caption", "icon", "menu", "message-box", "small-caption", "status-bar"];
    const genKeywords = [
      "serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui",
      "ui-serif", "ui-sans-serif", "ui-monospace", "ui-rounded", "math", "emoji",
      "fangsong", "-webkit-standard", "-webkit-body",
    ];
    const fontKeywords = {};
    const box = document.createElement("div");
    box.style.cssText = "position:fixed;left:-9999px;top:0;";
    document.body.appendChild(box);
    for (const kw of sysKeywords) {
      const el = document.createElement("span");
      el.style.font = kw;
      el.textContent = "Hello 123";
      box.appendChild(el);
      const cs = getComputedStyle(el);
      fontKeywords["sys_" + kw] = [cs.fontFamily, cs.fontSize, cs.fontWeight, cs.fontStyle, cs.lineHeight];
    }
    const c = document.createElement("canvas").getContext("2d");
    for (const kw of genKeywords) {
      const el = document.createElement("span");
      el.style.fontFamily = kw;
      el.style.fontSize = "20px";
      el.textContent = "ABCxyz123";
      box.appendChild(el);
      const cs = getComputedStyle(el);
      c.font = `20px ${kw}`;
      const m = c.measureText("ABCxyz123");
      fontKeywords["gen_" + kw] = [cs.fontFamily, r4(m.fontBoundingBoxAscent), r4(m.fontBoundingBoxDescent)];
    }
    box.remove();
    out.fontKeywords = fontKeywords;
  } catch (e) { out.fontKeywords = { err: String(e) }; }

  // =========================================================================
  // 4. Editing Commands (queryCommandSupported x 60 commands) + Form Validation Messages
  // =========================================================================
  try {
    const cmds = [
      "backColor", "bold", "copy", "createLink", "cut", "defaultParagraphSeparator",
      "delete", "enableAbsolutePositionEditor", "enableInlineTableEditing", "enableObjectResizing",
      "fontName", "fontSize", "foreColor", "formatBlock", "forwardDelete", "hiliteColor",
      "indent", "insertBrOnReturn", "insertHorizontalRule", "insertHTML", "insertImage",
      "insertLineBreak", "insertOrderedList", "insertParagraph", "insertText", "insertUnorderedList",
      "italic", "justifyCenter", "justifyFull", "justifyLeft", "justifyRight", "outdent", "paste",
      "redo", "removeFormat", "selectAll", "strikeThrough", "styleWithCSS", "subscript",
      "superscript", "underline", "undo", "unlink", "useCSS",
      "MoveBackward", "MoveForward", "MoveLeft", "MoveRight", "MoveToBeginningOfDocument",
      "MoveToEndOfDocument", "MoveWordLeft", "MoveWordRight", "DeleteWordBackward", "DeleteWordForward",
    ];
    const queryCmd = {};
    for (const cmd of cmds) queryCmd[cmd] = document.queryCommandSupported(cmd);
    out.queryCmd = queryCmd;

    const valMsgs = {};
    const mk = (tag, attrs) => {
      const el = document.createElement(tag);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
      return el.validationMessage;
    };
    valMsgs.required_text = mk("input", { type: "text", required: "" });
    valMsgs.required_checkbox = mk("input", { type: "checkbox", required: "" });
    valMsgs.required_select = (() => { const s = document.createElement("select"); s.required = true; return s.validationMessage; })();
    valMsgs.bad_email = mk("input", { type: "email", value: "not-an-email" });
    valMsgs.bad_url = mk("input", { type: "url", value: "not-a-url" });
    valMsgs.min_num = mk("input", { type: "number", min: "10", value: "5" });
    valMsgs.max_num = mk("input", { type: "number", max: "10", value: "15" });
    valMsgs.step_num = mk("input", { type: "number", step: "2", value: "3" });
    valMsgs.pattern = mk("input", { type: "text", pattern: "[0-9]+", value: "abc" });
    out.valMsgs = valMsgs;
  } catch (e) { out.editing = { err: String(e) }; }

  // =========================================================================
  // 5. WebAudio Default Node Parameters (~110 values) & DOMException table (27 types)
  // =========================================================================
  try {
    const oac = new OfflineAudioContext(2, 128, 48000);
    const osc = oac.createOscillator();
    const biq = oac.createBiquadFilter();
    const comp = oac.createDynamicsCompressor();
    const gain = oac.createGain();
    const pan = oac.createPanner();
    const span = oac.createStereoPanner();
    const ana = oac.createAnalyser();
    const dly = oac.createDelay();
    const paramMeta = (p) => [p.value, p.defaultValue, p.minValue, p.maxValue, p.automationRate];
    out.audioDefaults = {
      osc_type: osc.type,
      osc_freq: paramMeta(osc.frequency),
      osc_detune: paramMeta(osc.detune),
      biq_type: biq.type,
      biq_freq: paramMeta(biq.frequency),
      biq_Q: paramMeta(biq.Q),
      biq_gain: paramMeta(biq.gain),
      comp_thresh: paramMeta(comp.threshold),
      comp_knee: paramMeta(comp.knee),
      comp_ratio: paramMeta(comp.ratio),
      comp_attack: paramMeta(comp.attack),
      comp_release: paramMeta(comp.release),
      gain_gain: paramMeta(gain.gain),
      pan_model: [pan.panningModel, pan.distanceModel, pan.refDistance, pan.maxDistance, pan.rolloffFactor, pan.coneInnerAngle, pan.coneOuterAngle, pan.coneOuterGain],
      span_pan: paramMeta(span.pan),
      ana_meta: [ana.fftSize, ana.frequencyBinCount, ana.minDecibels, ana.maxDecibels, ana.smoothingTimeConstant],
      dly_time: paramMeta(dly.delayTime),
    };
  } catch (e) { out.audioDefaults = { err: String(e) }; }

  try {
    const domExNames = [
      "IndexSizeError", "HierarchyRequestError", "WrongDocumentError", "InvalidCharacterError",
      "NoModificationAllowedError", "NotFoundError", "NotSupportedError", "InUseAttributeError",
      "InvalidStateError", "SyntaxError", "InvalidModificationError", "NamespaceError",
      "InvalidAccessError", "TypeMismatchError", "SecurityError", "NetworkError", "AbortError",
      "URLMismatchError", "QuotaExceededError", "TimeoutError", "InvalidNodeTypeError",
      "DataCloneError", "EncodingError", "NotReadableError", "UnknownError", "ConstraintError",
      "DataError", "TransactionInactiveError", "ReadOnlyError", "VersionError", "OperationError",
      "NotAllowedError",
    ];
    const domEx = {};
    for (const n of domExNames) {
      const e = new DOMException("m", n);
      domEx[n] = [e.name, e.code];
    }
    out.domExceptions = domEx;
  } catch (e) { out.domExceptions = { err: String(e) }; }

  // =========================================================================
  // 6. Intl.Locale deep info across 25 locales (~300 values)
  // =========================================================================
  try {
    const locs = [
      "en-US", "en-GB", "de-DE", "fr-FR", "es-ES", "it-IT", "pt-BR", "nl-NL",
      "pl-PL", "uk-UA", "ru-RU", "tr-TR", "ar-SA", "he-IL", "hi-IN", "th-TH",
      "vi-VN", "id-ID", "ja-JP", "ko-KR", "zh-CN", "zh-TW", "sv-SE", "nb-NO", "fi-FI",
    ];
    const intlLocale = {};
    for (const l of locs) {
      const il = new Intl.Locale(l);
      intlLocale[l] = {
        max: il.maximize().toString(),
        cals: il.getCalendars?.(),
        hc: il.getHourCycles?.(),
        ns: il.getNumberingSystems?.(),
        week: il.getWeekInfo?.(),
        dir: il.getTextInfo?.(),
      };
    }
    out.intlLocale = intlLocale;
  } catch (e) { out.intlLocale = { err: String(e) }; }

  // =========================================================================
  // 7. WebGL2 State Defaults (~40 non-vendor enum invariants)
  // =========================================================================
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (gl) {
      const pnames = [
        "SUBPIXEL_BITS", "RED_BITS", "GREEN_BITS", "BLUE_BITS", "ALPHA_BITS",
        "DEPTH_BITS", "STENCIL_BITS", "SAMPLE_BUFFERS", "SAMPLES",
        "PACK_ALIGNMENT", "UNPACK_ALIGNMENT", "PACK_ROW_LENGTH", "UNPACK_ROW_LENGTH",
        "GENERATE_MIPMAP_HINT", "FRAGMENT_SHADER_DERIVATIVE_HINT",
        "BLEND_SRC_RGB", "BLEND_DST_RGB", "BLEND_EQUATION_RGB",
        "CULL_FACE_MODE", "FRONT_FACE", "DEPTH_FUNC", "DEPTH_WRITEMASK",
        "STENCIL_FUNC", "STENCIL_VALUE_MASK", "STENCIL_WRITEMASK",
        "DITHER", "SCISSOR_TEST", "DEPTH_TEST", "BLEND", "CULL_FACE",
      ];
      const glState = {};
      for (const pn of pnames) glState[pn] = gl.getParameter(gl[pn]);
      out.gl2Defaults = glState;
    }
  } catch (e) { out.gl2Defaults = { err: String(e) }; }

  out.elapsedMs = Math.round(performance.now() - t0);
  return out;
};
