import fs from "node:fs";
import http from "node:http";
import { chromium } from "playwright-core";
import { DEEP_PLATFORM_DIFF } from "./deep_platform_diff.mjs";

const outFile = process.argv[2] || "deep-platform-win25.json";

const WORKER_JS = `
const fnv1a = (bytes) => {
  let h = 0x811c9dc5 >>> 0;
  for (let i = 0; i < bytes.length; i++) { h ^= bytes[i]; h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
};
const safe = async (fn) => {
  try { return { ok: true, v: await fn() }; }
  catch (e) { return { ok: false, err: String(e && e.name ? e.name + ": " + e.message : e) }; }
};
async function runProbe() {
  const uad = navigator.userAgentData ? {
    brands: navigator.userAgentData.brands,
    mobile: navigator.userAgentData.mobile,
    platform: navigator.userAgentData.platform,
    high: await safe(() => navigator.userAgentData.getHighEntropyValues([
      "architecture", "bitness", "brands", "formFactors", "fullVersionList",
      "mobile", "model", "platform", "platformVersion", "uaFullVersion", "wow64",
    ])),
  } : null;

  const math = {
    sin1: Math.sin(1), sin1e20: Math.sin(1e20), cos1: Math.cos(1),
    tanNeg1e300: Math.tan(-1e300), acos0123: Math.acos(0.12312423423423424),
    exp1: Math.exp(1), expm1: Math.expm1(1), powPiNeg100: Math.pow(Math.PI, -100),
    sinh1: Math.sinh(1), acosh1e300: Math.acosh(1e300), cbrt100: Math.cbrt(100),
  };

  const oc2d = await safe(() => {
    const oc = new OffscreenCanvas(240, 60);
    const ctx = oc.getContext("2d");
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#f60"; ctx.fillRect(10, 1, 62, 20);
    ctx.fillStyle = "#069"; ctx.font = "14px 'Segoe UI'";
    ctx.fillText("Cwm fjordbank gly \\u{1F603}", 2, 20);
    ctx.fillStyle = "rgba(102, 204, 0, 0.7)"; ctx.font = "18px Arial";
    ctx.fillText("Hello 0123456789", 4, 48);
    const px = ctx.getImageData(0, 0, 240, 60).data;
    ctx.font = "16px 'Segoe UI'";
    const m = ctx.measureText("Hg\\u0416\\u4E2D\\u{1F603}fi 0123");
    return {
      pxHash: fnv1a(px),
      w: +m.width.toFixed(4),
      fbA: +m.fontBoundingBoxAscent.toFixed(4),
      fbD: +m.fontBoundingBoxDescent.toFixed(4),
    };
  });

  const ocWgl2 = await safe(() => {
    const oc = new OffscreenCanvas(64, 64);
    const gl = oc.getContext("webgl2");
    if (!gl) return { present: false };
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const dbgSh = gl.getExtension("WEBGL_debug_shaders");
    let isHlsl = null;
    if (dbgSh) {
      const fs = gl.createShader(gl.FRAGMENT_SHADER);
      gl.shaderSource(fs, "#version 300 es\\nprecision highp float; out vec4 o; void main(){ o = vec4(1.0); }");
      gl.compileShader(fs);
      const src = dbgSh.getTranslatedShaderSource(fs) || "";
      isHlsl = src.includes("HLSL") || src.includes("SV_Target");
    }
    return {
      present: true,
      vendor: gl.getParameter(gl.VENDOR),
      renderer: gl.getParameter(gl.RENDERER),
      unmaskedVendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : null,
      unmaskedRenderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null,
      extsCount: (gl.getSupportedExtensions() || []).length,
      maxSamples: gl.getParameter(gl.MAX_SAMPLES),
      isHlsl,
    };
  });

  const gpu = await safe(async () => {
    if (!navigator.gpu) return { present: false };
    const ad = await navigator.gpu.requestAdapter();
    const fb = await navigator.gpu.requestAdapter({ forceFallbackAdapter: true });
    return {
      present: true,
      preferredCanvasFormat: navigator.gpu.getPreferredCanvasFormat(),
      adapter: ad ? {
        vendor: ad.info.vendor, architecture: ad.info.architecture,
        subgroupMinSize: ad.info.subgroupMinSize, subgroupMaxSize: ad.info.subgroupMaxSize,
        isFallbackAdapter: ad.info.isFallbackAdapter,
        featuresCount: ad.features.size,
      } : null,
      fallbackPresent: !!fb,
    };
  });

  return {
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    languages: [...navigator.languages],
    hardwareConcurrency: navigator.hardwareConcurrency,
    deviceMemory: navigator.deviceMemory,
    webdriver: navigator.webdriver,
    userAgentData: uad,
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    locale: Intl.DateTimeFormat().resolvedOptions().locale,
    tzOffset: new Date(2026, 0, 15).getTimezoneOffset(),
    math,
    oc2d,
    ocWgl2,
    gpu,
  };
}
`;

