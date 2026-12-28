// Preload (`node --require`): registra em OBS_SPY_LOG toda TENTATIVA de abrir/ler auth.json ou rollout, mesmo que falhe.
const fs = require("node:fs");
const { syncBuiltinESMExports } = require("node:module");
const log = process.env.OBS_SPY_LOG;
const append = fs.appendFileSync.bind(fs);

function wrap(obj, name, label) {
  const original = obj[name];
  if (typeof original !== "function") return;
  obj[name] = Object.assign(function (path, ...rest) {
    const p = String(path);
    if (/auth\.json|rollout-/.test(p)) append(log, JSON.stringify([label, p]) + "\n");
    return original.call(this, path, ...rest);
  }, original); // preserva .native e afins
}

for (const name of ["open", "openSync", "readFile", "readFileSync", "createReadStream", "realpath", "realpathSync", "opendir", "opendirSync", "copyFile", "copyFileSync", "openAsBlob"])
  wrap(fs, name, name);
for (const fn of [fs.realpath, fs.realpathSync]) wrap(fn, "native", "realpath.native");
for (const name of ["open", "readFile", "realpath", "opendir", "copyFile"]) wrap(fs.promises, name, `promises.${name}`);
syncBuiltinESMExports();
