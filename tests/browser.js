// Headless Chrome smoke test: loads the game at phone and tablet sizes, plays, screenshots every screen
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path');
const FILE = 'file://' + path.join(__dirname, '..', 'index.html');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  const sizes = (process.env.SIZES || 'phone').split(',');
  for (const size of sizes) {
    const vp = size === 'tablet' ? { width: 1180, height: 820 } : { width: 844, height: 390 };
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_|net::/.test(m.text())) errors.push('CONSOLE ' + m.text()); });
    await page.goto(FILE); await sleep(800);
    await page.screenshot({ path: `shots/${size}_01_start.png` });
    await page.mouse.click(vp.width / 2, vp.height / 2); await sleep(500);
    await page.screenshot({ path: `shots/${size}_02_title.png` });
    const map = process.env.MAP || 'E1M1';
    await page.evaluate(m => { const Z = window.__Z; Z.STORE.seenHint = true; Z.STORE.current = 'Maddy'; Z.G.skill = 2; Z.G.run = { ep: 0, skill: 2, score: 0, mapStartScore: 0, cheated: false, deaths: 0, carry: null }; Z.launchMap(m, null); }, map);
    await sleep(900);
    await page.screenshot({ path: `shots/${size}_03_play.png` });
    // walk forward, turn, shoot
    await page.evaluate(() => { const K = window.__Z.INPUT.keys; K.KeyW = true; K.ArrowRight = true; K.Space = true; });
    await sleep(300); await page.evaluate(() => { window.__Z.INPUT.keys.KeyW = false; });
    await sleep(1500);
    await page.evaluate(() => { const K = window.__Z.INPUT.keys; K.ArrowRight = false; });
    await sleep(1200);
    await page.screenshot({ path: `shots/${size}_04_moving.png` });
    await page.evaluate(() => { const K = window.__Z.INPUT.keys; K.KeyW = false; K.Space = false; });
    // perf
    const perf = await page.evaluate(() => { const Z = window.__Z; const t0 = performance.now(); for (let i = 0; i < 60; i++) Z.renderGame(); return ((performance.now() - t0) / 60).toFixed(2); });
    console.log(size, 'render ms/frame', perf, 'internal', await page.evaluate(() => window.__Z.R.W + 'x' + window.__Z.R.H));
    // god mode + weapons, zoomies, map
    await page.evaluate(() => { const Z = window.__Z; Z.cheat('IDKFA'); Z.cheat('IDDQD'); const m = Z.G.map, r = m.rooms[m.startRoom]; Z.G.P.x = m.start.x; Z.G.P.y = m.start.y; Z.G.P.a = Math.atan2(r.y + r.h / 2 - m.start.y, r.x + r.w / 2 - m.start.x); if (Math.hypot(r.y + r.h / 2 - m.start.y, r.x + r.w / 2 - m.start.x) < 1) Z.G.P.a = m.start.a; Z.G.mapleMeter = 100; Z.INPUT.edges.maple = true; });
    await sleep(900);
    await page.screenshot({ path: `shots/${size}_05a_growl.png` });
    await sleep(560);
    await page.screenshot({ path: `shots/${size}_05b_maple.png` });
    await sleep(1600);
    await page.screenshot({ path: `shots/${size}_05c_rampage.png` });
    console.log(size, 'maple phase', await page.evaluate(() => (window.__Z.G.mapleEvt || {}).phase + ' kills ' + window.__Z.G.stats.mapleKills));
    await page.evaluate(() => { window.__Z.INPUT.edges.map = true; });
    await sleep(300);
    await page.screenshot({ path: `shots/${size}_06_automap.png` });
    await page.evaluate(() => { window.__Z.INPUT.edges.map = true; window.__Z.INPUT.edges.weapon = 'bfg'; });
    await sleep(600);
    await page.screenshot({ path: `shots/${size}_07_bfg.png` });
    // pause
    await page.evaluate(() => { window.__Z.INPUT.edges.pause = true; }); await sleep(300);
    await page.screenshot({ path: `shots/${size}_08_pause.png` });
    // tally
    await page.evaluate(() => { const Z = window.__Z; Z.show('play'); Z.UI.paused = false; Z.G.stats.kills = 3; Z.G.stats.points = 1234; });
    await page.evaluate(() => { const Z = window.__Z; Z.G.mode = 'play'; }); await sleep(100);
    await page.evaluate(() => { const Z = window.__Z; const ex = Z.G.map.exit; Z.G.P.x = ex.fx + 0.5; Z.G.P.y = ex.fy + 0.5; Z.G.P.a = Math.atan2(ex.y - ex.fy, ex.x - ex.fx); Z.INPUT.keys.KeyW = true; });
    await sleep(1500);
    await page.evaluate(() => { window.__Z.INPUT.keys.KeyW = false; });
    await sleep(1600);
    await page.screenshot({ path: `shots/${size}_09_tally.png` });
    console.log(size, 'mode after exit:', await page.evaluate(() => window.__Z.G.mode + ' / ' + window.__Z.UI.screen));
    // leaderboard, settings, help
    await page.evaluate(() => document.getElementById('t-board').click()); await sleep(500);
    await page.screenshot({ path: `shots/${size}_10_board.png` });
    await page.evaluate(() => { window.__Z.show('settings'); }); await page.evaluate(() => document.getElementById('st-back').click());
    await page.evaluate(() => { document.getElementById('b-settings').click(); }); await sleep(300);
    await page.screenshot({ path: `shots/${size}_11_settings.png` });
    await page.evaluate(() => { document.getElementById('st-back').click(); document.getElementById('b-help').click(); }); await sleep(300);
    await page.screenshot({ path: `shots/${size}_12_help.png`, fullPage: false });
    await page.evaluate(() => { document.getElementById('h-back').click(); document.getElementById('b-new').click(); }); await sleep(300);
    await page.screenshot({ path: `shots/${size}_13_episodes.png` });
    console.log(size, 'errors:', errors.length ? errors.slice(0, 12).join('\n') : 'none');
    await ctx.close();
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
