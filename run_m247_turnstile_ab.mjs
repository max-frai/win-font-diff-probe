import fs from "node:fs";
import { chromium } from "playwright-core";

function parseProxy(raw) {
  if (!raw) return null;
  const u = new URL(raw);
  return {
    server: `${u.protocol}//${u.hostname}:${u.port}`,
    username: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
  };
}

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
      rec.docResponses.push({ status: st, url: url.slice(0, 160) });
    }
    if (/stGetAI|stGetFreeWebsiteOverview|ai-scan\/submit/i.test(url)) {
      let snippet = "";
      try { snippet = (await res.text()).slice(0, 140); } catch {}
      rec.apiResponses.push({ status: st, method: res.request().method(), url: url.slice(0, 140), snippet });
    }
    if (/challenges\.cloudflare\.com/i.test(url)) {
      rec.cfEvents.push({ status: st, method: res.request().method(), url: url.slice(0, 140) });
    }
    if (/awswaf\.com|token\.awswaf|captcha\.awswaf|mp_verify/i.test(url)) {
      rec.wafEvents.push({ status: st, method: res.request().method(), url: url.slice(0, 140) });
    }
  });
  page.on("websocket", (ws) => {
    if (/cloudflare|awswaf/i.test(ws.url())) {
      rec.wsUrls.push(ws.url().slice(0, 160));
    }
  });
  page.on("requestfailed", (req) => {
    const url = req.url();
    if (/ahrefs|similarweb|cloudflare|awswaf/i.test(url)) {
      rec.failedReqs.push({ err: req.failure()?.errorText || "failed", url: url.slice(0, 120) });
    }
  });
  return rec;
}

async function inspectTurnstileDom(page) {
  return page.evaluate(() => {
    const iframes = [...document.querySelectorAll("iframe[src*='challenges.cloudflare.com'], iframe[title*='Cloudflare']")].map((f) => {
      const r = f.getBoundingClientRect();
      const cs = getComputedStyle(f);
      return { w: Math.round(r.width), h: Math.round(r.height), vis: cs.visibility };
    });
    const inputs = [...document.querySelectorAll("input[name='cf-turnstile-response']")].map((el) => (el.value || "").length);
    const btn = document.querySelector("form button[type=submit]");
    return { iframeCount: iframes.length, iframes, cfResponseLens: inputs, submitDisabled: btn ? !!btn.disabled : null };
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
  } catch (e) { out.traceErr = String(e?.message || e); }
  try {
    await page.goto("http://ip-api.com/json?fields=query,countryCode,org,as", { waitUntil: "domcontentloaded", timeout: 15000 });
    out.ipApi = JSON.parse(await page.evaluate(() => document.body?.innerText || "{}"));
  } catch (e) { out.ipApiErr = String(e?.message || e); }
  return out;
}

async function runSuite(label, proxy) {
  const res = { label, egressStart: null, egressEnd: null, chromeInfo: null, tests: {} };
  const browser = await chromium.launch({
    channel: "chrome",
    headless: false,
    proxy,
    ignoreDefaultArgs: ["--enable-automation"],
    args: ["--disable-blink-features=AutomationControlled", "--force-device-scale-factor=1", "--window-size=1366,820"],
  });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 });
    const p0 = await ctx.newPage();
    res.egressStart = await checkEgress(p0);
    res.chromeInfo = await p0.evaluate(() => ({
      ua: navigator.userAgent,
      webdriver: navigator.webdriver,
      hasGpu: !!navigator.gpu,
    }));
    await p0.close();

    // 1. Ahrefs AI Content Detector (passive observation — NO clicking Turnstile!)
    {
      const page = await ctx.newPage();
      const rec = attachNetRecorder(page);
      const t0 = Date.now();
      const t = { ok: false };
      try {
        await page.goto("https://ahrefs.com/writing-tools/ai-content-detector", { waitUntil: "domcontentloaded", timeout: 30000 });
        await page.waitForSelector("textarea", { timeout: 20000 });
        await page.waitForTimeout(1500);
        const cky = page.locator('[data-cky-tag="accept-button"]');
        if (await cky.isVisible().catch(() => false)) {
          await cky.click().catch(() => {});
          await page.waitForTimeout(400);
        }
        await page.fill("textarea", SAMPLE_TEXT);
        await page.waitForTimeout(600);
        await page.click("form button[type=submit]", { timeout: 10000 });
        for (let i = 0; i < 20; i++) {
          await page.waitForTimeout(1000);
          if (rec.apiResponses.length > 0) break;
        }
        t.domAfter = await inspectTurnstileDom(page);
        t.ok = rec.apiResponses.some((r) => r.status === 200);
      } catch (e) { t.error = String(e?.message || e); }
      t.elapsedMs = Date.now() - t0;
      t.net = rec;
      res.tests.ai_detect_ahrefs = t;
      await page.close();
    }

    // 2. Ahrefs Website Authority Checker (passive observation — NO clicking Turnstile!)
    {
      const page = await ctx.newPage();
      const rec = attachNetRecorder(page);
      const t0 = Date.now();
      const t = { ok: false };
      try {
        await page.goto("https://ahrefs.com/website-authority-checker", { waitUntil: "domcontentloaded", timeout: 30000 });
        await page.waitForSelector("form input[type=text]", { timeout: 20000 });
        await page.waitForTimeout(1200);
        await page.fill("form input[type=text]", "example.com");
        await page.waitForTimeout(500);
        await page.click("form button[type=submit]", { timeout: 10000 });
        for (let i = 0; i < 20; i++) {
          await page.waitForTimeout(1000);
          if (rec.apiResponses.length > 0) break;
        }
        t.domAfter = await inspectTurnstileDom(page);
        t.ok = rec.apiResponses.some((r) => r.status === 200);
      } catch (e) { t.error = String(e?.message || e); }
      t.elapsedMs = Date.now() - t0;
      t.net = rec;
      res.tests.ahrefs_authority = t;
      await page.close();
    }

    // 3. Similarweb (observe AWS WAF)
    {
      const page = await ctx.newPage();
      const rec = attachNetRecorder(page);
      const t0 = Date.now();
      const t = { ok: false };
      try {
        const resp = await page.goto("https://www.similarweb.com/website/openai.com/competitors/", { waitUntil: "domcontentloaded", timeout: 30000 });
        t.initialStatus = resp?.status() ?? null;
        await page.waitForTimeout(10000);
        const cookies = await ctx.cookies("https://www.similarweb.com");
        t.wafCookies = cookies.filter((c) => /waf|aws/i.test(c.name)).map((c) => ({ name: c.name, len: c.value.length }));
        t.title = await page.title();
        t.ok = t.initialStatus === 200 || (rec.docResponses.some((d) => d.status === 200 && /similarweb\.com\/website/.test(d.url)));
      } catch (e) { t.error = String(e?.message || e); }
      t.elapsedMs = Date.now() - t0;
      t.net = rec;
      res.tests.similarweb = t;
      await page.close();
    }

    const pEnd = await ctx.newPage();
    res.egressEnd = await checkEgress(pEnd);
    await pEnd.close();
  } finally {
    await browser.close();
  }
  return res;
}

