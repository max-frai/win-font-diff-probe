import fs from "node:fs";
import http from "node:http";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright-core";
import { MEGA_DIFF_PROBE_V2 } from "./mega_diff_probe_v2.mjs";

const outFile = process.argv[2] || "surface-win25.json";

let dwriteFallback = null;
try {
  execFileSync("pwsh", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "dump_dwrite_fallback.ps1", "win25-dwrite-fallback.json"], { stdio: "inherit" });
  dwriteFallback = JSON.parse(fs.readFileSync("win25-dwrite-fallback.json", "utf8"));
} catch (e) {
  dwriteFallback = { err: String(e) };
}

const srv = http.createServer((req, res) => {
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
    "--disable-blink-features=WebGPUExperimentalFeatures,WebGPUExperimentalResourceTable,GlobalPrivacyControl",
  ],
});
try {
  const ctx = await browser.newContext({ viewport: null });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "load" });
  const megaV2 = await page.evaluate(`(${MEGA_DIFF_PROBE_V2})()`);
  const payload = { dwriteFallback, megaV2 };
  fs.writeFileSync(outFile, JSON.stringify(payload));
  console.log("Wrote", outFile, "bytes=", fs.statSync(outFile).size, "elapsedMs=", megaV2.elapsedMs);
} finally {
  await browser.close();
  srv.close();
}
