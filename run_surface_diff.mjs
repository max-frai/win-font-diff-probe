import fs from "node:fs";
import http from "node:http";
import { chromium } from "playwright-core";

const outFile = process.argv[2] || "surface-win25.json";

const BLOCKS = {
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
  latinExtAdd: "ḀḁḂḃḄḅḆḇḈḉḊḋḌḍḎḏḐḑḒḓḔḕḖḗḘḙḚḛḜḝ",
  greekExt: "ἀἁἂἃἄἅἆἇἈἉἊἋἌἍἎἏἐἑἒἓἔἕἘἙἚἛἜἝ",
  cyrillicSupp: "ԀԁԂԃԄԅԆԇԈԉԊԋԌԍԎԏԐԑԒԓԔԕԖԗ",
  arabicPresA: "ﭐﭑﭒﭓﭔﭕﭖﭗﭘﭙﭚﭛﭜﭝﭞﭟ",
  arabicPresB: "ﹰﹱﹲﹳﹴﹶﹷﹸﹹﹺﹻﹼﹽﹾﹿ",
  runic: "ᚠᚡᚢᚣᚤᚥᚦᚧᚨᚩᚪᚫᚬᚭᚮᚯᚰᚱᚲᚳᚴᚵᚶᚷ",
  ogham: " ᚁᚂᚃᚄᚅᚆᚇᚈᚉᚊᚋᚌᚍᚎᚏᚐᚑᚒᚓ",
  coptic: "ⲀⲁⲂⲃⲄⲅⲆⲇⲈⲉⲊⲋⲌⲍⲎⲏⲐⲑⲒⲓⲔⲕⲖⲗ",
  glagolitic: "ⰀⰁⰂⰃⰄⰅⰆⰇⰈⰉⰊⰋⰌⰍⰎⰏⰐⰑⰒⰓⰔⰕⰖⰗ",
  suppArrowsA: "⟰⟱⟲⟳⟴⟵⟶⟷⟸⟹⟺⟻⟼⟽⟾⟿",
  suppArrowsB: "⤀⤁⤂⤃⤄⤅⤆⤇⤈⤉⤊⤋⤌⤍⤎⤏⤐⤑⤒⤓",
  miscSymArrows: "⬀⬁⬂⬃⬄⬅⬆⬇⬈⬉⬊⬋⬌⬍⬎⬏⬐⬑⬒⬓⭐⭕",
  suppMathOps: "⨀⨁⨂⨃⨄⨅⨆⨇⨈⨉⨊⨋⨌⨍⨎⨏⨐⨑⨒⨓⨔⨕",
  mathAlphaSym: "𝐀𝐁𝐂𝐚𝐛𝐜𝐴𝐵𝐶𝑎𝑏𝑐𝒜ℬ𝒞𝒶𝒷𝒸𝔸𝔹ℂ𝕒𝕓𝕔",
  miscPictographs: "🌀🌁🌂🌃🌄🌅🌆🌇🌈🌉🌊🌋🌌🌍🌎🌏🌐🌑🌒🌓🌔🌕🌖🌗",
  javanese: "ꦀꦁꦂꦃꦄꦅꦆꦇꦈꦉꦊꦋꦌꦍꦎꦏꦐꦑꦒꦓꦔꦕꦖꦗ",
  taiLe: "ᥐᥑᥒᥓᥔᥕᥖᥗᥘᥙᥚᥛᥜᥝᥞᥟᥠᥡᥢᥣᥤᥥᥦᥧ",
  yiSyllables: "ꀀꀁꀂꀃꀄꀅꀆꀇꀈꀉꀊꀋꀌꀍꀎꀏꀐꀑꀒꀓꀔꀕꀖꀗ",
};

const html = `<!doctype html><html><head><meta charset="utf-8"></head><body>
${Object.entries(BLOCKS).map(([k, txt]) =>
  ["sans-serif", "serif", "monospace"].map((g) =>
    `<span id="b_${k}_${g}" style="font:20px ${g};white-space:nowrap">${txt}</span>`
  ).join("")
).join("\n")}
</body></html>`;

const srv = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(html);
});
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
const port = srv.address().port;

const browser = await chromium.launch({
  channel: "chrome",
  headless: false,
  args: ["--window-size=1314,801", "--force-device-scale-factor=1", "--lang=en-US"],
});
try {
  const ctx = await browser.newContext({ viewport: null });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("DOM.enable");
  await cdp.send("CSS.enable");
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "load" });
  const { root } = await cdp.send("DOM.getDocument", { depth: -1 });
  const result = {};
  for (const k of Object.keys(BLOCKS)) {
    result[k] = {};
    for (const g of ["sans-serif", "serif", "monospace"]) {
      const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: `#b_${k}_${g}` });
      const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
      result[k][g] = fonts.map((f) => [f.familyName, f.glyphCount]);
    }
  }
  fs.writeFileSync(outFile, JSON.stringify({ platformFonts: result }));
  console.log("Wrote", outFile, "blocks=", Object.keys(result).length);
} finally {
  await browser.close();
  srv.close();
}
