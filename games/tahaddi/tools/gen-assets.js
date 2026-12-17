// يولّد شعارات وقمصاناً بديلة (SVG) بألوان كل نادٍ + أيقونات التطبيق.
// هذه رسومات بديلة أصلية الصنع وليست شعارات رسمية. لاستبدال أي شعار ضع ملفاً بنفس الاسم في assets/crests/
const fs = require("fs"), path = require("path");
const LG = require("../tests/load")();
const root = path.join(__dirname, "..", "assets");
const hash = s => { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
const light = h => { const n = parseInt(h.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return (r * 299 + g * 587 + b * 114) / 1000 > 150; };

function crest(k) {
  const h = hash(k.id), pat = ["V", "H", "B", "G", "X", "D"][h % 6], round = h % 5 === 0;
  const c1 = k.c1, c2 = k.c2, tx = light(c1) ? "#111" : "#fff";
  const shield = round ? '<circle cx="50" cy="50" r="46"/>' : '<path d="M10 8h80v46c0 24-22 36-40 42C32 90 10 78 10 54z"/>';
  const patt = { V: '<g fill="' + c2 + '"><rect x="26" y="0" width="12" height="100"/><rect x="50" y="0" width="12" height="100"/><rect x="74" y="0" width="12" height="100"/></g>',
    H: '<rect x="50" y="0" width="50" height="100" fill="' + c2 + '"/>', B: '<rect x="0" y="34" width="100" height="26" fill="' + c2 + '"/>',
    G: '<path d="M0 0h100L0 100z" fill="' + c2 + '"/>', X: '<path d="M0 0h100v100H0z" fill="none" stroke="' + c2 + '" stroke-width="10"/>',
    D: '<g fill="' + c2 + '"><path d="M50 14l16 16-16 16-16-16z"/><path d="M50 54l16 16-16 16-16-16z"/></g>' }[pat];
  const fs = k.ab.length > 3 ? 17 : 22;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="256" height="256"><title>${k.en} (شعار بديل)</title>
<defs><clipPath id="c">${shield}</clipPath></defs>
<g fill="#f4d477">${shield}</g><g clip-path="url(#c)" transform="translate(50 50) scale(.93) translate(-50 -50)"><rect width="100" height="100" fill="${c1}"/>${patt}</g>
<g clip-path="url(#c)"><rect x="12" y="62" width="76" height="22" fill="#000" opacity=".62"/></g>
<text x="50" y="78" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="900" font-size="${fs}" fill="#fff">${k.ab}</text>
<g fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="2">${round ? '<circle cx="50" cy="50" r="46"/>' : '<path d="M10 8h80v46c0 24-22 36-40 42C32 90 10 78 10 54z"/>'}</g></svg>`;
}
function kit(k) {
  const h = hash(k.id + "k"), st = h % 3;
  const body = "M30 14l-24 14 10 20 12-6v58h64V42l12 6 10-20L70 14c-4 10-12 14-20 14s-16-4-20-14z";
  const pat = st === 0 ? `<g fill="${k.c2}" opacity=".95"><rect x="32" y="0" width="9" height="130"/><rect x="50" y="0" width="9" height="130"/><rect x="68" y="0" width="9" height="130"/></g>`
    : st === 1 ? `<rect x="0" y="62" width="120" height="16" fill="${k.c2}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 130" width="256" height="277"><title>${k.en} (قميص تقريبي بألوان النادي)</title>
<defs><clipPath id="k"><path d="${body}"/></clipPath></defs>
<g clip-path="url(#k)"><rect width="120" height="130" fill="${k.c1}"/>${pat}<path d="M6 28l10 20 12-6-8-22z" fill="${k.c2}"/><path d="M114 28l-10 20-12-6 8-22z" fill="${k.c2}"/></g>
<path d="M40 14c4 10 12 14 20 14s16-4 20-14" fill="none" stroke="${k.c2}" stroke-width="5"/>
<path d="${body}" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="2"/></svg>`;
}
fs.mkdirSync(path.join(root, "crests"), { recursive: true }); fs.mkdirSync(path.join(root, "kits"), { recursive: true });
LG.ROWS.forEach(k => {
  fs.writeFileSync(path.join(root, "crests", k.id + ".svg"), crest(k));
  fs.writeFileSync(path.join(root, "kits", k.id + ".svg"), kit(k));
});
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><radialGradient id="g" cx="50%" cy="30%" r="85%"><stop offset="0" stop-color="#1f3a78"/><stop offset="1" stop-color="#060b1a"/></radialGradient>
<linearGradient id="y" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe58a"/><stop offset=".5" stop-color="#ffc928"/><stop offset="1" stop-color="#c98a00"/></linearGradient></defs>
<rect width="512" height="512" fill="url(#g)"/>
<g transform="translate(256 256)"><circle r="196" fill="none" stroke="url(#y)" stroke-width="12"/><circle r="170" fill="#0a1534" stroke="url(#y)" stroke-width="4"/><circle r="128" fill="none" stroke="#ffd24a" stroke-opacity=".35" stroke-width="3"/>
<path d="M0-118l34 74 80 10-59 55 16 80-71-40-71 40 16-80-59-55 80-10z" fill="url(#y)"/>
<path d="M-120 110q60 55 120 55t120-55" fill="none" stroke="url(#y)" stroke-width="7" stroke-linecap="round"/></g></svg>`;
fs.mkdirSync(path.join(root, "icons"), { recursive: true });
fs.writeFileSync(path.join(root, "icons", "icon.svg"), icon);
console.log("crests:", LG.ROWS.length, "abbr dup:", LG.ROWS.length - new Set(LG.ROWS.map(r => r.ab)).size);
