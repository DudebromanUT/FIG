// ===================== clock.js : Book Dude's screen-time clock =====================
// FIG counts against Maddy's screen-time clock in Book Dude. Book Dude's Games tab opens FIG only while her clock is
// running, with the clock in the link after # in the same words as Book Dude's Fig-o-Clock link: bd=1 (from Book
// Dude), s (r running, p paused, x stopped), e (when it ends, in seconds), l (seconds left, when paused), m (minutes
// on the clock), n (her name, when it isn't Maddy), k (the ntfy topic her clock's alerts go to), t (when Book Dude made
// the link, in seconds) and back (Book Dude's own address on this site, to go back to).
//
// While it runs, the time left shows at the top of the screen. At 5 minutes and again at 1, a message says to find a
// stopping place. When it runs out, or a grown-up stops it, the level stops and a screen says that's time: her run is
// saved at the start of the level she's on (FIG saves at the start of every level) and a button goes back to Book Dude.
// A grown-up pausing the clock pauses the game until they start it again. Every 30 seconds FIG reads the newest alert
// on her ntfy topic, the way the Fig-o-Clock does, so a pause, more minutes or a stop from a grown-up's phone reaches it.
// If more time comes while the page is still open, she keeps playing right where she was.
//
// Once Book Dude has opened FIG with her clock, FIG knows this is her device. Opened there some other way (a bookmark,
// the address typed in) while playing as her, it asks her to open it from Book Dude while her clock is running. Anyone
// else in the family plays as always, and so does a device that has never had her clock (a grown-up's phone, a
// computer).

