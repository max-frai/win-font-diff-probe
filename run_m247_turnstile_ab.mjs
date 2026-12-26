import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";

const outFile = process.argv[2] || "m247-ab-win25.json";
const rawSecret = process.env.M247_PROBE_PROXY || "";
if (!rawSecret) throw new Error("Missing M247_PROBE_PROXY tunnel payload");
const cfg = JSON.parse(Buffer.from(rawSecret, "base64").toString("utf8"));

const runPs = (cmd) =>
  execFileSync("pwsh", ["-NoProfile", "-Command", cmd], { stdio: "inherit" });

console.log("=== 1) Windows & Chrome version ===");
runPs(`[System.Environment]::OSVersion.VersionString; (Get-Item "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe").VersionInfo.ProductVersion`);

console.log("=== 2) Install & start TightVNC in Session 1 (loopback-only) ===");
runPs(`
  choco install tightvnc -y --no-progress --limit-output
  $reg = "HKCU:\\Software\\TightVNC\\Server"
  New-Item -Path $reg -Force | Out-Null
  New-ItemProperty -Path $reg -Name "RfbPort" -Value 5900 -PropertyType DWord -Force | Out-Null
  New-ItemProperty -Path $reg -Name "LoopbackOnly" -Value 1 -PropertyType DWord -Force | Out-Null
  New-ItemProperty -Path $reg -Name "AllowLoopback" -Value 1 -PropertyType DWord -Force | Out-Null
  New-ItemProperty -Path $reg -Name "UseVncAuthentication" -Value 0 -PropertyType DWord -Force | Out-Null
  New-ItemProperty -Path $reg -Name "AcceptHttpConnections" -Value 0 -PropertyType DWord -Force | Out-Null
  New-ItemProperty -Path $reg -Name "BlockRemoteInput" -Value 0 -PropertyType DWord -Force | Out-Null
  New-ItemProperty -Path $reg -Name "RunControlInterface" -Value 0 -PropertyType DWord -Force | Out-Null
  New-ItemProperty -Path $reg -Name "QueryAcceptOnTimeout" -Value 1 -PropertyType DWord -Force | Out-Null
  Stop-Service -Name tvnserver -ErrorAction SilentlyContinue
  Set-Service -Name tvnserver -StartupType Manual -ErrorAction SilentlyContinue
  Start-Process -FilePath "C:\\Program Files\\TightVNC\\tvnserver.exe" -ArgumentList "-run"
  Start-Sleep -Seconds 2
  $l = Get-NetTCPConnection -LocalPort 5900 -State Listen -ErrorAction SilentlyContinue
  if (-not $l) { throw "TightVNC not listening on 5900" }
  Write-Host "TightVNC listening on 127.0.0.1:5900"
`);

console.log("=== 3) Open restricted SSH tunnel (18800 proxy in, 18805 VNC out) ===");
const sshDir = path.join(os.tmpdir(), "vnc-ssh");
fs.mkdirSync(sshDir, { recursive: true });
const keyPath = path.join(sshDir, "id_ed25519");
const khPath = path.join(sshDir, "known_hosts");
fs.writeFileSync(keyPath, cfg.key.trim() + "\n", { encoding: "utf8" });
fs.writeFileSync(khPath, cfg.hostKey.trim() + "\n", { encoding: "utf8" });
execFileSync("icacls", [keyPath, "/inheritance:r", "/grant:r", `${process.env.USERNAME}:(R)`], { stdio: "ignore" });

const sshProc = spawn(
  "ssh.exe",
  [
    "-o", "BatchMode=yes",
    "-o", "StrictHostKeyChecking=yes",
    "-o", `UserKnownHostsFile=${khPath}`,
    "-o", "ServerAliveInterval=15",
    "-o", "ExitOnForwardFailure=yes",
    "-i", keyPath,
    "-N",
    "-L", "127.0.0.1:18800:127.0.0.1:18800",
    "-R", "127.0.0.1:18805:127.0.0.1:5900",
    `root@${cfg.host}`,
  ],
  { stdio: "inherit" }
);
await new Promise((r) => setTimeout(r, 3000));
if (sshProc.exitCode !== null) throw new Error("SSH tunnel failed: " + sshProc.exitCode);

