import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import { chromium } from "playwright-core";

const outFile = process.argv[2] || "surface-win25.json";
const HTML = `<!doctype html><html><head><meta charset="utf-8"></head><body><div id="t">ok</div></body></html>`;

const PROBE_FN = async () => {
  const out = {};
  const c = document.createElement("canvas");
  c.width = 120; c.height = 48;
  const g = c.getContext("2d");
  g.font = '24px "Segoe UI Emoji"';
  g.fillText("\ud83d\ude03\ud83d\udc68\u200d\ud83d\udc69\u200d\ud83d\udc67\u200d\ud83d\udc66\u2764\ufe0f\u200d\ud83d\udd25", 4, 34);
  out.emojiPng = c.toDataURL();
  const em = g.measureText("\ud83d\ude03");
  out.em24 = { w: em.width, l: em.actualBoundingBoxLeft, r: em.actualBoundingBoxRight, a: em.actualBoundingBoxAscent, d: em.actualBoundingBoxDescent };
  g.font = '11pt "Times New Roman"';
  out.pos_emoji = 2 + g.measureText("Cwm fjordbank gly ").width;
  const em11 = g.measureText("\ud83d\ude03");
  out.em11 = { w: em11.width, l: em11.actualBoundingBoxLeft, r: em11.actualBoundingBoxRight, a: em11.actualBoundingBoxAscent, d: em11.actualBoundingBoxDescent };
  g.font = "16px Arial";
  out.pos_k = 8 + g.measureText("The quic").width;
  out.pos_w = 8 + g.measureText("The quick bro").width;
  out.pos_x = 8 + g.measureText("The quick brown fo").width;
  g.font = "16px Georgia";
  out.pos_geo_A = 8 + g.measureText("Georgia 16px serif kerning ").width;
  return out;
};

const srv = http.createServer((req, res) => { res.writeHead(200, { "Content-Type": "text/html" }); res.end(HTML); });
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
const port = srv.address().port;
let dwriteVer = "";
try {
  dwriteVer = execFileSync("powershell", ["-NoProfile", "-Command",
    "(Get-Item C:\\Windows\\System32\\DWrite.dll).VersionInfo | Select-Object FileVersion,ProductVersion | ConvertTo-Json"
  ]).toString().trim();
} catch (e) { dwriteVer = String(e); }

const browser = await chromium.launch({ channel: "chrome", headless: false, args: ["--window-size=1280,720"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "load" });
const res = await page.evaluate(PROBE_FN);
res.dwriteVer = dwriteVer;
await browser.close();
srv.close();
fs.writeFileSync(outFile, JSON.stringify(res, null, 2));
console.log("WROTE", outFile, "em24=", JSON.stringify(res.em24), "em11=", JSON.stringify(res.em11), "dwrite=", dwriteVer);
