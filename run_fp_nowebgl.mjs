import fs from "node:fs";
import { chromium } from "playwright-core";

const outPath = process.argv[2] || "fp-win25-nowebgl.json";

async function runFpTest(name, extraArgs) {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: false,
    args: ["--force-device-scale-factor=1", "--window-size=1314,801", ...extraArgs],
  });
  const ctx = await browser.newContext({ viewport: { width: 1314, height: 801 }, deviceScaleFactor: 1 });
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
  for (const k of ["tampering", "tampering_ml_score", "anomaly_score", "anti_detect_browser", "suspect_score", "virtual_machine_ml_score", "bot", "bot_type", "renderer_unmasked", "font_hash"]) {
    const m = full.match(new RegExp(`${k}:\\s*(".*?"|[0-9.eE+-]+|true|false|null)`));
    if (m) summary[k] = m[1];
  }
  // Also inspect window/nav/doc extra keys + webgl + webgpu + speech
  const surface = await page.evaluate(async () => {
    const o = {
      winHasGPUResTable: "GPUResourceTable" in window,
      winHasSubgroupMatrix: "GPUSubgroupMatrixConfig" in window,
      winHasFence: "Fence" in window,
      docHasTopics: "browsingTopics" in Document.prototype,
      navHasGPC: "globalPrivacyControl" in Navigator.prototype,
      heap: performance.memory?.jsHeapSizeLimit || null,
      hc: navigator.hardwareConcurrency,
      dm: navigator.deviceMemory,
      voicesCount: speechSynthesis.getVoices().length,
      localVoicesCount: speechSynthesis.getVoices().filter(v => v.localService).length,
    };
    const g1 = document.createElement("canvas").getContext("webgl");
    const g2 = document.createElement("canvas").getContext("webgl2");
    if (g1) o.gl1Exts = (g1.getSupportedExtensions() || []).length;
    if (g2) { o.gl2Exts = (g2.getSupportedExtensions() || []).length; o.maxSamples = g2.getParameter(g2.MAX_SAMPLES); }
    return o;
  });
  await browser.close();
  console.log(`FP [${name}]:`, JSON.stringify({ summary, surface }));
  return { name, summary, surface };
}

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

const results = [];
results.push(await runFpTest("W0_STOCK_WIN25", []));
results.push(await runFpTest("W1_SATURN_ALL_FLAGS", [
  "--enable-unsafe-webgpu",
  "--disable-gpu-compositing",
  "--disable-gpu-rasterization",
  "--disable-gpu-shader-disk-cache",
  `--disable-features=${saturnDisableFeatures}`,
  `--enable-features=${saturnEnableFeatures}`,
  "--js-flags=--wasm-tiering-budget=52000000 --min-semi-space-size=16 --max-semi-space-size=64 --no-flush-bytecode",
  "--disable-site-isolation-trials",
  "--renderer-process-limit=3",
]));
results.push(await runFpTest("W2_UNSAFE_WEBGPU_AND_TOPICS", [
  "--enable-unsafe-webgpu",
  "--enable-features=BrowsingTopics,PrivacySandboxAdsAPIsOverride,PrivacySandboxAdsAPIsM1Override,InterestGroupStorage,Fledge,AdInterestGroupAPI,SharedStorageAPI",
]));
results.push(await runFpTest("W3_CPU_COMPOSITE_AND_JSFLAGS", [
  "--disable-gpu-compositing",
  "--disable-gpu-rasterization",
  "--js-flags=--wasm-tiering-budget=52000000 --min-semi-space-size=16 --max-semi-space-size=64 --no-flush-bytecode",
]));
fs.writeFileSync(outPath, JSON.stringify({ results }, null, 2));
console.log("Saved", outPath);