const ipInfo = execFileSync("curl.exe", ["-s", "--max-time", "8", "-x", "http://127.0.0.1:18800", "https://ipinfo.io/json"], { encoding: "utf8" });
console.log("PROXY_EGRESS:", ipInfo.replace(/\s+/g, " "));

console.log("=== 4) Quick local-only timer/window parity probe (real Win25 Chrome) ===");
const srv = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/html" });
  res.end("<!doctype html><html><body>ok</body></html>");
});
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
const port = srv.address().port;
const browser = await chromium.launch({
  executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  headless: false,
  args: ["--no-first-run", "--no-default-browser-check", "--window-size=1280,800", "--window-position=20,20"],
});
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "load" });
const parity = await page.evaluate(async () => {
  const rafTs = [];
  await new Promise((done) => {
    let n = 0;
    const step = (ts) => { rafTs.push(ts); if (++n >= 20) done(); else requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
  const rafD = [];
  for (let i = 1; i < rafTs.length; i++) rafD.push(+(rafTs[i] - rafTs[i - 1]).toFixed(3));
  rafD.sort((a, b) => a - b);
  const st0 = [], st1 = [], mc = [];
  for (let i = 0; i < 8; i++) {
    let t0 = performance.now(); await new Promise((r) => setTimeout(r, 0)); st0.push(+(performance.now() - t0).toFixed(3));
    t0 = performance.now(); await new Promise((r) => setTimeout(r, 1)); st1.push(+(performance.now() - t0).toFixed(3));
    const ch = new MessageChannel(); t0 = performance.now();
    await new Promise((r) => { ch.port1.onmessage = () => r(); ch.port2.postMessage(1); });
    mc.push(+(performance.now() - t0).toFixed(3));
  }
  return {
    ua: navigator.userAgent,
    timeOrigin: performance.timeOrigin,
    timeOriginFrac: +(performance.timeOrigin % 1).toFixed(4),
    rafMedian: rafD[Math.floor(rafD.length / 2)],
    st0, st1,
    mcMedian: mc.sort((a, b) => a - b)[4],
    screen: { w: screen.width, h: screen.height, aw: screen.availWidth, ah: screen.availHeight },
    win: { ow: outerWidth, oh: outerHeight, iw: innerWidth, ih: innerHeight, chromeW: outerWidth - innerWidth, chromeH: outerHeight - innerHeight, sx: screenX, sy: screenY },
  };
});
console.log("WIN25_TIMER_PARITY:", JSON.stringify(parity));
fs.writeFileSync(outFile, JSON.stringify({ egress: JSON.parse(ipInfo), parity }, null, 2));
await browser.close();
srv.close();

console.log("=== 5) Launch clean real Windows 2025 Chrome through vpn-proton-1 (127.0.0.1:18800) ===");
const udd = "C:\\temp\\win25-vnc-profile";
fs.rmSync(udd, { recursive: true, force: true });
fs.mkdirSync(udd, { recursive: true });
spawn(
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  [
    `--user-data-dir=${udd}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--window-size=1280,800",
    "--window-position=10,10",
    "--proxy-server=http://127.0.0.1:18800",
    "--proxy-bypass-list=127.0.0.1,localhost",
    "https://example.com/",
  ],
  { detached: true, stdio: "ignore" }
).unref();

console.log("VNC_READY_FOR_USER (keeping desktop alive for ~4.5 minutes)");
for (let i = 0; i < 27; i++) {
  if (sshProc.exitCode !== null) throw new Error("SSH tunnel dropped");
  await new Promise((r) => setTimeout(r, 10000));
}
sshProc.kill();
