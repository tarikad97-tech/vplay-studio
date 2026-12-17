// يولّد أيقونات PNG من assets/icons/icon.svg عبر Chromium
const { chromium } = require("playwright"); const fs = require("fs"), path = require("path");
(async () => {
  const dir = path.join(__dirname, "..", "assets", "icons"), svg = fs.readFileSync(path.join(dir, "icon.svg"), "utf8");
  const b = await chromium.launch(); const pg = await b.newPage();
  for (const [n, s, pad] of [["icon-192", 192, 0], ["icon-512", 512, 0], ["icon-180", 180, 0], ["icon-maskable-512", 512, .18]]) {
    await pg.setViewportSize({ width: s, height: s });
    await pg.setContent(`<body style="margin:0;background:#050806;display:grid;place-items:center;width:${s}px;height:${s}px"><div style="width:${s * (1 - pad * 2)}px;height:${s * (1 - pad * 2)}px">${svg.replace("<svg ", '<svg width="100%" height="100%" ')}</div></body>`);
    await pg.screenshot({ path: path.join(dir, n + ".png") });
  }
  await b.close();
})();
