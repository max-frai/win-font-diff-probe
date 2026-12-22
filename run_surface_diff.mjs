import fs from 'node:fs';
import { chromium } from 'playwright-core';

const outFile = process.argv[2] || 'surface-win25.json';
const browser = await chromium.launch({
  channel: 'chrome',
  headless: false,
  args: ['--window-size=1314,801', '--force-device-scale-factor=1', '--lang=en-US'],
});
try {
  const ctx = await browser.newContext({ viewport: null });
  const page = await ctx.newPage();
  await page.goto('about:blank');
  const res = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 240; c.height = 60;
    const g = c.getContext('2d');
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#f60';
    g.fillRect(100, 1, 62, 20);
    g.fillStyle = '#069';
    g.font = '11pt "Times New Roman"';
    const txt = 'Cwm fjordbank gly \ud83d\ude03';
    g.fillText(txt, 2, 15);
    g.fillStyle = 'rgba(102, 204, 0, 0.2)';
    g.font = '18pt Arial';
    g.fillText(txt, 4, 45);
    const dataUrl = c.toDataURL();

    const c2 = document.createElement('canvas');
    c2.width = 320; c2.height = 120;
    const g2 = c2.getContext('2d');
    g2.fillStyle = '#fff'; g2.fillRect(0, 0, 320, 120);
    g2.fillStyle = '#111';
    g2.font = '16px Arial'; g2.fillText('The quick brown fox 0123456789', 8, 22);
    g2.font = '14.6667px "Times New Roman"'; g2.fillText('Cwm fjordbank glyphs vext quiz', 8, 48);
    g2.font = '12px Cambria'; g2.fillText('Cambria 12px bitmap strike test', 8, 74);
    g2.font = '16px Cambria'; g2.fillText('Cambria 16px bitmap strike test', 8, 102);
    const pureTextPng = c2.toDataURL();

    const c3 = document.createElement('canvas');
    c3.width = 320; c3.height = 120;
    const g3 = c3.getContext('2d', { alpha: false });
    g3.fillStyle = '#fff'; g3.fillRect(0, 0, 320, 120);
    g3.fillStyle = '#111';
    g3.font = '16px Arial'; g3.fillText('The quick brown fox 0123456789', 8, 22);
    g3.font = '14.6667px "Times New Roman"'; g3.fillText('Cwm fjordbank glyphs vext quiz', 8, 48);
    g3.font = '12px Cambria'; g3.fillText('Cambria 12px bitmap strike test', 8, 74);
    g3.font = '16px Cambria'; g3.fillText('Cambria 16px bitmap strike test', 8, 102);
    const opaqueLcdPng = c3.toDataURL();

    const sizes = [12, 14, 16, 24, 36, 72];
    const families = ['Arial', 'Times New Roman', 'Segoe UI', 'Calibri', 'Cambria', 'Consolas', 'Georgia', 'Palatino Linotype'];
    const sample = 'mmmmmmmmmmlli';
    const metrics = {};
    for (const fam of families) {
      metrics[fam] = {};
      for (const sz of sizes) {
        g.font = `${sz}px "${fam}"`;
        const m = g.measureText(sample);
        const sp = document.createElement('span');
        sp.style.cssText = `position:absolute;font:${sz}px "${fam}";white-space:nowrap;`;
        sp.textContent = sample;
        document.body.appendChild(sp);
        const r = sp.getBoundingClientRect();
        sp.remove();
        metrics[fam][sz] = {
          cw: m.width, dw: r.width, dh: r.height,
          asc: m.fontBoundingBoxAscent, desc: m.fontBoundingBoxDescent,
        };
      }
    }
    return { dataUrl, pureTextPng, opaqueLcdPng, metrics };
  });
  fs.writeFileSync(outFile, JSON.stringify(res));
} finally {
  await browser.close();
}
