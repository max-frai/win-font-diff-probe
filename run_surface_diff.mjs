import fs from "node:fs";
import { chromium } from "playwright-core";
import { PARITY_EVAL_FN } from "./parity_suite.mjs";

const outFile = process.argv[2] || "surface-win25.json";
async function runMode(extraArgs) {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: false,
    args: ["--window-size=1314,801", "--force-device-scale-factor=1", "--lang=en-US", ...extraArgs],
  });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1314, height: 801 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto("about:blank");
    return await page.evaluate(PARITY_EVAL_FN);
  } finally {
    await browser.close();
  }
}

const trueCpu = await runMode(["--disable-gpu", "--disable-gpu-compositing", "--disable-gpu-rasterization"]);
fs.writeFileSync(outFile, JSON.stringify({ trueCpu }));
console.log("Wrote trueCpu to", outFile);
