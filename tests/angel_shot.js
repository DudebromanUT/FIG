const { chromium } = require('/opt/npm-tools/node_modules/playwright'); const path = require('path');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
  const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('file://' + path.join(__dirname, '..', 'index.html')); await sleep(600);
  await page.mouse.click(400, 200); await sleep(300);
  await page.evaluate(() => { const Z = window.__Z; Z.STORE.seenHint = true; Z.STORE.current = 'Maddy'; Z.G.skill = 2; Z.G.run = { ep: 0, skill: 2, score: 0, mapStartScore: 0, cheated: false, deaths: 0, carry: null }; Z.launchMap('E1M2', null); });
  await sleep(600);
  await page.evaluate(() => { const Z = window.__Z, G = Z.G, P = G.P; Z.cheat('IDDQD'); Z.cheat('IDKFA');
    const mo = G.mons.filter(m => !m.dead && m.type === 'mouse')[0] || G.mons[0];
    for (let a = 0; a < 6.3; a += 0.4) { const x = mo.x + Math.cos(a) * 1.8, y = mo.y + Math.sin(a) * 1.8; if (G.map.cell[Math.floor(y) * G.map.W + Math.floor(x)] === 0) { P.x = x; P.y = y; P.a = Math.atan2(mo.y - y, mo.x - x); P.fz = undefined; break; } }
    window.__mo = mo; Z.INPUT.edges.slot = 3; });
  await sleep(500);
  await page.evaluate(() => { const Z = window.__Z, P = Z.G.P, mo = window.__mo; P.a = Math.atan2(mo.y - P.y, mo.x - P.x); Z.INPUT.keys.Space = true; });
  for (let i = 0; i < 40; i++) { await sleep(60); if (await page.evaluate(() => window.__mo.dead)) break; await page.evaluate(() => { const Z = window.__Z, P = Z.G.P, mo = window.__mo; P.a = Math.atan2(mo.y - P.y, mo.x - P.x); }); }
  await page.evaluate(() => { window.__Z.INPUT.keys.Space = false; }); await sleep(450);
  await page.screenshot({ path: 'shots/angel.png' });
  console.log('dead', await page.evaluate(() => window.__mo.dead), 'errors', errors.length ? errors : 'none'); await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
