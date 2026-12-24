import fs from "node:fs";
import http from "node:http";
import { chromium } from "playwright-core";

const outFile = process.argv[2] || "surface-win25.json";

const CANVAS_5LAYER = `() => {
  const fnv1a = (bytes) => {
    let h = 0x811c9dc5 >>> 0;
    for (let i = 0; i < bytes.length; i++) { h ^= bytes[i]; h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(16).padStart(8, "0");
  };
  const layer = (draw) => {
    const c = document.createElement("canvas");
    c.width = 240; c.height = 60;
    const ctx = c.getContext("2d");
    draw(ctx);
    const d = ctx.getImageData(0, 0, 240, 60).data;
    let nonZero = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i]) nonZero++;
    return { hash: fnv1a(d), nonZero };
  };
  return {
    l1_rect: layer(ctx => { ctx.fillStyle = "#f60"; ctx.fillRect(10, 1, 62, 20); }),
    l2_arial_ascii: layer(ctx => { ctx.textBaseline = "alphabetic"; ctx.fillStyle = "rgba(102, 204, 0, 0.7)"; ctx.font = "18px Arial"; ctx.fillText("Hello 0123456789", 4, 48); }),
    l3_segoe_ascii: layer(ctx => { ctx.textBaseline = "alphabetic"; ctx.fillStyle = "#069"; ctx.font = "14px 'Segoe UI'"; ctx.fillText("Cwm fjordbank gly", 2, 20); }),
    l4_emoji_only: layer(ctx => { ctx.textBaseline = "alphabetic"; ctx.fillStyle = "#069"; ctx.font = "14px 'Segoe UI'"; ctx.fillText("\\u{1F603}", 10, 20); }),
    l5_gradient: layer(ctx => { const g = ctx.createLinearGradient(0, 0, 240, 60); g.addColorStop(0, "#123456"); g.addColorStop(0.5, "#abcdef"); g.addColorStop(1, "#654321"); ctx.fillStyle = g; ctx.fillRect(0, 0, 240, 60); }),
    l6_arc_aa: layer(ctx => { ctx.fillStyle = "#2288cc"; ctx.beginPath(); ctx.arc(100, 30, 25, 0, Math.PI * 2); ctx.fill(); }),
    l7_arial_opaque_bg: layer(ctx => { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, 240, 60); ctx.fillStyle = "#000"; ctx.font = "18px Arial"; ctx.fillText("Hello 0123456789", 4, 48); }),
    l8_alpha_false_arial: (() => {
      const c = document.createElement("canvas"); c.width = 240; c.height = 60;
      const ctx = c.getContext("2d", { alpha: false });
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, 240, 60);
      ctx.fillStyle = "#000"; ctx.font = "18px Arial"; ctx.fillText("Hello 0123456789", 4, 48);
      return { hash: fnv1a(ctx.getImageData(0, 0, 240, 60).data) };
    })(),
  };
}`;

const srv = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/html" });
  res.end("<!doctype html><html><body>ok</body></html>");
});
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const port = srv.address().port;

const browser = await chromium.launch({
  channel: "chrome",
  headless: false,
  args: [
    "--window-size=1314,801",
    "--force-device-scale-factor=1",
    "--lang=en-US",
    "--enable-unsafe-webgpu",
    "--disable-blink-features=WebGPUExperimentalFeatures,WebGPUExperimentalResourceTable,GlobalPrivacyControl",
  ],
});
try {
  const ctx = await browser.newContext({ viewport: null });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "load" });
  const canvas5 = await page.evaluate(`(${CANVAS_5LAYER})()`);

  let tlsPeet = null;
  try {
    await page.goto("https://tls.peet.ws/api/all", { waitUntil: "load", timeout: 20000 });
    tlsPeet = JSON.parse(await page.evaluate(() => document.body.innerText));
  } catch (e) {
    tlsPeet = { error: String(e) };
  }

  let tlsClean = null;
  try {
    await page.goto("https://tls.browserleaks.com/json", { waitUntil: "load", timeout: 20000 });
    tlsClean = JSON.parse(await page.evaluate(() => document.body.innerText));
  } catch (e) {
    tlsClean = { error: String(e) };
  }

  const out = { canvas5, tlsPeet, tlsClean };
  fs.writeFileSync(outFile, JSON.stringify(out, null, 2));
  console.log("Wrote", outFile, "ja4=", tlsPeet?.tls?.ja4, "akamai=", tlsPeet?.http2?.akamai_fingerprint);
} finally {
  await browser.close();
  srv.close();
}
