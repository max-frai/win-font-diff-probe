import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { chromium } from "playwright-core";

const outPath = process.argv[2] || "surface-win25.json";
const html = fs.readFileSync(path.resolve("surface_diff.html"), "utf8");
const srv = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(html);
});
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
const port = srv.address().port;

const browser = await chromium.launch({
  channel: "chrome",
  headless: false,
  args: ["--force-device-scale-factor=1", "--window-size=1314,801"],
});
const ctx = await browser.newContext({ viewport: { width: 1314, height: 801 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "load", timeout: 30000 });
await page.waitForFunction(() => document.title === "DIFF_DONE", { timeout: 20000 });
const data = await page.evaluate(() => window.__SURFACE_DIFF__);
fs.writeFileSync(outPath, JSON.stringify(data, null, 2));
console.log("Saved", outPath, "detectedFonts:", data.detectedFonts.length);
await browser.close();
srv.close();
