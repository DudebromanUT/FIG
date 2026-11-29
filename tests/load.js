// loads the game's pure JS modules into one Node context for tests
const fs = require('fs'), path = require('path'), vm = require('vm');
module.exports = function load(files, extra = '') {
  const src = files.map(f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8')).join('\n;\n');
  const ctx = { console, process, require, Math, Date, Uint8Array, Uint32Array, Int16Array, Int32Array, Float32Array, Set, Map, JSON, Array, Object, String, Number, Error };
  vm.createContext(ctx);
  vm.runInContext(src + '\n;\n' + extra, ctx, { filename: 'game.js' });
  return ctx;
};
