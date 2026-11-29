// screenshots of stairs and a lift, to eyeball the height renderer
const { chromium } = require('/opt/npm-tools/node_modules/playwright'); const path = require('path');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
  const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('file://' + path.join(__dirname, '..', 'index.html')); await sleep(600);
  await page.mouse.click(400, 200); await sleep(300);
  await page.evaluate(m => { const Z = window.__Z; Z.STORE.seenHint = true; Z.STORE.current = 'Maddy'; Z.G.skill = 2; Z.G.run = { ep: 0, skill: 2, score: 0, mapStartScore: 0, cheated: false, deaths: 0, carry: null }; Z.launchMap(m, null); }, process.env.MAP || 'E1M4');
  await sleep(600);
  const shots = await page.evaluate(() => { const Z = window.__Z, m = Z.G.map, W = m.W, out = []; Z.cheat('IDDQD'); Z.cheat('IDKFA');
    // stand a few cells back from the low end of a staircase, looking along it
    const stairs = []; for (let c = 0; c < m.fh.length; c++) if (m.stair[c]) stairs.push(c);
    for (const d of m.doors) { for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const c = (d.y + dy) * W + d.x + dx; if (m.stair[c] || m.liftAt[c] >= 0) out.push({ kind: m.stair[c] ? 'stair' : 'lift', x: d.x - dx * 1.6 + 0.5, y: d.y - dy * 1.6 + 0.5, a: Math.atan2(dy, dx), door: d.id }); } }
    return out; });
  let n = 0;
  for (const s of shots.filter(s => s.kind === 'stair').slice(0, 2).concat(shots.filter(s => s.kind === 'lift').slice(0, 1))) {
    await page.evaluate(s => { const Z = window.__Z, P = Z.G.P; P.x = s.x; P.y = s.y; P.a = s.a; P.fz = undefined; P.vx = P.vy = 0; const d = Z.G.map.doors[s.door]; d.open = 1; d.state = 2; d.stay = true; d.timer = 99; }, s);
    await sleep(700); await page.screenshot({ path: `shots/h_${s.kind}_${n++}.png` });
    if (s.kind === 'lift') { await sleep(1500); await page.screenshot({ path: `shots/h_lift_down.png` }); }
  }
  console.log('shots', n, 'errors', errors.length ? errors : 'none'); await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