const CROSS_HTML = `<!doctype html><script>
(async () => {
  const ad = navigator.gpu ? await navigator.gpu.requestAdapter().catch(() => null) : null;
  const uad = navigator.userAgentData ? await navigator.userAgentData.getHighEntropyValues(["platform","platformVersion","architecture","bitness","wow64"]).catch(() => null) : null;
  parent.postMessage({
    __crossProbe: true,
    payload: {
      origin: location.origin,
      ua: navigator.userAgent,
      platform: navigator.platform,
      hc: navigator.hardwareConcurrency,
      dm: navigator.deviceMemory,
      langs: [...navigator.languages],
      webdriver: navigator.webdriver,
      uad,
      tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
      gpu: ad ? { vendor: ad.info.vendor, arch: ad.info.architecture, features: ad.features.size } : null,
    }
  }, "*");
})();
</script>`;

function makeServer(isCross = false) {
  return http.createServer((req, res) => {
    if (isCross) {
      res.writeHead(200, { "Content-Type": "text/html" });
      return res.end(CROSS_HTML);
    }
    if (req.url === "/worker.js") {
      res.writeHead(200, { "Content-Type": "application/javascript" });
      return res.end(WORKER_JS + "\nrunProbe().then(r => postMessage(r));\n");
    }
    if (req.url === "/shared-worker.js") {
      res.writeHead(200, { "Content-Type": "application/javascript" });
      return res.end(WORKER_JS + "\nonconnect = (e) => { const p = e.ports[0]; p.onmessage = () => runProbe().then(r => p.postMessage(r)); };\n");
    }
    if (req.url === "/echo-headers") {
      const order = [];
      for (let i = 0; i < req.rawHeaders.length; i += 2) order.push(req.rawHeaders[i]);
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ httpVersion: req.httpVersion, order, headers: req.headers }));
    }
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end("<!doctype html><html><head><meta charset='utf-8'></head><body>ok</body></html>");
  });
}

const srv1 = makeServer(false);
const srv2 = makeServer(true);
await Promise.all([
  new Promise(r => srv1.listen(0, "127.0.0.1", r)),
  new Promise(r => srv2.listen(0, "127.0.0.1", r)),
]);
const port1 = srv1.address().port;
const port2 = srv2.address().port;

const browser = await chromium.launch({
  channel: "chrome",
  headless: false,
  args: [
    "--window-size=1314,801",
    "--force-device-scale-factor=1",
    "--lang=en-US",
    "--enable-unsafe-webgpu",
    "--disable-blink-features=WebGPUExperimentalFeatures,WebGPUExperimentalResourceTable,GlobalPrivacyControl",
  ],
});
try {
  // viewport: null preserves real OS outer/inner browser chrome height!
  const ctx = await browser.newContext({ viewport: null });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port1}/`, { waitUntil: "load" });
  const data = await page.evaluate(`(${DEEP_PLATFORM_DIFF})({ crossOriginUrl: "http://127.0.0.1:${port2}/" })`);
  fs.writeFileSync(outFile, JSON.stringify(data, null, 2));
  console.log(
    "Wrote", outFile,
    "winOwn=", data.globals.windowOwnCount,
    "gpu=", data.webgpuMain?.adapters?.default?.info?.vendor,
    "fbGpu=", data.webgpuMain?.adapters?.fallback?.present,
    "voices=", data.mediaAndSpeech?.voices?.v?.total,
    "chromeH=", data.windowAndPerf?.window?.chromeH
  );
} finally {
  await browser.close();
  srv1.close();
  srv2.close();
}
