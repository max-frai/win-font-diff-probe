export const PHASE3_DEEP_PROBE = String.raw`async function PHASE3_DEEP_PROBE() {
  const safe = async (fn) => {
    try { return { ok: true, v: await fn() }; }
    catch (e) { return { ok: false, err: String(e && e.name ? e.name + ": " + e.message : e) }; }
  };
  const safeSync = (fn) => {
    try { return { ok: true, v: fn() }; }
    catch (e) { return { ok: false, err: String(e && e.name ? e.name + ": " + e.message : e) }; }
  };
  const out = {};

  // 1. MathML layout (Cambria Math on Windows!)
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-9999px;top:0;font-size:16px;";
  document.body.appendChild(host);
  const mathWrap = document.createElement("div");
  mathWrap.innerHTML = '<math display="block"><mfrac><mrow><mi>x</mi><mo>+</mo><mn>1</mn></mrow><msqrt><mi>y</mi><mo>+</mo><mn>2</mn></msqrt></mfrac><mo>=</mo><munderover><mo>&sum;</mo><mrow><mi>i</mi><mo>=</mo><mn>1</mn></mrow><mi>n</mi></munderover><msub><mi>a</mi><mi>i</mi></msub></math>';
  host.appendChild(mathWrap);
  const mr = mathWrap.firstElementChild.getBoundingClientRect();
  out.mathml = {
    w: +mr.width.toFixed(3),
    h: +mr.height.toFixed(3),
    fontFamily: getComputedStyle(mathWrap.firstElementChild).fontFamily,
  };

  // 2. Native UI elements geometry (<details>, <input type=file>, <fieldset>, <select multiple>, <dialog>)
  const uiEls = {};
  for (const [k, html] of [
    ["file", "<input type='file'>"],
    ["file_mult", "<input type='file' multiple>"],
    ["details_closed", "<details><summary>Toggle</summary>Body</details>"],
    ["details_open", "<details open><summary>Toggle</summary>Body</details>"],
    ["select_mult", "<select multiple><option>Alpha</option><option>Beta</option><option>Gamma</option></select>"],
    ["fieldset", "<fieldset><legend>Title</legend>Content</fieldset>"],
    ["checkbox", "<input type='checkbox'>"],
    ["radio", "<input type='radio'>"],
    ["search", "<input type='search' value='abc'>"],
    ["number", "<input type='number' value='42'>"],
    ["month", "<input type='month'>"],
    ["week", "<input type='week'>"],
  ]) {
    const d = document.createElement("div");
    d.innerHTML = html;
    host.appendChild(d);
    const el = d.firstElementChild;
    const r = el.getBoundingClientRect();
    uiEls[k] = {
      w: +r.width.toFixed(3),
      h: +r.height.toFixed(3),
      font: getComputedStyle(el).fontFamily + " " + getComputedStyle(el).fontSize,
    };
  }
  out.uiElements = uiEls;

  // 3. Unicode glyph fallback widths (Symbols, Devanagari, Korean, Japanese, Emoji ZWJ, Math)
  const glyphSamples = {
    symbols: "\u2600\u2605\u2660\u2663\u2665\u2666\u2713\u2717\u2192\u21D2\u221E\u2260\u2264\u2265",
    devanagari: "\u0928\u092E\u0938\u094D\u0924\u0947 \u092D\u093E\u0930\u0924",
    korean: "\uD55C\uAD6D\uC5B4 \uD14C\uC2A4\uD2B8",
    japanese: "\u65E5\u672C\u8A9E\u30C6\u30B9\u30C8",
    thai: "\u0E2A\u0E27\u0E31\u0E2A\u0E14\u0E35\u0E04\u0E23\u0E31\u0E1A",
    emojiZwj: "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}\u200D\u{1F466}\u{1F1FA}\u{1F1F8}\u{1F44D}\u{1F3FD}",
    mathOps: "\u2211\u220F\u221A\u222B\u2202\u2207\u2208\u2209\u222A\u2229",
  };
  const glyphs = {};
  for (const [k, txt] of Object.entries(glyphSamples)) {
    const sp = document.createElement("span");
    sp.style.cssText = "font: 20px sans-serif; white-space: nowrap;";
    sp.textContent = txt;
    host.appendChild(sp);
    const r = sp.getBoundingClientRect();
    glyphs[k] = [+r.width.toFixed(3), +r.height.toFixed(3)];
  }
  out.glyphs = glyphs;
  host.remove();

  // 4. Color spaces & HDR & WebGL drawingBufferColorSpace
  out.colorSpaces = {
    canvasP3: safeSync(() => {
      const c = document.createElement("canvas");
      const ctx = c.getContext("2d", { colorSpace: "display-p3" });
      return ctx.getContextAttributes().colorSpace;
    }),
    webglColorSpace: safeSync(() => {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl2");
      return { db: gl.drawingBufferColorSpace, unpack: gl.unpackColorSpace };
    }),
    mediaQueries: Object.fromEntries([
      "(color-gamut: srgb)", "(color-gamut: p3)", "(color-gamut: rec2020)",
      "(dynamic-range: high)", "(dynamic-range: standard)",
      "(video-dynamic-range: high)", "(video-dynamic-range: standard)",
      "(inverted-colors: inverted)", "(forced-colors: active)",
      "(prefers-contrast: more)", "(prefers-contrast: less)",
      "(prefers-reduced-motion: reduce)", "(prefers-reduced-transparency: reduce)",
      "(update: fast)", "(overflow-block: scroll)", "(overflow-inline: scroll)",
      "(scripting: enabled)", "(display-mode: browser)", "(nav-controls: back)",
    ].map(q => [q, matchMedia(q).matches])),
  };

  // 5. IndexedDB (tests IdbSqliteBackingStore vs LevelDB!)
  out.indexedDb = await safe(async () => {
    const dbName = "saturn_diff_idb_" + Date.now();
    const db = await new Promise((res, rej) => {
      const req = indexedDB.open(dbName, 1);
      req.onupgradeneeded = () => { req.result.createObjectStore("kv"); };
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
    await new Promise((res, rej) => {
      const tx = db.transaction("kv", "readwrite");
      tx.objectStore("kv").put({ a: 1, b: new Uint8Array(4096) }, "k1");
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
    const badTxErr = safeSync(() => db.transaction("nonexistent_store", "readonly"));
    const estAfter = await navigator.storage.estimate();
    db.close();
    await new Promise((res) => { const r = indexedDB.deleteDatabase(dbName); r.onsuccess = r.onerror = res; });
    return { badTxErr, usageAfter4KB: estAfter.usage };
  });

  // 6. WebCrypto + CompressionStream + Intl.Segmenter + Intl.DurationFormat + Temporal
  out.webApis = {
    compressionFormats: Object.fromEntries(["gzip", "deflate", "deflate-raw"].map(f => [f, safeSync(() => { new CompressionStream(f); return true; })])),
    temporal: typeof globalThis.Temporal,
    durationFormat: typeof Intl.DurationFormat,
    segmenter: safeSync(() => [...new Intl.Segmenter("en-US", { granularity: "grapheme" }).segment("\u{1F468}\u200D\u{1F469}\u200D\u{1F467}\u200D\u{1F466}")].length),
    cryptoSubtle: await safe(async () => {
      const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("saturn"));
      return Array.from(new Uint8Array(h).slice(0, 4));
    }),
    wasmSimd: safeSync(() => WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]))),
    sharedArrayBuffer: typeof SharedArrayBuffer,
  };

  // 7. WebRTC ICE gathering (local host/mDNS without STUN + with public STUN)
  out.webrtcIce = await safe(async () => {
    const gather = (iceServers) => new Promise(async (resolve) => {
      const pc = new RTCPeerConnection({ iceServers });
      const cands = [];
      pc.onicecandidate = (e) => {
        if (e.candidate) {
          cands.push({
            type: e.candidate.type,
            protocol: e.candidate.protocol,
            addressKind: e.candidate.address ? (e.candidate.address.endsWith(".local") ? "mdns" : e.candidate.address.includes(":") ? "ipv6" : "ipv4") : "none",
          });
        } else {
          pc.close();
          resolve(cands);
        }
      };
      pc.createDataChannel("d");
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      setTimeout(() => { try { pc.close(); } catch {} resolve(cands); }, 3500);
    });
    const hostOnly = await gather([]);
    return { hostOnly };
  });

  // 8. MediaCapabilities decodingInfo matrix (H.264 / VP9 / AV1 / HEVC)
  out.mediaDecoding = await safe(async () => {
    const codecs = [
      'video/mp4; codecs="avc1.42E01E"',
      'video/mp4; codecs="avc1.640028"',
      'video/webm; codecs="vp09.00.10.08"',
      'video/mp4; codecs="av01.0.04M.08"',
      'video/mp4; codecs="hvc1.1.6.L93.B0"',
      'video/mp4; codecs="hev1.1.6.L93.B0"',
    ];
    const res = {};
    for (const ct of codecs) {
      const r = await navigator.mediaCapabilities.decodingInfo({
        type: "file",
        video: { contentType: ct, width: 1280, height: 720, bitrate: 2500000, framerate: 30 },
      });
      res[ct] = { supported: r.supported, smooth: r.smooth, powerEfficient: r.powerEfficient };
    }
    return res;
  });

  // 9. Error.stack format & performance.now precision stats
  const errs = {};
  try { null.x; } catch (e) { errs.typeErr = { name: e.name, msg: e.message, stackLines: e.stack.split("\n").length, line0: e.stack.split("\n")[0] }; }
  try { eval("function("); } catch (e) { errs.syntaxErr = { name: e.name, msg: e.message }; }
  out.errors = errs;

  // Measure performance.now() quantization residuals over 5000 steps
  const diffs = [];
  let p = performance.now();
  for (let i = 0; i < 6000; i++) {
    const c = performance.now();
    if (c > p) { diffs.push(c - p); p = c; }
  }
  diffs.sort((a, b) => a - b);
  out.timerPrecision = {
    samples: diffs.length,
    min: diffs[0] ?? null,
    p10: diffs[Math.floor(diffs.length * 0.1)] ?? null,
    p50: diffs[Math.floor(diffs.length * 0.5)] ?? null,
    errFrom01: diffs[0] != null ? Math.abs(diffs[0] - 0.1) : null,
  };

  // 10. Prepare live input event recorder (filled by runner dispatching real click/move/wheel/key!)
  window.__inputEvents = [];
  const box = document.createElement("input");
  box.id = "saturn-input-target";
  box.type = "text";
  box.style.cssText = "position:fixed;left:100px;top:100px;width:240px;height:40px;font-size:16px;";
  document.body.appendChild(box);
  const rec = (ev) => {
    const now = performance.now();
    const recObj = {
      type: ev.type,
      isTrusted: ev.isTrusted,
      tsSkewMs: +(ev.timeStamp - now).toFixed(3),
      tsPositive: ev.timeStamp > 0,
    };
    if (ev instanceof PointerEvent) {
      Object.assign(recObj, {
        pointerId: ev.pointerId, pointerType: ev.pointerType, isPrimary: ev.isPrimary,
        w: ev.width, h: ev.height, pressure: ev.pressure, tiltX: ev.tiltX, tiltY: ev.tiltY,
        altitudeAngle: +ev.altitudeAngle.toFixed(6), azimuthAngle: +ev.azimuthAngle.toFixed(6),
        coalescedLen: ev.getCoalescedEvents ? ev.getCoalescedEvents().length : null,
      });
    }
    if (ev instanceof MouseEvent) {
      Object.assign(recObj, {
        clientX: ev.clientX, clientY: ev.clientY,
        screenMinusClientX: ev.screenX - ev.clientX,
        screenMinusClientY: ev.screenY - ev.clientY,
        buttons: ev.buttons, button: ev.button, detail: ev.detail,
        numLock: ev.getModifierState("NumLock"),
      });
    }
    if (ev instanceof WheelEvent) {
      Object.assign(recObj, {
        deltaX: ev.deltaX, deltaY: ev.deltaY, deltaZ: ev.deltaZ,
        deltaMode: ev.deltaMode, wheelDelta: ev.wheelDelta, wheelDeltaY: ev.wheelDeltaY,
      });
    }
    if (ev instanceof KeyboardEvent) {
      Object.assign(recObj, {
        key: ev.key, code: ev.code, keyCode: ev.keyCode, location: ev.location,
        numLock: ev.getModifierState("NumLock"), capsLock: ev.getModifierState("CapsLock"),
      });
    }
    window.__inputEvents.push(recObj);
  };
  for (const t of ["pointermove", "pointerdown", "pointerup", "mousedown", "mouseup", "click", "wheel", "keydown", "keyup"]) {
    box.addEventListener(t, rec);
  }

  return out;
}`;
