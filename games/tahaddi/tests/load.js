// تحميل وحدات المحرك داخل Node عبر vm (نفس الملفات التي تعمل في المتصفح)
const fs = require("fs"), vm = require("vm"), path = require("path");
module.exports = function load(files, extra) {
  const ctx = Object.assign({ console, Math, Date, JSON, Object, Array, Set, Map, Number, String, Promise, Error, Request: undefined }, extra || {});
  ctx.globalThis = ctx; vm.createContext(ctx);
  const dir = path.join(__dirname, "..", "js");
  for (const f of files || ["util.js", "data.js", "engine.js", "econ.js"])
    vm.runInContext(fs.readFileSync(path.join(dir, f), "utf8"), ctx, { filename: f });
  return ctx.LG;
};
