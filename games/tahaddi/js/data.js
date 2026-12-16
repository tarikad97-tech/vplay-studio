"use strict";
/* ==========================================================
   data.js — بيانات الدوريات والأندية والمنتخبات والبطولات
   ملاحظة مهمة: أرقام «القوة» و«الثراء» و«قوة المنتخبات» قيم موازنة تقريبية
   خاصة باللعبة (مقياس 40–95) وليست تصنيفات رسمية، وهي قابلة للتعديل هنا فقط.
   ========================================================== */
(function (G) {
  const LG = G.LG = G.LG || {};
  const { cl } = LG;

  /* ---------- 1) الدوريات ----------
     w: وزن الدوري (يؤثر في الكرة الذهبية) · n: عدد الفرق · games: مباريات الدوري
     cup: [اسم الكأس المحلية، عدد الأدوار] · tax: ضريبة دخل تقريبية مبسّطة
     cont: [[المسابقة القارية، عدد المراكز المؤهلة], ...] بالترتيب */
  const LEAGUES = {
    MA: { flag: "🇲🇦", name: "المغرب",              league: "البطولة الاحترافية",   w: .5,  n: 16, games: 30, cup: ["كأس العرش", 6],                tax: .38, cont: [["CAFCL", 2], ["CAFCC", 1]] },
    EG: { flag: "🇪🇬", name: "مصر",                 league: "الدوري المصري",        w: .55, n: 18, games: 34, cup: ["كأس مصر", 5],                  tax: .25, cont: [["CAFCL", 2], ["CAFCC", 1]] },
    ZA: { flag: "🇿🇦", name: "جنوب إفريقيا",        league: "الدوري الجنوب إفريقي", w: .5,  n: 16, games: 30, cup: ["كأس الدولة", 5],               tax: .45, cont: [["CAFCL", 2], ["CAFCC", 1]] },
    TN: { flag: "🇹🇳", name: "تونس",                league: "الدوري التونسي",       w: .45, n: 16, games: 30, cup: ["كأس تونس", 5],                 tax: .35, cont: [["CAFCL", 2], ["CAFCC", 1]] },
    CD: { flag: "🇨🇩", name: "الكونغو الديمقراطية", league: "الدوري الكونغولي",     w: .4,  n: 16, games: 30, cup: ["كأس الكونغو", 5],              tax: .3,  cont: [["CAFCL", 2], ["CAFCC", 1]] },
    DZ: { flag: "🇩🇿", name: "الجزائر",             league: "الدوري الجزائري",      w: .45, n: 16, games: 30, cup: ["كأس الجزائر", 5],              tax: .3,  cont: [["CAFCL", 2], ["CAFCC", 1]] },
    GB: { flag: "🇬🇧", name: "إنجلترا",             league: "الدوري الإنجليزي",     w: 1,   n: 20, games: 38, cup: ["كأس الاتحاد الإنجليزي", 6],    tax: .45, cont: [["UCL", 4], ["UEL", 2]] },
    SC: { flag: "🏴",  name: "اسكتلندا",            league: "الدوري الاسكتلندي",    w: .5,  n: 12, games: 38, cup: ["كأس اسكتلندا", 5],             tax: .45, cont: [["UCL", 1], ["UEL", 1]] },
    ES: { flag: "🇪🇸", name: "إسبانيا",             league: "الدوري الإسباني",      w: .95, n: 20, games: 38, cup: ["كأس الملك", 6],                tax: .47, cont: [["UCL", 4], ["UEL", 2]] },
    DE: { flag: "🇩🇪", name: "ألمانيا",             league: "الدوري الألماني",      w: .9,  n: 18, games: 34, cup: ["كأس ألمانيا", 6],              tax: .42, cont: [["UCL", 4], ["UEL", 2]] },
    IT: { flag: "🇮🇹", name: "إيطاليا",             league: "الدوري الإيطالي",      w: .9,  n: 20, games: 38, cup: ["كأس إيطاليا", 5],              tax: .43, cont: [["UCL", 4], ["UEL", 2]] },
    FR: { flag: "🇫🇷", name: "فرنسا",               league: "الدوري الفرنسي",       w: .85, n: 18, games: 34, cup: ["كأس فرنسا", 6],                tax: .45, cont: [["UCL", 3], ["UEL", 2]] },
    PT: { flag: "🇵🇹", name: "البرتغال",            league: "الدوري البرتغالي",     w: .75, n: 18, games: 34, cup: ["كأس البرتغال", 5],             tax: .3,  cont: [["UCL", 2], ["UEL", 2]] },
    NL: { flag: "🇳🇱", name: "هولندا",              league: "الدوري الهولندي",      w: .75, n: 18, games: 34, cup: ["كأس هولندا", 5],               tax: .4,  cont: [["UCL", 2], ["UEL", 2]] },
    TR: { flag: "🇹🇷", name: "تركيا",               league: "الدوري التركي",        w: .65, n: 20, games: 38, cup: ["كأس تركيا", 5],                tax: .35, cont: [["UCL", 1], ["UEL", 2]] },
    BE: { flag: "🇧🇪", name: "بلجيكا",              league: "الدوري البلجيكي",      w: .65, n: 16, games: 34, cup: ["كأس بلجيكا", 5],               tax: .45, cont: [["UCL", 1], ["UEL", 2]] },
    SA: { flag: "🇸🇦", name: "السعودية",            league: "الدوري السعودي",       w: .7,  n: 18, games: 34, cup: ["كأس الملك", 5],                tax: 0,   cont: [["ACL", 3]] },
    US: { flag: "🇺🇸", name: "أمريكا",              league: "الدوري الأمريكي",      w: .55, n: 30, games: 34, cup: ["كأس الولايات المتحدة المفتوحة", 5], tax: .37, cont: [["CCC", 3]] },
    BR: { flag: "🇧🇷", name: "البرازيل",            league: "الدوري البرازيلي",     w: .65, n: 20, games: 38, cup: ["كأس البرازيل", 6],             tax: .28, cont: [["LIB", 6], ["SUD", 6]] }
  };

  /* ---------- 2) المسابقات القارية ----------
     mean/sd: متوسط قوة المشاركين وتشتتهم · grp: مباريات المرحلة الأولى
     ko: [اسم الدور، عدد المباريات] */
  const COMPS = {
    UCL:   { ar: "دوري أبطال أوروبا",            mean: 80, sd: 5, grp: 8, q: .78, ko: [["دور الـ16", 2], ["ربع النهائي", 2], ["نصف النهائي", 2], ["النهائي", 1]] },
    UEL:   { ar: "الدوري الأوروبي",               mean: 73, sd: 5, grp: 8, q: .78, ko: [["دور الـ16", 2], ["ربع النهائي", 2], ["نصف النهائي", 2], ["النهائي", 1]] },
    CAFCL: { ar: "دوري أبطال إفريقيا",            mean: 60, sd: 5, grp: 6, q: .62, ko: [["ربع النهائي", 2], ["نصف النهائي", 2], ["النهائي", 2]] },
    CAFCC: { ar: "كأس الكونفدرالية الإفريقية",    mean: 53, sd: 5, grp: 6, q: .62, ko: [["ربع النهائي", 2], ["نصف النهائي", 2], ["النهائي", 2]] },
    ACL:   { ar: "دوري أبطال آسيا للنخبة",         mean: 68, sd: 5, grp: 8, q: .7,  ko: [["دور الـ16", 2], ["ربع النهائي", 2], ["نصف النهائي", 2], ["النهائي", 1]] },
    CCC:   { ar: "دوري أبطال الكونكاكاف",          mean: 58, sd: 5, grp: 2, q: .75, ko: [["دور الـ16", 2], ["ربع النهائي", 2], ["نصف النهائي", 2], ["النهائي", 2]] },
    LIB:   { ar: "كوبا ليبرتادوريس",               mean: 68, sd: 5, grp: 6, q: .7,  ko: [["دور الـ16", 2], ["ربع النهائي", 2], ["نصف النهائي", 2], ["النهائي", 1]] },
    SUD:   { ar: "كوبا سود أمريكانا",              mean: 62, sd: 5, grp: 6, q: .7,  ko: [["دور الـ16", 2], ["ربع النهائي", 2], ["نصف النهائي", 2], ["النهائي", 1]] }
  };

  /* ---------- 3) المنتخبات الوطنية (قوة موازنة تقريبية) ----------
     conf: الاتحاد القاري · s: القوة · thr: هامش الاستدعاء (يُحسب) */
  const NATS = {
    MA: { ar: "المغرب", flag: "🇲🇦", conf: "CAF", s: 79 },    EG: { ar: "مصر", flag: "🇪🇬", conf: "CAF", s: 72 },
    DZ: { ar: "الجزائر", flag: "🇩🇿", conf: "CAF", s: 71 },   TN: { ar: "تونس", flag: "🇹🇳", conf: "CAF", s: 69 },
    SN: { ar: "السنغال", flag: "🇸🇳", conf: "CAF", s: 76 },   NG: { ar: "نيجيريا", flag: "🇳🇬", conf: "CAF", s: 72 },
    CI: { ar: "كوت ديفوار", flag: "🇨🇮", conf: "CAF", s: 72 }, CM: { ar: "الكاميرون", flag: "🇨🇲", conf: "CAF", s: 69 },
    ZA: { ar: "جنوب إفريقيا", flag: "🇿🇦", conf: "CAF", s: 62 }, CD: { ar: "الكونغو الديمقراطية", flag: "🇨🇩", conf: "CAF", s: 66 },
    SA: { ar: "السعودية", flag: "🇸🇦", conf: "AFC", s: 66 },
    FR: { ar: "فرنسا", flag: "🇫🇷", conf: "UEFA", s: 88 },    ES: { ar: "إسبانيا", flag: "🇪🇸", conf: "UEFA", s: 88 },
    GB: { ar: "إنجلترا", flag: "🏴", conf: "UEFA", s: 86 },    PT: { ar: "البرتغال", flag: "🇵🇹", conf: "UEFA", s: 85 },
    DE: { ar: "ألمانيا", flag: "🇩🇪", conf: "UEFA", s: 83 },   NL: { ar: "هولندا", flag: "🇳🇱", conf: "UEFA", s: 82 },
    IT: { ar: "إيطاليا", flag: "🇮🇹", conf: "UEFA", s: 80 },   BE: { ar: "بلجيكا", flag: "🇧🇪", conf: "UEFA", s: 78 },
    TR: { ar: "تركيا", flag: "🇹🇷", conf: "UEFA", s: 73 },     HR: { ar: "كرواتيا", flag: "🇭🇷", conf: "UEFA", s: 76 },
    BR: { ar: "البرازيل", flag: "🇧🇷", conf: "CONMEBOL", s: 86 }, AR: { ar: "الأرجنتين", flag: "🇦🇷", conf: "CONMEBOL", s: 88 },
    CO: { ar: "كولومبيا", flag: "🇨🇴", conf: "CONMEBOL", s: 77 },
    US: { ar: "الولايات المتحدة", flag: "🇺🇸", conf: "CONCACAF", s: 70 }
  };
  // البطولة القارية للمنتخبات
  const CONT_CUP = {
    CAF: "كأس أمم إفريقيا", UEFA: "بطولة أمم أوروبا", CONMEBOL: "كوبا أمريكا",
    AFC: "كأس آسيا", CONCACAF: "الكأس الذهبية"
  };
  // هل تُقام البطولة القارية في السنة الميلادية y؟ (جدول مبسّط)
  const contYear = (conf, y) =>
    conf === "CAF" || conf === "CONCACAF" ? y % 2 === 1
    : conf === "AFC" ? (y - 2027) % 4 === 0
    : y % 4 === 0;                                          // أوروبا وأمريكا الجنوبية
  const wcYear = y => y % 4 === 2;                          // كأس العالم: 2030، 2034 ...

  /* ---------- 4) الأسماء العربية للأندية ---------- */
  const AR = {
    raja: "الرجاء الرياضي", wydad: "الوداد الرياضي", far: "الجيش الملكي", berkane: "نهضة بركان",
    mas: "المغرب الفاسي", fus: "الفتح الرياضي", husa: "حسنية أكادير", safi: "أولمبيك آسفي",
    tanger: "اتحاد طنجة", dhj: "الدفاع الحسني الجديدي",
    ahly: "الأهلي المصري", zamalek: "الزمالك", pyramids: "بيراميدز", sundowns: "صن داونز",
    pirates: "أورلاندو بايرتس", chiefs: "كايزر تشيفز", esperance: "الترجي التونسي",
    cafrican: "النادي الإفريقي", sfaxien: "النادي الصفاقسي", mazembe: "مازيمبي",
    belouizdad: "شباب بلوزداد", usma: "اتحاد الجزائر", mca: "مولودية الجزائر", jsk: "شبيبة القبائل",
    mancity: "مانشستر سيتي", liverpool: "ليفربول", arsenal: "آرسنال", chelsea: "تشيلسي",
    manutd: "مانشستر يونايتد", spurs: "توتنهام", newcastle: "نيوكاسل", villa: "أستون فيلا",
    westham: "وستهام", brighton: "برايتون", palace: "كريستال بالاس", everton: "إيفرتون",
    fulham: "فولهام", brentford: "برينتفورد", wolves: "وولفرهامبتون", bournemouth: "بورنموث", forest: "نوتنغهام فورست",
    real: "ريال مدريد", barca: "برشلونة", atletico: "أتلتيكو مدريد", athletic: "أتلتيك بلباو",
    villarreal: "فياريال", sociedad: "ريال سوسييداد", betis: "ريال بيتيس", sevilla: "إشبيلية",
    valencia: "فالنسيا", getafe: "خيتافي", celta: "سيلتا فيغو", girona: "جيرونا", osasuna: "أوساسونا", rayo: "رايو فايكانو",
    bayern: "بايرن ميونخ", leverkusen: "باير ليفركوزن", dortmund: "بوروسيا دورتموند", leipzig: "لايبزيغ",
    frankfurt: "آينتراخت فرانكفورت", stuttgart: "شتوتغارت", freiburg: "فرايبورغ", mainz: "ماينتس",
    wolfsburg: "فولفسبورغ", gladbach: "بوروسيا مونشنغلادباخ", hoffenheim: "هوفنهايم", unionb: "أونيون برلين", bremen: "فيردر بريمن",
    inter: "إنتر ميلان", milan: "ميلان", juve: "يوفنتوس", napoli: "نابولي", atalanta: "أتالانتا",
    roma: "روما", lazio: "لاتسيو", fiorentina: "فيورنتينا", bologna: "بولونيا", torino: "تورينو", udinese: "أودينيزي", cagliari: "كالياري",
    psg: "باريس سان جيرمان", monaco: "موناكو", marseille: "مارسيليا", lille: "ليل", lyon: "ليون",
    nice: "نيس", lens: "لانس", rennes: "رين", strasbourg: "ستراسبورغ", toulouse: "تولوز", nantes: "نانت", metz: "ميتز",
    benfica: "بنفيكا", porto: "بورتو", sporting: "سبورتينغ لشبونة", braga: "براغا", vitoria: "فيتوريا غيماريش",
    ajax: "أياكس", psv: "آيندهوفن", feyenoord: "فاينورد", az: "إيه زد ألكمار", twente: "تفينتي",
    galatasaray: "غلطة سراي", fenerbahce: "فنربخشة", besiktas: "بشكتاش", trabzon: "طرابزون سبور", basaksehir: "باشاك شهير",
    brugge: "كلوب بروج", anderlecht: "أندرلخت", genk: "خنك", usg: "يونيون سان جيلواز",
    celtic: "سلتيك", rangers: "رينجرز", hearts: "هارتس",
    hilal: "الهلال", nassr: "النصر", ittihad: "الاتحاد", sahli: "الأهلي السعودي", qadsiah: "القادسية", shabab: "الشباب", ettifaq: "الاتفاق",
    miami: "إنتر ميامي", lafc: "لوس أنجلوس إف سي", seattle: "سياتل ساوندرز", atlutd: "أتلانتا يونايتد", nycfc: "نيويورك سيتي",
    flamengo: "فلامنغو", palmeiras: "بالميراس", mineiro: "أتلتيكو مينيرو", fluminense: "فلومينينسي", botafogo: "بوتافوغو",
    saopaulo: "ساو باولو", gremio: "غريميو", santos: "سانتوس", interbr: "إنترناسيونال"
  };

  /* ---------- 5) الجدول الخام للأندية ----------
     معرّف | الاسم الإنجليزي الرسمي المختصر | الدولة | القوة | معامل الثراء | لون1 | لون2 | اختصار فريد */
  const RAW = `raja|Raja Casablanca|MA|66|.35|0a7d3a|ffffff|RCA
wydad|Wydad Casablanca|MA|67|.35|d62027|ffffff|WAC
far|AS FAR Rabat|MA|65|.35|0b5a2b|e6c34a|FAR
berkane|RS Berkane|MA|67|.3|f28c28|111111|RSB
mas|Maghreb de Fès|MA|61|.25|f2c230|1a1a1a|MAS
fus|FUS Rabat|MA|58|.25|f6c744|111111|FUS
husa|Hassania Agadir|MA|57|.25|1b5fbf|ffffff|HUSA
safi|Olympic Safi|MA|56|.22|111111|ffffff|OCS
tanger|Ittihad Tanger|MA|57|.25|1b5fbf|ffffff|IRT
dhj|Difaâ El Jadida|MA|56|.22|0b7a3a|ffffff|DHJ
ahly|Al Ahly|EG|68|.5|d8232a|ffffff|AHL
zamalek|Zamalek|EG|64|.4|ffffff|d8232a|ZSC
pyramids|Pyramids FC|EG|64|.5|6cc3e8|ffffff|PYR
sundowns|Mamelodi Sundowns|ZA|67|.5|ffd800|00a651|MSD
pirates|Orlando Pirates|ZA|62|.4|111111|ffffff|ORL
chiefs|Kaizer Chiefs|ZA|60|.4|f2c230|111111|KAI
esperance|Espérance de Tunis|TN|62|.3|e30613|ffd800|EST
cafrican|Club Africain|TN|58|.25|e30613|ffffff|CAF
sfaxien|CS Sfaxien|TN|57|.22|111111|ffffff|CSS
mazembe|TP Mazembe|CD|60|.3|111111|ffffff|TPM
belouizdad|CR Belouizdad|DZ|59|.25|e30613|ffffff|CRB
usma|USM Alger|DZ|58|.25|e30613|111111|USM
mca|MC Alger|DZ|58|.25|0a7d3a|d62027|MCA
jsk|JS Kabylie|DZ|56|.22|f2c230|0a7d3a|JSK
mancity|Manchester City|GB|90|1.6|6cabdd|ffffff|MCI
liverpool|Liverpool|GB|88|1.5|c8102e|ffffff|LIV
arsenal|Arsenal|GB|88|1.4|ef0107|ffffff|ARS
chelsea|Chelsea|GB|84|1.4|034694|ffffff|CHE
manutd|Manchester United|GB|80|1.4|da291c|fbe122|MUN
spurs|Tottenham Hotspur|GB|80|1.3|ffffff|132257|TOT
newcastle|Newcastle United|GB|80|1.3|111111|ffffff|NEW
villa|Aston Villa|GB|78|1.2|670e36|95bfe5|AVL
westham|West Ham United|GB|72|1.1|7a263a|1bb1e7|WHU
brighton|Brighton & Hove Albion|GB|72|1.1|0057b8|ffffff|BHA
palace|Crystal Palace|GB|73|1.05|1b458f|c4122e|CRY
everton|Everton|GB|71|1.0|003399|ffffff|EVE
fulham|Fulham|GB|71|1.0|ffffff|111111|FUL
brentford|Brentford|GB|72|1.0|e30613|ffffff|BRE
wolves|Wolverhampton Wanderers|GB|70|1.0|fdb913|111111|WOL
bournemouth|AFC Bournemouth|GB|72|1.0|da291c|111111|BOU
forest|Nottingham Forest|GB|71|1.0|dd0000|ffffff|NFO
real|Real Madrid|ES|90|1.6|ffffff|febe10|RMA
barca|FC Barcelona|ES|88|1.4|a50044|004d98|FCB
atletico|Atlético Madrid|ES|84|1.2|cb3524|ffffff|ATM
athletic|Athletic Club|ES|78|1|ee2523|ffffff|ATH
villarreal|Villarreal|ES|76|1|fbe122|005187|VIL
sociedad|Real Sociedad|ES|75|1|0067b1|ffffff|RSO
betis|Real Betis|ES|75|1|0bb363|ffffff|BET
sevilla|Sevilla|ES|73|.9|ffffff|d71920|SEV
valencia|Valencia|ES|71|.9|ffffff|f58220|VCF
celta|Celta Vigo|ES|69|.75|8ac3ee|ffffff|CEL
girona|Girona|ES|69|.75|ef3340|ffffff|GIR
osasuna|Osasuna|ES|67|.7|d91a21|0a346f|OSA
getafe|Getafe|ES|66|.7|005999|ffffff|GET
rayo|Rayo Vallecano|ES|65|.65|ffffff|e53027|RAY
bayern|Bayern Munich|DE|89|1.5|dc052d|ffffff|BAY
leverkusen|Bayer Leverkusen|DE|83|1.1|e32221|111111|B04
dortmund|Borussia Dortmund|DE|82|1.1|fde100|111111|BVB
leipzig|RB Leipzig|DE|81|1.1|ffffff|dd0741|RBL
frankfurt|Eintracht Frankfurt|DE|76|1|e1000f|111111|SGE
stuttgart|VfB Stuttgart|DE|76|1|ffffff|e32219|VFB
wolfsburg|VfL Wolfsburg|DE|70|.9|65b32e|ffffff|WOB
gladbach|Borussia Mönchengladbach|DE|70|.85|ffffff|0a7d3a|BMG
hoffenheim|TSG Hoffenheim|DE|69|.85|1c63b7|ffffff|TSG
freiburg|SC Freiburg|DE|70|.8|e1000f|111111|SCF
unionb|Union Berlin|DE|68|.75|eb1923|ffffff|FCU
bremen|Werder Bremen|DE|66|.75|1d9053|ffffff|SVW
mainz|Mainz 05|DE|65|.7|c3141e|ffffff|M05
inter|Inter Milan|IT|85|1.2|0068a8|111111|INT
milan|AC Milan|IT|79|1.1|fb090b|111111|ACM
juve|Juventus|IT|80|1.2|ffffff|111111|JUV
napoli|Napoli|IT|81|1|12a0d7|ffffff|NAP
atalanta|Atalanta|IT|79|1|1e71b8|111111|ATA
roma|AS Roma|IT|76|1|8e1f2f|f0bc42|ROM
lazio|Lazio|IT|75|1|87d8f7|ffffff|LAZ
fiorentina|Fiorentina|IT|73|.9|5b2d8e|ffffff|FIO
bologna|Bologna|IT|72|.8|1a2f48|9b1b2e|BOL
torino|Torino|IT|68|.7|8b1a1a|ffffff|TOR
udinese|Udinese|IT|66|.65|111111|ffffff|UDI
cagliari|Cagliari|IT|62|.6|8b1a2b|1a3a8a|CAG
psg|Paris Saint-Germain|FR|89|1.6|004170|da291c|PSG
monaco|AS Monaco|FR|76|1|e3001b|ffffff|ASM
lyon|Olympique Lyonnais|FR|74|.9|ffffff|1a3a8a|OL
marseille|Olympique de Marseille|FR|75|1|2faee0|ffffff|OM
lille|Lille OSC|FR|73|.9|e01e13|1b2a5a|LOSC
nice|OGC Nice|FR|72|.9|111111|e01e13|OGCN
lens|RC Lens|FR|71|.8|e8b911|e01e13|RCL
rennes|Stade Rennais|FR|70|.8|e13327|111111|SRFC
strasbourg|RC Strasbourg|FR|65|.65|0066b3|ffffff|RCSA
toulouse|Toulouse FC|FR|64|.6|6b3fa0|ffffff|TFC
nantes|FC Nantes|FR|62|.6|fbd000|0a7d3a|FCN
metz|FC Metz|FR|60|.5|8c1d40|ffffff|FCM
benfica|SL Benfica|PT|77|.9|e30613|ffffff|SLB
porto|FC Porto|PT|76|.9|00428c|ffffff|FCP
sporting|Sporting CP|PT|79|.9|008057|ffffff|SCP
braga|SC Braga|PT|72|.7|e30613|ffffff|SCB
vitoria|Vitória SC|PT|65|.55|ffffff|111111|VSC
ajax|Ajax|NL|73|.8|d2122e|ffffff|AJA
psv|PSV Eindhoven|NL|77|.8|ee1c25|ffffff|PSV
feyenoord|Feyenoord|NL|75|.8|e2001a|ffffff|FEY
az|AZ Alkmaar|NL|69|.6|e30613|ffffff|AZ
twente|FC Twente|NL|67|.55|e30613|ffffff|TWE
galatasaray|Galatasaray|TR|74|.9|fdb913|a90432|GS
fenerbahce|Fenerbahçe|TR|74|.9|fff200|00205b|FB
besiktas|Beşiktaş|TR|70|.8|111111|ffffff|BJK
trabzon|Trabzonspor|TR|67|.7|7b0a1a|1aa3dc|TS
basaksehir|İstanbul Başakşehir|TR|62|.6|f58220|1a2a5a|IBFK
brugge|Club Brugge|BE|71|.8|0a6bb0|111111|CLB
anderlecht|Anderlecht|BE|66|.7|5b2d8e|ffffff|RSCA
usg|Union Saint-Gilloise|BE|66|.6|ffd800|0033a0|USG
genk|KRC Genk|BE|64|.6|0057b8|ffffff|GNK
celtic|Celtic|SC|66|.7|16a34a|ffffff|CELT
rangers|Rangers|SC|64|.7|1b458f|ffffff|RFC
hearts|Heart of Midlothian|SC|58|.5|7a1226|ffffff|HRT
hilal|Al Hilal|SA|78|1.8|0b4ea2|ffffff|HIL
nassr|Al Nassr|SA|75|1.8|fcd116|0b4ea2|NSR
sahli|Al Ahli Jeddah|SA|73|1.6|0e7a3d|ffffff|AHJ
ittihad|Al Ittihad|SA|72|1.7|fcd116|111111|ITT
qadsiah|Al Qadsiah|SA|70|1.5|f2c230|111111|QAD
ettifaq|Al Ettifaq|SA|64|1.3|0a7d3a|ffffff|ETF
shabab|Al Shabab|SA|62|1.3|ffffff|111111|SHB
miami|Inter Miami|US|68|1.2|f7b5cd|111111|MIA
lafc|LAFC|US|64|1|c39e6d|111111|LAFC
seattle|Seattle Sounders|US|62|1|5d9732|005595|SEA
atlutd|Atlanta United|US|60|1|80000a|111111|ATL
nycfc|New York City FC|US|60|1|6cabdd|f15524|NYC
flamengo|Flamengo|BR|70|.8|c8102e|111111|FLA
palmeiras|Palmeiras|BR|69|.8|006437|ffffff|PAL
mineiro|Atlético Mineiro|BR|66|.7|111111|ffffff|CAM
fluminense|Fluminense|BR|66|.7|7a0a2d|0a7d3a|FLU
botafogo|Botafogo|BR|66|.7|111111|ffffff|BOT
saopaulo|São Paulo|BR|64|.7|e30613|111111|SAO
interbr|Internacional|BR|63|.65|e30613|ffffff|INTB
gremio|Grêmio|BR|62|.65|0d80bf|111111|GRE
santos|Santos|BR|62|.6|ffffff|111111|SAN`;

  /* ---------- 6) بناء كائنات الأندية ---------- */
  const ROWS = RAW.split("\n").map(line => {
    const [id, en, cc, s, rich, c1, c2, ab] = line.split("|");
    const L = LEAGUES[cc];
    return {
      id, en, ar: AR[id] || en, cc, s0: +s, s: +s, rich0: +rich, rich: +rich,
      c1: "#" + c1, c2: "#" + c2, ab,
      flag: L.flag, country: L.name, league: L.league, w: L.w, games: L.games,
      tier: +s >= 84 ? 1 : +s >= 76 ? 2 : +s >= 68 ? 3 : 4        // 1 كبير جداً · 4 صغير
    };
  });
  const CL = {};
  ROWS.forEach(c => CL[c.id] = c);

  const TIER_AR = { 1: "نادٍ عملاق", 2: "نادٍ كبير", 3: "نادٍ متوسط", 4: "نادٍ صغير" };

  // متوسط قوة كل دوري (أقوى 8 أندية) — يُستعمل كمرجع للخصوم
  const leagueMean = {};
  Object.keys(LEAGUES).forEach(cc => {
    const a = ROWS.filter(c => c.cc === cc).map(c => c.s0).sort((x, y) => y - x).slice(0, 8);
    leagueMean[cc] = a.reduce((t, x) => t + x, 0) / a.length;
  });

  // قوة الدوري (للمقارنة): تُستعمل في اختيار المنافسين الافتراضيين وفي الجوائز
  const leagueStrength = cc => leagueMean[cc];

  /* ---------- 7) أدوار اللاعب ومراكزه وعقلياته ---------- */
  const POS   = { FW: "مهاجم", W: "جناح", MF: "لاعب وسط", DF: "مدافع" };
  const POSAR = { FW: "مهاجم", W: "جناح", MF: "وسط",      DF: "مدافع" };

  // أوزان السمات في التقييم العام لكل مركز (المجموع = 1)
  const POSW = {
    FW: { pac: .16, sho: .38, pas: .09, dri: .17, def: .02, phy: .18 },
    W:  { pac: .26, sho: .15, pas: .15, dri: .28, def: .03, phy: .13 },
    MF: { pac: .08, sho: .12, pas: .33, dri: .20, def: .12, phy: .15 },
    DF: { pac: .15, sho: .02, pas: .10, dri: .06, def: .45, phy: .22 }
  };
  const ATTR_AR = { pac: "السرعة", sho: "التسديد", pas: "التمرير", dri: "المراوغة", def: "الدفاع", phy: "القوة البدنية" };
  // ميل كل سمة بالنسبة للتقييم العام حسب المركز (قبل التعديل)
  const POSOFF = {
    FW: { pac: 3, sho: 6, pas: -6, dri: 2, def: -22, phy: 2 },
    W:  { pac: 6, sho: 0, pas: 0, dri: 6, def: -22, phy: -6 },
    MF: { pac: -4, sho: -2, pas: 7, dri: 3, def: -4, phy: 0 },
    DF: { pac: -2, sho: -22, pas: -4, dri: -14, def: 8, phy: 4 }
  };
  // عمر الذروة لكل مركز
  const PEAK = { FW: 27, W: 26, MF: 28, DF: 29 };

  // العقليات: [العنوان، الوصف، الرمز، المفتاح]
  const FOC = [
    ["التطوير أولاً",      "تدريب مكثف؛ نمو أسرع مع إجهاد أعلى",          "🏋", "train"],
    ["التعافي الذكي",      "راحة أفضل وتقليل خطر الإصابة",                "🩺", "rest"],
    ["طموح بلا تهور",      "دقائق أكثر وفرص أكبر مع ضغط بدني",            "🔥", "push"],
    ["الثقة وإدارة الضغط", "ثبات ذهني وأداء أفضل في المباريات الكبيرة",   "🧠", "mind"],
    ["الاحتراف بالخارج",   "فرص انتقال أقوى لكن تأقلم أصعب",              "✈️", "abroad"],
    ["الاستقرار المحلي",   "تأقلم أسرع وفرصة أوضح للمنتخب",               "🏠", "home"],
    ["قائد غرفة الملابس",  "انسجام وسمعة أفضل وتأثير جماعي",              "🤝", "team"],
    ["ذكاء تكتيكي",        "تمركز وقرارات أفضل وتقييم أكثر ثباتاً",       "♟️", "tactics"]
  ];
  const LIFESTYLE = [
    ["متقشف",  "مصاريف قليلة، احتراف أعلى", "sober"],
    ["متوازن", "حياة معتدلة",                "mid"],
    ["فاخر",   "مصاريف عالية وسمعة إعلامية أكبر، خطر على الاحتراف", "lux"]
  ];
  const DIFFS = {
    easy:   { ar: "سهل",   pot: 2.5,  inj: .85, gl: 1.00 },
    normal: { ar: "عادي",  pot: 0,    inj: 1,   gl: 1.00 },
    hard:   { ar: "صعب",   pot: -2.5, inj: 1.15, gl: .96 }
  };

  const clubsOf = cc => ROWS.filter(c => c.cc === cc);

  Object.assign(LG, {
    LEAGUES, COMPS, NATS, CONT_CUP, contYear, wcYear, AR, ROWS, CL, START: ROWS, TIER_AR, leagueMean, leagueStrength,
    POS, POSAR, POSW, POSOFF, ATTR_AR, PEAK, FOC, LIFESTYLE, DIFFS, clubsOf,
    BIG: ROWS.filter(c => c.s0 >= 84)
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
