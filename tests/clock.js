// Book Dude's screen-time clock (src/10b_clock.js), in headless Chrome over local HTTP. FIG opened from Book Dude with
// 10 minutes on her clock: the time left shows while she plays, 5 minutes left says to find a stopping place, and
// time's up stops the level with her run saved. Alerts read from ntfy (played here by a stand-in) bring more time, a
// pause, a resume and a stop; an alert older than Book Dude's link is left alone. Opened again without a clock on the
// same device as Maddy, FIG asks for Book Dude, and someone else in the family can still play; a device that never had
// her clock plays as always. Book Dude's address on this site is the only way back.
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ROOT = path.join(__dirname, '..');
const srv = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
  if (rel.startsWith('book-dude-')) { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<title>Book Dude</title>Book Dude'); }
  const f = path.join(ROOT, rel || 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : f.endsWith('.mid') ? 'audio/midi' : 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
const SHOTS = path.join(ROOT, 'shots');
const T = Date.parse('2026-12-05T14:00:00-07:00');   // a Saturday afternoon in Millcreek
const S = T / 1000, TOPIC = 'kidtopic1234567';

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const link = h => base + '#' + new URLSearchParams(h).toString();
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  // ntfy.sh, played by a stand-in: whatever alerts the test has "sent" so far.
  let alerts = [];
  await ctx.route('https://ntfy.sh/**', route => route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: alerts.map(a => JSON.stringify(a)).join('\n') }));
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, route => route.abort());
  const alert = (secs, hash) => ({ event: 'message', time: S + secs, click: 'https://dudebromanut.github.io/book-dude-next/timer/#' + hash + '&k=' + TOPIC });
  const errors = [];
  const open = async (url, at) => {
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(e.message));
    await p.clock.setFixedTime(at);
    await p.goto(url);
    await p.waitForFunction(() => window.__Z);
    await p.click('#s-start');
    await p.waitForFunction(() => window.__Z.UI.screen !== 'start');
    return p;
  };
  const screen = p => p.evaluate(() => window.__Z.UI.screen);
  const text = (p, sel) => p.$eval(sel, e => e.textContent.replace(/\s+/g, ' ').trim());
  const until = (p, fn, arg) => p.waitForFunction(fn, arg, { timeout: 8000 });
  const shot = async (p, name) => { if (fs.existsSync(SHOTS)) await p.screenshot({ path: path.join(SHOTS, 'clock_' + name + '.png') }); };
  // NEW GAME as Maddy: the first level, the middle skill, through the story text, into the level.
  const play = async (p, who = 'Maddy') => {
    await p.evaluate(w => { const Z = window.__Z; if (!Z.STORE.players.includes(w)) Z.STORE.players.push(w); Z.STORE.current = w; Z.STORE.seenHint = true; }, who);
    await p.click('#b-new');
    await p.click('#m-list [data-m="E1M1"]');
    await p.click('#k-list [data-k="2"]');
    for (let i = 0; i < 4 && await screen(p) === 'text'; i++) { await p.click('#x-go'); await p.waitForTimeout(150); }
  };

  // Opened from Book Dude with 10 minutes on her clock.
  const p = await open(link({ bd: 1, s: 'r', m: 30, e: S + 600, b: 20, k: TOPIC, t: S, back: '/book-dude-next/' }), T);
  assert.equal(await screen(p), 'title');
  assert.equal(await text(p, '#t-clock'), 'SCREEN TIME: 10 MINUTES LEFT');
  await play(p);
  await until(p, () => window.__Z.UI.screen === 'play');
  assert.equal(await p.isVisible('#c-pill'), true, 'the time left shows while she plays');
  assert.equal(await text(p, '#c-pill'), '10 MIN LEFT');
  assert.equal(await p.evaluate(() => window.__Z.STORE.runs.Maddy.mapId), 'E1M1', 'FIG saves at the start of the level');
  await shot(p, 'playing');

  // 5 minutes left: a message in the middle of the screen, once, and the time left turns amber.
  await p.clock.setFixedTime(T + 5.5 * 60000);
  await until(p, () => /5 MINUTES LEFT/.test((window.__Z.G.center || {}).text || ''));
  assert.match(await p.evaluate(() => window.__Z.G.msgs.map(m => m.text).join(' | ')), /5 MINUTES OF SCREEN TIME LEFT\./);
  assert.equal(await text(p, '#c-pill'), '5 MIN LEFT');
  assert.equal(await p.$eval('#c-pill', e => e.classList.contains('warn')), true);
  await shot(p, 'five-minutes');
  // The last minute counts in seconds.
  await p.clock.setFixedTime(T + 9 * 60000 + 15000);
  await until(p, () => document.getElementById('c-pill').textContent === '0:45 LEFT');
  await until(p, () => /1 MINUTE LEFT/.test((window.__Z.G.center || {}).text || ''));

  // Time's up: the level stops behind the clock's screen, and her run is saved at the start of the level.
  await p.clock.setFixedTime(T + 600 * 1000 + 1000);
  await until(p, () => window.__Z.UI.screen === 'clock');
  assert.equal(await text(p, '#c-title'), 'THAT\'S TIME');
  assert.equal(await text(p, '#c-body'), 'YOUR SCREEN TIME IS UP. YOUR RUN IS SAVED AT THE START OF E1M1. FIG IS TAKING A NAP.');
  assert.equal(await p.isVisible('#c-go'), false);
  assert.equal(await p.evaluate(() => window.__Z.UI.paused), true);
  assert.equal(await p.isVisible('#controls'), false, 'no controls to play with');
  const was = await p.evaluate(() => window.__Z.G.t);
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => window.__Z.G.t), was, 'the level stands still');
  await shot(p, 'times-up');
  // Resuming or starting a level goes nowhere while it's up.
  await p.evaluate(() => window.__Z.launchMap('E1M2', null));
  assert.equal(await screen(p), 'clock');

  // A grown-up adds 15 minutes (the alert's link carries the clock as it is now): she keeps playing right where she was.
  alerts = [alert(605, 's=r&m=45&e=' + (S + 1500) + '&b=5')];
  await p.evaluate(() => window.__Z.clockLook());
  await until(p, () => document.getElementById('c-title').textContent === 'MORE TIME!');
  assert.equal(await text(p, '#c-body'), 'YOUR CLOCK HAS 15 MINUTES LEFT. FIG IS READY WHEN YOU ARE.');
  assert.deepEqual(await p.$$eval('#s-clock .menu button:not([hidden])', b => b.map(e => e.textContent)), ['KEEP PLAYING', 'BACK TO BOOK DUDE']);
  await shot(p, 'more-time');
  await p.click('#c-go');
  await until(p, () => window.__Z.UI.screen === 'play' && !window.__Z.UI.paused);
  assert.equal(await p.evaluate(() => window.__Z.G.def.id), 'E1M1', 'the same level, not a new one');
  assert.equal(await text(p, '#c-pill'), '15 MIN LEFT');

  // A pause from a grown-up's phone pauses the game; starting it again says so and lets her go on.
  alerts.push(alert(620, 's=p&m=45&l=860&b=5'));
  await p.evaluate(() => window.__Z.clockLook());
  await until(p, () => window.__Z.UI.screen === 'clock');
  assert.equal(await text(p, '#c-title'), 'SCREEN TIME IS PAUSED');
  assert.equal(await text(p, '#t-clock'), 'SCREEN TIME IS PAUSED');
  alerts.push(alert(630, 's=r&m=45&e=' + (S + 630 + 860) + '&b=5'));
  await p.evaluate(() => window.__Z.clockLook());
  await until(p, () => document.getElementById('c-title').textContent === 'BACK ON!');
  await p.click('#c-go');
  await until(p, () => window.__Z.UI.screen === 'play');
  // Stopped from a grown-up's phone: that's time.
  alerts.push(alert(640, 's=x&m=45&l=0&b=19'));
  await p.evaluate(() => window.__Z.clockLook());
  await until(p, () => window.__Z.UI.screen === 'clock' && document.getElementById('c-title').textContent === 'THAT\'S TIME');
  // Back to Book Dude, at the address in the link.
  await p.click('#c-back');
  await p.waitForURL(/\/book-dude-next\/$/);
  await p.close();

  // An alert older than Book Dude's link is old news: the link's clock stands.
  alerts = [alert(650, 's=x&m=30&l=0')];
  const q = await open(link({ bd: 1, s: 'r', m: 30, e: S + 1800, k: TOPIC, t: S + 700 }), T + 700 * 1000);
  await q.evaluate(() => window.__Z.clockLook());
  assert.equal(await q.evaluate(() => window.__Z.CLOCK.state), 'running');
  assert.equal(await text(q, '#t-clock'), 'SCREEN TIME: 19 MINUTES LEFT');
  // Only Book Dude's own address on this site is a way back.
  assert.equal(await q.evaluate(() => window.__Z.CLOCK.back), '/book-dude-next/');
  await q.close();
  for (const [given, want] of [['https://example.com/', '/book-dude-next/'], ['/book-dude-preview/', '/book-dude-preview/'], ['/FIG/', '/book-dude-next/'], ['//example.com/book-dude-next/', '/book-dude-next/']]) {
    const r = await open(link({ bd: 1, s: 'r', e: S + 600, t: S, back: given }), T);
    assert.equal(await r.evaluate(() => window.__Z.CLOCK.back), want, given);
    await r.close();
  }

  // A device that has never had her clock (a grown-up's phone, a computer) plays as always, even as Maddy.
  const fresh = await browser.newContext({ viewport: { width: 1180, height: 820 }, isMobile: true, hasTouch: true });
  await fresh.route(/fonts\.(googleapis|gstatic)\.com/, route => route.abort());
  const g = await fresh.newPage();
  g.on('pageerror', e => errors.push(e.message));
  await g.goto(base); await g.waitForFunction(() => window.__Z); await g.click('#s-start');
  await play(g);
  await until(g, () => window.__Z.UI.screen === 'play');
  await fresh.close();

  // On her device, opened again without a clock (the address typed in) while playing as Maddy: FIG asks for Book Dude.
  // Dad can still play.
  const d = await open(base, T + 3600 * 1000);
  assert.equal(await d.isVisible('#t-clock'), false);
  assert.match(await text(d, '#b-continue'), /^CONTINUE E1M1$/);
  await d.click('#b-continue');
  await until(d, () => window.__Z.UI.screen === 'clock');
  assert.equal(await text(d, '#c-title'), 'FIG RUNS ON SCREEN TIME');
  assert.deepEqual(await d.$$eval('#s-clock .menu button:not([hidden])', b => b.map(e => e.textContent)), ['OPEN BOOK DUDE', 'SOMEONE ELSE IS PLAYING']);
  await shot(d, 'no-clock');
  await d.click('#c-other');
  await until(d, () => window.__Z.UI.screen === 'player');
  await d.click('#p-list button:text-is("Dad")');
  await until(d, () => window.__Z.UI.screen === 'title');
  await play(d, 'Dad');
  await until(d, () => window.__Z.UI.screen === 'play');
  assert.equal(await d.isVisible('#c-pill'), false, 'no clock for Dad');
  await d.close();

  assert.deepEqual(errors, []);
  console.log('Clock: FIG shows her time left, nudges at 5 minutes and 1, stops at time\'s up with her run saved, follows a grown-up\'s pause, more time and stop, and asks for Book Dude without a clock.');
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
