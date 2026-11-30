// Drives the menus and the pause screen with a simulated controller (the browser Gamepad API is faked).
const { chromium } = require('/opt/npm-tools/node_modules/playwright'); const path = require('path');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
  const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { window.__pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [window.__pad]; });
  await page.goto('file://' + path.join(__dirname, '..', 'index.html')); await sleep(600);
  await page.mouse.click(400, 200); await sleep(400);
  const press = async (i, ms = 90) => { await page.evaluate(i => { window.__pad.buttons[i] = { pressed: true, value: 1 }; }, i); await sleep(ms); await page.evaluate(i => { window.__pad.buttons[i] = { pressed: false, value: 0 }; }, i); await sleep(140); };
  const st = () => page.evaluate(() => ({ screen: window.__Z.UI ? window.__Z.UI.screen : document.querySelector('.screen.on').id, on: document.querySelector('.screen.on').id, cur: (document.querySelector('.padfocus') || {}).id || (document.querySelector('.padfocus') || { textContent: '' }).textContent.trim().slice(0, 24) }));
  const log = async label => console.log(label.padEnd(26), JSON.stringify(await st()));
  await log('after tap');
  await press(13); await log('down (cursor appears)');
  await press(13); await log('down');
  await press(12); await log('up');
  for (let i = 0; i < 6; i++) { const s = await st(); if (s.on === 's-play') break; if (s.on === 's-text') { await press(0); await log('A on story'); continue; } if (s.on === 's-episode') { for (let k = 0; k < 8 && !/^E1M\d/.test((await st()).cur); k++) await press(13); for (let k = 0; k < 4 && !(await st()).cur.startsWith('E1M1'); k++) await press(14); await log('down to E1M1'); } await press(0); await log('A'); }
  await sleep(500); await log('in game?');
  await press(9); await log('Start (pause)');
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'pad_pause.png') });
  await press(13); await press(13); await press(13); await log('down x3');
  await press(0); await log('A (settings?)');
  await page.screenshot({ path: path.join(__dirname, '..', 'shots', 'pad_settings.png') });
  await press(13); await press(15); await press(15); await log('down, right x2');
  await press(1); await log('B (back)');
  await press(9); await log('Start (resume)');
  await press(9); await log('Start (pause again)');
  await press(1); await log('B (resume)');
  console.log('maple fired by menu press:', await page.evaluate(() => !!window.__Z.G.mapleEvt), '| errors:', errors.length ? errors : 'none');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
