import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import { chromium } from "playwright-core";

const outFile = process.argv[2] || "surface-win25.json";

const HTML = `<!doctype html><html><head><meta charset="utf-8"><style>
body { margin: 0; font-family: Arial; }
#target { width: 300px; height: 200px; background: #eee; }
</style></head><body><div id="target">probe</div></body></html>`;

const PROBE_FN = async () => {
  const fnv = (arr) => {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < arr.length; i++) { h ^= arr[i]; h = Math.imul(h, 16777619) >>> 0; }
    return h.toString(16).padStart(8, "0");
  };

  // === POINT 1: Canvas2D (gamma, ClearType, COLRv1 emoji, arc, gradient, filter, toBlob, webfont) ===
  const p1 = {};
  {
    const c = document.createElement("canvas");
    c.width = 240; c.height = 60;
    const g = c.getContext("2d");
    g.fillStyle = "#f60"; g.fillRect(100, 1, 62, 20);
    g.fillStyle = "#069"; g.font = '11pt "Times New Roman"';
    g.fillText("Cwm fjordbank gly \ud83d\ude03", 2, 15);
    g.fillStyle = "rgba(102, 204, 0, 0.2)"; g.font = "18pt Arial";
    g.fillText("Cwm fjordbank gly \ud83d\ude03", 4, 45);
    p1.fp240x60 = fnv(g.getImageData(0, 0, 240, 60).data);
    p1.fp240x60UrlLen = c.toDataURL().length;
  }
  {
    // Pure gradient + arc + shadow (no text)
    const c = document.createElement("canvas");
    c.width = 160; c.height = 120;
    const g = c.getContext("2d");
    const gr = g.createLinearGradient(0, 0, 160, 120);
    gr.addColorStop(0, "#ff2200"); gr.addColorStop(0.5, "#11aa44"); gr.addColorStop(1, "#0044ff");
    g.fillStyle = gr; g.fillRect(0, 0, 160, 120);
    g.beginPath(); g.arc(80, 60, 42.5, 0, Math.PI * 1.65); g.lineWidth = 5.5; g.strokeStyle = "#fff"; g.stroke();
    p1.geomGradArc = fnv(g.getImageData(0, 0, 160, 120).data);
  }
  {
    // Emoji only
    const c = document.createElement("canvas");
    c.width = 120; c.height = 48;
    const g = c.getContext("2d");
    g.font = '24px "Segoe UI Emoji"';
    g.fillText("\ud83d\ude03\ud83d\udc68\u200d\ud83d\udc69\u200d\ud83d\udc67\u200d\ud83d\udc66\u2764\ufe0f\u200d\ud83d\udd25", 4, 34);
    const d = g.getImageData(0, 0, 120, 48).data;
    let nz = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) nz++;
    p1.emoji = { hash: fnv(d), nz };
  }
  {
    // Pure black-on-white text alpha:true vs alpha:false (detects SK_GAMMA_SRGB vs 1.2/0.2)
    for (const [k, alpha] of [["textAlpha", true], ["textOpaque", false]]) {
      const c = document.createElement("canvas");
      c.width = 260; c.height = 40;
      const g = c.getContext("2d", { alpha });
      g.fillStyle = "#fff"; g.fillRect(0, 0, 260, 40);
      g.fillStyle = "#000"; g.font = "16px Arial";
      g.fillText("The quick brown fox 0123456789", 6, 26);
      const d = g.getImageData(0, 0, 260, 40).data;
      let rgbDiff = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] !== d[i+1] || d[i+1] !== d[i+2]) rgbDiff++;
      p1[k] = { hash: fnv(d), subpxCount: rgbDiff };
    }
  }
  {
    // SVG rasterization & getBBox + getComputedTextLength
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("width", "200"); svg.setAttribute("height", "50");
    const t = document.createElementNS(ns, "text");
    t.setAttribute("x", "5"); t.setAttribute("y", "25"); t.setAttribute("font-family", "Arial"); t.setAttribute("font-size", "16");
    t.textContent = "SVG text metric 012345 \ud83d\ude03";
    svg.appendChild(t); document.body.appendChild(svg);
    const bb = t.getBBox();
    p1.svgText = { len: +t.getComputedTextLength().toFixed(4), w: +bb.width.toFixed(4), h: +bb.height.toFixed(4) };
    svg.remove();
  }

  // === POINT 2: WebGL1 & WebGL2 (availability WITHOUT --enable-unsafe-swiftshader, renderer, 3D rendered pixel hash, MSAA) ===
  const p2 = {};
  for (const kind of ["webgl", "webgl2"]) {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const gl = c.getContext(kind, { antialias: true, preserveDrawingBuffer: true });
    if (!gl) { p2[kind] = { present: false }; continue; }
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const vsSrc = `attribute vec2 aPos; attribute vec3 aCol; varying vec3 vCol; void main(){ vCol=aCol; gl_Position=vec4(aPos,0.0,1.0); }`;
    const fsSrc = `precision mediump float; varying vec3 vCol; void main(){ vec3 c=vCol; float s=sin(gl_FragCoord.x*0.17)*cos(gl_FragCoord.y*0.23); gl_FragColor=vec4(abs(c+s*0.25), 1.0); }`;
    const mk = (type, src) => { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); return sh; };
    const pr = gl.createProgram();
    gl.attachShader(pr, mk(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(pr); gl.useProgram(pr);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -0.85, -0.75, 1, 0.1, 0.2,
       0.90, -0.40, 0.1, 1, 0.3,
      -0.10,  0.88, 0.2, 0.3, 1,
    ]), gl.STATIC_DRAW);
    const lPos = gl.getAttribLocation(pr, "aPos"), lCol = gl.getAttribLocation(pr, "aCol");
    gl.enableVertexAttribArray(lPos); gl.vertexAttribPointer(lPos, 2, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(lCol); gl.vertexAttribPointer(lCol, 3, gl.FLOAT, false, 20, 8);
    gl.clearColor(0.05, 0.1, 0.15, 1.0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const px = new Uint8Array(128 * 128 * 4);
    gl.readPixels(0, 0, 128, 128, gl.RGBA, gl.UNSIGNED_BYTE, px);
    p2[kind] = {
      present: true,
      vendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : null,
      renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null,
      exts: (gl.getSupportedExtensions() || []).length,
      pxHash: fnv(px),
      samples: gl.getParameter(gl.SAMPLES),
    };
  }
  // WebGPU
  try {
    const ad = navigator.gpu ? await navigator.gpu.requestAdapter() : null;
    const fb = navigator.gpu ? await navigator.gpu.requestAdapter({ forceFallbackAdapter: true }) : null;
    p2.webgpu = {
      ad: ad ? { vendor: ad.info.vendor, arch: ad.info.architecture, fb: ad.info.isFallbackAdapter, feats: ad.features.size } : null,
      fb: fb ? { vendor: fb.info.vendor, arch: fb.info.architecture, fb: fb.info.isFallbackAdapter, feats: fb.features.size } : null,
    };
  } catch (e) { p2.webgpu = { err: String(e) }; }

  // === POINT 3: WebRTC ICE/STUN behavior ===
  const p3 = { cands: [], err: null };
  try {
    const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.cloudflare.com:3478" }] });
    pc.createDataChannel("x");
    await new Promise((resolve) => {
      const t = setTimeout(resolve, 3500);
      pc.onicecandidate = (e) => {
        if (!e.candidate) { clearTimeout(t); resolve(); return; }
        p3.cands.push({ type: e.candidate.type, proto: e.candidate.protocol, addrKind: /\.local$/.test(e.candidate.address || "") ? "mdns" : (e.candidate.address ? "ip" : "none") });
      };
      pc.createOffer().then((o) => pc.setLocalDescription(o));
    });
    pc.close();
  } catch (e) { p3.err = String(e); }

  // === POINT 4: Window/Screen/Event/Media/Misc + Extra unchecked APIs ===
  const p4 = {
    ua: navigator.userAgent,
    platform: navigator.platform,
    hc: navigator.hardwareConcurrency,
    dm: navigator.deviceMemory,
    screen: { w: screen.width, h: screen.height, aw: screen.availWidth, ah: screen.availHeight, cd: screen.colorDepth, dpr: devicePixelRatio },
    win: { ow: outerWidth, oh: outerHeight, iw: innerWidth, ih: innerHeight, chromeW: outerWidth - innerWidth, chromeH: outerHeight - innerHeight, sx: screenX, sy: screenY },
    pointerRawUpdateSupported: "onpointerrawupdate" in window,
    deviceMemory: navigator.deviceMemory,
    touchPoints: navigator.maxTouchPoints,
    // Check WebAudio DynamicsCompressor & Oscillator
    audioSampleRate: new AudioContext().sampleRate,
    // Check MediaCapabilities & EME Widevine
    widevine: await (async () => {
      try {
        await navigator.requestMediaKeySystemAccess("com.widevine.alpha", [{ initDataTypes: ["cenc"], videoCapabilities: [{ contentType: 'video/mp4; codecs="avc1.42E01E"' }] }]);
        return "SUPPORTED";
      } catch (e) { return e.name; }
    })(),
    // Check Speech voices after 500ms
    voices: await new Promise((r) => {
      const read = () => speechSynthesis.getVoices().map((v) => ({ n: v.name, l: v.lang, loc: v.localService }));
      const v0 = read();
      if (v0.length) return r(v0);
      setTimeout(() => r(read()), 500);
    }),
  };

  return { p1, p2, p3, p4 };
};