const CLOCK = (function () {
  const q = new URLSearchParams(location.hash.slice(1));
  const num = (p, k) => { const v = Number(p.get(k)); return isFinite(v) && v >= 0 ? v : 0; };
  // The clock a link carries: Book Dude's own, or the one on a newer alert.
  const read = p => ({ state: { r: 'running', p: 'paused', x: 'stopped' }[p.get('s')] || (num(p, 'e') ? 'running' : 'none'),
    ends: num(p, 'e') * 1000, left: num(p, 'l') * 1000 });
  let back = '/book-dude-next/';
  try { const u = new URL(q.get('back') || back, location.href); if (u.origin === location.origin && /^\/book-dude-[a-z-]+\/$/.test(u.pathname)) back = u.pathname; } catch (e) { /* the usual address */ }
  return Object.assign({ on: q.get('bd') === '1', back, read, since: num(q, 't') * 1000, warned: 0, from: 'title', last: '',
    kid: (q.get('n') || 'Maddy').replace(/[^A-Za-z .'-]/g, '').slice(0, 14) || 'Maddy',
    topic: /^[A-Za-z0-9_-]{8,64}$/.test(q.get('k') || '') ? q.get('k') : '' }, read(q));
})();

// Time left on the clock, in milliseconds.
function clockLeft(now = Date.now()) { return CLOCK.state === 'running' ? Math.max(0, CLOCK.ends - now) : CLOCK.state === 'paused' ? CLOCK.left : 0; }
// 'running' or 'paused' (with time left), 'up' (ran out or stopped), 'none' (playing as her on her device without a
// clock from Book Dude), or 'free' (no clock, and someone else is playing, or a device that has never had her clock).
function clockPhase(now = Date.now()) {
  if (!CLOCK.on) return STORE.clockKid && STORE.current === STORE.clockKid ? 'none' : 'free';
  if (CLOCK.state === 'paused') return CLOCK.left > 0 ? 'paused' : 'up';
  if (CLOCK.state === 'running') return CLOCK.ends > now ? 'running' : 'up';
  return 'up';
}
const clockMins = ms => { const m = Math.ceil(ms / 60000); return m + (m === 1 ? ' MINUTE' : ' MINUTES'); };
function clockPill(ms) { if (ms >= 60000) return Math.ceil(ms / 60000) + ' MIN LEFT'; const s = Math.ceil(ms / 1000); return '0:' + String(s).padStart(2, '0') + ' LEFT'; }

// Whether FIG may go on playing. When it may not, the clock's screen says why and the game waits behind it.
function clockOk() {
  const ph = clockPhase();
  if (ph === 'free' || ph === 'running') return true;
  showClock(ph);
  return false;
}

// The clock's screen: that's time, paused, more time, or "open me from Book Dude".
function showClock(ph) {
  if (UI.screen !== 'clock') CLOCK.from = UI.screen;
  if (UI.screen === 'play') {
    // The level stands still behind the screen, without the messages that were on it.
    UI.paused = true;
    G.center = null; G.msgs = [];
    try { renderGame(); } catch (e) { /* the last picture stays */ }
  }
  const run = STORE.current && STORE.runs[STORE.current];
  const saved = run ? ' YOUR RUN IS SAVED AT THE START OF ' + run.mapId + '.' : '';
  const say = {
    up: ['THAT\'S TIME', 'YOUR SCREEN TIME IS UP.' + saved + ' FIG IS TAKING A NAP.'],
    paused: ['SCREEN TIME IS PAUSED', 'A GROWN-UP PAUSED YOUR CLOCK. FIG WAITS RIGHT HERE UNTIL THEY START IT AGAIN.'],
    none: ['FIG RUNS ON SCREEN TIME', 'OPEN FIG FROM THE GAMES TAB IN BOOK DUDE WHILE YOUR SCREEN-TIME CLOCK IS RUNNING.'],
    more: ['MORE TIME!', 'YOUR CLOCK HAS ' + clockMins(clockLeft()) + ' LEFT. FIG IS READY WHEN YOU ARE.'],
    again: ['BACK ON!', 'A GROWN-UP STARTED YOUR CLOCK AGAIN. ' + clockMins(clockLeft()) + ' LEFT.']
  }[ph];
  const go = ph === 'more' || ph === 'again';
  $('c-title').textContent = say[0]; $('c-body').textContent = say[1];
  $('c-go').hidden = !go; $('c-other').hidden = ph !== 'none';
  $('c-back').textContent = ph === 'none' ? 'OPEN BOOK DUDE' : 'BACK TO BOOK DUDE';
  // The button to press first comes first, for a finger or a controller.
  if (go) $('c-back').before($('c-go')); else $('c-go').before($('c-back'));
  if (ph === 'up' && typeof MUSIC !== 'undefined') MUSIC.stop();
  CLOCK.last = ph;
  show('clock');
}

// Back where she was once there's time again: the level she was in, or the screen she was on.
function clockGo() {
  if (!clockOk()) return;
  const from = CLOCK.from;
  if (from === 'play' && G.mode === 'play' && G.def) {
    if (typeof MUSIC !== 'undefined') MUSIC.set(G.def.arena ? 'boss' : 'level', [40, 42, 38, 37][G.def.ep]);
    resumeGame();
  } else if (from === 'tally' || from === 'pause') show(from);
  else goTitle();
}

// Once a second: the time left on the screen, the nudges at 5 minutes and 1, and the game stopping when time is up.
function clockTick() {
  const now = Date.now(), ph = clockPhase(now), left = clockLeft(now);
  const pill = $('c-pill'), line = $('t-clock'), shows = CLOCK.on && (ph === 'running' || ph === 'paused');
  if (pill) {
    pill.hidden = !shows;
    if (shows) { const t = ph === 'paused' ? 'PAUSED' : clockPill(left); if (pill.textContent !== t) pill.textContent = t; pill.classList.toggle('warn', ph === 'running' && left <= 5 * 60000); }
  }
  if (line) {
    line.hidden = !CLOCK.on;
    const t = ph === 'running' ? 'SCREEN TIME: ' + clockMins(left) + ' LEFT' : ph === 'paused' ? 'SCREEN TIME IS PAUSED' : 'SCREEN TIME IS UP';
    if (line.textContent !== t) line.textContent = t;
  }
  if (!CLOCK.on) return;
  // The nudges, once each while she plays (more minutes start them over).
  if (ph === 'running') {
    const level = left <= 60000 ? 1 : left <= 5 * 60000 ? 5 : 0;
    if (level && level !== CLOCK.warned && UI.screen === 'play' && !UI.paused) {
      center(level === 5 ? '5 MINUTES LEFT\nFIND A STOPPING PLACE' : '1 MINUTE LEFT\nTIME TO WRAP UP', 4, '#ffd21e');
      msg(level === 5 ? '5 MINUTES OF SCREEN TIME LEFT.' : '1 MINUTE OF SCREEN TIME LEFT.');
      sfx('click');
    }
    CLOCK.warned = level;
  }
  if (UI.screen === 'clock') {
    // More time, or a grown-up starting it again, while the screen says it's over or paused.
    if (ph === 'running' && (CLOCK.last === 'up' || CLOCK.last === 'paused')) showClock(CLOCK.last === 'paused' ? 'again' : 'more');
    else if ((ph === 'up' || ph === 'paused') && CLOCK.last !== ph) showClock(ph);
  } else if (ph === 'up' && UI.screen !== 'start') showClock('up');
  else if (ph === 'paused' && UI.screen === 'play') showClock('paused');
}

// The newest alert on her topic from the last 12 hours, and the clock its link carries. An alert older than Book Dude's
// link is left alone: the link knows better.
function clockLook() {
  if (!CLOCK.on || !CLOCK.topic || document.hidden) return Promise.resolve();
  return fetch('https://ntfy.sh/' + CLOCK.topic + '/json?poll=1&since=12h').then(r => r.text()).then(text => {
    let newest = null;
    for (const row of text.split('\n')) {
      let m; try { m = JSON.parse(row); } catch (e) { continue; }
      if (!m || m.event !== 'message' || typeof m.click !== 'string' || m.click.indexOf('#') < 0) continue;
      if (!newest || m.time >= newest.time) newest = m;
    }
    if (!newest || newest.time * 1000 < CLOCK.since - 2000) return;
    const c = CLOCK.read(new URLSearchParams(newest.click.slice(newest.click.indexOf('#') + 1)));
    if (c.state === 'none') return;
    Object.assign(CLOCK, c, { since: newest.time * 1000 });
    clockTick();
  }).catch(() => { /* offline: the link's own time keeps counting */ });
}

function clockStart() {
  if (CLOCK.on && STORE.clockKid !== CLOCK.kid) { STORE.clockKid = CLOCK.kid; saveStore(); }
  const on = (id, fn) => $(id).addEventListener('click', e => { e.preventDefault(); if (typeof SFX !== 'undefined') { SFX.init(); sfx('menuSel'); } fn(); });
  on('c-back', () => { saveStore(); location.href = CLOCK.back; });
  on('c-go', clockGo);
  on('c-other', () => { UI.afterPlayer = null; renderPlayers(); show('player'); });
  clockTick();
  setInterval(clockTick, 1000);
  if (CLOCK.topic) {
    setTimeout(clockLook, 2000);
    setInterval(clockLook, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) clockLook(); });
  }
}
