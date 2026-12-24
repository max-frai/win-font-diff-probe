// Comprehensive Cross-OS Differential Probe (Windows vs Linux Chrome 159)
// Covers error-path texts, OPFS filesystem semantics, Media/WebCodecs/WebRTC,
// WebAudio OfflineAudioContext, Form Controls/Layout, Canvas2D/CSS/Emoji,
// URL/UNC/Intl/Timers, and Navigator/Window/Permissions API surfaces.

export const OS_DIFF_PROBE = `async () => {
  const fnv1a = (bytes) => {
    let h = 0x811c9dc5;
    for (let i = 0; i < bytes.length; i++) {
      h ^= bytes[i];
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  };
  const catchMsg = async (fn) => {
    try {
      const r = await fn();
      return { ok: true, val: typeof r === 'object' && r !== null ? (r.constructor?.name || 'Object') : r };
    } catch (e) {
      return { ok: false, name: e?.name || typeof e, msg: String(e?.message ?? e) };
    }
  };
  const out = {};

  // =========================================================================
  // 1. ERROR / EXCEPTION TEXTS (error-path fingerprinting across Web APIs)
  // =========================================================================
  const errors = {};
  // 1a. WebGPU / Dawn
  if (navigator.gpu) {
    const ad = await navigator.gpu.requestAdapter();
    if (ad) {
      const dev = await ad.requestDevice();
      errors.wgpu_consumed = await catchMsg(() => ad.requestDevice());
      errors.wgpu_bad_feature = await catchMsg(async () => {
        const a2 = await navigator.gpu.requestAdapter();
        return a2.requestDevice({ requiredFeatures: ['nonexistent-feature-xyz'] });
      });
      errors.wgpu_zero_usage = await catchMsg(async () => {
        dev.pushErrorScope('validation');
        dev.createBuffer({ size: 16, usage: 0 });
        const err = await dev.popErrorScope();
        return err ? err.message : null;
      });
      errors.wgpu_bad_copy = await catchMsg(async () => {
        dev.pushErrorScope('validation');
        const b1 = dev.createBuffer({ size: 16, usage: GPUBufferUsage.COPY_SRC });
        const b2 = dev.createBuffer({ size: 16, usage: GPUBufferUsage.COPY_DST });
        const enc = dev.createCommandEncoder();
        enc.copyBufferToBuffer(b1, 0, b2, 0, 32);
        enc.finish();
        const err = await dev.popErrorScope();
        b1.destroy(); b2.destroy();
        return err ? err.message : null;
      });
      errors.wgpu_bad_wgsl = await catchMsg(async () => {
        const m = dev.createShaderModule({ code: '@compute fn bad() { let x: u32 = "str"; }' });
        const ci = await m.getCompilationInfo();
        return ci.messages.map(x => ({ type: x.type, lineNum: x.lineNum, linePos: x.linePos, message: x.message }));
      });
      dev.destroy();
    }
  }
  // 1b. WebGL2 / ANGLE shader & program logs
  {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (gl) {
      const vs = gl.createShader(gl.VERTEX_SHADER);
      gl.shaderSource(vs, '#version 300 es\\nvoid main() { bad_ident = 1; }');
      gl.compileShader(vs);
      errors.webgl_vs_log = gl.getShaderInfoLog(vs);
      const fs = gl.createShader(gl.FRAGMENT_SHADER);
      gl.shaderSource(fs, '#version 300 es\\nprecision highp float; in vec4 missing_in; out vec4 o; void main(){ o = missing_in; }');
      gl.compileShader(fs);
      errors.webgl_fs_log = gl.getShaderInfoLog(fs);
      const vsOk = gl.createShader(gl.VERTEX_SHADER);
      gl.shaderSource(vsOk, '#version 300 es\\nvoid main() { gl_Position = vec4(0.0); }');
      gl.compileShader(vsOk);
      const prog = gl.createProgram();
      gl.attachShader(prog, vsOk); gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      errors.webgl_link_log = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog); gl.deleteShader(vs); gl.deleteShader(fs); gl.deleteShader(vsOk);
    }
  }
  // 1c. HTMLMediaElement / MediaSource broken media error messages
  errors.media_broken_mp4 = await new Promise((resolve) => {
    const v = document.createElement('video');
    const t = setTimeout(() => resolve({ timeout: true }), 2500);
    v.onerror = () => { clearTimeout(t); resolve({ code: v.error?.code, msg: v.error?.message }); };
    v.src = 'data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAAIZnJlZQAAAu1tZGF0////';
    v.load();
  });
  errors.media_broken_webm = await new Promise((resolve) => {
    const v = document.createElement('video');
    const t = setTimeout(() => resolve({ timeout: true }), 2500);
    v.onerror = () => { clearTimeout(t); resolve({ code: v.error?.code, msg: v.error?.message }); };
    v.src = 'data:video/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQRChYECGFOAZwH/////////';
    v.load();
  });
  errors.media_broken_audio = await new Promise((resolve) => {
    const a = document.createElement('audio');
    const t = setTimeout(() => resolve({ timeout: true }), 2500);
    a.onerror = () => { clearTimeout(t); resolve({ code: a.error?.code, msg: a.error?.message }); };
    a.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAABErAAABAAgAZGF0YQAAAAA=';
    a.load();
  });
  errors.mse_bad_codec = await catchMsg(async () => {
    const ms = new MediaSource();
    const u = URL.createObjectURL(ms);
    const v = document.createElement('video');
    v.src = u;
    await new Promise(r => { ms.onsourceopen = r; });
    try { ms.addSourceBuffer('video/mp4; codecs="invalid.codec"'); } finally { URL.revokeObjectURL(u); }
  });
  // 1d. WebCodecs error messages
  if (typeof VideoDecoder !== 'undefined') {
    errors.webcodecs_bad_cfg = await catchMsg(() => {
      const d = new VideoDecoder({ output(){}, error(){} });
      d.configure({ codec: 'bogus.123' });
    });
    errors.webcodecs_corrupt_chunk = await new Promise((resolve) => {
      let done = false;
      const fin = (x) => { if (!done) { done = true; resolve(x); } };
      const t = setTimeout(() => fin({ timeout: true }), 2000);
      try {
        const d = new VideoDecoder({
          output(f){ f.close(); },
          error(e){ clearTimeout(t); fin({ name: e?.name, msg: String(e?.message ?? e) }); }
        });
        d.configure({ codec: 'vp8', codedWidth: 64, codedHeight: 64 });
        d.decode(new EncodedVideoChunk({ type: 'key', timestamp: 0, data: new Uint8Array([1,2,3,4,5,6,7,8]) }));
        d.flush().catch((e) => { clearTimeout(t); fin({ flushErr: e?.name, msg: String(e?.message ?? e) }); });
      } catch (e) { clearTimeout(t); fin({ syncErr: e?.name, msg: String(e?.message ?? e) }); }
    });
  }
  // 1e. WebRTC error messages
  if (typeof RTCPeerConnection !== 'undefined') {
    const pc = new RTCPeerConnection();
    errors.webrtc_bad_sdp = await catchMsg(() => pc.setRemoteDescription({ type: 'offer', sdp: 'v=0\\r\\nbad_sdp\\r\\n' }));
    errors.webrtc_bad_ice = await catchMsg(() => pc.addIceCandidate({ candidate: 'candidate:bad', sdpMid: '0' }));
    errors.webrtc_bad_kind = await catchMsg(() => pc.addTransceiver('bogus'));
    pc.close();
  }
  // 1f. WebCrypto error messages
  if (crypto?.subtle) {
    errors.crypto_bad_spki = await catchMsg(() => crypto.subtle.importKey('spki', new Uint8Array([1,2,3,4]), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']));
    errors.crypto_bad_jwk = await catchMsg(() => crypto.subtle.importKey('jwk', { kty: 'RSA' }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']));
    errors.crypto_bad_aes = await catchMsg(async () => {
      const k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 128 }, false, ['decrypt']);
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(12) }, k, new Uint8Array(32));
    });
  }
  // 1g. WebAudio / URL / Fetch / IDB / DOM / Intl / Perf error messages
  errors.audio_bad_decode = await catchMsg(async () => {
    const ac = new OfflineAudioContext(1, 128, 44100);
    return ac.decodeAudioData(new Uint8Array([0,1,2,3,4,5,6,7]).buffer);
  });
  errors.audio_bad_ctor = await catchMsg(() => new OfflineAudioContext(0, 1, 48000));
  errors.url_bad = await catchMsg(() => new URL('http://[invalid'));
  errors.fetch_refused = await catchMsg(() => fetch('http://127.0.0.1:1/'));
  errors.idb_bad_ver = await catchMsg(() => indexedDB.open('probe_bad', -1));
  errors.dom_bad_sel = await catchMsg(() => document.querySelector('['));
  errors.intl_bad_loc = await catchMsg(() => new Intl.DateTimeFormat('not_a_valid_locale_12345'));
  errors.perf_bad_mark = await catchMsg(() => performance.measure('x', 'nonexistent_mark_xyz'));
  errors.atob_bad = await catchMsg(() => atob('!!!'));
  errors.json_bad = await catchMsg(() => JSON.parse('{'));
  errors.clone_bad = await catchMsg(() => structuredClone(() => {}));
  out.errors = errors;

  // =========================================================================
  // 2. OPFS / FILESYSTEM SEMANTICS (NTFS vs ext4/tmpfs)
  // =========================================================================
  const opfs = {};
  try {
    const root = await navigator.storage.getDirectory();
    const dname = 'osdiff_' + Math.random().toString(36).slice(2, 10);
    const dir = await root.getDirectoryHandle(dname, { create: true });
    try {
      // Case sensitivity check
      const f1 = await dir.getFileHandle('CaseTest_AbC.txt', { create: true });
      const w1 = await f1.createWritable(); await w1.write('hi'); await w1.close();
      opfs.caseInsensitiveLookup = await catchMsg(async () => {
        const f2 = await dir.getFileHandle('casetest_abc.txt', { create: false });
        return await (await f2.getFile()).text();
      });
      await dir.removeEntry('CaseTest_AbC.txt');

      // Missing file error
      opfs.missingErr = await catchMsg(() => dir.getFileHandle('definitely_missing_xyz.txt', { create: false }));

      // TypeMismatchError (file vs dir)
      await dir.getDirectoryHandle('sub_dir', { create: true });
      opfs.dirAsFileErr = await catchMsg(() => dir.getFileHandle('sub_dir', { create: false }));
      await dir.removeEntry('sub_dir');

      // Special / Windows reserved names matrix
      const specialNames = [
        'CON', 'NUL', 'AUX', 'PRN', 'COM1', 'LPT1', 'con.txt',
        'foo.', 'foo ', ' leading', 'a:b', 'a*b', 'a?b', 'a<b', 'a>b', 'a|b', 'a"b',
        'a\\\\b', 'a/b', '.', '..', '', 'x'.repeat(200), 'x'.repeat(255), 'x'.repeat(260)
      ];
      opfs.specialNames = {};
      for (const nm of specialNames) {
        const key = nm.length > 30 ? 'len_' + nm.length : nm;
        const r = await catchMsg(async () => {
          const fh = await dir.getFileHandle(nm, { create: true });
          await dir.removeEntry(nm);
          return 'created';
        });
        opfs.specialNames[key] = r;
      }

      // Directory entries order
      const orderNames = ['z.txt', 'A.txt', 'a.txt', 'm.txt', '0.txt', '_x.txt', 'B.txt'];
      for (const nm of orderNames) {
        try { await dir.getFileHandle(nm, { create: true }); } catch {}
      }
      const listed = [];
      for await (const k of dir.keys()) listed.push(k);
      opfs.entryOrder = listed;
      for (const nm of listed) { try { await dir.removeEntry(nm); } catch {} }

      // lastModified quantum
      const lm = [];
      const qfh = await dir.getFileHandle('q.txt', { create: true });
      for (let i = 0; i < 6; i++) {
        const wr = await qfh.createWritable();
        await wr.write(String(i));
        await wr.close();
        lm.push((await qfh.getFile()).lastModified);
        await new Promise(r => setTimeout(r, 4));
      }
      opfs.lastModifiedMod125 = lm.map(t => t % 125);
      opfs.lastModifiedDeltas = lm.slice(1).map((t, i) => t - lm[i]);
    } finally {
      await root.removeEntry(dname, { recursive: true }).catch(() => {});
    }
  } catch (e) {
    opfs.fatal = String(e);
  }
  out.opfs = opfs;

  // =========================================================================
  // 3. MEDIA / CODECS / WEBCODECS / WEBRTC CAPABILITIES
  // =========================================================================
  const media = {};
  const vEl = document.createElement('video');
  const canPlayList = [
    'video/mp4; codecs="avc1.42E01E"',
    'video/mp4; codecs="avc1.4D401E"',
    'video/mp4; codecs="avc1.64001E"',
    'video/mp4; codecs="hev1.1.6.L93.B0"',
    'video/mp4; codecs="hvc1.1.6.L93.B0"',
    'video/mp4; codecs="av01.0.04M.08"',
    'video/mp4; codecs="vp09.00.10.08"',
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
    'audio/ogg; codecs="vorbis"',
    'audio/mpeg',
  ];
  media.canPlayType = {};
  for (const t of canPlayList) media.canPlayType[t] = vEl.canPlayType(t);

  media.mseSupported = {};
  if (typeof MediaSource !== 'undefined') {
    for (const t of canPlayList.slice(0, 16)) media.mseSupported[t] = MediaSource.isTypeSupported(t);
  }
  media.mediaRecorder = {};
  if (typeof MediaRecorder !== 'undefined') {
    const mrList = [
      'video/webm', 'video/webm;codecs=vp8', 'video/webm;codecs=vp9',
      'video/webm;codecs=h264', 'video/webm;codecs=av01',
      'video/mp4', 'video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4;codecs=vp9,opus', 'video/mp4;codecs=av01,opus',
      'audio/webm', 'audio/webm;codecs=opus', 'audio/mp4', 'audio/mp4;codecs=mp4a.40.2',
    ];
    for (const t of mrList) media.mediaRecorder[t] = MediaRecorder.isTypeSupported(t);
  }
  // WebCodecs isConfigSupported
  media.webcodecs = {};
  if (typeof VideoDecoder !== 'undefined') {
    const vCodecs = ['avc1.42E01E', 'avc1.640028', 'hev1.1.6.L93.B0', 'hvc1.1.6.L93.B0', 'vp8', 'vp09.00.10.08', 'av01.0.04M.08'];
    media.webcodecs.vDec = {};
    media.webcodecs.vEnc = {};
    for (const c of vCodecs) {
      for (const hw of ['no-preference', 'prefer-hardware', 'prefer-software']) {
        const k = c + '|' + hw;
        try { const r = await VideoDecoder.isConfigSupported({ codec: c, codedWidth: 640, codedHeight: 480, hardwareAcceleration: hw }); media.webcodecs.vDec[k] = r.supported; }
        catch (e) { media.webcodecs.vDec[k] = 'err:' + e.name; }
        try { const r = await VideoEncoder.isConfigSupported({ codec: c, width: 640, height: 480, hardwareAcceleration: hw }); media.webcodecs.vEnc[k] = r.supported; }
        catch (e) { media.webcodecs.vEnc[k] = 'err:' + e.name; }
      }
    }
    const aCodecs = ['mp4a.40.2', 'opus', 'flac', 'mp3', 'vorbis', 'ulaw', 'alaw'];
    media.webcodecs.aDec = {};
    media.webcodecs.aEnc = {};
    for (const c of aCodecs) {
      try { const r = await AudioDecoder.isConfigSupported({ codec: c, sampleRate: 48000, numberOfChannels: 2 }); media.webcodecs.aDec[c] = r.supported; }
      catch (e) { media.webcodecs.aDec[c] = 'err:' + e.name; }
      try { const r = await AudioEncoder.isConfigSupported({ codec: c, sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 }); media.webcodecs.aEnc[c] = r.supported; }
      catch (e) { media.webcodecs.aEnc[c] = 'err:' + e.name; }
    }
  }
  // MediaCapabilities
  media.capabilities = {};
  if (navigator.mediaCapabilities) {
    for (const ct of ['video/mp4; codecs="avc1.42E01E"', 'video/mp4; codecs="hev1.1.6.L93.B0"', 'video/webm; codecs="vp09.00.10.08"', 'video/mp4; codecs="av01.0.04M.08"']) {
      try {
        const r = await navigator.mediaCapabilities.decodingInfo({
          type: 'media-source',
          video: { contentType: ct, width: 1280, height: 720, bitrate: 2000000, framerate: 30 }
        });
        media.capabilities[ct] = { s: r.supported, sm: r.smooth, pe: r.powerEfficient };
      } catch (e) { media.capabilities[ct] = String(e); }
    }
  }
  // WebRTC capabilities
  if (typeof RTCRtpSender !== 'undefined') {
    const simplify = (caps) => (caps?.codecs || []).map(c => c.mimeType + (c.sdpFmtpLine ? ';' + c.sdpFmtpLine : ''));
    media.rtcSenderVideo = simplify(RTCRtpSender.getCapabilities('video'));
    media.rtcReceiverVideo = simplify(RTCRtpReceiver.getCapabilities('video'));
    media.rtcSenderAudio = simplify(RTCRtpSender.getCapabilities('audio'));
    media.rtcReceiverAudio = simplify(RTCRtpReceiver.getCapabilities('audio'));
  }
  out.media = media;

  // =========================================================================
  // 4. WEBAUDIO OFFLINEAUDIOCONTEXT BIT-EXACT FINGERPRINT
  // =========================================================================
  const webaudio = {};
  try {
    const ctx1 = new OfflineAudioContext(1, 5000, 44100);
    const osc = ctx1.createOscillator();
    osc.type = 'triangle'; osc.frequency.setValueAtTime(10000, ctx1.currentTime);
    const comp = ctx1.createDynamicsCompressor();
    comp.threshold.setValueAtTime(-50, ctx1.currentTime);
    comp.knee.setValueAtTime(40, ctx1.currentTime);
    comp.ratio.setValueAtTime(12, ctx1.currentTime);
    comp.attack.setValueAtTime(0, ctx1.currentTime);
    comp.release.setValueAtTime(0.25, ctx1.currentTime);
    osc.connect(comp); comp.connect(ctx1.destination); osc.start(0);
    const buf1 = await ctx1.startRendering();
    const ch1 = buf1.getChannelData(0);
    let sum1 = 0; for (let i = 4500; i < 5000; i++) sum1 += Math.abs(ch1[i]);
    const u32_1 = new Uint32Array(ch1.buffer, ch1.byteOffset + 4500 * 4, 500);
    webaudio.fpSum = sum1;
    webaudio.fpFnv = fnv1a(new Uint8Array(ch1.buffer, ch1.byteOffset + 4500 * 4, 500 * 4));
    webaudio.fpWords = Array.from(u32_1.slice(0, 8)).map(x => x.toString(16).padStart(8, '0'));

    const ctx2 = new OfflineAudioContext(1, 1024, 48000);
    const osc2 = ctx2.createOscillator(); osc2.type = 'sine'; osc2.frequency.value = 440;
    const flt = ctx2.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 1000; flt.Q.value = 5;
    osc2.connect(flt); flt.connect(ctx2.destination); osc2.start(0);
    const buf2 = await ctx2.startRendering();
    const ch2 = buf2.getChannelData(0);
    webaudio.biquadFnv = fnv1a(new Uint8Array(ch2.buffer));
    webaudio.biquadWords = Array.from(new Uint32Array(ch2.buffer, 256 * 4, 8)).map(x => x.toString(16).padStart(8, '0'));

    const live = new AudioContext();
    webaudio.live = {
      sampleRate: live.sampleRate,
      baseLatency: live.baseLatency,
      outputLatency: live.outputLatency,
      maxChannelCount: live.destination.maxChannelCount,
    };
    await live.close();
  } catch (e) { webaudio.err = String(e); }
  out.webaudio = webaudio;

  // =========================================================================
  // 5. HTML FORM CONTROLS, SCROLLBARS, WINDOW CHROME
  // =========================================================================
  const forms = {};
  {
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:0;top:0;width:800px;visibility:hidden;font-family:initial;font-size:16px;';
    document.body.appendChild(host);
    const specs = [
      ['input_text', () => Object.assign(document.createElement('input'), { type: 'text' })],
      ['input_password', () => Object.assign(document.createElement('input'), { type: 'password' })],
      ['input_search', () => Object.assign(document.createElement('input'), { type: 'search' })],
      ['input_number', () => Object.assign(document.createElement('input'), { type: 'number' })],
      ['input_range', () => Object.assign(document.createElement('input'), { type: 'range' })],
      ['input_checkbox', () => Object.assign(document.createElement('input'), { type: 'checkbox' })],
      ['input_radio', () => Object.assign(document.createElement('input'), { type: 'radio' })],
      ['input_color', () => Object.assign(document.createElement('input'), { type: 'color' })],
      ['input_date', () => Object.assign(document.createElement('input'), { type: 'date' })],
      ['input_time', () => Object.assign(document.createElement('input'), { type: 'time' })],
      ['input_datetime', () => Object.assign(document.createElement('input'), { type: 'datetime-local' })],
      ['input_month', () => Object.assign(document.createElement('input'), { type: 'month' })],
      ['input_week', () => Object.assign(document.createElement('input'), { type: 'week' })],
      ['input_file', () => Object.assign(document.createElement('input'), { type: 'file' })],
      ['input_button', () => Object.assign(document.createElement('input'), { type: 'button', value: 'Click' })],
      ['input_submit', () => Object.assign(document.createElement('input'), { type: 'submit' })],
      ['select_one', () => { const s = document.createElement('select'); s.innerHTML = '<option>Option 1</option>'; return s; }],
      ['select_multi', () => { const s = document.createElement('select'); s.multiple = true; s.size = 3; s.innerHTML = '<option>A</option><option>B</option><option>C</option>'; return s; }],
      ['textarea', () => document.createElement('textarea')],
      ['button', () => Object.assign(document.createElement('button'), { textContent: 'Click' })],
      ['progress', () => Object.assign(document.createElement('progress'), { value: 0.5 })],
      ['meter', () => Object.assign(document.createElement('meter'), { value: 0.5 })],
    ];
    forms.rects = {};
    for (const [k, mk] of specs) {
      const el = mk();
      host.appendChild(el);
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      forms.rects[k] = { w: +r.width.toFixed(3), h: +r.height.toFixed(3), font: cs.fontFamily + ' ' + cs.fontSize };
    }
    const sc = document.createElement('div');
    sc.style.cssText = 'width:100px;height:100px;overflow:scroll;';
    host.appendChild(sc);
    forms.scrollbar = { w: sc.offsetWidth - sc.clientWidth, h: sc.offsetHeight - sc.clientHeight };
    host.remove();
    forms.windowFrame = {
      outerW: window.outerWidth, innerW: window.innerWidth, dw: window.outerWidth - window.innerWidth,
      outerH: window.outerHeight, innerH: window.innerHeight, dh: window.outerHeight - window.innerHeight,
    };
  }
  out.forms = forms;

  // =========================================================================
  // 6. CANVAS2D FILTERS / SHADOWS / EMOJI / CSS MEDIA / SYSTEM FONTS & COLORS
  // =========================================================================
  const visual = {};
  {
    const c = document.createElement('canvas'); c.width = 120; c.height = 60;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 120, 60);
    g.filter = 'blur(2px)'; g.fillStyle = '#e13020'; g.fillRect(10, 10, 40, 40);
    g.filter = 'none'; g.shadowBlur = 6; g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowOffsetX = 3; g.shadowOffsetY = 3;
    g.fillStyle = '#2070e0'; g.fillRect(65, 12, 35, 35);
    visual.filterShadowFnv = fnv1a(g.getImageData(0, 0, 120, 60).data);

    const emojis = ['😃', '👨‍👩‍👧‍👦', '🏳️‍🌈', '🫶', '🫠', '🐦‍🔥', '🍋‍🟩', '🫎', '🩷', '❤️‍🔥'];
    const ce = document.createElement('canvas'); ce.width = 48; ce.height = 48;
    const ge = ce.getContext('2d');
    visual.emojis = {};
    for (const em of emojis) {
      ge.clearRect(0, 0, 48, 48);
      ge.font = '32px Arial';
      const mt = ge.measureText(em);
      ge.fillText(em, 4, 36);
      const px = ge.getImageData(0, 0, 48, 48).data;
      let nonZero = 0; for (let i = 3; i < px.length; i += 4) if (px[i]) nonZero++;
      visual.emojis[em] = { w: +mt.width.toFixed(3), nonZeroPx: nonZero, fnv: fnv1a(px) };
    }

    const mqNames = [
      '(prefers-color-scheme: dark)', '(prefers-color-scheme: light)',
      '(prefers-contrast: more)', '(prefers-contrast: less)', '(prefers-contrast: no-preference)',
      '(forced-colors: active)', '(inverted-colors: inverted)',
      '(dynamic-range: high)', '(video-dynamic-range: high)',
      '(color-gamut: srgb)', '(color-gamut: p3)', '(color-gamut: rec2020)',
      '(pointer: fine)', '(pointer: coarse)', '(any-pointer: fine)',
      '(hover: hover)', '(any-hover: hover)', '(monochrome: 0)',
      '(prefers-reduced-motion: reduce)', '(prefers-reduced-transparency: reduce)',
      '(update: fast)', '(scripting: enabled)', '(overflow-block: scroll)', '(overflow-inline: scroll)',
    ];
    visual.mq = {};
    for (const q of mqNames) visual.mq[q] = matchMedia(q).matches;

    const sp = document.createElement('span');
    document.body.appendChild(sp);
    visual.sysFonts = {};
    for (const kw of ['caption', 'icon', 'menu', 'message-box', 'small-caption', 'status-bar']) {
      sp.style.font = kw;
      const cs = getComputedStyle(sp);
      visual.sysFonts[kw] = cs.fontFamily + ' | ' + cs.fontSize + ' | ' + cs.fontWeight;
    }
    const colNames = [
      'AccentColor', 'AccentColorText', 'ActiveText', 'ButtonBorder', 'ButtonFace', 'ButtonText',
      'Canvas', 'CanvasText', 'Field', 'FieldText', 'GrayText', 'Highlight', 'HighlightText',
      'LinkText', 'Mark', 'MarkText', 'SelectedItem', 'SelectedItemText', 'VisitedText',
      'ThreeDFace', 'ThreeDHighlight', 'ThreeDShadow', 'Window', 'WindowFrame', 'WindowText',
    ];
    visual.sysColors = {};
    for (const cn of colNames) {
      sp.style.color = ''; sp.style.color = cn;
      visual.sysColors[cn] = getComputedStyle(sp).color;
    }
    sp.remove();
  }
  out.visual = visual;

  // =========================================================================
  // 7. URL / UNC / INTL / TIMERS / MATH EDGE CASES
  // =========================================================================
  const misc = {};
  const urlCases = [
    ['c:/foo/bar'],
    ['file:///C|/foo'],
    ['file://server/share/a'],
    ['file:///C:/a\\\\b'],
    ['\\\\\\\\server\\\\share\\\\file', 'file:///C:/'],
    ['C:\\\\Windows\\\\System32', 'file:///'],
    ['a\\\\b', 'http://example.com/x/'],
    ['file:///etc/passwd'],
    ['foo', 'file:///C:/dir/'],
  ];
  misc.urls = {};
  for (const args of urlCases) {
    misc.urls[args.join(' | ')] = await catchMsg(() => {
      const u = args.length === 2 ? new URL(args[0], args[1]) : new URL(args[0]);
      return u.href;
    });
  }
  misc.intl = {
    dtf: new Intl.DateTimeFormat().resolvedOptions(),
    nf: new Intl.NumberFormat().resolvedOptions(),
    col: new Intl.Collator().resolvedOptions(),
    rtf: new Intl.RelativeTimeFormat().resolvedOptions(),
    lf: new Intl.ListFormat().resolvedOptions(),
    dn: new Intl.DisplayNames(undefined, { type: 'region' }).resolvedOptions(),
    pr: new Intl.PluralRules().resolvedOptions(),
    seg: new Intl.Segmenter().resolvedOptions(),
    sampleDate: new Date(2026, 0, 15, 13, 45, 0).toLocaleString(),
  };
  // Date.now() step histogram over 120ms
  {
    const deltas = [];
    const end = performance.now() + 120;
    let prev = Date.now();
    while (performance.now() < end) {
      const now = Date.now();
      if (now !== prev) { deltas.push(now - prev); prev = now; }
    }
    const hist = {};
    for (const d of deltas) hist[d] = (hist[d] || 0) + 1;
    misc.dateNowSteps = { count: deltas.length, min: Math.min(...deltas), max: Math.max(...deltas), hist };
  }
  // performance.now() min non-zero delta
  {
    let minD = Infinity;
    let prev = performance.now();
    for (let i = 0; i < 50000; i++) {
      const cur = performance.now();
      const d = cur - prev;
      if (d > 0 && d < minD) minD = d;
      prev = cur;
    }
    misc.perfNowMinDelta = +minD.toFixed(6);
  }
  // Math edge cases (V8 vs UCRT/glibc)
  misc.math = {
    sin_neg: Math.sin(-3e10),
    cos_neg: Math.cos(-30780.497322536891),
    pow: Math.pow(0.5, 0.3333333),
    exp: Math.exp(1.2345),
    tan: Math.tan(1e10),
    expm1: Math.expm1(1e-10),
    cbrt: Math.cbrt(2),
    sinh: Math.sinh(1),
    cssSin: (() => {
      const a = document.createElement('a');
      a.style.width = 'calc( 1px * ( sin( 66911823500 * ( 36781 / -0.55 * cos( -30780.497322536891 ) ) ) ) )';
      return a.style.width;
    })(),
  };
  out.misc = misc;

  // =========================================================================
  // 8. NAVIGATOR / WINDOW / PERMISSIONS / DEVICES / VOICES SURFACE
  // =========================================================================
  const surface = {};
  surface.navProtoKeys = Object.getOwnPropertyNames(Navigator.prototype).sort();
  const interestingGlobals = [
    'GPU', 'GPUAdapter', 'GPUAdapterInfo', 'GPUResourceTable', 'GPUSubgroupMatrixConfig',
    'USB', 'HID', 'Serial', 'Bluetooth', 'XRSystem', 'ML', 'EyeDropper', 'FontData',
    'queryLocalFonts', 'showOpenFilePicker', 'LaunchQueue', 'WindowControlsOverlay',
    'DocumentPictureInPicture', 'BarcodeDetector', 'NDEFReader', 'ContactsManager',
    'ContentIndex', 'PaymentRequest', 'NavigatorUAData', 'Profiler',
    'AudioEncoder', 'VideoEncoder', 'WebTransport', 'WebSocketStream', 'chrome',
  ];
  surface.globals = {};
  for (const g of interestingGlobals) surface.globals[g] = g in window;
  surface.chromeKeys = window.chrome ? Object.keys(window.chrome).sort() : null;

  const permNames = [
    'geolocation', 'notifications', 'push', 'midi', 'camera', 'microphone',
    'background-fetch', 'background-sync', 'persistent-storage', 'ambient-light-sensor',
    'accelerometer', 'gyroscope', 'magnetometer', 'clipboard-read', 'clipboard-write',
    'payment-handler', 'screen-wake-lock', 'window-management', 'local-fonts', 'storage-access',
    'compute-pressure', 'captured-surface-control', 'speaker-selection',
  ];
  surface.permissions = {};
  if (navigator.permissions) {
    for (const p of permNames) {
      surface.permissions[p] = await catchMsg(async () => (await navigator.permissions.query({ name: p })).state);
    }
  }
  surface.mediaDevices = await catchMsg(async () => {
    const ds = await navigator.mediaDevices.enumerateDevices();
    return ds.map(d => ({ kind: d.kind, hasLabel: !!d.label, hasId: !!d.deviceId }));
  });
  surface.storage = await catchMsg(async () => {
    const e = await navigator.storage.estimate();
    return { quotaGiB: Math.round((e.quota || 0) / (1024 ** 3)), hasBuckets: 'storageBuckets' in navigator };
  });
  surface.navProps = {
    platform: navigator.platform,
    vendor: navigator.vendor,
    pdfViewerEnabled: navigator.pdfViewerEnabled,
    webdriver: navigator.webdriver,
    maxTouchPoints: navigator.maxTouchPoints,
    doNotTrack: navigator.doNotTrack,
    globalPrivacyControl: navigator.globalPrivacyControl,
    languages: [...navigator.languages],
    pluginsLen: navigator.plugins?.length,
    canShareText: typeof navigator.canShare === 'function' ? navigator.canShare({ text: 'hi' }) : 'missing',
    btAvail: navigator.bluetooth ? await catchMsg(() => navigator.bluetooth.getAvailability()) : 'missing',
  };
  surface.keyboard = await catchMsg(async () => {
    const m = await navigator.keyboard.getLayoutMap();
    return {
      size: m.size,
      IntlBackslash: m.get('IntlBackslash') ?? null,
      Backslash: m.get('Backslash') ?? null,
      KeyQ: m.get('KeyQ') ?? null,
      KeyY: m.get('KeyY') ?? null,
      KeyZ: m.get('KeyZ') ?? null,
    };
  });
  surface.voices = await new Promise((resolve) => {
    const check = () => {
      const v = speechSynthesis.getVoices();
      if (v.length) { clearInterval(iv); clearTimeout(to); resolve(v.map(x => ({ n: x.name, l: x.lang, loc: x.localService }))); }
    };
    const iv = setInterval(check, 100);
    const to = setTimeout(() => { clearInterval(iv); resolve(speechSynthesis.getVoices().map(x => ({ n: x.name, l: x.lang, loc: x.localService }))); }, 2000);
    check();
  });
  out.surface = surface;
  return out;
}`;
