import fs from "node:fs";
import http from "node:http";
import { chromium } from "playwright-core";
import { PHASE3_DEEP_PROBE } from "./phase3_deep_probe.mjs";

const outFile = process.argv[2] || "surface-win25.json";
const srv = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/html" });
  res.end("<!doctype html><html><head><meta charset='utf-8'></head><body>ok</body></html>");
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
  const ctx = await browser.newContext({ viewport: null });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "load" });
  const data = await page.evaluate(`(${PHASE3_DEEP_PROBE})()`);

  // Dispatch real input events onto #saturn-input-target (at 100..340, 100..140)
  await page.mouse.move(150, 120);
  await page.mouse.move(180, 120);
  await page.mouse.click(180, 120);
  await page.mouse.wheel(0, 100);
  await page.keyboard.press("KeyA");
  await page.waitForTimeout(150);
  data.inputEvents = await page.evaluate(() => window.__inputEvents);

  fs.writeFileSync(outFile, JSON.stringify(data, null, 2));
  console.log("Wrote", outFile, "events=", data.inputEvents?.length, "mathml=", data.mathml, "ice=", data.webrtcIce);
} finally {
  await browser.close();
  srv.close();
}
