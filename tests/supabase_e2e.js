// End to end leaderboard test: a stand-in for Supabase's REST API that writes into a real local Postgres
// (loaded with supabase.sql) as the anon role, so the game's real rows meet the real constraints and RLS.
// Needs: local Postgres socket at /tmp/pgfig with supabase.sql applied; headless Chrome via Playwright.
const http = require('http'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const PSQL = ['-h', '/tmp/pgfig', '-U', 'postgres', '-d', 'postgres', '-qAt', '-v', 'ON_ERROR_STOP=1'];
const sql = (input, vars = {}) => execFileSync('psql', PSQL.concat(...Object.entries(vars).map(([k, v]) => ['-v', k + '=' + v])), { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
const KEY = process.env.KEY || 'sb_publishable_TESTKEY_abc123';
const log = [];
let online = true;
const srv = http.createServer((req, res) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'apikey, authorization, content-type, prefer', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
  if (!online) { req.socket.destroy(); return; }
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  let body = ''; req.on('data', c => body += c); req.on('end', () => {
    const u = new URL(req.url, 'http://x');
    log.push({ m: req.method, path: u.pathname, q: u.search, apikey: req.headers.apikey, auth: req.headers.authorization || null, prefer: req.headers.prefer || null, ct: req.headers['content-type'] || null, n: body ? JSON.parse(body).length : 0 });
    if (u.pathname !== '/rest/v1/fig_scores') { res.writeHead(404, cors); return res.end('{}'); }
    if (req.headers.apikey !== KEY) { res.writeHead(401, cors); return res.end('{"message":"Invalid API key"}'); }
    try {
      if (req.method === 'POST') {
        const rows = JSON.parse(body), cols = Object.keys(rows[0]);
        if (!/^[a-z_]+(,[a-z_]+)*$/.test(cols.join(','))) throw new Error('bad columns');
        sql(`set role anon;\ninsert into public.fig_scores (${cols}) select ${cols} from json_populate_recordset(null::public.fig_scores, :'j'::json);\n`, { j: body });
        res.writeHead(201, cors); return res.end();
      }
      const sel = u.searchParams.get('select'), lim = +u.searchParams.get('limit') || 100;
      if (!/^[a-z_]+(,[a-z_]+)*$/.test(sel) || u.searchParams.get('order') !== 'score.desc') throw new Error('unexpected query ' + u.search);
      const out = sql(`set role anon;\nselect coalesce(json_agg(t), '[]') from (select ${sel} from public.fig_scores order by score desc limit ${lim}) t;\n`);
      res.writeHead(200, Object.assign({ 'Content-Type': 'application/json' }, cors)); return res.end(out.trim());
    } catch (e) { res.writeHead(400, cors); return res.end(JSON.stringify({ message: String(e.stderr || e.message) })); }
  });
});
(async () => {
  sql('truncate public.fig_scores;');
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + srv.address().port;
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').replace("const SUPABASE = { url: '', anonKey: '',", `const SUPABASE = { url: ${JSON.stringify(url + '/')}, anonKey: ${JSON.stringify(KEY)},`);
  if (!html.includes(KEY)) throw new Error('config line not found');
  fs.writeFileSync('/tmp/fig_sb.html', html);
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
  const page = await (await browser.newContext({ viewport: { width: 1180, height: 820 }, isMobile: true, hasTouch: true })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('file:///tmp/fig_sb.html'); await sleep(600);
  await page.mouse.click(590, 410); await sleep(300);
  const finish = async (map, who) => {
    await page.evaluate(([m, w]) => { document.getElementById('t-post').textContent = ''; const Z = window.__Z; Z.STORE.seenHint = true; Z.STORE.current = w; Z.G.skill = 2; Z.G.run = { ep: +m[1] - 1, skill: 2, score: 0, mapStartScore: 0, cheated: false, deaths: 0, carry: null }; Z.launchMap(m, null); }, [map, who]);
    await sleep(700);
    await page.evaluate(() => { const Z = window.__Z, ex = Z.G.map.exit; Z.G.P.x = ex.fx + 0.5; Z.G.P.y = ex.fy + 0.5; Z.G.P.a = Math.atan2(ex.y - ex.fy, ex.x - ex.fx); Z.INPUT.keys.KeyW = true; });
    for (let i = 0; i < 40; i++) { await sleep(250); const t = await page.evaluate(() => document.getElementById('t-post').textContent); if (/BOARD|DEVICE|OFFLINE|CHEAT/.test(t)) { await page.evaluate(() => { window.__Z.INPUT.keys.KeyW = false; }); return t; } }
    return 'TIMEOUT: ' + await page.evaluate(() => document.getElementById('t-post').textContent);
  };
  const db = () => sql("select coalesce(json_agg(t order by id), '[]') from (select id, player, map_id, episode, skill, score, kills, kills_total, time_s, maple_kills, game_version, client_id from public.fig_scores) t;").trim();
  console.log('1 online finish  :', await finish('E1M1', 'Maddy'));
  online = false;
  console.log('2 offline finish :', await finish('E1M2', 'Dad'));
  console.log('  queue on device:', await page.evaluate(() => window.__Z.STORE.queue.length));
  online = true;
  await page.click('#t-board'); await sleep(2500);
  console.log('3 board status   :', await page.evaluate(() => document.getElementById('b-status').textContent));
  console.log('  queue after    :', await page.evaluate(() => window.__Z.STORE.queue.length));
  console.log('  board shows    :', (await page.evaluate(() => document.getElementById('b-body').innerText)).replace(/\s+/g, ' ').slice(0, 160));
  console.log('4 rows in Postgres:', db());
  const posts = log.filter(l => l.m === 'POST'), gets = log.filter(l => l.m === 'GET');
  console.log('5 requests       :', JSON.stringify({ posts: posts.length, gets: gets.length, sample: posts[0], get: gets[0] && gets[0].q }));
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'sb_board.png') });
  console.log('errors:', errors.length ? errors : 'none');
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
