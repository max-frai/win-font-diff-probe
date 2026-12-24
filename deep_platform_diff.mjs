export const DEEP_PLATFORM_DIFF = String.raw`async function DEEP_PLATFORM_DIFF(opts = {}) {
  const fnv1a = (bytes) => {
    let h = 0x811c9dc5 >>> 0;
    for (let i = 0; i < bytes.length; i++) {
      h ^= bytes[i];
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, "0");
  };
  const fnvStr = (s) => fnv1a(new TextEncoder().encode(String(s)));
  const safe = async (fn) => {
    try { return { ok: true, v: await fn() }; }
    catch (e) { return { ok: false, err: String(e && e.name ? e.name + ": " + e.message : e) }; }
  };
  const safeSync = (fn) => {
    try { return { ok: true, v: fn() }; }
    catch (e) { return { ok: false, err: String(e && e.name ? e.name + ": " + e.message : e) }; }
  };

  const out = { meta: { ua: navigator.userAgent, href: location.href, isSecureContext: window.isSecureContext, crossOriginIsolated: window.crossOriginIsolated } };

  // =========================================================================
  // 1. GLOBALS & PROTOTYPE INVENTORY
  // =========================================================================
  out.globals = {
    windowOwnCount: Object.getOwnPropertyNames(window).length,
    windowOwn: Object.getOwnPropertyNames(window).filter(k => !k.startsWith("__") && k !== "DEEP_PLATFORM_DIFF").sort(),
    navigatorProto: Object.getOwnPropertyNames(Navigator.prototype).sort(),
    navigatorOwn: Object.getOwnPropertyNames(navigator).sort(),
    documentProto: Object.getOwnPropertyNames(Document.prototype).sort(),
    screenProto: Object.getOwnPropertyNames(Screen.prototype).sort(),
    performanceProto: Object.getOwnPropertyNames(Performance.prototype).sort(),
    chromeKeys: window.chrome ? Object.getOwnPropertyNames(window.chrome).sort() : null,
    chromeApp: window.chrome && window.chrome.app ? Object.getOwnPropertyNames(window.chrome.app).sort() : null,
    chromeCsiKeys: window.chrome && typeof window.chrome.csi === "function" ? Object.keys(window.chrome.csi()).sort() : null,
    chromeLoadTimesKeys: window.chrome && typeof window.chrome.loadTimes === "function" ? Object.keys(window.chrome.loadTimes()).sort() : null,
    perfEntryTypes: typeof PerformanceObserver !== "undefined" ? [...(PerformanceObserver.supportedEntryTypes || [])].sort() : null,
    cssPropsCount: getComputedStyle(document.documentElement).length,
    cssPropsHash: fnvStr(Array.from(getComputedStyle(document.documentElement)).sort().join(",")),
    cssPropsList: Array.from(getComputedStyle(document.documentElement)).sort(),
    apis: {
      EyeDropper: typeof window.EyeDropper,
      queryLocalFonts: typeof window.queryLocalFonts,
      showOpenFilePicker: typeof window.showOpenFilePicker,
      documentPictureInPicture: typeof window.documentPictureInPicture,
      navigation: typeof window.navigation,
      cookieStore: typeof window.cookieStore,
      trustedTypes: typeof window.trustedTypes,
      launchQueue: typeof window.launchQueue,
      sharedStorage: typeof window.sharedStorage,
      browsingTopics: typeof document.browsingTopics,
      hasPrivateToken: typeof document.hasPrivateToken,
      runAdAuction: typeof navigator.runAdAuction,
      joinAdInterestGroup: typeof navigator.joinAdInterestGroup,
      usb: typeof navigator.usb,
      hid: typeof navigator.hid,
      serial: typeof navigator.serial,
      bluetooth: typeof navigator.bluetooth,
      xr: typeof navigator.xr,
      locks: typeof navigator.locks,
      ink: typeof navigator.ink,
      virtualKeyboard: typeof navigator.virtualKeyboard,
      windowControlsOverlay: typeof navigator.windowControlsOverlay,
      managed: typeof navigator.managed,
      presentation: typeof navigator.presentation,
      scheduling: typeof navigator.scheduling,
      vibrate: typeof navigator.vibrate,
      canShare: typeof navigator.canShare,
      share: typeof navigator.share,
      getBattery: typeof navigator.getBattery,
      keyboard: typeof navigator.keyboard,
      gpu: typeof navigator.gpu,
      Profiler: typeof window.Profiler,
      BarcodeDetector: typeof window.BarcodeDetector,
      FaceDetector: typeof window.FaceDetector,
      TextDetector: typeof window.TextDetector,
      SpeechRecognition: typeof window.SpeechRecognition,
      webkitSpeechRecognition: typeof window.webkitSpeechRecognition,
      Notification: typeof window.Notification,
      PaymentRequest: typeof window.PaymentRequest,
      PublicKeyCredential: typeof window.PublicKeyCredential,
      FederatedCredential: typeof window.FederatedCredential,
      IdentityCredential: typeof window.IdentityCredential,
      OTPCredential: typeof window.OTPCredential,
    },
  };

  // =========================================================================
  // 2. NAVIGATOR, PERMISSIONS, STORAGE, KEYBOARD, MEDIA DEVICES
  // =========================================================================
  const uad = navigator.userAgentData ? {
    brands: navigator.userAgentData.brands,
    mobile: navigator.userAgentData.mobile,
    platform: navigator.userAgentData.platform,
    high: await safe(() => navigator.userAgentData.getHighEntropyValues([
      "architecture", "bitness", "brands", "formFactors", "fullVersionList",
      "mobile", "model", "platform", "platformVersion", "uaFullVersion", "wow64",
    ])),
  } : null;

  const permNames = [
    "geolocation", "notifications", "push", "midi", "camera", "microphone",
    "background-fetch", "background-sync", "persistent-storage",
    "ambient-light-sensor", "accelerometer", "gyroscope", "magnetometer",
    "clipboard-read", "clipboard-write", "payment-handler", "idle-detection",
    "periodic-background-sync", "screen-wake-lock", "window-management",
    "local-fonts", "storage-access", "top-level-storage-access", "compute-pressure",
    "captured-surface-control", "keyboard-lock", "pointer-lock",
  ];
  const perms = {};
  for (const name of permNames) {
    perms[name] = await safe(async () => {
      const q = name === "push" ? { name, userVisibleOnly: true } : { name };
      const r = await navigator.permissions.query(q);
      return r.state;
    });
  }

  const kbMap = await safe(async () => {
    const m = await navigator.keyboard.getLayoutMap();
    const entries = [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    return { size: entries.length, hash: fnvStr(JSON.stringify(entries)), sample: entries.slice(0, 12) };
  });

  const mediaDevs = await safe(async () => {
    const list = await navigator.mediaDevices.enumerateDevices();
    return list.map(d => ({
      kind: d.kind,
      hasDeviceId: d.deviceId.length > 0,
      hasGroupId: d.groupId.length > 0,
      label: d.label,
    }));
  });

  const battery = await safe(async () => {
    const b = await navigator.getBattery();
    return { charging: b.charging, chargingTime: b.chargingTime, dischargingTime: b.dischargingTime, level: b.level };
  });

  const storageEst = await safe(async () => {
    const e = await navigator.storage.estimate();
    const persisted = await navigator.storage.persisted();
    return { quota: e.quota, usage: e.usage, persisted };
  });

  out.navigator = {
    userAgent: navigator.userAgent,
    appVersion: navigator.appVersion,
    platform: navigator.platform,
    vendor: navigator.vendor,
    product: navigator.product,
    productSub: navigator.productSub,
    languages: [...navigator.languages],
    language: navigator.language,
    hardwareConcurrency: navigator.hardwareConcurrency,
    deviceMemory: navigator.deviceMemory,
    maxTouchPoints: navigator.maxTouchPoints,
    webdriver: navigator.webdriver,
    pdfViewerEnabled: navigator.pdfViewerEnabled,
    cookieEnabled: navigator.cookieEnabled,
    onLine: navigator.onLine,
    doNotTrack: navigator.doNotTrack,
    globalPrivacyControl: "globalPrivacyControl" in navigator ? navigator.globalPrivacyControl : "<absent>",
    canShareText: safeSync(() => navigator.canShare({ text: "hi" })),
    canShareUrl: safeSync(() => navigator.canShare({ url: "https://example.com" })),
    plugins: [...navigator.plugins].map(p => ({ name: p.name, filename: p.filename, len: p.length })),
    mimeTypes: [...navigator.mimeTypes].map(m => ({ type: m.type, suffixes: m.suffixes })),
    connection: navigator.connection ? {
      effectiveType: navigator.connection.effectiveType,
      rtt: navigator.connection.rtt,
      downlink: navigator.connection.downlink,
      saveData: navigator.connection.saveData,
      type: navigator.connection.type ?? null,
    } : null,
    userAgentData: uad,
    permissions: perms,
    keyboardLayout: kbMap,
    mediaDevices: mediaDevs,
    battery,
    storage: storageEst,
  };

  // =========================================================================
  // 3. MATH TRANSCENDENTALS (MAIN THREAD)
  // =========================================================================
  const evalMath = () => ({
    sin1: Math.sin(1),
    sin1e20: Math.sin(1e20),
    cos1: Math.cos(1),
    cos21: Math.cos(21 * Math.LN2),
    tan1: Math.tan(1),
    tanNeg1e300: Math.tan(-1e300),
    asin05: Math.asin(0.5),
    acos0123: Math.acos(0.12312423423423424),
    atan05: Math.atan(0.5),
    atan2: Math.atan2(1, 2),
    exp1: Math.exp(1),
    expm1: Math.expm1(1),
    log2_3: Math.log2(3),
    log10_7: Math.log10(7),
    log1p: Math.log1p(1e-10),
    powPiNeg100: Math.pow(Math.PI, -100),
    sinh1: Math.sinh(1),
    cosh1: Math.cosh(1),
    tanh1: Math.tanh(1),
    asinh1: Math.asinh(1),
    acosh1e300: Math.acosh(1e300),
    atanh05: Math.atanh(0.5),
    cbrt100: Math.cbrt(100),
    hypot: Math.hypot(1, 2, 3, 4, 5),
  });
  out.mathMain = evalMath();

  // =========================================================================
  // 4. WEBGPU DEEP PROBE (MAIN THREAD)
  // =========================================================================
  async function probeWebGPU() {
    if (!navigator.gpu) return { present: false };
    const r = {
      present: true,
      preferredCanvasFormat: navigator.gpu.getPreferredCanvasFormat(),
      wgslLanguageFeatures: [...navigator.gpu.wgslLanguageFeatures].sort(),
      adapters: {},
    };
    const configs = {
      default: undefined,
      highPerf: { powerPreference: "high-performance" },
      lowPower: { powerPreference: "low-power" },
      fallback: { forceFallbackAdapter: true },
      compat: { featureLevel: "compatibility" },
    };
    let mainAdapter = null;
    for (const [name, cfg] of Object.entries(configs)) {
      const a = await safe(() => navigator.gpu.requestAdapter(cfg));
      if (!a.ok || !a.v) {
        r.adapters[name] = { present: false, err: a.ok ? null : a.err };
      } else {
        const ad = a.v;
        if (name === "default") mainAdapter = ad;
        const lim = {};
        for (const k in ad.limits) {
          if (typeof ad.limits[k] === "number") lim[k] = ad.limits[k];
        }
        r.adapters[name] = {
          present: true,
          info: {
            vendor: ad.info.vendor,
            architecture: ad.info.architecture,
            device: ad.info.device,
            description: ad.info.description,
            subgroupMinSize: ad.info.subgroupMinSize,
            subgroupMaxSize: ad.info.subgroupMaxSize,
            isFallbackAdapter: ad.info.isFallbackAdapter,
          },
          features: [...ad.features].sort(),
          limits: lim,
        };
      }
    }
    if (mainAdapter) {
      const dev = await safe(() => mainAdapter.requestDevice());
      if (dev.ok && dev.v) {
        const d = dev.v;
        // 1. Consumed adapter error message
        const consumed = await safe(() => mainAdapter.requestDevice());
        // 2. Validation error message
        d.pushErrorScope("validation");
        d.createBuffer({ size: 4, usage: 0 });
        const valErr = await d.popErrorScope();
        // 3. Invalid WGSL compile error
        const mod = d.createShaderModule({ code: "@compute @workgroup_size(1) fn main() { let x: u32 = 1.5; }" });
        const info = await mod.getCompilationInfo();
        // 4. Invalid feature TypeError
        const badFeat = await safe(() => mainAdapter.requestDevice({ requiredFeatures: ["nonexistent-xyz"] }));
        // 5. Simple compute f32 check
        const cmod = d.createShaderModule({
          code: "@group(0) @binding(0) var<storage, read_write> out: array<u32>; @compute @workgroup_size(4) fn main(@builtin(global_invocation_id) id: vec3<u32>) { out[id.x] = bitcast<u32>(sin(f32(id.x + 1u) * 0.7)); }",
        });
        const buf = d.createBuffer({ size: 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
        const readBuf = d.createBuffer({ size: 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
        const pipe = d.createComputePipeline({ layout: "auto", compute: { module: cmod, entryPoint: "main" } });
        const bg = d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: buf } }] });
        const enc = d.createCommandEncoder();
        const pass = enc.beginComputePass();
        pass.setPipeline(pipe); pass.setBindGroup(0, bg); pass.dispatchWorkgroups(1); pass.end();
        enc.copyBufferToBuffer(buf, 0, readBuf, 0, 16);
        d.queue.submit([enc.finish()]);
        await readBuf.mapAsync(GPUMapMode.READ);
        const computeOut = Array.from(new Uint32Array(readBuf.getMappedRange().slice(0)));
        readBuf.unmap();
        d.destroy();
        r.deviceErrors = {
          consumed: consumed.ok ? "UNEXPECTED_OK" : consumed.err,
          validation: valErr ? { name: valErr.constructor.name, msg: valErr.message } : null,
          wgslCompile: info.messages.map(m => ({ type: m.type, line: m.lineNum, msg: m.message })),
          badFeature: badFeat.ok ? "UNEXPECTED_OK" : badFeat.err,
        };
        r.computeF32 = computeOut;
      }
    }
    return r;
  }
  out.webgpuMain = await probeWebGPU();

  // =========================================================================
  // 5. WEBGL1 + WEBGL2 DEEP PROBE (MAIN THREAD)
  // =========================================================================
  function probeWebGL(kind) {
    const c = document.createElement("canvas");
    c.width = 64; c.height = 64;
    const gl = c.getContext(kind);
    if (!gl) return { present: false };
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const dbgSh = gl.getExtension("WEBGL_debug_shaders");
    const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    const params = [
      "VERSION", "SHADING_LANGUAGE_VERSION", "VENDOR", "RENDERER",
      "MAX_TEXTURE_SIZE", "MAX_CUBE_MAP_TEXTURE_SIZE", "MAX_RENDERBUFFER_SIZE",
      "MAX_VIEWPORT_DIMS", "ALIASED_LINE_WIDTH_RANGE", "ALIASED_POINT_SIZE_RANGE",
      "MAX_VERTEX_ATTRIBS", "MAX_VERTEX_UNIFORM_VECTORS", "MAX_VARYING_VECTORS",
      "MAX_FRAGMENT_UNIFORM_VECTORS", "MAX_COMBINED_TEXTURE_IMAGE_UNITS",
      "MAX_VERTEX_TEXTURE_IMAGE_UNITS", "MAX_TEXTURE_IMAGE_UNITS",
      "RED_BITS", "GREEN_BITS", "BLUE_BITS", "ALPHA_BITS", "DEPTH_BITS", "STENCIL_BITS",
      "SUBPIXEL_BITS", "SAMPLES", "SAMPLE_BUFFERS",
    ];
    if (kind === "webgl2") {
      params.push(
        "MAX_SAMPLES", "MAX_3D_TEXTURE_SIZE", "MAX_ARRAY_TEXTURE_LAYERS",
        "MAX_COLOR_ATTACHMENTS", "MAX_DRAW_BUFFERS", "MAX_UNIFORM_BUFFER_BINDINGS",
        "MAX_UNIFORM_BLOCK_SIZE", "MAX_COMBINED_UNIFORM_BLOCKS",
        "MAX_VERTEX_UNIFORM_BLOCKS", "MAX_FRAGMENT_UNIFORM_BLOCKS",
        "MAX_VERTEX_OUTPUT_COMPONENTS", "MAX_FRAGMENT_INPUT_COMPONENTS",
        "MAX_TRANSFORM_FEEDBACK_INTERLEAVED_COMPONENTS", "MAX_VARYING_COMPONENTS",
        "UNIFORM_BUFFER_OFFSET_ALIGNMENT"
      );
    }
    const pvals = {};
    for (const p of params) {
      if (p in gl) {
        const v = gl.getParameter(gl[p]);
        pvals[p] = (ArrayBuffer.isView(v) || Array.isArray(v)) ? Array.from(v) : v;
      }
    }
    if (dbg) {
      pvals.UNMASKED_VENDOR = gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL);
      pvals.UNMASKED_RENDERER = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL);
    }
    if (aniso) {
      pvals.MAX_TEXTURE_MAX_ANISOTROPY = gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
    }
    const prec = {};
    for (const sh of ["VERTEX_SHADER", "FRAGMENT_SHADER"]) {
      for (const ty of ["LOW_FLOAT", "MEDIUM_FLOAT", "HIGH_FLOAT", "LOW_INT", "MEDIUM_INT", "HIGH_INT"]) {
        const f = gl.getShaderPrecisionFormat(gl[sh], gl[ty]);
        prec[sh[0] + "_" + ty] = f ? [f.rangeMin, f.rangeMax, f.precision] : null;
      }
    }
    let translatedFs = null;
    if (dbgSh) {
      const fs = gl.createShader(gl.FRAGMENT_SHADER);
      gl.shaderSource(fs, kind === "webgl2"
        ? "#version 300 es\nprecision highp float; out vec4 o; void main(){ o = vec4(0.2,0.4,0.6,1.0); }"
        : "precision highp float; void main(){ gl_FragColor = vec4(0.2,0.4,0.6,1.0); }");
      gl.compileShader(fs);
      const src = dbgSh.getTranslatedShaderSource(fs) || "";
      translatedFs = { len: src.length, isHlsl: src.includes("HLSL") || src.includes("SV_Target") || src.includes("float4"), head: src.slice(0, 180) };
    }
    return {
      present: true,
      contextAttributes: gl.getContextAttributes(),
      extensions: [...(gl.getSupportedExtensions() || [])].sort(),
      params: pvals,
      precision: prec,
      translatedFs,
    };
  }
  out.webgl1 = probeWebGL("webgl");
  out.webgl2 = probeWebGL("webgl2");

  // =========================================================================
  // 6. CANVAS 2D (TEXT METRICS, PNG CHUNKS, IMAGE DECODE, RENDER-SKIP CHECKS)
  // =========================================================================
  function parsePngChunks(dataUrl) {
    const b64 = dataUrl.split(",")[1] || "";
    const raw = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const chunks = [];
    let off = 8;
    while (off + 8 <= raw.length) {
      const len = (raw[off] << 24 | raw[off+1] << 16 | raw[off+2] << 8 | raw[off+3]) >>> 0;
      const type = String.fromCharCode(raw[off+4], raw[off+5], raw[off+6], raw[off+7]);
      chunks.push({ type, len });
      off += 12 + len;
    }
    return { byteLen: raw.length, chunks };
  }

  const c2d = document.createElement("canvas");
  c2d.width = 240; c2d.height = 60;
  const ctx = c2d.getContext("2d");
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#f60"; ctx.fillRect(10, 1, 62, 20);
  ctx.fillStyle = "#069"; ctx.font = "14px 'Segoe UI'";
  ctx.fillText("Cwm fjordbank gly \u{1F603}", 2, 20);
  ctx.fillStyle = "rgba(102, 204, 0, 0.7)"; ctx.font = "18px Arial";
  ctx.fillText("Hello 0123456789", 4, 48);
  const c2dUrl = c2d.toDataURL();
  const c2dPx = ctx.getImageData(0, 0, 240, 60).data;

  const tmFonts = [
    "16px Arial", "16px 'Segoe UI'", "16px 'Times New Roman'", "16px Consolas",
    "16px Cambria", "16px 'Segoe UI Emoji'", "16px system-ui", "16px sans-serif",
    "16px serif", "16px monospace", "16px ui-sans-serif", "16px ui-serif",
    "16px ui-monospace", "16px ui-rounded", "12px Cambria", "72px 'Segoe UI'",
  ];
  const textMetrics = {};
  for (const f of tmFonts) {
    ctx.font = f;
    const m = ctx.measureText("Hg\u0416\u4E2D\u{1F603}fi 0123");
    textMetrics[f] = {
      fontParsed: ctx.font,
      w: +m.width.toFixed(4),
      abL: +m.actualBoundingBoxLeft.toFixed(4),
      abR: +m.actualBoundingBoxRight.toFixed(4),
      abA: +m.actualBoundingBoxAscent.toFixed(4),
      abD: +m.actualBoundingBoxDescent.toFixed(4),
      fbA: +m.fontBoundingBoxAscent.toFixed(4),
      fbD: +m.fontBoundingBoxDescent.toFixed(4),
      emA: m.emHeightAscent !== undefined ? +m.emHeightAscent.toFixed(4) : null,
      emD: m.emHeightDescent !== undefined ? +m.emHeightDescent.toFixed(4) : null,
    };
  }

  // Test Image decode + drawImage (checks SATURN_PICTURE_SKIP / BG_IMAGE_SKIP)
  const imgTest = await safe(async () => {
    const srcC = document.createElement("canvas");
    srcC.width = 16; srcC.height = 16;
    const sctx = srcC.getContext("2d");
    sctx.fillStyle = "rgb(12, 34, 56)";
    sctx.fillRect(0, 0, 16, 16);
    const pngUrl = srcC.toDataURL("image/png");
    const img = new Image();
    img.src = pngUrl;
    await img.decode();
    const dstC = document.createElement("canvas");
    dstC.width = 16; dstC.height = 16;
    const dctx = dstC.getContext("2d");
    dctx.drawImage(img, 0, 0);
    const px = Array.from(dctx.getImageData(4, 4, 1, 1).data);
    return { complete: img.complete, naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight, px };
  });

  // Test CSS Animation + requestAnimationFrame (checks SATURN_CSS_ANIM_SKIP!)
  const cssAnimTest = await safe(async () => {
    const st = document.createElement("style");
    st.textContent = "@keyframes saturnTestAnim { from { opacity: 0.1; transform: translateX(0px); } to { opacity: 0.9; transform: translateX(100px); } }";
    document.head.appendChild(st);
    const el = document.createElement("div");
    el.style.cssText = "width:20px;height:20px;animation:saturnTestAnim 200ms linear forwards;";
    let started = false, ended = false;
    el.addEventListener("animationstart", () => { started = true; });
    el.addEventListener("animationend", () => { ended = true; });
    document.body.appendChild(el);
    const animCount0 = el.getAnimations().length;
    const rafDeltas = [];
    let lastT = null;
    await new Promise(resolve => {
      let n = 0;
      function tick(t) {
        if (lastT !== null) rafDeltas.push(+(t - lastT).toFixed(2));
        lastT = t;
        if (++n < 10) requestAnimationFrame(tick);
        else resolve();
      }
      requestAnimationFrame(tick);
    });
    const midTransform = getComputedStyle(el).transform;
    const midOpacity = getComputedStyle(el).opacity;
    await new Promise(r => setTimeout(r, 260));
    const endTransform = getComputedStyle(el).transform;
    const endOpacity = getComputedStyle(el).opacity;
    el.remove(); st.remove();
    return { animCount0, started, ended, midTransform, midOpacity, endTransform, endOpacity, rafCount: rafDeltas.length, rafMedian: rafDeltas.sort((a,b)=>a-b)[Math.floor(rafDeltas.length/2)] };
  });

  out.canvas2d = {
    contextAttributes: ctx.getContextAttributes(),
    pxHash: fnv1a(c2dPx),
    pngInfo: parsePngChunks(c2dUrl),
    textMetrics,
    imgDecodeDraw: imgTest,
    cssAnimAndRaf: cssAnimTest,
  };

  // =========================================================================
  // 7. SPEECH, AUDIO, WEBRTC, WEBCODECS, EME
  // =========================================================================
  const voices = await safe(async () => {
    let vs = speechSynthesis.getVoices();
    if (!vs.length) {
      await new Promise(res => {
        const t = setTimeout(res, 2500);
        speechSynthesis.onvoiceschanged = () => {
          const cur = speechSynthesis.getVoices();
          if (cur.some(v => v.localService)) { clearTimeout(t); res(); }
        };
      });
      vs = speechSynthesis.getVoices();
    } else if (!vs.some(v => v.localService)) {
      await new Promise(res => setTimeout(res, 1500));
      vs = speechSynthesis.getVoices();
    }
    return {
      total: vs.length,
      localCount: vs.filter(v => v.localService).length,
      remoteCount: vs.filter(v => !v.localService).length,
      defaultVoice: vs.find(v => v.default)?.name || null,
      localNames: vs.filter(v => v.localService).map(v => v.name + " (" + v.lang + ")").sort(),
    };
  });

  const audioCtxInfo = await safe(async () => {
    const ac = new AudioContext();
    const info = {
      sampleRate: ac.sampleRate,
      baseLatency: ac.baseLatency,
      outputLatency: ac.outputLatency,
      maxChannelCount: ac.destination.maxChannelCount,
      channelCount: ac.destination.channelCount,
      state: ac.state,
    };
    await ac.close();
    return info;
  });

  const rtcCaps = safeSync(() => ({
    videoCodecs: (RTCRtpSender.getCapabilities("video")?.codecs || []).map(c => c.mimeType + "|" + (c.sdpFmtpLine || "")).sort(),
    audioCodecs: (RTCRtpSender.getCapabilities("audio")?.codecs || []).map(c => c.mimeType + "/" + c.clockRate + "/" + (c.channels || "")).sort(),
  }));

  const webCodecs = await safe(async () => {
    const res = {};
    const vCodecs = ["avc1.42001E", "avc1.640028", "hvc1.1.6.L93.B0", "vp8", "vp09.00.10.08", "av01.0.04M.08"];
    for (const c of vCodecs) {
      const dec = await safe(() => VideoDecoder.isConfigSupported({ codec: c, codedWidth: 640, codedHeight: 360 }));
      const enc = await safe(() => VideoEncoder.isConfigSupported({ codec: c, width: 640, height: 360, bitrate: 500000, framerate: 30 }));
      res["V_" + c] = { dec: dec.ok ? dec.v.supported : dec.err, enc: enc.ok ? enc.v.supported : enc.err };
    }
    const aCodecs = ["mp4a.40.2", "opus", "flac", "mp3", "vorbis"];
    for (const c of aCodecs) {
      const dec = await safe(() => AudioDecoder.isConfigSupported({ codec: c, sampleRate: 48000, numberOfChannels: 2 }));
      const enc = await safe(() => AudioEncoder.isConfigSupported({ codec: c, sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 }));
      res["A_" + c] = { dec: dec.ok ? dec.v.supported : dec.err, enc: enc.ok ? enc.v.supported : enc.err };
    }
    return res;
  });

  const eme = {};
  for (const ks of ["com.widevine.alpha", "com.microsoft.playready.recommendation", "org.w3.clearkey"]) {
    eme[ks] = await safe(async () => {
      const acc = await navigator.requestMediaKeySystemAccess(ks, [{
        initDataTypes: ["cenc"],
        videoCapabilities: [{ contentType: 'video/mp4; codecs="avc1.42E01E"' }],
      }]);
      return { keySystem: acc.keySystem, cfg: acc.getConfiguration().videoCapabilities };
    });
  }

  out.mediaAndSpeech = { voices, audioCtxInfo, rtcCaps, webCodecs, eme };

  // =========================================================================
  // 8. SCREEN, WINDOW CHROME, VISUAL VIEWPORT, PERFORMANCE, INTL
  // =========================================================================
  const perfDeltas = [];
  let prev = performance.now();
  for (let i = 0; i < 4000; i++) {
    const cur = performance.now();
    if (cur > prev) { perfDeltas.push(cur - prev); prev = cur; }
  }
  perfDeltas.sort((a, b) => a - b);

  out.windowAndPerf = {
    screen: {
      width: screen.width, height: screen.height,
      availWidth: screen.availWidth, availHeight: screen.availHeight,
      availLeft: screen.availLeft, availTop: screen.availTop,
      colorDepth: screen.colorDepth, pixelDepth: screen.pixelDepth,
      isExtended: screen.isExtended,
      orientation: screen.orientation ? { type: screen.orientation.type, angle: screen.orientation.angle } : null,
    },
    window: {
      outerWidth: window.outerWidth, outerHeight: window.outerHeight,
      innerWidth: window.innerWidth, innerHeight: window.innerHeight,
      chromeW: window.outerWidth - window.innerWidth,
      chromeH: window.outerHeight - window.innerHeight,
      screenX: window.screenX, screenY: window.screenY,
      devicePixelRatio: window.devicePixelRatio,
      visualViewport: window.visualViewport ? {
        width: visualViewport.width, height: visualViewport.height, scale: visualViewport.scale,
      } : null,
    },
    perf: {
      minDeltaMs: perfDeltas.length ? +perfDeltas[0].toFixed(4) : null,
      p50DeltaMs: perfDeltas.length ? +perfDeltas[Math.floor(perfDeltas.length / 2)].toFixed(4) : null,
      jsHeapSizeLimit: performance.memory ? performance.memory.jsHeapSizeLimit : null,
      profilerMinInterval: safeSync(() => typeof window.Profiler === "function" ? new Profiler({ sampleInterval: 1, maxBufferSize: 10 }).sampleInterval : null),
    },
    intl: {
      dtfResolved: Intl.DateTimeFormat().resolvedOptions(),
      nfResolved: Intl.NumberFormat().resolvedOptions(),
      tzOffset: new Date(2026, 0, 15).getTimezoneOffset(),
      tzOffsetJul: new Date(2026, 6, 15).getTimezoneOffset(),
      dateStrJan: new Date(Date.UTC(2026, 0, 15, 12, 0, 0)).toLocaleString("en-US", { timeZoneName: "long" }),
      dateStrShort: new Date(Date.UTC(2026, 0, 15, 12, 0, 0)).toLocaleString("en-US", { timeZoneName: "short" }),
      supportedCounts: Object.fromEntries(
        ["calendar", "collation", "currency", "numberingSystem", "timeZone", "unit"].map(k => {
          const vals = Intl.supportedValuesOf(k);
          return [k, { count: vals.length, hash: fnvStr(vals.join(",")) }];
        })
      ),
    },
  };

  // =========================================================================
  // 9. FONTS (PER-SCRIPT, LEGACY, @-PREFIX, SVG) & FORM CONTROLS
  // =========================================================================
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-9999px;top:0;visibility:hidden;font-size:16px;";
  document.body.appendChild(host);
  const measureSpan = (font, lang, text) => {
    const sp = document.createElement("span");
    if (lang) sp.lang = lang;
    sp.style.fontFamily = font;
    sp.style.whiteSpace = "nowrap";
    sp.textContent = text;
    host.appendChild(sp);
    const r = sp.getBoundingClientRect();
    sp.remove();
    return [+r.width.toFixed(3), +r.height.toFixed(3)];
  };
  const perScript = {};
  const scriptSamples = [
    ["en", "Hello World 1234567890"],
    ["uk", "\u041f\u0440\u0438\u0432\u0456\u0442 \u0421\u0432\u0456\u0442 12345"],
    ["ru", "\u041f\u0440\u0438\u0432\u0435\u0442 \u041c\u0438\u0440 12345"],
    ["ar", "\u0645\u0631\u062d\u0628\u0627 \u0628\u0627\u0644\u0639\u0627\u0644\u0645 12345"],
    ["zh-CN", "\u4f60\u597d\u4e16\u754c 12345"],
    ["ja", "\u3053\u3093\u306b\u3061\u306f\u4e16\u754c 12345"],
    ["ko", "\uc548\ub155\ud558\uc138\uc694 12345"],
  ];
  for (const [lang, txt] of scriptSamples) {
    perScript[lang] = {};
    for (const fam of ["serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui"]) {
      perScript[lang][fam] = measureSpan(fam, lang, txt);
    }
  }
  const specialFonts = {
    msSansSerif: measureSpan("'MS Sans Serif', monospace", "en", "mmmmmmmmmmlli"),
    msSerif: measureSpan("'MS Serif', monospace", "en", "mmmmmmmmmmlli"),
    atMsGothic: measureSpan("'@MS Gothic', serif", "ja", "\u65e5\u672c\u8a9e\u30c6\u30b9\u30c8"),
    msGothic: measureSpan("'MS Gothic', serif", "ja", "\u65e5\u672c\u8a9e\u30c6\u30b9\u30c8"),
  };
  const formSizes = {};
  for (const [label, html] of [
    ["text", "<input type='text'>"],
    ["datetime-local", "<input type='datetime-local'>"],
    ["date", "<input type='date'>"],
    ["time", "<input type='time'>"],
    ["select", "<select><option>One</option></select>"],
    ["textarea", "<textarea></textarea>"],
    ["button", "<button>Submit</button>"],
    ["range", "<input type='range'>"],
    ["color", "<input type='color'>"],
    ["meter", "<meter value='0.5'></meter>"],
    ["progress", "<progress value='0.5'></progress>"],
  ]) {
    const w = document.createElement("div");
    w.innerHTML = html;
    host.appendChild(w);
    const r = w.firstElementChild.getBoundingClientRect();
    formSizes[label] = [+r.width.toFixed(3), +r.height.toFixed(3)];
    w.remove();
  }
  // Scrollbar width
  const sb = document.createElement("div");
  sb.style.cssText = "width:100px;height:100px;overflow:scroll;";
  host.appendChild(sb);
  const scrollbar = [sb.offsetWidth - sb.clientWidth, sb.offsetHeight - sb.clientHeight];
  sb.remove();
  // SVG text bbox
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const stxt = document.createElementNS("http://www.w3.org/2000/svg", "text");
  stxt.setAttribute("font-family", "Segoe UI"); stxt.setAttribute("font-size", "24");
  stxt.textContent = "Saturn SVG 12345";
  svg.appendChild(stxt); host.appendChild(svg);
  const svgBox = stxt.getBBox();
  const svgMetrics = { len: +stxt.getComputedTextLength().toFixed(4), w: +svgBox.width.toFixed(4), h: +svgBox.height.toFixed(4) };
  host.remove();
  out.layoutAndFonts = { perScript, specialFonts, formSizes, scrollbar, svgMetrics };

  // =========================================================================
  // 10. PROTOTYPE & FUNCTION.TOSTRING INTEGRITY
  // =========================================================================
  const fnCheck = (obj, prop) => safeSync(() => {
    const d = Object.getOwnPropertyDescriptor(obj, prop);
    if (!d) return "NO_DESC";
    return {
      hasGet: !!d.get, hasVal: "value" in d, enum: d.enumerable, conf: d.configurable,
      str: d.get ? Function.prototype.toString.call(d.get) : (typeof d.value === "function" ? Function.prototype.toString.call(d.value) : typeof d.value),
    };
  });
  out.integrity = {
    navWebdriver: fnCheck(Navigator.prototype, "webdriver"),
    navPlatform: fnCheck(Navigator.prototype, "platform"),
    navHardwareConcurrency: fnCheck(Navigator.prototype, "hardwareConcurrency"),
    navDeviceMemory: fnCheck(Navigator.prototype, "deviceMemory"),
    navLanguages: fnCheck(Navigator.prototype, "languages"),
    navUserAgent: fnCheck(Navigator.prototype, "userAgent"),
    navPlugins: fnCheck(Navigator.prototype, "plugins"),
    navOwnKeys: Object.getOwnPropertyNames(navigator),
    screenWidth: fnCheck(Screen.prototype, "width"),
    screenOwnKeys: Object.getOwnPropertyNames(screen),
    glGetParameter: fnCheck(WebGLRenderingContext.prototype, "getParameter"),
    gl2GetParameter: fnCheck(WebGL2RenderingContext.prototype, "getParameter"),
    canvasToDataURL: fnCheck(HTMLCanvasElement.prototype, "toDataURL"),
    ctxMeasureText: fnCheck(CanvasRenderingContext2D.prototype, "measureText"),
    gpuVendor: typeof GPUAdapterInfo !== "undefined" ? fnCheck(GPUAdapterInfo.prototype, "vendor") : "NO_GPU",
    perfNow: fnCheck(Performance.prototype, "now"),
  };

  // =========================================================================
  // 11. REALMS: DEDICATED WORKER, SHARED WORKER, SRCDOC & CROSS-ORIGIN IFRAME
  // =========================================================================
  out.worker = await safe(() => new Promise((resolve, reject) => {
    const w = new Worker("/worker.js");
    const t = setTimeout(() => { w.terminate(); reject(new Error("worker timeout")); }, 10000);
    w.onmessage = (e) => { clearTimeout(t); w.terminate(); resolve(e.data); };
    w.onerror = (e) => { clearTimeout(t); w.terminate(); reject(new Error(e.message || "worker err")); };
  }));

  out.sharedWorker = await safe(() => new Promise((resolve, reject) => {
    const sw = new SharedWorker("/shared-worker.js");
    const t = setTimeout(() => reject(new Error("sharedworker timeout")), 8000);
    sw.port.onmessage = (e) => { clearTimeout(t); resolve(e.data); };
    sw.onerror = (e) => { clearTimeout(t); reject(new Error(e.message || "sharedworker err")); };
    sw.port.start();
    sw.port.postMessage("go");
  }));

  out.srcdocIframe = await safe(async () => {
    const fr = document.createElement("iframe");
    fr.srcdoc = "<!doctype html><script>window.__r = { ua: navigator.userAgent, platform: navigator.platform, hc: navigator.hardwareConcurrency, dm: navigator.deviceMemory, langs: [...navigator.languages], webdriver: navigator.webdriver, gpu: !!navigator.gpu };</script>";
    document.body.appendChild(fr);
    await new Promise(r => { fr.onload = r; });
    const v = fr.contentWindow.__r;
    fr.remove();
    return v;
  });

  if (opts.crossOriginUrl) {
    out.crossOriginIframe = await safe(() => new Promise((resolve, reject) => {
      const fr = document.createElement("iframe");
      const t = setTimeout(() => { fr.remove(); reject(new Error("cross iframe timeout")); }, 8000);
      const onMsg = (e) => {
        if (e.data && e.data.__crossProbe) {
          clearTimeout(t); window.removeEventListener("message", onMsg); fr.remove(); resolve(e.data.payload);
        }
      };
      window.addEventListener("message", onMsg);
      fr.src = opts.crossOriginUrl;
      document.body.appendChild(fr);
    }));
  }

  // =========================================================================
  // 12. HTTP HEADERS (FETCH + NAVIGATION IFRAME)
  // =========================================================================
  out.httpHeaders = {
    fetch: await safe(async () => (await fetch("/echo-headers")).json()),
    nav: await safe(() => new Promise((resolve, reject) => {
      const fr = document.createElement("iframe");
      const t = setTimeout(() => { fr.remove(); reject(new Error("nav header timeout")); }, 6000);
      fr.onload = () => {
        clearTimeout(t);
        try { resolve(JSON.parse(fr.contentDocument.body.textContent)); }
        catch (e) { reject(e); }
        finally { fr.remove(); }
      };
      fr.src = "/echo-headers";
      document.body.appendChild(fr);
    })),
  };

  return out;
}`;
