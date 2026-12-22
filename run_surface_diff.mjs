import fs from "node:fs";
import { chromium } from "playwright-core";

const outFile = process.argv[2] || "surface-win25.json";

export const PARITY_EVAL_FN = () => {
  const out = {
    ua: navigator.userAgent,
    dpr: window.devicePixelRatio,
    platform: navigator.platform,
    canvases: {},
    metrics: {},
    styleMetrics: {},
    hlsl: {},
    webgl: {},
  };

  // 1. Fingerprint.com exact 240x60 text canvas
  {
    const c = document.createElement("canvas");
    c.width = 240; c.height = 60;
    const g = c.getContext("2d");
    g.textBaseline = "alphabetic";
    g.fillStyle = "#f60";
    g.fillRect(100, 1, 62, 20);
    g.fillStyle = "#069";
    g.font = '11pt "Times New Roman"';
    const txt = "Cwm fjordbank gly \ud83d\ude03";
    g.fillText(txt, 2, 15);
    g.fillStyle = "rgba(102, 204, 0, 0.2)";
    g.font = "18pt Arial";
    g.fillText(txt, 4, 45);
    out.canvases.fp240x60 = c.toDataURL();
  }

  // 2. Pure text (no emoji) on alpha:true AND alpha:false canvases
  for (const [key, alpha] of [["pureTextAlpha", true], ["pureTextOpaque", false]]) {
    const c = document.createElement("canvas");
    c.width = 360; c.height = 160;
    const g = c.getContext("2d", { alpha });
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 360, 160);
    g.fillStyle = "#111111";
    g.font = "16px Arial";
    g.fillText("The quick brown fox jumps 0123456789", 8, 22);
    g.font = '14.6667px "Times New Roman"';
    g.fillText("Cwm fjordbank glyphs vext quiz", 8, 50);
    g.font = "12px Cambria";
    g.fillText("Cambria 12px EBLC bitmap strike test", 8, 78);
    g.font = "16px Cambria";
    g.fillText("Cambria 16px EBLC bitmap strike test", 8, 108);
    g.font = '14px "Segoe UI"';
    g.fillText("Segoe UI 14px Windows UI typography", 8, 138);
    out.canvases[key] = c.toDataURL();
  }

  // 3. Bold / Italic / Monospace / Serif canvas
  {
    const c = document.createElement("canvas");
    c.width = 360; c.height = 120;
    const g = c.getContext("2d");
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 360, 120);
    g.fillStyle = "#000000";
    g.font = "bold 16px Arial";
    g.fillText("Bold Arial 16px metric & raster", 8, 24);
    g.font = 'italic 16px "Times New Roman"';
    g.fillText("Italic Times New Roman 16px test", 8, 52);
    g.font = "15px Consolas";
    g.fillText("Consolas 15px 0O1lI {} [] ()", 8, 80);
    g.font = "16px Georgia";
    g.fillText("Georgia 16px serif kerning AV Wa", 8, 108);
    out.canvases.styledText = c.toDataURL();
  }

  // 4. Exhaustive Canvas2D + DOM metrics across 12 Windows fonts x 7 sizes
  const mc = document.createElement("canvas");
  const mg = mc.getContext("2d");
  const families = [
    "Arial", "Times New Roman", "Segoe UI", "Calibri", "Cambria",
    "Consolas", "Courier New", "Georgia", "Verdana", "Tahoma",
    "Trebuchet MS", "Palatino Linotype",
  ];
  const sizes = [11, 12, 14, 16, 24, 36, 72];
  const sample = "mmmmmmmmmmlli";

  for (const fam of families) {
    out.metrics[fam] = {};
    for (const sz of sizes) {
      mg.font = `${sz}px "${fam}"`;
      const m = mg.measureText(sample);
      const sp = document.createElement("span");
      sp.style.cssText = `position:absolute;left:-9999px;font:${sz}px "${fam}";white-space:nowrap;`;
      sp.textContent = sample;
      document.body.appendChild(sp);
      const r = sp.getBoundingClientRect();
      sp.remove();
      out.metrics[fam][sz] = {
        cw: m.width,
        dw: r.width,
        dh: r.height,
        fAsc: m.fontBoundingBoxAscent,
        fDesc: m.fontBoundingBoxDescent,
        aLeft: m.actualBoundingBoxLeft,
        aRight: m.actualBoundingBoxRight,
        aAsc: m.actualBoundingBoxAscent,
        aDesc: m.actualBoundingBoxDescent,
      };
    }
  }

  // Bold & italic metrics
  for (const spec of [
    "bold 16px Arial",
    "italic 16px Arial",
    'bold 16px "Times New Roman"',
    'italic 16px "Times New Roman"',
    'bold 16px "Segoe UI"',
    "bold 16px Georgia",
  ]) {
    mg.font = spec;
    const m = mg.measureText("The quick brown fox 0123456789");
    out.styleMetrics[spec] = {
      cw: m.width,
      fAsc: m.fontBoundingBoxAscent,
      fDesc: m.fontBoundingBoxDescent,
      aAsc: m.actualBoundingBoxAscent,
      aDesc: m.actualBoundingBoxDescent,
    };
  }

  // 5. HLSL WEBGL_debug_shaders 1:1 translation test (WebGL1 + WebGL2)
  const runGl = (kind, shaders) => {
    const c = document.createElement("canvas");
    c.width = 64; c.height = 64;
    const gl = c.getContext(kind);
    if (!gl) return { error: "no_context" };
    const dbgSh = gl.getExtension("WEBGL_debug_shaders");
    const dbgInf = gl.getExtension("WEBGL_debug_renderer_info");
    const res = {
      version: gl.getParameter(gl.VERSION),
      shadingLang: gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
      unmaskedVendor: dbgInf ? gl.getParameter(dbgInf.UNMASKED_VENDOR_WEBGL) : null,
      unmaskedRenderer: dbgInf ? gl.getParameter(dbgInf.UNMASKED_RENDERER_WEBGL) : null,
      extensions: (gl.getSupportedExtensions() || []).slice().sort(),
      hasDebugShaders: Boolean(dbgSh),
      translated: {},
    };
    if (dbgSh) {
      for (const [name, typeName, src] of shaders) {
        const sh = gl.createShader(typeName === "vs" ? gl.VERTEX_SHADER : gl.FRAGMENT_SHADER);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        const ok = gl.getShaderParameter(sh, gl.COMPILE_STATUS);
        res.translated[name] = {
          ok,
          log: ok ? "" : gl.getShaderInfoLog(sh),
          hlsl: ok ? dbgSh.getTranslatedShaderSource(sh) : null,
        };
        gl.deleteShader(sh);
      }
    }
    return res;
  };

  out.hlsl.webgl1 = runGl("webgl", [
    [
      "vs_basic",
      "vs",
      `attribute vec2 aPos;
       uniform mat4 uMvp;
       varying vec2 vUv;
       void main() {
         vUv = aPos * 0.5 + 0.5;
         gl_Position = uMvp * vec4(aPos, 0.0, 1.0);
       }`,
    ],
    [
      "fs_basic",
      "fs",
      `precision mediump float;
       uniform sampler2D uTex;
       uniform float uTime;
       varying vec2 vUv;
       void main() {
         vec4 c = texture2D(uTex, vUv);
         float w = sin(vUv.x * 6.2831853 + uTime) * 0.5 + 0.5;
         if (c.a < 0.01) discard;
         gl_FragColor = vec4(pow(c.rgb, vec3(w)), c.a);
       }`,
    ],
  ]);

  out.hlsl.webgl2 = runGl("webgl2", [
    [
      "vs_es3",
      "vs",
      `#version 300 es
       layout(location = 0) in vec3 aPos;
       layout(location = 1) in vec2 aUv;
       uniform mat4 uProj;
       out vec2 vUv;
       flat out int vId;
       void main() {
         vUv = aUv;
         vId = gl_VertexID;
         gl_Position = uProj * vec4(aPos, 1.0);
       }`,
    ],
    [
      "fs_es3",
      "fs",
      `#version 300 es
       precision highp float;
       uniform sampler2D uAlbedo;
       in vec2 vUv;
       flat in int vId;
       out vec4 fragColor;
       void main() {
         vec4 t = texture(uAlbedo, vUv);
         fragColor = vec4(t.rgb * float((vId & 3) + 1) * 0.25, 1.0);
       }`,
    ],
  ]);

  return out;
};

if (process.argv[1]?.endsWith("run_surface_diff.mjs")) {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: false,
    args: ["--window-size=1314,801", "--force-device-scale-factor=1", "--lang=en-US", "--use-gl=angle", "--use-angle=warp", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"],
  });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1314, height: 801 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto("about:blank");
    const res = await page.evaluate(PARITY_EVAL_FN);
    fs.writeFileSync(outFile, JSON.stringify(res, null, 2));
    console.log(
      `Wrote ${outFile}: ua=${res.ua} webgl1_exts=${res.hlsl.webgl1?.extensions?.length} webgl2_exts=${res.hlsl.webgl2?.extensions?.length} vs_basic_len=${res.hlsl.webgl1?.translated?.vs_basic?.hlsl?.length}`
    );
  } finally {
    await browser.close();
  }
}