const srv = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/html" });
  res.end(HTML);
});
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
const port = srv.address().port;

async function runMode(label, extraArgs) {
  const browser = await chromium.launch({
    executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    headless: false,
    args: ["--no-first-run", "--no-default-browser-check", "--window-size=1280,800", "--window-position=20,20", ...extraArgs],
  });
  const ctx = await browser.newContext({ viewport: null });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "load" });
  // Also attach PointerEvent/MouseEvent listener to test duplicate mousemove & coalesced events!
  await page.evaluate(() => {
    window.__evLog = [];
    const el = document.getElementById("target");
    for (const t of ["pointermove", "mousemove", "pointerdown", "mousedown", "click"]) {
      el.addEventListener(t, (e) => {
        window.__evLog.push({
          t,
          trusted: e.isTrusted,
          tsFrac: +(e.timeStamp % 1).toFixed(3),
          skew: +(e.timeStamp - performance.now()).toFixed(2),
          cx: e.clientX, cy: e.clientY,
          smcx: e.screenX - e.clientX, smcy: e.screenY - e.clientY,
          mx: e.movementX, my: e.movementY,
          p: e.pressure, w: e.width, h: e.height,
          coal: e.getCoalescedEvents ? e.getCoalescedEvents().length : -1,
        });
      });
    }
  });
  await page.mouse.move(80, 60);
  await page.mouse.move(80, 60); // duplicate same-coord move!
  await page.mouse.move(110, 75);
  await page.mouse.click(110, 75);
  const res = await page.evaluate(PROBE_FN);
  res.p4.evLog = await page.evaluate(() => window.__evLog);
  await browser.close();
  return res;
}

