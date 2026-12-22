import fs from "node:fs";
import { chromium } from "playwright-core";
import { SATURN_CANVAS_TEXT, SATURN_CANVAS_GEOM } from "./saturn_canvas_payload.mjs";

const outPath = process.argv[2] || "fp-win25-nowebgl.json";

async function runCase(name, initScript, extraArgs = [], cdpLinux = false) {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: false,
    ignoreDefaultArgs: ["--enable-automation"],
    args: [
      "--disable-blink-features=AutomationControlled",
      "--force-device-scale-factor=1",
      "--window-size=1314,801",
      ...extraArgs,
    ],
  });
  const ctx = await browser.newContext({ viewport: { width: 1314, height: 801 }, deviceScaleFactor: 1 });
  if (initScript) await ctx.addInitScript(initScript);
  const page = await ctx.newPage();
  if (cdpLinux) {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Emulation.setUserAgentOverride", {
      userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
      platform: "Linux x86_64",
      userAgentMetadata: {
        brands: [{ brand: "Google Chrome", version: "159" }, { brand: "Not/A)Brand", version: "8" }, { brand: "Chromium", version: "159" }],
        fullVersion: "159.0.8154.59",
        platform: "Linux",
        platformVersion: "6.12.0",
        architecture: "x86",
        model: "",
        mobile: false,
        bitness: "64",
        wow64: false,
      },
    });
  }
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
  for (const k of ["bot", "bot_type", "tampering", "tampering_ml_score", "anomaly_score", "anti_detect_browser", "suspect_score", "virtual_machine_ml_score", "os", "renderer_unmasked", "font_hash"]) {
    const m = full.match(new RegExp(`${k}:\\s*(".*?"|[0-9.eE+-]+|true|false|null)`));
    if (m) summary[k] = m[1];
  }
  const cm = full.match(/canvas:\s*\{([^}]+)\}/);
  if (cm) summary.canvas = cm[1].slice(0, 120);
  await browser.close();
  console.log(`CASE [${name}]:`, JSON.stringify(summary));
  return { name, summary };
}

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

const saturnDisableFeatures =
  "WebUIOmniboxPopup,WebUIOmniboxAimPopup,WebUIOmniboxFullPopup,OverlayScrollbar,FluentOverlayScrollbar," +
  "EnableHangWatcher,EnableHangWatcherOnGpuProcess,RendererHangWatcher,PreloadTopChromeWebUI,PreloadTopChromeWebUIHideWhenReady," +
  "HeapProfilerReporting,SamplingProfilerReporting,SegmentationPlatform,SegmentationPlatformUkmEngine,SegmentationPlatformWriteUmaToSqlDb," +
  "HistoryClustersOnDeviceClustering,HistoryClustersNavigationContextClustering,NavigationPredictor,LoadingPredictorUseLocalPredictions," +
  "PreconnectToSearch,TabHoverCardImages,LensOverlay,ScreenAIMainContentExtractionEnabled,ScreenAIOCREnabled,ContextualTasksSidePanel," +
  "ReadAnythingWithReadability,HighFramerateRequestFromClient,AudioServiceOutOfProcess,UseZstdForParkableStrings,HttpCacheZstdCompression," +
  "DnsOverHttpsUpgrade,NetworkErrorLogging,Reporting,EncryptedReporting,EncryptedReportingPipeline," +
  "PartitionAllocSchedulerLoopQuarantine,PartitionAllocWithAdvancedChecks,PartitionAllocEventuallyZeroFreedMemory," +
  "Btm,HeavyAdIntervention,HeavyAdPrivacyMitigations,HistoryEmbeddings,ShoppingList,PriceInsights,DiscountAutofill,MerchantTrust,Compose," +
  "MemorySaver,RendererSideContentDecoding,PersistentHistograms,EnforcePrivacySandboxAttestations,PrivacySandboxAdPrivacyUxDeprecation," +
  "ProtectedAudienceDeprecation,PartitionConnectionsByNetworkIsolationKey,SplitHostCacheByNetworkAnonymizationKey,PartitionNetworkStateByNetworkAnonymizationKey";
const saturnEnableFeatures =
  "WebBluetooth,LazyParseInlineStyleSheets,PrivacySandboxAdsAPIsOverride,PrivacySandboxAdsAPIsM1Override,BrowsingTopics," +
  "InterestGroupStorage,Fledge,AdInterestGroupAPI,SharedStorageAPI,V8ReduceConcurrentMarkingTasks,ConstructableStylesheetCache," +
  "PreventDuplicateImageDecodes,ClientSideDetectionKillswitch,PartitionAllocLargeThreadCacheSize,PartitionAllocLargeEmptySlotSpanRing," +
  "InMemoryCodeCache,ThrottleDisplayNoneAndVisibilityHiddenCrossOriginIframes";

const saturnFlags = [
  "--enable-unsafe-webgpu", "--disable-gpu-compositing", "--disable-gpu-rasterization", "--disable-gpu-shader-disk-cache",
  `--disable-features=${saturnDisableFeatures}`, `--enable-features=${saturnEnableFeatures}`,
  "--js-flags=--wasm-tiering-budget=52000000 --min-semi-space-size=16 --max-semi-space-size=64 --no-flush-bytecode",
  "--disable-site-isolation-trials", "--renderer-process-limit=3",
];

async function captureWin25All147(extraArgs = []) {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: false,
    ignoreDefaultArgs: ["--enable-automation"],
    args: [
      "--disable-blink-features=AutomationControlled",
      "--force-device-scale-factor=1",
      "--window-size=1314,801",
      ...saturnFlags,
      ...extraArgs,
    ],
  });
  const ctx = await browser.newContext({ viewport: { width: 1314, height: 801 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  let patched = false;
  await page.route("**/web/v4/**", async (route) => {
    const resp = await route.fetch();
    let body = await resp.text();
    const needle = "const[e,l]=await Promise.all([o(),R.then(e=>e())]);";
    if (body.includes(needle)) {
      body = body.replace(needle, needle + "window.__fp147={stage1:e,stage23:l};");
      patched = true;
    }
    await route.fulfill({ response: resp, body });
  });
  await page.goto("https://demo.fingerprint.com/playground", { waitUntil: "domcontentloaded", timeout: 45000 });
  for (let i = 0; i < 25; i++) {
    await page.waitForTimeout(1500);
    const ok = await page.evaluate(() => Boolean(window.__fp147) && document.body && document.body.innerText.includes("tampering_ml_score"));
    if (ok) break;
  }
  const data = await page.evaluate(() => {
    const pres = Array.from(document.querySelectorAll("pre, code")).map((e) => (e.textContent || "").trim()).filter((t) => t.length > 50);
    const full = pres.find((t) => t.includes("tampering_ml_score")) || "";
    const score = (full.match(/tampering_ml_score:\s*([0-9.eE+-]+)/) || [])[1] || null;
    const bot = (full.match(/bot:\s*(".*?")/) || [])[1] || null;
    return { score, bot, fp147: window.__fp147 || null };
  });
  await browser.close();
  console.log("Win25 patched:", patched, "score:", data.score, "bot:", data.bot, "keys:", Object.keys(data.fp147?.stage23 || {}).length);
  return { patched, ...data };
}

const win25_nowebgl = await captureWin25All147(["--disable-webgl", "--disable-webgl2", "--disable-gpu"]);
const win25_webgl = await captureWin25All147([]);
fs.writeFileSync(outPath, JSON.stringify({ win25_nowebgl, win25_webgl }, null, 2));
