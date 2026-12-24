import fs from "node:fs";
import http from "node:http";
import { chromium } from "playwright-core";
import { PHASE4_DEEP_PROBE } from "./phase4_deep_probe.mjs";

const outFile = process.argv[2] || "surface-win25.json";
const SW_JS = `
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("message", async (e) => {
  const ds = [];
  let prev = performance.now();
  const deadline = prev + 40;
  while (performance.now() < deadline && ds.length < 150) {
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
  e.ports[0].postMessage({
    platform: navigator.platform,
    languages: navigator.languages,
    hwc: navigator.hardwareConcurrency,
    mem: navigator.deviceMemory,
    uad,
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    timerMin: min,
    timerErrFrom01: min !== null ? Math.abs(min - 0.1) : null,
  });
});
`;

const srv = http.createServer((req, res) => {
  if (req.url === "/sw.js") {
    res.writeHead(200, { "Content-Type": "application/javascript" });
    res.end(SW_JS);
    return;
  }
  res.writeHead(200, { "Content-Type": "text/html" });
  res.end("<!doctype html><html><head><meta charset='utf-8'></head><body>ok</body></html>");
});
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
const port = srv.address().port;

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
  const ctx = await browser.newContext({ viewport: null });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "load" });
  const data = await page.evaluate(`(${PHASE4_DEEP_PROBE})()`);
  fs.writeFileSync(outFile, JSON.stringify(data, null, 2));
  console.log("Wrote", outFile, "dtPlain=", data.lineEndings?.dtPlain, "audioLat=", data.audio?.latencies?.interactive);
} finally {
  await browser.close();
  srv.close();
}