const m247 = parseProxy(process.env.M247_PROBE_PROXY || "");
const resi = parseProxy(process.env.RESI_PROBE_PROXY || "");
if (!m247) {
  console.error("Missing M247_PROBE_PROXY");
  process.exit(1);
}

const report = {
  platform: process.platform,
  startedAt: new Date().toISOString(),
  runs: {},
};
report.runs.m247 = await runSuite("m247", m247);
if (resi) {
  report.runs.residential = await runSuite("residential", resi);
}
report.finishedAt = new Date().toISOString();

const outPath = process.argv[2] || "m247-ab-win25.json";
fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
for (const [k, r] of Object.entries(report.runs)) {
  console.log("=== RUN:", k, "===");
  console.log(JSON.stringify({
    webdriver: r.chromeInfo?.webdriver,
    ipStart: r.egressStart?.ipApi || r.egressStart?.ip,
    ipEnd: r.egressEnd?.ipApi || r.egressEnd?.ip,
    ai_detect_ahrefs: { ok: r.tests.ai_detect_ahrefs?.ok, api: r.tests.ai_detect_ahrefs?.net?.apiResponses, pat: r.tests.ai_detect_ahrefs?.net?.cfEvents?.filter(e=>e.url.includes('/pat/')), dom: r.tests.ai_detect_ahrefs?.domAfter },
    ahrefs_authority: { ok: r.tests.ahrefs_authority?.ok, api: r.tests.ahrefs_authority?.net?.apiResponses, pat: r.tests.ahrefs_authority?.net?.cfEvents?.filter(e=>e.url.includes('/pat/')), dom: r.tests.ahrefs_authority?.domAfter },
    similarweb: { status: r.tests.similarweb?.initialStatus, ok: r.tests.similarweb?.ok, docs: r.tests.similarweb?.net?.docResponses, title: r.tests.similarweb?.title, wafCookies: r.tests.similarweb?.wafCookies },
  }, null, 2));
}
