import fs from "node:fs";
import { chromium } from "playwright-core";
import { SATURN_CANVAS_TEXT, SATURN_CANVAS_GEOM } from "./saturn_canvas_payload.mjs";

const outPath = process.argv[2] || "fp-win25-nowebgl.json";

async function runCase(name, initScript, extraArgs = []) {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: false,
    args: ["--force-device-scale-factor=1", "--window-size=1314,801", ...extraArgs],
  });
  const ctx = await browser.newContext({ viewport: { width: 1314, height: 801 }, deviceScaleFactor: 1 });
  if (initScript) await ctx.addInitScript(initScript);
  const page = await ctx.newPage();
  await page.goto("https://demo.fingerprint.com/playground", { waitUntil: "domcontentloaded", timeout: 45000 });
  let snap = null;
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(1500);
    snap = await page.evaluate(() => {
      const pres = Array.from(document.querySelectorAll("pre, code")).map((e) => (e.textContent || "").trim()).filter((t) => t.length > 50);
      return { ready: pres.some((t) => t.includes("tampering_ml_score")), pres };
    });
    if (snap.ready) break;
  }
  const full = snap?.pres?.find((t) => t.includes("tampering_ml_score")) || "";
  const summary = {};
  for (const k of ["tampering", "tampering_ml_score", "anomaly_score", "anti_detect_browser", "suspect_score", "virtual_machine_ml_score", "renderer_unmasked", "font_hash"]) {
    const m = full.match(new RegExp(`${k}:\\s*(".*?"|[0-9.eE+-]+|true|false|null)`));
    if (m) summary[k] = m[1];
  }
  const cm = full.match(/canvas:\s*\{([^}]+)\}/);
  if (cm) summary.canvas = cm[1].slice(0, 120);
  await browser.close();
  console.log(`CASE [${name}]:`, JSON.stringify(summary));
  return { name, summary };
}

const noopProxy = `(() => {
  const orig = HTMLCanvasElement.prototype.toDataURL;
  HTMLCanvasElement.prototype.toDataURL = new Proxy(orig, {
    apply(t, ta, a) { return Reflect.apply(t, ta, a); }
  });
})();`;

const saturnCanvasOnly = `(() => {
  const T = ${JSON.stringify(SATURN_CANVAS_TEXT)};
  const orig = HTMLCanvasElement.prototype.toDataURL;
  HTMLCanvasElement.prototype.toDataURL = new Proxy(orig, {
    apply(t, ta, a) {
      if (ta && ta.width === 240 && ta.height === 60) return T;
      return Reflect.apply(t, ta, a);
    }
  });
})();`;

const saturnCanvasBoth = `(() => {
  const T = ${JSON.stringify(SATURN_CANVAS_TEXT)};
  const G = ${JSON.stringify(SATURN_CANVAS_GEOM)};
  const orig = HTMLCanvasElement.prototype.toDataURL;
  HTMLCanvasElement.prototype.toDataURL = new Proxy(orig, {
    apply(t, ta, a) {
      if (ta && ta.width === 240 && ta.height === 60) return T;
      if (ta && ta.width === 122 && ta.height === 110) return G;
      return Reflect.apply(t, ta, a);
    }
  });
})();`;

// Also test real Win25 claiming Intel UHD 0x46A3 D3D11 + Saturn's 33 GL1 / 29 GL2 extensions (missing the 4 exts)
const saturnWebglExts = `(() => {
  const drop = new Set(['EXT_shader_texture_lod','WEBGL_polygon_mode','OVR_multiview2','WEBGL_provoking_vertex']);
  for (const P of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
    const oE = P.getSupportedExtensions;
    P.getSupportedExtensions = new Proxy(oE, {
      apply(t, ta, a) { return (Reflect.apply(t, ta, a) || []).filter(x => !drop.has(x)); }
    });
    const oP = P.getParameter;
    P.getParameter = new Proxy(oP, {
      apply(t, ta, a) {
        if (a[0] === 37445) return 'Google Inc. (Intel)';
        if (a[0] === 37446) return 'ANGLE (Intel, Intel(R) UHD Graphics (0x000046A3) Direct3D11 vs_5_0 ps_5_0, D3D11)';
        return Reflect.apply(t, ta, a);
      }
    });
  }
})();`;

const results = [];
results.push(await runCase("R0_NOOP_PROXY_CONTROL", noopProxy));
results.push(await runCase("R1_REAL_WIN25_PLUS_SATURN_CANVAS_TEXT", saturnCanvasOnly));
results.push(await runCase("R2_REAL_WIN25_PLUS_SATURN_CANVAS_TEXT_AND_GEOM", saturnCanvasBoth));
results.push(await runCase("R3_REAL_WIN25_PLUS_SATURN_WEBGL_MISSING4", saturnWebglExts));
fs.writeFileSync(outPath, JSON.stringify({ results }, null, 2));
