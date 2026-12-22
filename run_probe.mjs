import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, statSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";

const mode = process.argv[2] || "headless"; // "headless" | "headed"
const outFile = process.argv[3] || `probe-${os.platform()}-${mode}.json`;

function findChromeExecutable() {
  const candidates = process.platform === "win32"
    ? [
        "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
        "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
        "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
      ]
    : [
        "/qa-chrome/chrome",
        "/usr/bin/google-chrome",
        "/usr/bin/chromium",
      ];
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  return undefined;
}

function hashSystemFonts() {
  const dirs = process.platform === "win32"
    ? ["C:\\Windows\\Fonts"]
    : ["/usr/share/fonts", "/usr/local/share/fonts"];
  const want = [
    "segoeui.ttf", "segoeuib.ttf", "seguiemj.ttf", "arial.ttf", "arialbd.ttf",
    "times.ttf", "consola.ttf", "calibri.ttf", "cambria.ttc", "verdana.ttf",
    "georgia.ttf", "tahoma.ttf", "trebuc.ttf", "comic.ttf", "impact.ttf", "cour.ttf",
  ];
  const out = {};
  for (const dir of dirs) {
    if (!existsSync(dir)) continue;
    for (const f of want) {
      const fp = path.join(dir, f);
      if (existsSync(fp)) {
        const buf = readFileSync(fp);
        out[f] = {
          size: statSync(fp).size,
          sha256: createHash("sha256").update(buf).digest("hex"),
        };
      }
    }
  }
  return out;
}

const html = readFileSync(path.resolve("probe.html"), "utf8");
const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(html);
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;

const exe = findChromeExecutable();
console.log(`Launching Chrome (${mode}) executable=${exe || "bundled"} on ${os.platform()} ${os.release()}`);

const browser = await chromium.launch({
  executablePath: exe,
  headless: mode !== "headed",
  args: [
    "--window-size=1366,768",
    "--force-device-scale-factor=1",
    "--no-sandbox",
  ],
});

try {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "load", timeout: 30_000 });
  await page.waitForFunction(() => Boolean(window.__PROBE_RESULT__), null, { timeout: 30_000 });
  const result = await page.evaluate(() => window.__PROBE_RESULT__);
  const full = {
    env: {
      platform: os.platform(),
      release: os.release(),
      arch: os.arch(),
      mode,
      executable: exe || "bundled",
      capturedAt: new Date().toISOString(),
    },
    fontFiles: hashSystemFonts(),
    probe: result,
  };
  writeFileSync(outFile, JSON.stringify(full, null, 2));
  console.log("WROTE", outFile, "UA=", result.meta.userAgent);
  console.log("SUMMARY Segoe UI 72px:", JSON.stringify({
    dom: result.domFonts["Segoe UI"][72],
    tm: result.textMetrics["Segoe UI"][72],
    sysMenu: result.systemFonts.menu,
    canvasTrue: { colorRatio: result.canvasText.alphaTrue.colorRatio, avgLuma: result.canvasText.alphaTrue.avgEdgeLuma, nonBg: result.canvasText.alphaTrue.nonBg },
    canvasFalse: { colorRatio: result.canvasText.alphaFalse.colorRatio, avgLuma: result.canvasText.alphaFalse.avgEdgeLuma, nonBg: result.canvasText.alphaFalse.nonBg },
    webgl: result.webgl2 ? { renderer: result.webgl2.unmaskedRenderer, line: result.webgl2.aliasedLineWidthRange, pt: result.webgl2.aliasedPointSizeRange, tf: result.webgl2.maxTransformFeedbackInterleavedComponents } : null,
  }));
} finally {
  await browser.close();
  server.close();
}
