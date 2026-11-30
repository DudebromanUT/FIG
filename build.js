// Builds index.html (one self contained file) from src/
const fs = require('fs'), path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const js = fs.readdirSync(path.join(__dirname, 'src')).filter(f => f.endsWith('.js')).sort().map(src).join('\n');
const cfg = process.env.SUPABASE_URL ? { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_ANON_KEY || '' } : null;
let code = js;
if (cfg) code = code.replace("const SUPABASE = { url: '', anonKey: '',", `const SUPABASE = { url: ${JSON.stringify(cfg.url)}, anonKey: ${JSON.stringify(cfg.key)},`);
const poster = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, 'src', 'poster.jpg')).toString('base64');
// a build stamp shown on the title screen, so you can tell at a glance which version a device is running
const stamp = process.env.BUILD_TAG || new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
// The Freedoom music is baked into the page (base64), so index.html plays it wherever it is hosted. NO_EMBED=1 leaves it
// out and the game loads music/*.mid from the site instead.
const mdir = path.join(__dirname, 'music'); let embed = '{}', notice = '';
if (!process.env.NO_EMBED && fs.existsSync(mdir)) {
  const o = {}; for (const f of fs.readdirSync(mdir).filter(f => f.endsWith('.mid')).sort()) o[f.replace('.mid', '')] = fs.readFileSync(path.join(mdir, f)).toString('base64');
  embed = JSON.stringify(o);
  notice = '/*\nMusic: the Freedoom project, https://freedoom.github.io (Phase 1 soundtrack, unmodified MIDI files).\n\n' + fs.readFileSync(path.join(mdir, 'FREEDOOM-LICENSE.txt'), 'utf8').replace(/\*\//g, '* /') + '\nComposers:\n' + fs.readFileSync(path.join(mdir, 'FREEDOOM-CREDITS-MUSIC.txt'), 'utf8').split('--Phase 2--')[0].replace(/\*\//g, '* /') + '*/\n';
}
code = notice + 'const MIDI_EMBED = ' + embed + ';\n' + code;
const html = src('00_head.html').replace('%%POSTER%%', poster).split('%%BUILD%%').join(stamp) + '\n(function () {\n' + code + '\n})();\n</script>\n</body>\n</html>\n';

fs.writeFileSync(path.join(__dirname, 'index.html'), html);
console.log('index.html', (html.length / 1024).toFixed(1) + ' KB');
