import fs from "node:fs";
import { chromium } from "playwright-core";

const proxyRaw = process.env.M247_PROBE_PROXY || "";
if (!proxyRaw) {
  console.error("Missing M247_PROBE_PROXY");
  process.exit(1);
}
const u = new URL(proxyRaw);
const proxy = {
  server: `${u.protocol}//${u.hostname}:${u.port}`,
  username: decodeURIComponent(u.username),
  password: decodeURIComponent(u.password),
};

const SAMPLE_TEXT =
  "Over the past decade, municipal transit agencies across North America have quietly replaced paper fare cards with contactless account-based ticketing systems. While the transition reduced boarding delays during rush hour, it also forced operators to rethink cash accessibility for unbanked commuters. Several cities addressed this gap by installing retail reload kiosks at neighborhood grocery stores and capping daily fares automatically so occasional riders never pay more than monthly pass holders. Early ridership audits suggest that fare capping increased off-peak weekend trips by nearly twelve percent without eroding overall farebox recovery.";

function attachNetRecorder(page) {
  const rec = {
    docResponses: [],
    apiResponses: [],
    cfEvents: [],
    wafEvents: [],
    wsUrls: [],
    failedReqs: [],
  };
  page.on("response", async (res) => {
    const url = res.url();
    const st = res.status();
    const rt = res.request().resourceType();
    if (rt === "document") {
      rec.docResponses.push({ status: st, url: url.slice(0, 180) });
    }
    if (/stGetAI|stGetFreeWebsiteOverview|ai-scan\/submit/i.test(url)) {
      let snippet = "";
      try { snippet = (await res.text()).slice(0, 160); } catch {}
      rec.apiResponses.push({ status: st, method: res.request().method(), url: url.slice(0, 160), snippet });
    }
    if (/challenges\.cloudflare\.com/i.test(url)) {
      rec.cfEvents.push({ status: st, method: res.request().method(), url: url.slice(0, 180) });
    }
    if (/awswaf\.com|token\.awswaf|captcha\.awswaf|mp_verify/i.test(url)) {
      rec.wafEvents.push({ status: st, method: res.request().method(), url: url.slice(0, 180) });
    }
  });
  page.on("websocket", (ws) => {
    if (/cloudflare|awswaf/i.test(ws.url())) {
      rec.wsUrls.push(ws.url().slice(0, 180));
    }
  });
  page.on("requestfailed", (req) => {
    const url = req.url();
    if (/ahrefs|copyleaks|similarweb|cloudflare|awswaf/i.test(url)) {
      rec.failedReqs.push({ err: req.failure()?.errorText || "failed", url: url.slice(0, 140) });
    }
  });
  return rec;
}

async function inspectTurnstileDom(page) {
  return page.evaluate(() => {
    const iframes = [...document.querySelectorAll("iframe[src*='challenges.cloudflare.com'], iframe[title*='Cloudflare']")].map((f) => {
      const r = f.getBoundingClientRect();
      const cs = getComputedStyle(f);
      return {
        src: (f.getAttribute("src") || "").slice(0, 140),
        w: Math.round(r.width),
        h: Math.round(r.height),
        vis: cs.visibility,
        disp: cs.display,
      };
    });
    const inputs = [...document.querySelectorAll("input[name='cf-turnstile-response']")].map((el) => ({
      len: (el.value || "").length,
    }));
    const btn = document.querySelector("form button[type=submit]");
    return {
      iframeCount: iframes.length,
      iframes,
      cfResponseInputs: inputs,
      submitBtnDisabled: btn ? !!btn.disabled : null,
      submitBtnText: btn ? (btn.textContent || "").trim().slice(0, 60) : null,
      title: document.title,
    };
  });
}

