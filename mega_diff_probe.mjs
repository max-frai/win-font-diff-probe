export const MEGA_DIFF_PROBE = async function () {
  const t0 = performance.now();
  const out = {};
  const r4 = (x) => (Number.isFinite(x) ? Math.round(x * 10000) / 10000 : String(x));

  // =========================================================================
  // 1. MASSIVE WebIDL & Global Property Descriptor Matrix (~6,500+ values)
  // =========================================================================
  try {
    const descOf = (obj) => {
      if (!obj) return null;
      const res = {};
      for (const k of Object.getOwnPropertyNames(obj).sort()) {
        if (k.startsWith("__pw") || k.startsWith("__playwright")) continue;
        try {
          const d = Object.getOwnPropertyDescriptor(obj, k);
          res[k] = `${d.enumerable ? "E" : ""}${d.configurable ? "C" : ""}${d.writable ? "W" : ""}${d.get ? "G" : ""}${d.set ? "S" : ""}:${d.get || d.set ? "acc" : typeof d.value}`;
        } catch {
          res[k] = "ERR";
        }
      }
      return res;
    };

    const protos = {};
    const targets = [
      ["window", window],
      ["Window.prototype", Window.prototype],
      ["Navigator.prototype", Navigator.prototype],
      ["NavigatorUAData.prototype", window.NavigatorUAData?.prototype],
      ["Screen.prototype", Screen.prototype],
      ["Document.prototype", Document.prototype],
      ["Element.prototype", Element.prototype],
      ["HTMLElement.prototype", HTMLElement.prototype],
      ["HTMLInputElement.prototype", HTMLInputElement.prototype],
      ["HTMLSelectElement.prototype", HTMLSelectElement.prototype],
      ["HTMLCanvasElement.prototype", HTMLCanvasElement.prototype],
      ["CanvasRenderingContext2D.prototype", CanvasRenderingContext2D.prototype],
      ["OffscreenCanvas.prototype", window.OffscreenCanvas?.prototype],
      ["WebGLRenderingContext.prototype", WebGLRenderingContext.prototype],
      ["WebGL2RenderingContext.prototype", WebGL2RenderingContext.prototype],
      ["GPU.prototype", window.GPU?.prototype],
      ["GPUAdapter.prototype", window.GPUAdapter?.prototype],
      ["GPUDevice.prototype", window.GPUDevice?.prototype],
      ["AudioContext.prototype", AudioContext.prototype],
      ["BaseAudioContext.prototype", BaseAudioContext.prototype],
      ["OfflineAudioContext.prototype", OfflineAudioContext.prototype],
      ["Performance.prototype", Performance.prototype],
      ["PerformanceNavigationTiming.prototype", PerformanceNavigationTiming.prototype],
      ["PerformanceResourceTiming.prototype", PerformanceResourceTiming.prototype],
      ["Event.prototype", Event.prototype],
      ["UIEvent.prototype", UIEvent.prototype],
      ["MouseEvent.prototype", MouseEvent.prototype],
      ["PointerEvent.prototype", PointerEvent.prototype],
      ["KeyboardEvent.prototype", KeyboardEvent.prototype],
      ["WheelEvent.prototype", WheelEvent.prototype],
      ["InputEvent.prototype", InputEvent.prototype],
      ["ClipboardEvent.prototype", window.ClipboardEvent?.prototype],
      ["DataTransfer.prototype", DataTransfer.prototype],
      ["MediaDevices.prototype", MediaDevices?.prototype],
      ["MediaRecorder.prototype", window.MediaRecorder?.prototype],
      ["MediaSource.prototype", window.MediaSource?.prototype],
      ["MediaCapabilities.prototype", window.MediaCapabilities?.prototype],
      ["RTCPeerConnection.prototype", RTCPeerConnection.prototype],
      ["RTCRtpSender.prototype", RTCRtpSender.prototype],
      ["RTCRtpReceiver.prototype", RTCRtpReceiver.prototype],
      ["SpeechSynthesis.prototype", SpeechSynthesis?.prototype],
      ["SpeechSynthesisVoice.prototype", SpeechSynthesisVoice?.prototype],
      ["StorageManager.prototype", StorageManager?.prototype],
      ["IDBFactory.prototype", IDBFactory?.prototype],
      ["IDBDatabase.prototype", IDBDatabase?.prototype],
      ["Worker.prototype", Worker.prototype],
      ["SharedWorker.prototype", window.SharedWorker?.prototype],
      ["ServiceWorkerContainer.prototype", window.ServiceWorkerContainer?.prototype],
      ["Notification.prototype", window.Notification?.prototype],
      ["Permissions.prototype", Permissions?.prototype],
      ["Geolocation.prototype", Geolocation?.prototype],
      ["Clipboard.prototype", window.Clipboard?.prototype],
      ["Keyboard.prototype", window.Keyboard?.prototype],
      ["Bluetooth.prototype", window.Bluetooth?.prototype],
      ["USB.prototype", window.USB?.prototype],
      ["HID.prototype", window.HID?.prototype],
      ["Serial.prototype", window.Serial?.prototype],
      ["XRSystem.prototype", window.XRSystem?.prototype],
      ["VisualViewport.prototype", VisualViewport?.prototype],
      ["FontFace.prototype", FontFace?.prototype],
      ["FontFaceSet.prototype", FontFaceSet?.prototype],
      ["SubtleCrypto.prototype", SubtleCrypto?.prototype],
      ["AudioEncoder.prototype", window.AudioEncoder?.prototype],
      ["AudioDecoder.prototype", window.AudioDecoder?.prototype],
      ["VideoEncoder.prototype", window.VideoEncoder?.prototype],
      ["VideoDecoder.prototype", window.VideoDecoder?.prototype],
      ["ImageDecoder.prototype", window.ImageDecoder?.prototype],
      ["Selection.prototype", Selection?.prototype],
      ["Range.prototype", Range?.prototype],
      ["ShadowRoot.prototype", ShadowRoot?.prototype],
      ["CSS", window.CSS],
      ["Intl", window.Intl],
      ["WebAssembly", window.WebAssembly],
      ["chrome", window.chrome],
    ];
    for (const [name, obj] of targets) {
      protos[name] = descOf(obj);
    }
    out.webidl = protos;
  } catch (e) {
    out.webidl = { err: String(e) };
  }

  // =========================================================================
  // 2. MASSIVE Computed CSS Matrix: 15 Elements x ~400 CSS props (~6,000 values)
  // =========================================================================
  try {
    const cssHost = document.createElement("div");
    cssHost.style.cssText = "position:fixed;left:-9999px;top:0;width:400px;";
    document.body.appendChild(cssHost);

    const elems = [
      ["div", "<div>x</div>", "light"],
      ["a", '<a href="https://example.com/">link</a>', "light"],
      ["button", "<button>Btn</button>", "light"],
      ["input_text", '<input type="text" value="abc">', "light"],
      ["input_search", '<input type="search" value="abc">', "light"],
      ["input_range", '<input type="range">', "light"],
      ["input_checkbox", '<input type="checkbox">', "light"],
      ["input_radio", '<input type="radio">', "light"],
      ["input_color", '<input type="color">', "light"],
      ["input_date", '<input type="date" value="2026-12-24">', "light"],
      ["input_dtlocal", '<input type="datetime-local" value="2026-12-24T12:30">', "light"],
      ["input_file", '<input type="file">', "light"],
      ["select", "<select><option>One</option></select>", "light"],
      ["select_multi", "<select multiple><option>One</option><option>Two</option></select>", "light"],
      ["textarea", "<textarea>abc</textarea>", "light"],
      ["meter", '<meter value="0.5"></meter>', "light"],
      ["progress", '<progress value="0.5"></progress>', "light"],
      ["select_dark", "<select><option>One</option></select>", "dark"],
      ["range_dark", '<input type="range">', "dark"],
      ["button_dark", "<button>Btn</button>", "dark"],
      ["input_text_dark", '<input type="text" value="abc">', "dark"],
    ];

    const cssMatrix = {};
    const skipGeom = new Set(["width", "height", "inline-size", "block-size", "perspective-origin", "transform-origin"]);
    for (const [name, html, scheme] of elems) {
      const wrap = document.createElement("div");
      wrap.style.colorScheme = scheme;
      wrap.innerHTML = html;
      cssHost.appendChild(wrap);
      const el = wrap.firstElementChild;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const props = { __rect: [r4(r.width), r4(r.height)] };
      for (let i = 0; i < cs.length; i++) {
        const p = cs[i];
        if (skipGeom.has(p)) continue;
        props[p] = cs.getPropertyValue(p);
      }
      cssMatrix[name] = props;
      wrap.remove();
    }
    cssHost.remove();
    out.cssMatrix = cssMatrix;
  } catch (e) {
    out.cssMatrix = { err: String(e) };
  }

  // =========================================================================
  // 3. MASSIVE Font Inventory (~200 Win + Linux families) & 60 Unicode Blocks (~3,000 values)
  // =========================================================================
  try {
    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 100;
    const ctx = c.getContext("2d");

    // 3a. 200+ font family availability & exact measureText metrics
    const families = [
      // Core Windows 10/11/2025 fonts
      "Arial", "Arial Black", "Arial Narrow", "Bahnschrift", "Calibri", "Calibri Light",
      "Cambria", "Cambria Math", "Candara", "Candara Light", "Comic Sans MS", "Consolas",
      "Constantia", "Corbel", "Corbel Light", "Courier New", "Ebrima", "Franklin Gothic Medium",
      "Gabriola", "Gadugi", "Georgia", "HoloLens MDL2 Assets", "Impact", "Ink Free",
      "Javanese Text", "Leelawadee UI", "Leelawadee UI Semilight", "Lucida Console",
      "Lucida Sans Unicode", "Malgun Gothic", "Malgun Gothic Semilight", "Marlett",
      "Microsoft Himalaya", "Microsoft JhengHei", "Microsoft JhengHei Light", "Microsoft JhengHei UI",
      "Microsoft New Tai Lue", "Microsoft PhagsPa", "Microsoft Sans Serif", "Microsoft Tai Le",
      "Microsoft YaHei", "Microsoft YaHei Light", "Microsoft YaHei UI", "Microsoft Yi Baiti",
      "MingLiU-ExtB", "PMingLiU-ExtB", "MingLiU_HKSCS-ExtB", "Mongolian Baiti",
      "MS Gothic", "MS PGothic", "MS UI Gothic", "MV Boli", "Myanmar Text",
      "Nirmala UI", "Nirmala UI Semilight", "Nirmala Text", "Palatino Linotype",
      "Sans Serif Collection", "Segoe Fluent Icons", "Segoe MDL2 Assets", "Segoe Print",
      "Segoe Script", "Segoe UI", "Segoe UI Black", "Segoe UI Emoji", "Segoe UI Historic",
      "Segoe UI Light", "Segoe UI Semibold", "Segoe UI Semilight", "Segoe UI Symbol",
      "Segoe UI Variable", "Segoe UI Variable Display", "Segoe UI Variable Small", "Segoe UI Variable Text",
      "SimSun", "NSimSun", "SimSun-ExtB", "SimSun-ExtG", "Sitka Banner", "Sitka Display",
      "Sitka Heading", "Sitka Small", "Sitka Subheading", "Sitka Text", "Sylfaen",
      "Symbol", "Tahoma", "Times New Roman", "Trebuchet MS", "Verdana", "Webdings",
      "Wingdings", "Yu Gothic", "Yu Gothic Light", "Yu Gothic Medium", "Yu Gothic UI",
      "Yu Gothic UI Light", "Yu Gothic UI Semibold", "Yu Gothic UI Semilight",
      // Optional / Office / Legacy Windows fonts
      "Agency FB", "Algerian", "Antiqua", "Baskerville Old Face", "Batang", "BatangChe",
      "Bauhaus 93", "Bell MT", "Berlin Sans FB", "Bernard MT Condensed", "BIZ UDGothic",
      "BIZ UDMincho", "Blackadder ITC", "Bodoni MT", "Book Antiqua", "Bookman Old Style",
      "Bookshelf Symbol 7", "Bradley Hand ITC", "Britannic Bold", "Broadway", "Brush Script MT",
      "Californian FB", "Calisto MT", "Castellar", "Centaur", "Century", "Century Gothic",
      "Century Schoolbook", "Chiller", "Colonna MT", "Cooper Black", "Copperplate Gothic Bold",
      "Copperplate Gothic Light", "Courier", "Curlz MT", "DFKai-SB", "Dotum", "DotumChe",
      "Edwardian Script ITC", "Elephant", "Engravers MT", "Eras Bold ITC", "Eras Demi ITC",
      "Eras Light ITC", "Eras Medium ITC", "FangSong", "Felix Titling", "Footlight MT Light",
      "Forte", "Franklin Gothic Book", "Franklin Gothic Demi", "Franklin Gothic Heavy",
      "Freestyle Script", "French Script MT", "Garamond", "Gigi", "Gill Sans MT",
      "Gloucester MT Extra Condensed", "Goudy Old Style", "Gulim", "GulimChe", "Gungsuh",
      "Haettenschweiler", "Harlow Solid Italic", "Harrington", "Helvetica", "High Tower Text",
      "Imprint MT Shadow", "Informal Roman", "Jokerman", "Juice ITC", "KaiTi", "Kristen ITC",
      "Kunstler Script", "Lucida Bright", "Lucida Calligraphy", "Lucida Fax", "Lucida Handwriting",
      "Lucida Sans", "Lucida Sans Typewriter", "Magneto", "Maiandra GD", "Matura MT Script Capitals",
      "Meiryo", "Meiryo UI", "MingLiU", "Mistral", "Modern No. 20", "Monotype Corsiva",
      "MS Mincho", "MS PMincho", "MS Reference Sans Serif", "MS Reference Specialty",
      "MS Sans Serif", "MS Serif", "MT Extra", "Niagara Engraved", "OCR A Extended",
      "Old English Text MT", "Onyx", "Palace Script MT", "Papyrus", "Parchment", "Perpetua",
      "Playbill", "PMingLiU", "Poor Richard", "Pristina", "Rage Italic", "Ravie",
      "Rockwell", "Script MT Bold", "Showcard Gothic", "SimHei", "Snap ITC", "Stencil",
      "Tempus Sans ITC", "Times", "Tw Cen MT", "Viner Hand ITC", "Vivaldi", "Vladimir Script",
      "Wide Latin", "Wingdings 2", "Wingdings 3", "Yu Mincho",
      // Linux / macOS / Android leak detectors (MUST NOT resolve differently from fallback!)
      "DejaVu Sans", "DejaVu Serif", "DejaVu Sans Mono", "Liberation Sans", "Liberation Serif",
      "Liberation Mono", "Ubuntu", "Cantarell", "Noto Sans", "Noto Serif", "Noto Sans Mono",
      "Noto Color Emoji", "Noto Sans CJK JP", "Noto Sans CJK KR", "Noto Sans CJK SC",
      "FreeSans", "FreeSerif", "FreeMono", "Droid Sans", "Roboto", "Nimbus Sans",
      "Bitstream Vera Sans", "Fira Sans", "Hack", "Inconsolata", "Apple Color Emoji",
      "San Francisco", "SF Pro", "Menlo", "PingFang SC", "Hiragino Sans",
    ];
    const sample = "mmmmmmmmmmlliWW0123456789!@#";
    const baseMetrics = {};
    for (const b of ["monospace", "sans-serif", "serif"]) {
      ctx.font = `72px ${b}`;
      const m = ctx.measureText(sample);
      baseMetrics[b] = [r4(m.width), r4(m.fontBoundingBoxAscent), r4(m.fontBoundingBoxDescent)];
    }
    const fontScan = {};
    for (const fam of families) {
      let detected = false;
      let chosen = null;
      for (const b of ["monospace", "sans-serif", "serif"]) {
        ctx.font = `72px "${fam}", ${b}`;
        const m = ctx.measureText(sample);
        const cur = [r4(m.width), r4(m.fontBoundingBoxAscent), r4(m.fontBoundingBoxDescent)];
        if (cur[0] !== baseMetrics[b][0] || cur[1] !== baseMetrics[b][1] || cur[2] !== baseMetrics[b][2]) {
          detected = true;
          chosen = cur;
          break;
        }
      }
      fontScan[fam] = detected ? chosen : false;
    }

    // 3b. 60 Unicode blocks fallback sweep (both Canvas measureText and DOM getBoundingClientRect)
    const unicodeBlocks = {
      basicLatin: "ABCXYZabcxyz0123456789!@#$%^&*()",
      latin1: "ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖ×ØÙÚÛÜÝÞßàáâãäå",
      latinExtA: "ĀāĂăĄąĆćĈĉĊċČčĎďĐđĒēĔĕĖėĘęĚěĜĝĞğ",
      latinExtB: "ƀƁƂƃƄƅƆƇƈƉƊƋƌƍƎƏƐƑƒƓƔƕƖƗƘƙƚƛƜƝƞƟ",
      ipa: "ɐɑɒɓɔɕɖɗɘəɚɛɜɝɞɟɠɡɢɣɤɥɦɧɨɩɪɫɬɭɮɯ",
      greek: "ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩαβγδεζηθ",
      cyrillic: "АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯЄІЇҐ",
      armenian: "ԱԲԳԴԵԶԷԸԹԺԻԼԽԾԿՀՁՂՃՄՅՆՇՈՉՊՋՌՍՎՏՐ",
      hebrew: "אבגדהוזחטיךכלםמןנסעףפץצקרשת",
      arabic: "ابتثجحخدذرزسشصضطظعغفقكلمنهوي",
      syriac: "ܐܒܓܕܗܘܙܚܛܝܟܠܡܢܣܥܦܨܩܪܫܬ",
      thaana: "ހށނރބޅކއވމފދތލގޏސޑޒޓޔޕޖޗ",
      devanagari: "अआइईउऊऋएऐओऔकखगघचछजझटठडढतथदधनपफबभमयरलवशषसह",
      bengali: "অআইঈউঊঋএঐওঔকখগঘচছজঝটঠডঢতথদধনপফবভম",
      gurmukhi: "ਅਆਇਈਉਊਏਐਓਔਕਖਗਘਚਛਜਝਟਠਡਢਤਥਦਧਨਪਫਬਭਮ",
      gujarati: "અઆઇઈઉઊઋએઐઓઔકખગઘચછજઝટઠડઢતથદધનપફબભમ",
      oriya: "ଅଆଇଈଉଊଋଏଐଓଔକଖଗଘଚଛଜଝଟଠଡଢତଥଦଧନପଫବଭମ",
      tamil: "அஆஇஈஉஊஎஏஐஒஓஔகஙசஜஞடணதநனபமயரறலளழவஷஸஹ",
      telugu: "అఆఇఈఉఊఋఎఏఐఒఓఔకఖగఘచఛజఝటఠడఢతథదధనపఫబభమ",
      kannada: "ಅಆಇಈಉಊಋಎಏಐಒಓಔಕಖಗಘಚಛಜಝಟಠಡಢತಥದಧನಪಫಬಭಮ",
      malayalam: "അആഇഈഉഊഋഎഏഐഒഓഔകഖഗഘചഛജഝടഠഡഢതഥദധനപഫബഭമ",
      sinhala: "අආඇඈඉඊඋඌඍඑඒඓඔඕඖකඛගඝචඡජඣටඨඩඪතථදධන",
      thai: "กขฃคฅฆงจฉชซฌญฎฏฐฑฒณดตถทธนบปผฝพฟภมยรลวศษสห",
      lao: "ກຂຄງຈສຊຍດຕຖທນບປຜຝພຟມຢຣລວຫອຮ",
      tibetan: "ཀཁགངཅཆཇཉཏཐདནཔཕབམཙཚཛཝཞཟའཡརལཤསཧཨ",
      myanmar: "ကခဂဃငစဆဇဈညဋဌဍဎဏတထဒဓနပဖဗဘမယရလဝသဟဠအ",
      georgian: "აბგდევზთიკლმნოპჟრსტუფქღყშჩცძწჭხჯჰ",
      hangulJamo: "ᄀᄁᄂᄃᄄᄅᄆᄇᄈᄉᄊᄋᄌᄍᄎᄏᄐᄑᄒ",
      ethiopic: "ሀሁሂሃሄህሆለሉሊላሌልሎሐሑሒሓሔሕሖ",
      cherokee: "ᎠᎡᎢᎣᎤᎥᎦᎧᎨგიᎪᎫᎬᎭᎮᎯᎰᎱᎲᎳᎴᎵ",
      canadianAborig: "ᐁᐂᐃᐄᐅᐆᐇᐈᐉᐊᐋᐌᐍᐎᐏᐐᐑᐒᐓᐔ",
      khmer: "កខគឃងចឆជឈញដឋឌឍណតថទធនបផពភមយរលវសហឡអ",
      mongolian: "ᠠᠡᠢᠣᠤᠥᠦᠧᠨᠩᠪᠫᠬᠭᠮᠯᠰᠱᠲᠳᠴᠵᠶᠷᠸ",
      punctuation: "‐‑‒–—―‖‗‘’‚‛“”„‟†‡•‣․‥…‧‰‱′″‴",
      superSub: "⁰ⁱ⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿ₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎",
      currency: "₠₡₢₣₤₥₦₧₨₩₪₫€₭₮₯₰₱₲₳₴₵₶₷₸₹₺₻₼₽₾₿",
      letterlike: "℀℁ℂ℃℄℅℆ℇ℈℉ℊℋℌℍℎℏℐℑℒℓ℔ℕ№℗℘ℙℚℛℜℝ℞",
      numberForms: "⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞⅟ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩⅪⅫ",
      arrows: "←↑→↓↔↕↖↗↘↙↚↛↜↝↞↟↠↡↢↣↤↥↦↧↨↩↪↫↬↭↮↯",
      mathOps: "∀∁∂∃∄∅∆∇∈∉∊∋∌∍∎∏∐∑−∓∔∕∖∗∘∙√∛∜∝∞∟∠∡",
      miscTech: "⌀⌁⌂⌃⌄⌅⌆⌇⌈⌉⌊⌋⌌⌍⌎⌏⌐⌑⌒⌓⌔⌕⌖⌗⌘⌙⌚⌛⌜⌝⌞⌟",
      boxDrawing: "─━│┃┄┅┆┇┈┉┊┋┌┍┎┏┐┑┒┓└┕┖┗┘┙┚┛├┝┞┟",
      blockElems: "▀▁▂▃▄▅▆▇█▉▊▋▌▍▎▏▐░▒▓▔▕▖▗▘▙▚▛▜▝▞▟",
      geomShapes: "■□▢▣▤▥▦▧▨▩▪▫▬▭▮▯▰▱▲△▴▵▶▷▸▹►▻▼▽▾▿",
      miscSymbols: "☀☁☂☃☄★☆☇☈☉☊☋☌☍☎☏☐☑☒☓☔☕☖☗☘☙☚☛☜☝☞☟",
      dingbats: "✀✁✂✃✄✅✆✇✈✉✊✋✌✍✎✏✐✑✒✓✔✕✖✗✘✙✚✛✜✝✞✟",
      braille: "⠀⠁⠂⠃⠄⠅⠆⠇⠈⠉⠊⠋⠌⠍⠎⠏⠐⠑⠒⠓⠔⠕⠖⠗",
      cjkSymbols: "　、。〃〄々〆〇〈〉《》「」『』【】〒〓〔〕〖〗",
      hiragana: "あいうえおかきくけこさしすせそたちつてとなにぬねの",
      katakana: "アイウエオカキクケコサシスセソタチツテトナニヌネノ",
      bopomofo: "ㄅㄆㄇㄈㄉㄊㄋㄌㄍㄎㄏㄐㄑㄒㄓㄔㄕㄖㄗㄘㄙ",
      cjkUnified: "一丁七万丈三上下不与丐丑专且世丘丙业丛东丝丞",
      hangulSyllables: "가각간갇갈감갑갓강개객갠갤갬갭갯갱거걱건걷걸검겁것",
      halfFullWidth: "！＂＃＄％＆＇（）＊＋，－．／０１２３４５６７８９",
      enclosedAlpha: "①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳ⒶⒷⒸⒹⒺⒻⒼⒽ",
      emoticons: "😀😁😂😃😄😅😆😇😈😉😊😋😌😍😎😏😐😑😒😓😔😕😖😗😘",
      transportEmoji: "🚀🚁🚂🚃🚄🚅🚆🚇🚈🚉🚊🚋🚌🚍🚎🚏🚐🚑🚒🚓🚔🚕🚖🚗🚘",
      suppSymbols: "🤐🤑🤒🤓🤔🤕🤖🤗🤘🤙🤚🤛🤜🤝🤞🤟🤠🤡🤢🤣🤤🤥🤦🤧🤨",
    };

    const uHost = document.createElement("div");
    uHost.style.cssText = "position:fixed;left:-9999px;top:0;white-space:nowrap;";
    document.body.appendChild(uHost);
    const unicodeDiff = {};
    for (const [blk, txt] of Object.entries(unicodeBlocks)) {
      const entry = {};
      for (const gen of ["sans-serif", "serif", "monospace"]) {
        ctx.font = `20px ${gen}`;
        const m = ctx.measureText(txt);
        const sp = document.createElement("span");
        sp.style.cssText = `font:20px ${gen};white-space:nowrap;`;
        sp.textContent = txt;
        uHost.appendChild(sp);
        const br = sp.getBoundingClientRect();
        sp.remove();
        entry[gen] = [r4(m.width), r4(m.fontBoundingBoxAscent), r4(m.fontBoundingBoxDescent), r4(br.width), r4(br.height)];
      }
      unicodeDiff[blk] = entry;
    }
    uHost.remove();
    out.fonts = { baseMetrics, fontScan, unicodeDiff };
  } catch (e) {
    out.fonts = { err: String(e) };
  }

  // =========================================================================
  // 4. MASSIVE Math (UCRT vs glibc) + CSS calc() Trig/Exp Sweep (~1,600 values)
  // =========================================================================
  try {
    const mathSweep = {};
    const unaryFns = [
      "sin", "cos", "tan", "asin", "acos", "atan", "sinh", "cosh", "tanh",
      "asinh", "acosh", "atanh", "exp", "expm1", "log", "log1p", "log2", "log10", "cbrt",
    ];
    const inputs = [
      -1e10, -1e5, -100, -10.5, -3.141592653589793, -1.7, -1.0, -0.9999999, -0.7, -0.5,
      -0.3, -0.1, -1e-5, -1e-12, -1e-300, 0, 1e-300, 1e-12, 1e-5, 0.1, 0.3, 0.5, 0.7,
      0.9999999, 1.0, 1.2345678901234567, 1.7, Math.E, Math.PI, 10.5, 100, 1e5, 1e10, 1e100,
    ];
    for (const fn of unaryFns) {
      mathSweep[fn] = inputs.map((x) => {
        const v = Math[fn](x);
        return Number.isNaN(v) ? "NaN" : v === Infinity ? "Inf" : v === -Infinity ? "-Inf" : v;
      });
    }
    const pairs = [
      [0.3, 0.7], [1.7, 2.3], [Math.PI, Math.E], [1e-10, 1e10], [2.5, -3.7],
      [10, 0.3333333333333333], [1.0000001, 10000000], [0.9999999, 10000000],
      [-0.5, 0.5], [3.14159, -2.71828], [123.456, 789.012], [1e-150, 1e-150],
    ];
    mathSweep.atan2 = pairs.map(([a, b]) => Math.atan2(a, b));
    mathSweep.pow = pairs.map(([a, b]) => { const v = Math.pow(a, b); return Number.isNaN(v) ? "NaN" : v; });
    mathSweep.hypot = pairs.map(([a, b]) => Math.hypot(a, b));

    // CSS calc() math functions (Blink uses C++ std::sin/cos/tan/etc. from UCRT!)
    const cssMath = {};
    const mEl = document.createElement("div");
    document.body.appendChild(mEl);
    const exprs = [
      "calc(sin(110deg) * 1px)", "calc(cos(110deg) * 1px)", "calc(tan(73deg) * 1px)",
      "calc(sin(1.23456789) * 1000px)", "calc(cos(1.23456789) * 1000px)",
      "calc(tan(1.23456789) * 1000px)", "calc(asin(0.73) / 1rad * 1000px)",
      "calc(acos(0.73) / 1rad * 1000px)", "calc(atan(1.73) / 1rad * 1000px)",
      "calc(atan2(1.73, 2.29) / 1rad * 1000px)", "calc(exp(1.23456789) * 100px)",
      "calc(log(123.456789) * 100px)", "calc(log(123.456789, 10) * 100px)",
      "calc(pow(1.23456789, 3.7) * 100px)", "calc(sqrt(123.456789) * 100px)",
      "calc(hypot(3.14159, 2.71828) * 100px)",
      "calc(sin(1000000) * 1000px)", "calc(cos(1000000) * 1000px)",
      "calc(sin(3.5e10) * 1px)", "calc(cos(3.5e10) * 1px)",
    ];
    for (const e of exprs) {
      mEl.style.width = e;
      cssMath[e] = mEl.style.width;
    }
    mEl.remove();
    out.math = { mathSweep, cssMath };
  } catch (e) {
    out.math = { err: String(e) };
  }

  // =========================================================================
  // 5. MASSIVE Media / Codecs / CSS.supports / matchMedia / Intl / Encodings (~1,200 values)
  // =========================================================================
  try {
    const v = document.createElement("video");
    const a = document.createElement("audio");
    const mediaTypes = [
      'video/mp4', 'video/mp4; codecs="avc1.42E01E"', 'video/mp4; codecs="avc1.4D401E"',
      'video/mp4; codecs="avc1.640028"', 'video/mp4; codecs="avc1.640033"',
      'video/mp4; codecs="hev1.1.6.L93.B0"', 'video/mp4; codecs="hvc1.1.6.L93.B0"',
      'video/mp4; codecs="hev1.2.4.L120.B0"', 'video/mp4; codecs="vp09.00.10.08"',
      'video/mp4; codecs="vp09.02.10.10"', 'video/mp4; codecs="av01.0.04M.08"',
      'video/mp4; codecs="av01.0.08M.10"', 'video/mp4; codecs="mp4v.20.8"',
      'video/webm', 'video/webm; codecs="vp8"', 'video/webm; codecs="vp9"',
      'video/webm; codecs="vp8, vorbis"', 'video/webm; codecs="vp9, opus"',
      'video/webm; codecs="av01.0.04M.08, opus"', 'video/ogg', 'video/ogg; codecs="theora"',
      'video/x-matroska', 'video/quicktime', 'video/mpeg', 'video/3gpp',
      'audio/mp4', 'audio/mp4; codecs="mp4a.40.2"', 'audio/mp4; codecs="mp4a.40.5"',
      'audio/mp4; codecs="mp4a.40.29"', 'audio/mp4; codecs="ac-3"', 'audio/mp4; codecs="ec-3"',
      'audio/mp4; codecs="flac"', 'audio/mp4; codecs="opus"', 'audio/mp4; codecs="alac"',
      'audio/mpeg', 'audio/ogg', 'audio/ogg; codecs="vorbis"', 'audio/ogg; codecs="opus"',
      'audio/ogg; codecs="flac"', 'audio/webm', 'audio/webm; codecs="opus"',
      'audio/webm; codecs="vorbis"', 'audio/wav', 'audio/wav; codecs="1"', 'audio/flac',
      'audio/aac', 'audio/x-m4a', 'audio/3gpp', 'audio/amr',
    ];
    const canPlay = {};
    for (const m of mediaTypes) {
      canPlay[m] = [v.canPlayType(m), a.canPlayType(m), MediaSource.isTypeSupported(m), MediaRecorder.isTypeSupported(m)];
    }

    // All 39 WHATWG encodings
    const encList = [
      "utf-8", "ibm866", "iso-8859-2", "iso-8859-3", "iso-8859-4", "iso-8859-5",
      "iso-8859-6", "iso-8859-7", "iso-8859-8", "iso-8859-8-i", "iso-8859-10",
      "iso-8859-13", "iso-8859-14", "iso-8859-15", "iso-8859-16", "koi8-r",
      "koi8-u", "macintosh", "windows-874", "windows-1250", "windows-1251",
      "windows-1252", "windows-1253", "windows-1254", "windows-1255", "windows-1256",
      "windows-1257", "windows-1258", "x-mac-cyrillic", "gbk", "gb18030", "big5",
      "euc-jp", "iso-2022-jp", "shift_jis", "euc-kr", "utf-16be", "utf-16le",
    ];
    const encodings = {};
    for (const e of encList) {
      try { encodings[e] = new TextDecoder(e).encoding; } catch { encodings[e] = "ERR"; }
    }

    // Intl.supportedValuesOf (all 6 categories!)
    const intlSupported = {};
    for (const cat of ["calendar", "collation", "currency", "numberingSystem", "timeZone", "unit"]) {
      intlSupported[cat] = Intl.supportedValuesOf(cat);
    }

    // Comprehensive matchMedia sweep
    const mqList = [
      "(color)", "(color: 8)", "(color-index: 0)", "(monochrome: 0)",
      "(color-gamut: srgb)", "(color-gamut: p3)", "(color-gamut: rec2020)",
      "(dynamic-range: standard)", "(dynamic-range: high)",
      "(video-dynamic-range: standard)", "(video-dynamic-range: high)",
      "(pointer: none)", "(pointer: coarse)", "(pointer: fine)",
      "(any-pointer: none)", "(any-pointer: coarse)", "(any-pointer: fine)",
      "(hover: none)", "(hover: hover)", "(any-hover: none)", "(any-hover: hover)",
      "(update: none)", "(update: slow)", "(update: fast)",
      "(overflow-block: scroll)", "(overflow-inline: scroll)",
      "(prefers-color-scheme: light)", "(prefers-color-scheme: dark)",
      "(prefers-contrast: no-preference)", "(prefers-contrast: more)", "(prefers-contrast: less)", "(prefers-contrast: custom)",
      "(prefers-reduced-motion: no-preference)", "(prefers-reduced-motion: reduce)",
      "(prefers-reduced-transparency: no-preference)", "(prefers-reduced-transparency: reduce)",
      "(forced-colors: none)", "(forced-colors: active)",
      "(inverted-colors: none)", "(inverted-colors: inverted)",
      "(scripting: enabled)", "(display-mode: browser)", "(display-mode: standalone)",
      "(grid: 0)", "(scan: progressive)", "(scan: interlace)",
    ];
    const matchMediaMap = {};
    for (const q of mqList) matchMediaMap[q] = matchMedia(q).matches;

    // 25 locales Intl formatting sweep
    const dt = new Date(Date.UTC(2026, 5, 15, 13, 45, 30));
    const locales = [
      "en-US", "en-GB", "de-DE", "fr-FR", "es-ES", "it-IT", "pt-BR", "nl-NL",
      "pl-PL", "uk-UA", "ru-RU", "tr-TR", "ar-SA", "he-IL", "hi-IN", "th-TH",
      "vi-VN", "id-ID", "ja-JP", "ko-KR", "zh-CN", "zh-TW", "sv-SE", "nb-NO", "fi-FI",
    ];
    const intlLocales = {};
    for (const loc of locales) {
      intlLocales[loc] = [
        new Intl.DateTimeFormat(loc, { dateStyle: "short", timeStyle: "medium", timeZone: "UTC" }).format(dt),
        new Intl.NumberFormat(loc, { style: "percent", minimumFractionDigits: 1 }).format(0.456),
        new Intl.ListFormat(loc, { type: "conjunction" }).format(["X", "Y", "Z"]),
      ];
    }

    // Error messages & standard DOM/JS edge behaviors
    const errMsgs = {};
    const tryErr = (k, fn) => { try { fn(); errMsgs[k] = "OK"; } catch (e) { errMsgs[k] = `${e.name}: ${e.message}`; } };
    tryErr("nullProp", () => null.x);
    tryErr("undefCall", () => undefined());
    tryErr("badUrl", () => new URL("not a url"));
    tryErr("badJson", () => JSON.parse("{bad}"));
    tryErr("badRegex", () => new RegExp("["));
    tryErr("badSelector", () => document.querySelector(":::"));
    tryErr("badAtob", () => atob("!!!"));
    tryErr("badBigInt", () => BigInt("xyz"));
    tryErr("badDateRange", () => new Intl.DateTimeFormat("en-US").format(NaN));
    tryErr("badCrypto", () => crypto.getRandomValues(new Uint8Array(100000)));
    tryErr("badWasm", () => new WebAssembly.Module(new Uint8Array([0, 1, 2, 3])));
    tryErr("badFileUrl", () => new URL("file:///C:/Windows/win.ini").href);
    tryErr("relFileUrl", () => new URL("a\\b", "file:///C:/foo/").href);
    tryErr("relHttpUrl", () => new URL("a\\b", "https://example.com/x/").href);

    out.standards = { canPlay, encodings, intlSupported, matchMediaMap, intlLocales, errMsgs };
  } catch (e) {
    out.standards = { err: String(e) };
  }

  // =========================================================================
  // 6. WebGPU / WebGL / Speech / Navigator / Screen / Document misc (~600 values)
  // =========================================================================
  try {
    const extra = {};
    // Document & Element misc
    extra.compatMode = document.compatMode;
    extra.characterSet = document.characterSet;
    extra.contentType = document.contentType;
    extra.featurePolicy = document.featurePolicy?.allowedFeatures?.().sort?.() || null;
    extra.permissionsPolicy = document.permissionsPolicy?.allowedFeatures?.().sort?.() || null;

    // WebGL shader precision & caps (non-vendor-specific invariants)
    const glc = document.createElement("canvas");
    const gl2 = glc.getContext("webgl2");
    if (gl2) {
      const prec = {};
      for (const st of ["VERTEX_SHADER", "FRAGMENT_SHADER"]) {
        for (const pt of ["LOW_FLOAT", "MEDIUM_FLOAT", "HIGH_FLOAT", "LOW_INT", "MEDIUM_INT", "HIGH_INT"]) {
          const p = gl2.getShaderPrecisionFormat(gl2[st], gl2[pt]);
          prec[`${st}_${pt}`] = p ? [p.rangeMin, p.rangeMax, p.precision] : null;
        }
      }
      extra.gl2Precision = prec;
      extra.gl2ContextAttrs = gl2.getContextAttributes();
    }

    // WebGPU WGSL language features & preferredCanvasFormat
    if (navigator.gpu) {
      extra.gpuPreferredFormat = navigator.gpu.getPreferredCanvasFormat();
      extra.wgslFeatures = Array.from(navigator.gpu.wgslLanguageFeatures || []).sort();
    }

    // Performance timing & memory & observer types
    extra.perfEntryTypes = PerformanceObserver.supportedEntryTypes ? [...PerformanceObserver.supportedEntryTypes].sort() : null;
    extra.hasPerfMemory = "memory" in performance;
    extra.perfMemoryKeys = performance.memory ? Object.keys(Object.getPrototypeOf(performance.memory)).sort() : null;

    // Crypto subtle algorithms probe
    const algos = [
      ["SHA-256", () => crypto.subtle.digest("SHA-256", new Uint8Array(4))],
      ["SHA-512", () => crypto.subtle.digest("SHA-512", new Uint8Array(4))],
      ["AES-GCM", () => crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt"])],
      ["ECDSA-P256", () => crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign"])],
      ["Ed25519", () => crypto.subtle.generateKey({ name: "Ed25519" }, false, ["sign"])],
      ["X25519", () => crypto.subtle.generateKey({ name: "X25519" }, false, ["deriveBits"])],
    ];
    extra.cryptoAlgos = {};
    for (const [k, fn] of algos) {
      try { await fn(); extra.cryptoAlgos[k] = true; } catch (e) { extra.cryptoAlgos[k] = e.name; }
    }

    // AudioContext & OfflineAudioContext properties
    const ac = new AudioContext();
    extra.audioProps = {
      channelCount: ac.destination.channelCount,
      channelCountMode: ac.destination.channelCountMode,
      channelInterpretation: ac.destination.channelInterpretation,
      numberOfInputs: ac.destination.numberOfInputs,
      numberOfOutputs: ac.destination.numberOfOutputs,
      hasAudioWorklet: "audioWorklet" in ac,
      hasSinkId: "sinkId" in ac,
    };
    await ac.close();

    // MediaDevices.getSupportedConstraints()
    extra.supportedConstraints = navigator.mediaDevices?.getSupportedConstraints?.() || null;

    // Keyboard & Editing shortcuts & Selection
    extra.navigatorMisc = {
      cookieEnabled: navigator.cookieEnabled,
      pdfViewerEnabled: navigator.pdfViewerEnabled,
      maxTouchPoints: navigator.maxTouchPoints,
      webdriver: navigator.webdriver,
      doNotTrack: navigator.doNotTrack,
      vendor: navigator.vendor,
      vendorSub: navigator.vendorSub,
      product: navigator.product,
      productSub: navigator.productSub,
      appCodeName: navigator.appCodeName,
      appName: navigator.appName,
      platform: navigator.platform,
      languages: [...navigator.languages],
      language: navigator.language,
      onLine: navigator.onLine,
      hasGlobalPrivacyControl: "globalPrivacyControl" in navigator,
    };

    out.extra = extra;
  } catch (e) {
    out.extra = { err: String(e) };
  }

  out.elapsedMs = Math.round(performance.now() - t0);
  return out;
};