const out = {
  chromeVer: execFileSync("pwsh", ["-NoProfile", "-Command", '(Get-Item "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe").VersionInfo.ProductVersion'], { encoding: "utf8" }).trim(),
  stockWin25: await runMode("stock", []),
  swiftshaderWin25: await runMode("swiftshader", ["--use-gl=angle", "--use-angle=swiftshader-webgl", "--enable-unsafe-swiftshader"]),
};
fs.writeFileSync(outFile, JSON.stringify(out, null, 2));
console.log("STOCK_P2:", JSON.stringify(out.stockWin25.p2));
console.log("STOCK_P1:", JSON.stringify(out.stockWin25.p1));
console.log("STOCK_P3:", JSON.stringify(out.stockWin25.p3));
console.log("STOCK_P4_WIN:", JSON.stringify(out.stockWin25.p4.win), "widevine:", out.stockWin25.p4.widevine, "voices:", out.stockWin25.p4.voices.length);
console.log("STOCK_EV_COUNT:", out.stockWin25.p4.evLog.length, "evTypes:", out.stockWin25.p4.evLog.map(e => `${e.t}(${e.cx},${e.cy})`).join(", "));
console.log("SWIFTSHADER_P2:", JSON.stringify(out.swiftshaderWin25.p2));
srv.close();
