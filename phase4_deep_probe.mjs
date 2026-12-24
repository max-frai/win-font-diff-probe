export const PHASE4_DEEP_PROBE = async function () {
  const out = {};

  // 1. DataTransfer & Selection line endings (data_transfer.cc:702, line_ending.cc:133, web_local_frame_impl.cc:1624)
  try {
    const dt = new DataTransfer();
    dt.setData("text/plain", "line1\nline2\nline3");
    const dtPlain = dt.getData("text/plain");
    dt.setData("text/html", "<p>line1\nline2</p>");
    const dtHtml = dt.getData("text/html");
    dt.setData("text/uri-list", "https://a.example/\nhttps://b.example/");
    const dtUri = dt.getData("text/uri-list");

    const dt2 = new DataTransfer();
    dt2.items.add("alpha\nbeta", "text/plain");
    const dtItemPlain = await new Promise((res) => dt2.items[0].getAsString(res));

    const host = document.createElement("div");
    host.style.cssText = "position:fixed;left:0;top:0;opacity:0.01;";
    host.innerHTML = '<div id="s4-p"><p>first</p><p>second</p></div><pre id="s4-pre">row1\nrow2</pre><textarea id="s4-ta">ta1\nta2</textarea>';
    document.body.appendChild(host);

    const sel = window.getSelection();
    const r1 = document.createRange();
    r1.selectNodeContents(document.getElementById("s4-p"));
    sel.removeAllRanges();
    sel.addRange(r1);
    const selP = sel.toString();

    const r2 = document.createRange();
    r2.selectNodeContents(document.getElementById("s4-pre"));
    sel.removeAllRanges();
    sel.addRange(r2);
    const selPre = sel.toString();
    sel.removeAllRanges();

    const taVal = document.getElementById("s4-ta").value;
    host.remove();

    out.lineEndings = {
      dtPlain: JSON.stringify(dtPlain),
      dtPlainHasCR: dtPlain.includes("\r"),
      dtHtml: JSON.stringify(dtHtml),
      dtUri: JSON.stringify(dtUri),
      dtItemPlain: JSON.stringify(dtItemPlain),
      selP: JSON.stringify(selP),
      selPre: JSON.stringify(selPre),
      taVal: JSON.stringify(taVal),
    };
  } catch (e) {
    out.lineEndings = { err: String(e) };
  }

  // 2. Legacy & vertical font aliases + HanKerning + SimpleFontData max_char_width (<input size=20>, <textarea cols=20>)
  try {
    const c = document.createElement("canvas");
    c.width = 600;
    c.height = 100;
    const ctx = c.getContext("2d");
    const r4 = (x) => Math.round(x * 10000) / 10000;
    const families = [
      "MS Sans Serif",
      "MS Serif",
      "Courier",
      "Times",
      "Helvetica",
      "Geneva",
      "Monaco",
      "New York",
      "Palatino",
      "@Yu Gothic",
      "@SimSun",
      "@Malgun Gothic",
      "Yu Gothic",
      "Yu Mincho",
      "MS Mincho",
      "MS Gothic",
      "MS PGothic",
      "SimSun",
      "KaiTi",
      "Microsoft YaHei",
      "Microsoft JhengHei",
      "Malgun Gothic",
      "Segoe UI Emoji",
      "Segoe UI Symbol",
    ];
    const aliasMetrics = {};
    for (const fam of families) {
      ctx.font = `16px "${fam}"`;
      const s = fam === "Segoe UI Emoji" ? "😀😃😄😁😆😅😂🤣" : "HmW0123456789!@# 日本語 한글 中文";
      const m = ctx.measureText(s);
      aliasMetrics[fam] = {
        w: r4(m.width),
        abL: r4(m.actualBoundingBoxLeft),
        abR: r4(m.actualBoundingBoxRight),
        abA: r4(m.actualBoundingBoxAscent),
        abD: r4(m.actualBoundingBoxDescent),
        fbA: r4(m.fontBoundingBoxAscent),
        fbD: r4(m.fontBoundingBoxDescent),
      };
    }

    // DOM form sizing (<input size=20>, <textarea cols=20 rows=4>) & HanKerning & perScript CJK
    const box = document.createElement("div");
    box.style.cssText = "position:fixed;left:-9999px;top:0;";
    box.innerHTML = `
      <input id="f-in-default" type="text" size="20">
      <input id="f-in-arial" type="text" size="20" style="font-family:Arial;font-size:16px">
      <input id="f-in-times" type="text" size="20" style="font-family:'Times New Roman';font-size:16px">
      <textarea id="f-ta-default" cols="20" rows="4"></textarea>
      <textarea id="f-ta-mono" cols="20" rows="4" style="font-family:monospace;font-size:16px"></textarea>
      <span id="hk-yugoth" lang="ja" style="font-family:'Yu Gothic';font-size:24px">「日本語」（テスト）、。『括弧』</span>
      <span id="hk-msgoth" lang="ja" style="font-family:'MS Gothic';font-size:24px">「日本語」（テスト）、。『括弧』</span>
    `;
    document.body.appendChild(box);
    const sz = (id) => {
      const r = document.getElementById(id).getBoundingClientRect();
      return [r4(r.width), r4(r.height)];
    };
    const domTextSizing = {
      inputDefault: sz("f-in-default"),
      inputArial: sz("f-in-arial"),
      inputTimes: sz("f-in-times"),
      textareaDefault: sz("f-ta-default"),
      textareaMono: sz("f-ta-mono"),
      hanKerningYuGoth: sz("hk-yugoth"),
      hanKerningMsGoth: sz("hk-msgoth"),
    };

    // Per-script CJK verification (ja, ko, zh-CN, zh-TW)
    const perScript = {};
    const samples = {
      ja: "日本語のテキスト表示テスト",
      ko: "한국어 텍스트 표시 테스트",
      "zh-CN": "简体中文文本显示测试",
      "zh-TW": "繁體中文文字顯示測試",
      ar: "اختبار عرض النص العربي",
    };
    for (const [lang, txt] of Object.entries(samples)) {
      perScript[lang] = {};
      for (const gen of ["serif", "sans-serif", "monospace", "cursive", "fantasy"]) {
        const sp = document.createElement("span");
        sp.lang = lang;
        sp.style.cssText = `font-family:${gen};font-size:24px;white-space:nowrap;`;
        sp.textContent = txt;
        box.appendChild(sp);
        const r = sp.getBoundingClientRect();
        perScript[lang][gen] = [r4(r.width), r4(r.height)];
      }
    }

    // Native form controls computed styles
    const nativeStyles = {};
    const ctrls = [
      ["button", "<button>Click</button>"],
      ["text", '<input type="text" value="abc">'],
      ["search", '<input type="search" value="abc">'],
      ["date", '<input type="date" value="2026-12-24">'],
      ["datetimeLocal", '<input type="datetime-local" value="2026-12-24T12:30">'],
      ["select", "<select><option>One</option></select>"],
      ["checkbox", '<input type="checkbox">'],
      ["range", '<input type="range">'],
      ["meter", '<meter value="0.5"></meter>'],
      ["progress", '<progress value="0.5"></progress>'],
    ];
    for (const [name, html] of ctrls) {
      const wrap = document.createElement("div");
      wrap.innerHTML = html;
      const el = wrap.firstElementChild;
      box.appendChild(el);
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      nativeStyles[name] = {
        w: r4(r.width),
        h: r4(r.height),
        font: `${cs.fontSize} ${cs.fontFamily}`,
        color: cs.color,
        bg: cs.backgroundColor,
        border: cs.borderTopColor,
      };
    }
    box.remove();

    out.fonts = { aliasMetrics, domTextSizing, perScript, nativeStyles };
  } catch (e) {
    out.fonts = { err: String(e) };
  }

  // 3. AudioContext latencies (interactive / balanced / playback) + AnalyserNode
  try {
    const audioLat = {};
    for (const hint of ["interactive", "balanced", "playback"]) {
      const ac = new AudioContext({ latencyHint: hint });
      audioLat[hint] = {
        sampleRate: ac.sampleRate,
        baseLatency: ac.baseLatency,
        outputLatency: ac.outputLatency,
        maxChannelCount: ac.destination.maxChannelCount,
        channelCount: ac.destination.channelCount,
      };
      await ac.close();
    }
    const oac = new OfflineAudioContext(1, 4410, 44100);
    const osc = oac.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = 1000;
    const comp = oac.createDynamicsCompressor();
    osc.connect(comp);
    comp.connect(oac.destination);
    osc.start(0);
    const buf = await oac.startRendering();
    const ch = buf.getChannelData(0);
    let sum = 0;
    for (let i = 1000; i < 2000; i++) sum += Math.abs(ch[i]);
    out.audio = { latencies: audioLat, offlineSum: Math.round(sum * 1e6) / 1e6 };
  } catch (e) {
    out.audio = { err: String(e) };
  }

  // 4. MediaCapabilities.encodingInfo + MediaRecorder + WebCodecs Audio/VideoEncoder
  try {
    const encTests = [
      ["h264", { type: "record", video: { contentType: 'video/mp4; codecs="avc1.42E01E"', width: 1280, height: 720, bitrate: 2000000, framerate: 30 } }],
      ["hevc", { type: "record", video: { contentType: 'video/mp4; codecs="hev1.1.6.L93.B0"', width: 1280, height: 720, bitrate: 2000000, framerate: 30 } }],
      ["vp8", { type: "record", video: { contentType: 'video/webm; codecs="vp8"', width: 1280, height: 720, bitrate: 2000000, framerate: 30 } }],
      ["vp9", { type: "record", video: { contentType: 'video/webm; codecs="vp09.00.10.08"', width: 1280, height: 720, bitrate: 2000000, framerate: 30 } }],
      ["av1", { type: "record", video: { contentType: 'video/webm; codecs="av01.0.04M.08"', width: 1280, height: 720, bitrate: 2000000, framerate: 30 } }],
      ["aac", { type: "record", audio: { contentType: 'audio/mp4; codecs="mp4a.40.2"', channels: 2, bitrate: 128000, samplerate: 48000 } }],
      ["opus", { type: "record", audio: { contentType: 'audio/webm; codecs="opus"', channels: 2, bitrate: 128000, samplerate: 48000 } }],
    ];
    const encodingInfo = {};
    for (const [k, cfg] of encTests) {
      try {
        const r = await navigator.mediaCapabilities.encodingInfo(cfg);
        encodingInfo[k] = { s: r.supported, sm: r.smooth, pe: r.powerEfficient };
      } catch (e) {
        encodingInfo[k] = { err: String(e) };
      }
    }

    const mrTypes = [
      "video/webm",
      "video/webm;codecs=vp8",
      "video/webm;codecs=vp9",
      "video/webm;codecs=av1",
      "video/webm;codecs=h264",
      "video/mp4",
      "video/mp4;codecs=avc1",
      "video/mp4;codecs=avc1,mp4a.40.2",
      "video/mp4;codecs=hvc1",
      "video/mp4;codecs=av01",
      "audio/webm",
      "audio/webm;codecs=opus",
      "audio/mp4",
      "audio/mp4;codecs=mp4a.40.2",
      "audio/mp4;codecs=opus",
    ];
    const mediaRecorder = {};
    for (const t of mrTypes) mediaRecorder[t] = MediaRecorder.isTypeSupported(t);

    const audioEnc = {};
    for (const [k, cfg] of [
      ["aac_2_48k", { codec: "mp4a.40.2", sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 }],
      ["aac_6_48k", { codec: "mp4a.40.2", sampleRate: 48000, numberOfChannels: 6, bitrate: 256000 }],
      ["aac_1_44k", { codec: "mp4a.40.2", sampleRate: 44100, numberOfChannels: 1, bitrate: 96000 }],
      ["aac_2_22k", { codec: "mp4a.40.2", sampleRate: 22050, numberOfChannels: 2, bitrate: 64000 }],
      ["opus_2_48k", { codec: "opus", sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 }],
      ["flac_2_48k", { codec: "flac", sampleRate: 48000, numberOfChannels: 2 }],
    ]) {
      try {
        audioEnc[k] = (await AudioEncoder.isConfigSupported(cfg)).supported;
      } catch (e) {
        audioEnc[k] = String(e);
      }
    }

    const videoEnc = {};
    for (const [k, cfg] of [
      ["avc1", { codec: "avc1.42001E", width: 640, height: 480, bitrate: 1000000, framerate: 30 }],
      ["hev1", { codec: "hev1.1.6.L93.B0", width: 640, height: 480, bitrate: 1000000, framerate: 30 }],
      ["vp8", { codec: "vp8", width: 640, height: 480, bitrate: 1000000, framerate: 30 }],
      ["vp9", { codec: "vp09.00.10.08", width: 640, height: 480, bitrate: 1000000, framerate: 30 }],
      ["av1", { codec: "av01.0.04M.08", width: 640, height: 480, bitrate: 1000000, framerate: 30 }],
    ]) {
      try {
        videoEnc[k] = (await VideoEncoder.isConfigSupported(cfg)).supported;
      } catch (e) {
        videoEnc[k] = String(e);
      }
    }

    out.mediaEnc = { encodingInfo, mediaRecorder, audioEnc, videoEnc };
  } catch (e) {
    out.mediaEnc = { err: String(e) };
  }

  // 5. Timing precision: Main performance.now(), Worker performance.now(), rAF, document.timeline, NavigationTiming
  try {
    function measureTimer() {
      const ds = [];
      let prev = performance.now();
      const deadline = prev + 60;
      while (performance.now() < deadline && ds.length < 200) {
        const cur = performance.now();
        if (cur > prev) {
          ds.push(cur - prev);
          prev = cur;
        }
      }
      ds.sort((a, b) => a - b);
      const min = ds[0] ?? null;
      return {
        n: ds.length,
        min,
        errFrom01: min !== null ? Math.abs(min - 0.1) : null,
      };
    }
    const mainTimer = measureTimer();
    const rafTs = await new Promise((res) => {
      const arr = [];
      function step(t) {
        arr.push(t);
        if (arr.length >= 4) res(arr);
        else requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
    const navEntry = performance.getEntriesByType("navigation")[0];
    const navKeys = navEntry ? Object.keys(navEntry.toJSON()).sort() : [];

    // Dedicated worker timer + identity parity
    const workerSrc = `
      onmessage = async () => {
        const ds = [];
        let prev = performance.now();
        const deadline = prev + 60;
        while (performance.now() < deadline && ds.length < 200) {
          const cur = performance.now();
          if (cur > prev) { ds.push(cur - prev); prev = cur; }
        }
        ds.sort((a, b) => a - b);
        const min = ds[0] ?? null;
        let uad = null;
        if (navigator.userAgentData) {
          uad = {
            platform: navigator.userAgentData.platform,
            mobile: navigator.userAgentData.mobile,
            he: await navigator.userAgentData.getHighEntropyValues(['platform', 'platformVersion', 'architecture', 'bitness', 'wow64']),
          };
        }
        postMessage({
          platform: navigator.platform,
          languages: navigator.languages,
          hwc: navigator.hardwareConcurrency,
          mem: navigator.deviceMemory,
          uad,
          tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
          timerMin: min,
          timerErrFrom01: min !== null ? Math.abs(min - 0.1) : null,
        });
      };
    `;
    const wUrl = URL.createObjectURL(new Blob([workerSrc], { type: "application/javascript" }));
    const workerInfo = await new Promise((res, rej) => {
      const w = new Worker(wUrl);
      w.onmessage = (e) => { w.terminate(); URL.revokeObjectURL(wUrl); res(e.data); };
      w.onerror = (e) => { w.terminate(); URL.revokeObjectURL(wUrl); rej(e.message); };
      w.postMessage("go");
    });

    // ServiceWorker parity (works on http://127.0.0.1)
    let swInfo = null;
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sw = reg.active || reg.installing || reg.waiting;
      if (sw) {
        swInfo = await new Promise((res) => {
          const mc = new MessageChannel();
          mc.port1.onmessage = (e) => res(e.data);
          setTimeout(() => res({ timeout: true }), 4000);
          sw.postMessage("probe", [mc.port2]);
        });
      }
      await reg.unregister();
    } catch (e) {
      swInfo = { err: String(e) };
    }

    out.timingAndWorkers = {
      mainTimer,
      rafCount: rafTs.length,
      docTimelineType: typeof document.timeline?.currentTime,
      navKeys,
      workerInfo,
      swInfo,
    };
  } catch (e) {
    out.timingAndWorkers = { err: String(e) };
  }

  // 6. Canvas toBlob (PNG/WebP/JPEG), OffscreenCanvas, TextDecoder encodings, CSS.supports, Navigator feature presence
  try {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext("2d");
    const g = ctx.createLinearGradient(0, 0, 64, 64);
    g.addColorStop(0, "#123456");
    g.addColorStop(1, "#fedcba");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = "#ffffff";
    ctx.font = "16px Arial";
    ctx.fillText("Win11", 8, 36);

    const blobHash = async (mime, q) => {
      const b = await new Promise((r) => c.toBlob(r, mime, q));
      if (!b) return null;
      const ab = await b.arrayBuffer();
      const dig = await crypto.subtle.digest("SHA-256", ab);
      return {
        type: b.type,
        size: b.size,
        sha: Array.from(new Uint8Array(dig)).map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 16),
      };
    };

    const blobs = {
      png: await blobHash("image/png"),
      webp: await blobHash("image/webp", 0.8),
      jpeg: await blobHash("image/jpeg", 0.8),
    };

    const encodings = {};
    for (const enc of ["utf-8", "utf-16le", "windows-1252", "windows-1251", "gbk", "shift_jis", "euc-kr", "iso-8859-1"]) {
      try {
        const td = new TextDecoder(enc);
        encodings[enc] = td.encoding;
      } catch (e) {
        encodings[enc] = "ERR";
      }
    }

    const cssSupports = {};
    for (const q of [
      "(-webkit-font-smoothing: antialiased)",
      "(scrollbar-width: thin)",
      "(scrollbar-gutter: stable)",
      "(accent-color: auto)",
      "(field-sizing: content)",
      "(anchor-name: --a)",
      "(view-transition-name: a)",
      "(color-scheme: light dark)",
      "selector(:has(a))",
      "selector(::-webkit-scrollbar)",
    ]) {
      cssSupports[q] = CSS.supports(q);
    }

    // Navigator API surface checks
    const navApis = {
      hasShare: "share" in navigator,
      hasCanShare: "canShare" in navigator,
      hasBluetooth: "bluetooth" in navigator,
      btAvail: "bluetooth" in navigator && navigator.bluetooth.getAvailability ? await navigator.bluetooth.getAvailability().catch((e) => String(e)) : null,
      hasUsb: "usb" in navigator,
      hasHid: "hid" in navigator,
      hasSerial: "serial" in navigator,
      hasXr: "xr" in navigator,
      hasInk: "ink" in navigator,
      hasWindowControlsOverlay: "windowControlsOverlay" in navigator,
      hasVirtualKeyboard: "virtualKeyboard" in navigator,
      hasKeyboard: "keyboard" in navigator,
      hasScheduling: "scheduling" in navigator,
      hasContacts: "contacts" in navigator,
      hasWakeLock: "wakeLock" in navigator,
      hasPresentation: "presentation" in navigator,
      hasBarcodeDetector: "BarcodeDetector" in window,
      hasEyeDropper: "EyeDropper" in window,
      hasFileSystemAccess: "showOpenFilePicker" in window,
      hasFontAccess: "queryLocalFonts" in window,
      hasScreenDetails: "getScreenDetails" in window,
      screenIsExtended: screen.isExtended,
      hasProfiler: "Profiler" in window,
      hasDocumentPictureInPicture: "documentPictureInPicture" in window,
      hasLaunchQueue: "launchQueue" in window,
      hasWebNN: "ml" in navigator,
      languages: navigator.languages,
      pdfViewerEnabled: navigator.pdfViewerEnabled,
      maxTouchPoints: navigator.maxTouchPoints,
    };

    // WebRTC SDP offer codec/header-ext fingerprint (pure local, no network)
    let rtcOffer = null;
    try {
      const pc = new RTCPeerConnection();
      pc.addTransceiver("video");
      pc.addTransceiver("audio");
      const offer = await pc.createOffer();
      const lines = offer.sdp.split(/\r?\n/);
      rtcOffer = {
        rtpmap: lines.filter((l) => l.startsWith("a=rtpmap:")).sort(),
        fmtp: lines.filter((l) => l.startsWith("a=fmtp:")).sort(),
        extmap: lines.filter((l) => l.startsWith("a=extmap:")).sort(),
      };
      pc.close();
    } catch (e) {
      rtcOffer = { err: String(e) };
    }

    // SpeechSynthesis voices
    const voices = await new Promise((res) => {
      const read = () => speechSynthesis.getVoices().map((v) => ({ n: v.name, l: v.lang, loc: v.localService, def: v.default }));
      let v = read();
      if (v.length) return res(v);
      speechSynthesis.onvoiceschanged = () => res(read());
      setTimeout(() => res(read()), 1000);
    });

    out.misc = { blobs, encodings, cssSupports, navApis, rtcOffer, voiceCount: voices.length, voices: voices.slice(0, 10) };
  } catch (e) {
    out.misc = { err: String(e) };
  }

  return out;
};
