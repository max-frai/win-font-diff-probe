export const DEEP_PROBE_FN = async () => {
  const out = {};

  // 1. All 19 CSS system colors
  out.sysColors = {};
  const el = document.createElement("div");
  document.body.appendChild(el);
  for (const c of [
    "ActiveText","ButtonBorder","ButtonFace","ButtonText","Canvas","CanvasText",
    "Field","FieldText","GrayText","Highlight","HighlightText","LinkText",
    "Mark","MarkText","SelectedItem","SelectedItemText","VisitedText",
    "AccentColor","AccentColorText"
  ]) {
    el.style.color = c;
    out.sysColors[c] = getComputedStyle(el).color;
  }
  el.remove();

  // 2. CSS system fonts + generic families
  out.sysFonts = {};
  for (const kw of ["caption","icon","menu","message-box","small-caption","status-bar"]) {
    const d = document.createElement("div");
    d.style.font = kw;
    document.body.appendChild(d);
    const cs = getComputedStyle(d);
    out.sysFonts[kw] = { family: cs.fontFamily, size: cs.fontSize, weight: cs.fontWeight };
    d.remove();
  }
  out.genericFamilies = {};
  for (const fam of ["serif","sans-serif","monospace","cursive","fantasy","system-ui","math","emoji","ui-serif","ui-sans-serif","ui-monospace","ui-rounded"]) {
    const s = document.createElement("span");
    s.style.cssText = `font-family:${fam};font-size:16px;position:absolute;visibility:hidden;white-space:nowrap;`;
    s.textContent = "The quick brown fox jumps over 12345";
    document.body.appendChild(s);
    const r = s.getBoundingClientRect();
    out.genericFamilies[fam] = { w: +r.width.toFixed(4), h: +r.height.toFixed(4) };
    s.remove();
  }

  // 3. SpeechSynthesis voices (wait up to 2s)
  let voices = speechSynthesis.getVoices();
  if (!voices.length) {
    await new Promise(r => { speechSynthesis.onvoiceschanged = r; setTimeout(r, 2000); });
    voices = speechSynthesis.getVoices();
  }
  out.voices = {
    count: voices.length,
    localCount: voices.filter(v => v.localService).length,
    remoteCount: voices.filter(v => !v.localService).length,
    defaultVoice: voices.find(v => v.default)?.name || null,
    localVoices: voices.filter(v => v.localService).map(v => ({ name: v.name, lang: v.lang, def: v.default, uri: v.voiceURI })),
    firstRemote: voices.filter(v => !v.localService).slice(0, 5).map(v => ({ name: v.name, lang: v.lang })),
  };

  // 4. Navigator & Window API surface
  out.navProtoKeys = Object.getOwnPropertyNames(Navigator.prototype).sort();
  out.winChromeKeys = Object.keys(window.chrome || {}).sort();
  out.winOwnHas = {};
  for (const k of [
    "chrome","external","speechSynthesis","Bluetooth","USB","HID","Serial","GPU","NDEFReader",
    "BarcodeDetector","EyeDropper","FileSystemHandle","FontData","queryLocalFonts",
    "showOpenFilePicker","WindowControlsOverlay","VirtualKeyboard","Ink","DevicePosture",
    "DocumentPictureInPicture","LaunchQueue","Navigation","Scheduler","TrustedTypes",
    "SharedStorage","AttributionReporting","InterestGroup","Fence"
  ]) {
    out.winOwnHas[k] = k in window;
  }

  // 5. UA-CH high entropy
  out.uaData = navigator.userAgentData
    ? await navigator.userAgentData.getHighEntropyValues([
        "architecture","bitness","brands","formFactors","fullVersionList",
        "mobile","model","platform","platformVersion","uaFullVersion","wow64"
      ])
    : null;

  // 6. Intl surface
  out.intl = {
    calendars: Intl.supportedValuesOf ? Intl.supportedValuesOf("calendar").length : -1,
    collations: Intl.supportedValuesOf ? Intl.supportedValuesOf("collation").length : -1,
    currencies: Intl.supportedValuesOf ? Intl.supportedValuesOf("currency").length : -1,
    numberingSystems: Intl.supportedValuesOf ? Intl.supportedValuesOf("numberingSystem").length : -1,
    timeZones: Intl.supportedValuesOf ? Intl.supportedValuesOf("timeZone").length : -1,
    units: Intl.supportedValuesOf ? Intl.supportedValuesOf("unit").length : -1,
    resolved: Intl.DateTimeFormat().resolvedOptions(),
  };

  // 7. Media codecs + MediaSource + EME + devices
  const v = document.createElement("video");
  const a = document.createElement("audio");
  const mimes = [
    "audio/aac","audio/flac","audio/mpeg","audio/mp4; codecs=\"mp4a.40.2\"","audio/ogg; codecs=\"vorbis\"",
    "audio/ogg; codecs=\"opus\"","audio/wav; codecs=\"1\"","audio/webm; codecs=\"opus\"",
    "video/mp4; codecs=\"avc1.42E01E\"","video/mp4; codecs=\"avc1.640028\"","video/mp4; codecs=\"hvc1.1.6.L93.B0\"",
    "video/mp4; codecs=\"hev1.1.6.L93.B0\"","video/mp4; codecs=\"av01.0.05M.08\"",
    "video/webm; codecs=\"vp8\"","video/webm; codecs=\"vp9\"","video/webm; codecs=\"av01.0.05M.08\"",
    "video/ogg; codecs=\"theora\""
  ];
  out.canPlay = {};
  out.mediaSource = {};
  for (const m of mimes) {
    out.canPlay[m] = m.startsWith("audio") ? a.canPlayType(m) : v.canPlayType(m);
    out.mediaSource[m] = typeof MediaSource !== "undefined" ? MediaSource.isTypeSupported(m) : null;
  }
  out.eme = {};
  for (const ks of ["com.widevine.alpha","com.microsoft.playready","com.microsoft.playready.recommendation","org.w3.clearkey"]) {
    try {
      await navigator.requestMediaKeySystemAccess(ks, [{ initDataTypes: ["cenc"], videoCapabilities: [{ contentType: "video/mp4; codecs=\"avc1.42E01E\"" }] }]);
      out.eme[ks] = true;
    } catch { out.eme[ks] = false; }
  }
  out.mediaDevices = navigator.mediaDevices
    ? await navigator.mediaDevices.enumerateDevices().then(ds => ds.map(d => ({ kind: d.kind, hasId: !!d.deviceId, hasGid: !!d.groupId, label: d.label })))
    : null;

  // 8. Media queries & scrollbar
  const mq = q => matchMedia(q).matches;
  out.mq = {
    anyHover: mq("(any-hover: hover)"), anyPointerFine: mq("(any-pointer: fine)"),
    anyPointerCoarse: mq("(any-pointer: coarse)"), pointerFine: mq("(pointer: fine)"),
    pointerCoarse: mq("(pointer: coarse)"), hover: mq("(hover: hover)"),
    colorGamutSrgb: mq("(color-gamut: srgb)"), colorGamutP3: mq("(color-gamut: p3)"),
    colorGamutRec2020: mq("(color-gamut: rec2020)"), dynamicRangeHigh: mq("(dynamic-range: high)"),
    forcedColors: mq("(forced-colors: active)"), invertedColors: mq("(inverted-colors: inverted)"),
    monochrome: mq("(monochrome)"), prefersReducedMotion: mq("(prefers-reduced-motion: reduce)"),
    prefersContrastMore: mq("(prefers-contrast: more)"), prefersContrastLess: mq("(prefers-contrast: less)"),
    prefersColorSchemeDark: mq("(prefers-color-scheme: dark)"),
    prefersReducedTransparency: mq("(prefers-reduced-transparency: reduce)"),
    scriptingEnabled: mq("(scripting: enabled)"), updateFast: mq("(update: fast)"),
  };
  const sb = document.createElement("div");
  sb.style.cssText = "width:100px;height:100px;overflow:scroll;position:absolute;top:-9999px;";
  document.body.appendChild(sb);
  out.scrollbarWidth = sb.offsetWidth - sb.clientWidth;
  sb.remove();

  // 9. Exact FingerprintJS v4 50-font detection list
  const fpFonts = [
    "sans-serif-thin","ARNO PRO","Agency FB","Arabic Typesetting","Arial Unicode MS","AvantGarde Bk BT",
    "BankGothic Md BT","Batang","Bitstream Vera Sans Mono","Calibri","Century","Century Gothic",
    "Clarendon","EUROSTILE","Franklin Gothic","Futura Bk BT","Futura Md BT","GOTHAM","Gill Sans",
    "HELV","Haettenschweiler","Helvetica Neue","Humanst521 BT","Leelawadee","Letter Gothic",
    "Levenim MT","Lucida Bright","Lucida Sans","Menlo","MS Mincho","MS Outlook","MS Reference Specialty",
    "MS UI Gothic","MT Extra","MYRIAD PRO","Marlett","Meiryo UI","Microsoft Uighur","Minion Pro",
    "Monotype Corsiva","PMingLiU","Pristina","SCRIPTINA","Segoe UI Light","Serifa","SimHei",
    "Small Fonts","Staccato222 BT","TRAJAN PRO","Univers CE 55 Medium","Vrinda","ZWAdobeF"
  ];
  const baseFams = ["monospace", "sans-serif", "serif"];
  const span = document.createElement("span");
  span.style.cssText = "position:absolute;left:-9999px;font-size:48px;line-height:normal;";
  span.textContent = "mmMwWLliI0O&1";
  document.body.appendChild(span);
  const baseDims = {};
  for (const bf of baseFams) {
    span.style.fontFamily = bf;
    baseDims[bf] = [span.offsetWidth, span.offsetHeight];
  }
  out.fpFontsDetected = [];
  for (const f of fpFonts) {
    let hit = false;
    for (const bf of baseFams) {
      span.style.fontFamily = `'${f}', ${bf}`;
      if (span.offsetWidth !== baseDims[bf][0] || span.offsetHeight !== baseDims[bf][1]) { hit = true; break; }
    }
    if (hit) out.fpFontsDetected.push(f);
  }
  span.remove();

  // 10. Permissions + Misc + Screen frame + Audio
  out.perms = {};
  for (const p of ["accelerometer","background-sync","camera","clipboard-read","geolocation","microphone","midi","notifications","payment-handler","persistent-storage"]) {
    try { out.perms[p] = (await navigator.permissions.query({ name: p })).state; } catch (e) { out.perms[p] = "err:" + e.name; }
  }
  const ac = new AudioContext();
  out.audio = { baseLatency: ac.baseLatency, outputLatency: ac.outputLatency, sampleRate: ac.sampleRate, maxChannelCount: ac.destination.maxChannelCount };
  await ac.close();
  out.misc = {
    pdfViewerEnabled: navigator.pdfViewerEnabled,
    maxTouchPoints: navigator.maxTouchPoints,
    cookieEnabled: navigator.cookieEnabled,
    doNotTrack: navigator.doNotTrack,
    deviceMemory: navigator.deviceMemory,
    hardwareConcurrency: navigator.hardwareConcurrency,
    platform: navigator.platform,
    vendor: navigator.vendor,
    webdriver: navigator.webdriver,
    bluetoothAvail: navigator.bluetooth ? await navigator.bluetooth.getAvailability().catch(() => "err") : "missing",
    screenFrame: {
      w: screen.width, h: screen.height, aw: screen.availWidth, ah: screen.availHeight,
      ow: outerWidth, oh: outerHeight, iw: innerWidth, ih: innerHeight,
      dw: outerWidth - innerWidth, dh: outerHeight - innerHeight,
      taskbarH: screen.height - screen.availHeight,
    },
    storageQuota: navigator.storage ? (await navigator.storage.estimate()).quota : null,
  };

  return out;
};
