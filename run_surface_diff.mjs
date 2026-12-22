import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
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

const fontDir = "C:\\Windows\\Fonts";
const fontNames = [
  "arial.ttf", "arialbd.ttf", "ariali.ttf",
  "times.ttf", "timesbd.ttf", "timesi.ttf",
  "segoeui.ttf", "segoeuib.ttf", "seguiemj.ttf",
  "cambria.ttc", "consola.ttf", "georgia.ttf", "georgiab.ttf",
  "calibri.ttf", "verdana.ttf", "tahoma.ttf", "cour.ttf", "trebuc.ttf", "pala.ttf",
];
const fontHashes = {};
for (const fn of fontNames) {
  const p = path.join(fontDir, fn);
  if (fs.existsSync(p)) {
    const buf = fs.readFileSync(p);
    fontHashes[fn] = { size: buf.length, sha256: crypto.createHash("sha256").update(buf).digest("hex") };
  }
}

const gpuMode = await runMode([]);
const cpuMode = await runMode(["--disable-gpu-rasterization", "--disable-accelerated-2d-canvas"]);
const res = { fontHashes, gpuMode, cpuMode };
fs.writeFileSync(outFile, JSON.stringify(res));
console.log("Wrote", outFile, "fonts:", Object.keys(fontHashes).length);
