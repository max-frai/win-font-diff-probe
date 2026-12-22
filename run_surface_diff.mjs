import fs from 'node:fs';
import { chromium } from 'playwright-core';

const outFile = process.argv[2] || 'surface-win25.json';
const browser = await chromium.launch({
  channel: 'chrome',
  headless: false,
  args: ['--window-size=1314,801', '--force-device-scale-factor=1', '--lang=en-US', '--use-gl=angle', '--use-angle=warp'],
});
try {
  const ctx = await browser.newContext({ viewport: null });
  const page = await ctx.newPage();
  await page.goto('about:blank');
  const data = await page.evaluate(() => {
    const out = {};
    for (const kind of ['webgl', 'webgl2']) {
      const c = document.createElement('canvas');
      const gl = c.getContext(kind);
      if (!gl) { out[kind] = null; continue; }
      const dbg = gl.getExtension('WEBGL_debug_shaders');
      const rinfo = gl.getExtension('WEBGL_debug_renderer_info');
      const renderer = rinfo ? gl.getParameter(rinfo.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      const testShader = (vsSrc, fsSrc) => {
        const vs = gl.createShader(gl.VERTEX_SHADER);
        gl.shaderSource(vs, vsSrc);
        gl.compileShader(vs);
        const fs = gl.createShader(gl.FRAGMENT_SHADER);
        gl.shaderSource(fs, fsSrc);
        gl.compileShader(fs);
        const res = {
          vsCompiled: gl.getShaderParameter(vs, gl.COMPILE_STATUS),
          fsCompiled: gl.getShaderParameter(fs, gl.COMPILE_STATUS),
          vsBeforeLink: dbg ? dbg.getTranslatedShaderSource(vs) : null,
          fsBeforeLink: dbg ? dbg.getTranslatedShaderSource(fs) : null,
        };
        const prog = gl.createProgram();
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        res.linked = gl.getProgramParameter(prog, gl.LINK_STATUS);
        res.vsAfterLink = dbg ? dbg.getTranslatedShaderSource(vs) : null;
        res.fsAfterLink = dbg ? dbg.getTranslatedShaderSource(fs) : null;
        return res;
      };
      const es1 = testShader(
        'attribute vec2 p; varying vec2 v; void main() { v = p; gl_Position = vec4(p, 0.0, 1.0); }',
        'precision mediump float; varying vec2 v; uniform vec4 u_color; void main() { gl_FragColor = vec4(v, u_color.b, 1.0); }'
      );
      const entry = { renderer, es1 };
      if (kind === 'webgl2') {
        entry.es3 = testShader(
          '#version 300 es\nin vec2 p;\nout vec2 v;\nvoid main() { v = p; gl_Position = vec4(p, 0.0, 1.0); }',
          '#version 300 es\nprecision highp float;\nin vec2 v;\nuniform vec4 u_color;\nout vec4 o;\nvoid main() { o = vec4(v, u_color.b, 1.0); }'
        );
      }
      out[kind] = entry;
    }
    return out;
  });
  fs.writeFileSync(outFile, JSON.stringify(data, null, 2));
} finally {
  await browser.close();
}
