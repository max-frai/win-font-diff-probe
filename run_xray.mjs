import fs from "node:fs";
import { chromium } from "playwright-core";
import { XRAY_PROBE_FN } from "./xray_probe_fn.mjs";

const outPath = process.argv[2] || "xray-win25.json";
const browser = await chromium.launch({
  channel: "chrome",
  headless: false,
  args: ["--force-device-scale-factor=1", "--window-size=1314,801"],
});
const ctx = await browser.newContext({ viewport: { width: 1314, height: 801 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.goto("https://example.com/", { waitUntil: "domcontentloaded", timeout: 30000 });
const res = await page.evaluate(XRAY_PROBE_FN);
fs.writeFileSync(outPath, JSON.stringify(res, null, 2));
console.log("Wrote", outPath, "keys:", Object.keys(res).length);
await browser.close();
