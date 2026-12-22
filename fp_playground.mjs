import fs from "node:fs";
import { chromium } from "playwright-core";

const outPath = process.argv[2] || "fp-win25.json";
const browser = await chromium.launch({
  channel: "chrome",
  headless: false,
  args: ["--force-device-scale-factor=1", "--window-size=1314,801"],
});
const ctx = await browser.newContext({ viewport: { width: 1314, height: 801 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.goto("https://demo.fingerprint.com/playground", { waitUntil: "domcontentloaded", timeout: 45000 });
let snap = null;
for (let i = 0; i < 35; i++) {
  await page.waitForTimeout(1500);
  snap = await page.evaluate(() => {
    const pres = Array.from(document.querySelectorAll("pre, code"))
      .map((e) => (e.textContent || "").trim())
      .filter((t) => t.length > 50);
    const body = document.body ? document.body.innerText : "";
    return { ready: pres.some((t) => t.includes("raw_device_attributes") || t.includes("tampering_ml_score")), pres, body: body.slice(0, 8000) };
  });
  if (snap.ready) break;
}
fs.writeFileSync(outPath, JSON.stringify(snap, null, 2));
console.log("Saved", outPath, "pres:", snap?.pres?.length);
await browser.close();
