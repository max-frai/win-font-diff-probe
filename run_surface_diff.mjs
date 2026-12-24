import fs from "node:fs";
import http from "node:http";
import { chromium } from "playwright-core";
import { OS_DIFF_PROBE } from "./os_diff_probe.mjs";

const outFile = process.argv[2] || "surface-win25.json";
const srv = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/html" });
  res.end("<!doctype html><html><body>ok</body></html>");
});
await new Promise(r => srv.listen(0, "127.0.0.1", r));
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
  const ctx = await browser.newContext({ viewport: { width: 1314, height: 801 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/`);
  const data = await page.evaluate(`(${OS_DIFF_PROBE})()`);
  fs.writeFileSync(outFile, JSON.stringify(data, null, 2));
  console.log(
    "Wrote", outFile,
    "errors=", Object.keys(data.errors || {}).length,
    "forms=", Object.keys(data.forms?.rects || {}).length,
    "voices=", data.surface?.voices?.length
  );
} finally {
  await browser.close();
  srv.close();
}