async function checkEgress(page) {
  const out = {};
  try {
    await page.goto("https://1.1.1.1/cdn-cgi/trace", { waitUntil: "domcontentloaded", timeout: 20000 });
    const txt = await page.evaluate(() => document.body?.innerText || "");
    for (const line of txt.split("\n")) {
      const [k, v] = line.split("=");
      if (k && v) out[k.trim()] = v.trim();
    }
  } catch (e) {
    out.traceErr = String(e?.message || e);
  }
  try {
    await page.goto("http://ip-api.com/json?fields=query,countryCode,org,as", { waitUntil: "domcontentloaded", timeout: 15000 });
    out.ipApi = JSON.parse(await page.evaluate(() => document.body?.innerText || "{}"));
  } catch (e) {
    out.ipApiErr = String(e?.message || e);
  }
  return out;
}

const report = {
  platform: process.platform,
  startedAt: new Date().toISOString(),
  egressStart: null,
  egressEnd: null,
  chromeInfo: null,
  tests: {},
};

const browser = await chromium.launch({
  channel: "chrome",
  headless: false,
  proxy,
  args: ["--force-device-scale-factor=1", "--window-size=1366,820"],
});

try {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 });
  const p0 = await ctx.newPage();
  report.egressStart = await checkEgress(p0);
  report.chromeInfo = await p0.evaluate(async () => {
    let gpu = null;
    try {
      if (navigator.gpu) {
        const ad = await navigator.gpu.requestAdapter();
        gpu = ad ? { hasAdapter: true, info: ad.info ? { vendor: ad.info.vendor, arch: ad.info.architecture, device: ad.info.device, desc: ad.info.description } : null } : { hasAdapter: false };
      }
    } catch (e) {
      gpu = { err: String(e) };
    }
    return { ua: navigator.userAgent, webdriver: navigator.webdriver, gpu };
  });
  await p0.close();

  // Test 1: Ahrefs AI Content Detector (passive observation — NO clicking Turnstile!)
  {
    const page = await ctx.newPage();
    const rec = attachNetRecorder(page);
    const t0 = Date.now();
    const res = { ok: false };
    try {
      await page.goto("https://ahrefs.com/writing-tools/ai-content-detector", { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForSelector("textarea", { timeout: 20000 });
      await page.waitForTimeout(1500);
      const cky = page.locator('[data-cky-tag="accept-button"]');
      if (await cky.isVisible().catch(() => false)) {
        await cky.click().catch(() => {});
        await page.waitForTimeout(500);
      }
      await page.fill("textarea", SAMPLE_TEXT);
      await page.waitForTimeout(600);
      await page.click("form button[type=submit]", { timeout: 10000 });
      // Passively observe for 22s whether invisible Turnstile auto-passes or escalates to interactive challenge
      for (let i = 0; i < 22; i++) {
        await page.waitForTimeout(1000);
        if (rec.apiResponses.length > 0) break;
      }
      res.domAfter = await inspectTurnstileDom(page);
      res.ok = rec.apiResponses.some((r) => r.status === 200);
    } catch (e) {
      res.error = String(e?.message || e);
    }
    res.elapsedMs = Date.now() - t0;
    res.net = rec;
    report.tests.ai_detect_ahrefs = res;
    await page.close();
  }

  // Test 2: Ahrefs Website Authority Checker (passive observation — NO clicking Turnstile!)
  {
    const page = await ctx.newPage();
    const rec = attachNetRecorder(page);
    const t0 = Date.now();
    const res = { ok: false };
    try {
      await page.goto("https://ahrefs.com/website-authority-checker", { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForSelector("form input[type=text]", { timeout: 20000 });
      await page.waitForTimeout(1200);
      await page.fill("form input[type=text]", "example.com");
      await page.waitForTimeout(500);
      await page.click("form button[type=submit]", { timeout: 10000 });
      for (let i = 0; i < 22; i++) {
        await page.waitForTimeout(1000);
        if (rec.apiResponses.length > 0) break;
      }
      res.domAfter = await inspectTurnstileDom(page);
      res.ok = rec.apiResponses.some((r) => r.status === 200);
    } catch (e) {
      res.error = String(e?.message || e);
    }
    res.elapsedMs = Date.now() - t0;
    res.net = rec;
    report.tests.ahrefs_authority = res;
    await page.close();
  }

  // Test 3: Copyleaks AI Detector Embedded (passive observation — NO clicking Turnstile!)
  {
    const page = await ctx.newPage();
    const rec = attachNetRecorder(page);
    const t0 = Date.now();
    const res = { ok: false };
    try {
      await page.goto("https://app.copyleaks.com/v1/scan/ai/embedded", { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForSelector("textarea, [contenteditable='true']", { timeout: 20000 });
      await page.waitForTimeout(2000);
      const ta = page.locator("textarea").first();
      if (await ta.isVisible().catch(() => false)) {
        await ta.fill(SAMPLE_TEXT);
      } else {
        await page.locator("[contenteditable='true']").first().fill(SAMPLE_TEXT);
      }
      await page.waitForTimeout(800);
      const scanBtn = page.locator("button:has-text('Scan'), button[type=submit]").first();
      await scanBtn.click({ timeout: 10000 });
      for (let i = 0; i < 22; i++) {
        await page.waitForTimeout(1000);
        if (rec.apiResponses.length > 0) break;
      }
      res.domAfter = await inspectTurnstileDom(page);
      res.ok = rec.apiResponses.some((r) => r.status >= 200 && r.status < 300);
    } catch (e) {
      res.error = String(e?.message || e);
    }
    res.elapsedMs = Date.now() - t0;
    res.net = rec;
    report.tests.ai_detect_copyleaks = res;
    await page.close();
  }

  // Test 4: Similarweb (observe AWS WAF 200 vs 405 / challenge.js / captcha.js)
  {
    const page = await ctx.newPage();
    const rec = attachNetRecorder(page);
    const t0 = Date.now();
    const res = { ok: false };
    try {
      const resp = await page.goto("https://www.similarweb.com/website/openai.com/competitors/", { waitUntil: "domcontentloaded", timeout: 30000 });
      res.initialStatus = resp?.status() ?? null;
      await page.waitForTimeout(10000);
      const cookies = await ctx.cookies("https://www.similarweb.com");
      res.wafCookies = cookies.filter((c) => /waf|aws/i.test(c.name)).map((c) => ({ name: c.name, len: c.value.length }));
      res.title = await page.title();
      res.bodySnippet = await page.evaluate(() => (document.body?.innerText || "").slice(0, 240));
      res.ok = res.initialStatus === 200;
    } catch (e) {
      res.error = String(e?.message || e);
    }
    res.elapsedMs = Date.now() - t0;
    res.net = rec;
    report.tests.similarweb = res;
    await page.close();
  }

  const pEnd = await ctx.newPage();
  report.egressEnd = await checkEgress(pEnd);
  await pEnd.close();
} finally {
  await browser.close();
}

report.finishedAt = new Date().toISOString();
const outPath = process.argv[2] || "m247-ab-win25.json";
fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  egressStart: report.egressStart?.ipApi || report.egressStart?.ip,
  egressEnd: report.egressEnd?.ipApi || report.egressEnd?.ip,
  ai_detect_ahrefs: { ok: report.tests.ai_detect_ahrefs?.ok, api: report.tests.ai_detect_ahrefs?.net?.apiResponses, cf: report.tests.ai_detect_ahrefs?.net?.cfEvents?.length, dom: report.tests.ai_detect_ahrefs?.domAfter },
  ahrefs_authority: { ok: report.tests.ahrefs_authority?.ok, api: report.tests.ahrefs_authority?.net?.apiResponses, cf: report.tests.ahrefs_authority?.net?.cfEvents?.length, dom: report.tests.ahrefs_authority?.domAfter },
  ai_detect_copyleaks: { ok: report.tests.ai_detect_copyleaks?.ok, api: report.tests.ai_detect_copyleaks?.net?.apiResponses, cf: report.tests.ai_detect_copyleaks?.net?.cfEvents?.length, dom: report.tests.ai_detect_copyleaks?.domAfter },
  similarweb: { status: report.tests.similarweb?.initialStatus, title: report.tests.similarweb?.title, wafCookies: report.tests.similarweb?.wafCookies, wafEvents: report.tests.similarweb?.net?.wafEvents },
}, null, 2));
