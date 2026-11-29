// Builds index.html (one self contained file) from src/
const fs = require('fs'), path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const js = fs.readdirSync(path.join(__dirname, 'src')).filter(f => f.endsWith('.js')).sort().map(src).join('\n');
const cfg = process.env.SUPABASE_URL ? { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_ANON_KEY || '' } : null;
let code = js;
if (cfg) code = code.replace("const SUPABASE = { url: '', anonKey: '',", `const SUPABASE = { url: ${JSON.stringify(cfg.url)}, anonKey: ${JSON.stringify(cfg.key)},`);
const poster = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, 'src', 'poster.jpg')).toString('base64');
const html = src('00_head.html').replace('%%POSTER%%', poster) + '\n(function () {\n' + code + '\n})();\n</script>\n</body>\n</html>\n';

fs.writeFileSync(path.join(__dirname, 'index.html'), html);
console.log('index.html', (html.length / 1024).toFixed(1) + ' KB');
