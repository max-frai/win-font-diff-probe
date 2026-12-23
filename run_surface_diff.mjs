import fs from "node:fs";
import { chromium } from "playwright-core";
import { WEBGPU_PARITY_EVAL } from "./webgpu_parity.mjs";

const outFile = process.argv[2] || "surface-win25.json";
const browser = await chromium.launch({
  channel: "chrome",
  headless: false,
  args: ["--window-size=1314,801", "--force-device-scale-factor=1", "--lang=en-US", "--enable-unsafe-webgpu"],
});
try {
  const ctx = await browser.newContext({ viewport: { width: 1314, height: 801 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto("about:blank");
  const data = await page.evaluate(`(${WEBGPU_PARITY_EVAL})()`);
  fs.writeFileSync(outFile, JSON.stringify(data, null, 2));
  console.log("Wrote", outFile, "hasGpu=", data.hasGpu, "features=", data.mainFeatures?.length);
} finally {
  await browser.close();
}
