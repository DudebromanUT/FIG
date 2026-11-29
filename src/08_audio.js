// ===================== audio.js : every sound is synthesized (no files) =====================
const SFX = { ctx: null, out: null, sfxGain: null, musGain: null, noise: null, ready: false, last: {} };
SFX.init = function () {
  if (SFX.ctx) { if (SFX.ctx.state === 'suspended') SFX.ctx.resume().catch(() => {}); return; }
  try {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = SFX.ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.connect(ctx.destination);
    SFX.out = ctx.createGain(); SFX.out.gain.value = 0.9; SFX.out.connect(comp);
    SFX.sfxGain = ctx.createGain(); SFX.sfxGain.gain.value = SETTINGS.sfx; SFX.sfxGain.connect(SFX.out);
    SFX.musGain = ctx.createGain(); SFX.musGain.gain.value = SETTINGS.music * 0.8; SFX.musGain.connect(SFX.out);
    // music runs through an amp: soft clipping adds the harmonics that let phone and tablet speakers carry the low riffs
    { const sh = ctx.createWaveShaper(), n = 1024, cv = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; cv[i] = Math.tanh(x * 3.2); } sh.curve = cv;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 110; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
      SFX.musIn = ctx.createGain(); SFX.musIn.gain.value = 1.6; SFX.musIn.connect(sh); sh.connect(hp); hp.connect(lp); lp.connect(SFX.musGain); }
    const len = ctx.sampleRate; const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; SFX.noise = buf;
    // a silent buffer kicks iOS into playing
    const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0);
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    SFX.ready = true;
  } catch (e) { SFX.ready = false; }
};
SFX.setVolumes = function () { if (!SFX.ready) return; SFX.sfxGain.gain.value = SETTINGS.sfx; SFX.musGain.gain.value = SETTINGS.music * 0.8; };
function aEnv(g, t0, a, peak, d, end = 0.0001) { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + a); g.gain.exponentialRampToValueAtTime(end, t0 + a + d); }
function aOsc(type, f0, f1, dur, vol, out, t0, a = 0.005) {
  const c = SFX.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t0); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  aEnv(g, t0, a, vol, dur); o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + a + dur + 0.05); return o;
}
function aNoise(dur, vol, ftype, f0, f1, out, t0, q = 1, a = 0.004) {
  const c = SFX.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = SFX.noise; s.loop = true;
  f.type = ftype; f.frequency.setValueAtTime(f0, t0); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur); f.Q.value = q;
  aEnv(g, t0, a, vol, dur); s.connect(f); f.connect(g); g.connect(out); s.start(t0, Math.random() * 0.5); s.stop(t0 + a + dur + 0.05);
}
function aMeow(out, t0, p = 1, dur = 0.42, vol = 0.5) {
  const c = SFX.ctx, o = c.createOscillator(), f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter(), g = c.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(480 * p, t0); o.frequency.linearRampToValueAtTime(760 * p, t0 + dur * 0.35); o.frequency.linearRampToValueAtTime(430 * p, t0 + dur);
  f1.type = 'bandpass'; f1.Q.value = 5; f1.frequency.setValueAtTime(800, t0); f1.frequency.linearRampToValueAtTime(1500, t0 + dur * 0.4); f1.frequency.linearRampToValueAtTime(650, t0 + dur);
  f2.type = 'bandpass'; f2.Q.value = 7; f2.frequency.value = 2600;
  aEnv(g, t0, 0.03, vol, dur); o.connect(f1); o.connect(f2); f1.connect(g); f2.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur + 0.1);
}
const RECIPES = {
  door: (o, t) => { aNoise(0.45, 0.25, 'lowpass', 300, 160, o, t, 2); aOsc('triangle', 90, 70, 0.4, 0.15, o, t); },
  doorclose: (o, t) => { aNoise(0.35, 0.2, 'lowpass', 260, 120, o, t, 2); aOsc('triangle', 80, 50, 0.1, 0.3, o, t + 0.3); },
  oof: (o, t) => { aOsc('sawtooth', 220, 140, 0.18, 0.25, o, t); aNoise(0.15, 0.15, 'bandpass', 700, 400, o, t, 3); },
  swipe: (o, t) => aNoise(0.16, 0.22, 'bandpass', 2400, 700, o, t, 1.4),
  scratch: (o, t) => { aNoise(0.12, 0.4, 'bandpass', 3200, 1200, o, t, 2); aNoise(0.08, 0.3, 'bandpass', 4200, 2200, o, t + 0.05, 3); },
  clip: (o, t) => { aOsc('sawtooth', 115, 120, 0.13, 0.22, o, t); aNoise(0.12, 0.12, 'highpass', 3000, 3000, o, t); },
  blaster: (o, t) => { aNoise(0.14, 0.5, 'lowpass', 2200, 300, o, t, 1); aOsc('square', 300, 90, 0.1, 0.18, o, t); },
  shotgun: (o, t) => { aNoise(0.35, 0.8, 'lowpass', 2600, 160, o, t, 0.8); aOsc('sine', 120, 40, 0.25, 0.5, o, t); aNoise(0.06, 0.25, 'bandpass', 900, 900, o, t + 0.42, 4); },
  gatling: (o, t) => { aNoise(0.09, 0.45, 'lowpass', 2600, 400, o, t, 1); aOsc('square', 220, 80, 0.06, 0.12, o, t); },
  tuna: (o, t) => { aNoise(0.4, 0.5, 'lowpass', 900, 200, o, t, 1); aOsc('sawtooth', 160, 60, 0.3, 0.2, o, t); },
  laser: (o, t) => { aOsc('square', 1400, 400, 0.08, 0.14, o, t); aOsc('sine', 2200, 900, 0.06, 0.08, o, t); },
  bfgcharge: (o, t) => { aOsc('sawtooth', 120, 900, 0.7, 0.25, o, t, 0.05); aOsc('sine', 240, 1800, 0.7, 0.15, o, t, 0.05); },
  bfg: (o, t) => aNoise(0.3, 0.4, 'bandpass', 600, 2400, o, t, 1),
  bfgboom: (o, t) => { aNoise(1.2, 0.9, 'lowpass', 1800, 80, o, t, 0.7); aOsc('sine', 90, 30, 1.0, 0.7, o, t); aOsc('sawtooth', 600, 120, 0.8, 0.15, o, t); },
  boom: (o, t) => { aNoise(0.9, 0.9, 'lowpass', 1400, 70, o, t, 0.7); aOsc('sine', 110, 35, 0.6, 0.7, o, t); },
  fizz: (o, t) => { aNoise(0.5, 0.35, 'highpass', 3000, 6000, o, t, 1, 0.02); },
  splash: (o, t) => aNoise(0.25, 0.25, 'bandpass', 900, 500, o, t, 1.5),
  figHurt: (o, t) => { aNoise(0.22, 0.32, 'highpass', 2500, 1800, o, t, 0.7, 0.01); aMeow(o, t + 0.02, 1.25, 0.22, 0.25); },
  figDie: (o, t) => { aMeow(o, t, 0.9, 0.9, 0.5); aMeow(o, t + 0.5, 0.7, 1.1, 0.35); },
  yowl: (o, t) => { aMeow(o, t, 1.1, 0.7, 0.55); aMeow(o, t + 0.25, 1.5, 0.6, 0.35); },
  ready: (o, t) => { aOsc('square', 660, 660, 0.08, 0.12, o, t); aOsc('square', 990, 990, 0.14, 0.12, o, t + 0.09); },
  item: (o, t) => { aOsc('square', 880, 1320, 0.06, 0.1, o, t); },
  weapon: (o, t) => { aOsc('square', 440, 440, 0.08, 0.12, o, t); aOsc('square', 660, 660, 0.08, 0.12, o, t + 0.08); aOsc('square', 880, 880, 0.12, 0.12, o, t + 0.16); },
  power: (o, t) => { for (let i = 0; i < 5; i++) aOsc('triangle', 520 * Math.pow(1.26, i), 520 * Math.pow(1.26, i), 0.09, 0.14, o, t + i * 0.06); },
  secret: (o, t) => { [523, 659, 784, 1047].forEach((f, i) => aOsc('triangle', f, f, 0.18, 0.18, o, t + i * 0.1)); },
  tele: (o, t) => { aOsc('sine', 200, 1600, 0.4, 0.2, o, t); aNoise(0.4, 0.15, 'bandpass', 1200, 4000, o, t, 2); },
  click: (o, t) => aOsc('square', 1800, 1800, 0.02, 0.08, o, t),
  weaponup: (o, t) => aNoise(0.08, 0.1, 'bandpass', 1500, 2500, o, t, 2),
  exit: (o, t) => { aOsc('square', 330, 330, 0.1, 0.15, o, t); aOsc('square', 440, 440, 0.25, 0.15, o, t + 0.1); },
  buzz: (o, t) => { const c = SFX.ctx, g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 28; lg.gain.value = 30; l.connect(lg); const s = aOsc('sawtooth', 210, 190, 0.45, 0.13, o, t, 0.05); lg.connect(s.frequency); l.start(t); l.stop(t + 0.6); },
  buzzbig: (o, t) => { const s = aOsc('sawtooth', 120, 100, 0.6, 0.18, o, t, 0.05); aOsc('sawtooth', 123, 98, 0.6, 0.1, o, t, 0.05); },
  zzz: (o, t) => { aOsc('sawtooth', 300, 500, 0.35, 0.14, o, t, 0.03); },
  squeak: (o, t) => { aOsc('sine', 2400, 3400, 0.07, 0.18, o, t); aOsc('sine', 2800, 2200, 0.08, 0.14, o, t + 0.08); },
  squeakbig: (o, t) => { aOsc('triangle', 900, 1500, 0.12, 0.25, o, t); aOsc('sawtooth', 500, 300, 0.2, 0.12, o, t + 0.1); },
  hiss: (o, t) => aNoise(0.35, 0.25, 'highpass', 3500, 2500, o, t, 0.8, 0.03),
  hissbig: (o, t) => { aNoise(0.7, 0.4, 'highpass', 2500, 1600, o, t, 0.8, 0.05); aOsc('sawtooth', 70, 50, 0.6, 0.15, o, t); },
  roar: (o, t) => { aOsc('sawtooth', 110, 60, 1.0, 0.35, o, t, 0.05); aNoise(1.0, 0.3, 'lowpass', 700, 200, o, t, 1, 0.05); aOsc('square', 55, 40, 1.0, 0.2, o, t); },
  lift: (o, t) => { aNoise(0.5, 0.2, 'lowpass', 220, 140, o, t, 2); aOsc('sawtooth', 70, 55, 0.5, 0.08, o, t); },
  liftstop: (o, t) => { aNoise(0.12, 0.3, 'lowpass', 400, 120, o, t, 2); aOsc('square', 90, 50, 0.1, 0.12, o, t); },
  land: (o, t) => { aNoise(0.1, 0.25, 'lowpass', 300, 100, o, t, 2); },
  angel: (o, t) => { aOsc('sine', 880, 1320, 0.22, 0.12, o, t); aOsc('sine', 1320, 1760, 0.3, 0.09, o, t + 0.09); aOsc('triangle', 1760, 2640, 0.4, 0.05, o, t + 0.2); },
  bite: (o, t) => { aNoise(0.08, 0.35, 'bandpass', 1200, 600, o, t, 2); aOsc('square', 160, 90, 0.08, 0.15, o, t); },
  spit: (o, t) => aNoise(0.12, 0.2, 'bandpass', 1800, 900, o, t, 2),
  fireball: (o, t) => { aNoise(0.35, 0.3, 'lowpass', 1200, 300, o, t, 1, 0.02); },
  rocket: (o, t) => { aNoise(0.5, 0.45, 'lowpass', 900, 250, o, t, 1); aOsc('sawtooth', 180, 70, 0.4, 0.15, o, t); },
  web: (o, t) => { aNoise(0.06, 0.25, 'bandpass', 2200, 1500, o, t, 3); aOsc('square', 400, 200, 0.05, 0.08, o, t); },
  splat: (o, t) => { aNoise(0.22, 0.5, 'lowpass', 900, 120, o, t, 1.5); aOsc('sine', 180, 60, 0.15, 0.3, o, t); },
  poof: (o, t) => aNoise(0.25, 0.25, 'bandpass', 1500, 600, o, t, 1),
  shatter: (o, t) => { for (let i = 0; i < 4; i++) aOsc('triangle', 2000 + Math.random() * 2500, 1800, 0.08, 0.1, o, t + i * 0.03); aNoise(0.25, 0.22, 'highpass', 4000, 3000, o, t, 1); },
  zap: (o, t) => aOsc('square', 900, 300, 0.05, 0.08, o, t),
  bark: (o, t) => { for (const dt of [0, 0.16]) { aNoise(0.09, 0.4, 'bandpass', 900, 600, o, t + dt, 2.5); aOsc('square', 260, 170, 0.09, 0.18, o, t + dt); } },
  chomp: (o, t) => { aNoise(0.07, 0.4, 'bandpass', 1100, 500, o, t, 2); aOsc('square', 180, 120, 0.05, 0.15, o, t); },
  snap: (o, t) => aNoise(0.05, 0.3, 'bandpass', 1800, 1200, o, t, 3),
  yelp: (o, t) => aOsc('square', 900, 600, 0.12, 0.15, o, t),
  growl: (o, t) => {
    const c = SFX.ctx, g = c.createGain(), lp = c.createBiquadFilter(), bp = c.createBiquadFilter(), lfo = c.createOscillator(), lg = c.createGain();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(240, t); lp.frequency.linearRampToValueAtTime(520, t + 1.25); bp.type = 'bandpass'; bp.frequency.value = 340; bp.Q.value = 1.2;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 1.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.45);
    lfo.frequency.setValueAtTime(9, t); lfo.frequency.linearRampToValueAtTime(15, t + 1.2); lg.gain.value = 0.55; lfo.connect(lg); lg.connect(g.gain);
    for (const f of [46, 49.5, 92]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.35, t + 1.25); o.connect(lp); o.start(t); o.stop(t + 1.5); }
    lp.connect(g); lp.connect(bp); bp.connect(g); g.connect(o); lfo.start(t); lfo.stop(t + 1.5);
    aNoise(1.3, 0.35, 'lowpass', 160, 260, o, t, 1, 0.6);
  },
  growlshort: (o, t) => { aOsc('sawtooth', 70, 95, 0.45, 0.35, o, t, 0.05); aNoise(0.45, 0.2, 'lowpass', 200, 300, o, t, 1, 0.05); },
  sting: (o, t) => { for (const f of [82.4, 123.5, 164.8, 246.9]) { aOsc('sawtooth', f, f * 0.985, 1.1, 0.16, o, t, 0.01); aOsc('square', f * 1.005, f, 1.0, 0.07, o, t, 0.01); } aNoise(1.2, 0.4, 'highpass', 5000, 3000, o, t, 0.6); aOsc('sine', 110, 40, 0.5, 0.8, o, t); },
  bigbark: (o, t) => { for (const dt of [0, 0.22]) { aNoise(0.16, 0.8, 'bandpass', 700, 380, o, t + dt, 2); aOsc('square', 210, 120, 0.16, 0.4, o, t + dt); aOsc('sawtooth', 105, 70, 0.18, 0.3, o, t + dt); } },
  maplegun: (o, t) => { aNoise(0.07, 0.4, 'lowpass', 3000, 500, o, t, 1); aOsc('square', 260, 90, 0.05, 0.12, o, t); },
  whimper: (o, t) => { aOsc('sine', 700, 500, 0.4, 0.15, o, t, 0.05); aOsc('sine', 650, 450, 0.5, 0.12, o, t + 0.45, 0.05); },
};
SFX.play = function (name, x, y) {
  if (!SFX.ready || !RECIPES[name]) return;
  const c = SFX.ctx, t = c.currentTime;
  const key = name; if (SFX.last[key] && t - SFX.last[key] < 0.03) return; SFX.last[key] = t;
  let vol = 1, pan = 0;
  if (x !== undefined && G.P) { const dx = x - G.P.x, dy = y - G.P.y, d = Math.hypot(dx, dy); if (d > 26) return; vol = 1 / (1 + d * 0.22); pan = clamp(Math.sin(angDiff(G.P.a, Math.atan2(dy, dx))), -0.85, 0.85); }
  const g = c.createGain(); g.gain.value = vol; let out = g;
  if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(SFX.sfxGain); } else g.connect(SFX.sfxGain);
  try { RECIPES[name](out, t + 0.005); } catch (e) {}
  setTimeout(() => { try { g.disconnect(); } catch (e) {} }, 2500);
};

// ---------- music: a little metal sequencer ----------
const SONGS = {
  title: { bpm: 84, bass: [[0, null, null, null, 0, null, 3, null, 0, null, null, null, -2, null, -5, null]], lead: [[12, null, null, null, null, null, null, null, 15, null, 14, null, 12, null, null, null], [10, null, null, null, null, null, 7, null, 8, null, 7, null, 3, null, null, null]], drums: 'soft' },
  level: { bpm: 138, bass: [[0, 0, 0, 0, 0, 0, 12, 0, 0, 0, 0, 0, 3, 3, 5, 5], [0, 0, 0, 0, 0, 0, 12, 0, 0, 0, 0, 0, 7, 7, 6, 6], [-2, -2, -2, -2, -2, -2, 10, -2, 3, 3, 3, 3, 3, 3, 5, 5], [0, 0, 0, 0, 0, 0, 12, 0, 5, 5, 3, 3, 2, 2, -2, -2]], lead: [[12, null, 15, null, 17, null, 15, null, 19, null, null, null, 17, 15, 12, null], [null, null, null, null, 12, null, 10, null, 12, null, null, null, null, null, null, null]], drums: 'rock', chords: true },
  boss: { bpm: 152, bass: [[0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 6, 6, 5, 5], [0, 0, 1, 0, 0, 0, 1, 0, 3, 3, 2, 2, 1, 1, -1, -1]], lead: [[null, null, null, null, 13, null, 12, null, null, null, null, null, 18, null, 17, null]], drums: 'double', chords: true },
  maple: { bpm: 176, bass: [[0, 12, 0, 12, 3, 15, 3, 15, 5, 17, 5, 17, 7, 19, 6, 18]], lead: [[24, 22, 19, 22, 24, 27, 24, 22, 19, 17, 19, 22, 24, null, 24, null]], drums: 'double' },
  victory: { bpm: 120, bass: [[0, null, null, null, 7, null, null, null, 12, null, null, null, null, null, null, null]], lead: [[12, null, 16, null, 19, null, 24, null, null, null, null, null, null, null, null, null]], drums: 'none', once: true },
  tally: { bpm: 100, bass: [[0, null, 7, null, 12, null, 7, null, 5, null, 12, null, 3, null, 10, null]], lead: [[null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null]], drums: 'soft' },
};
const MUSIC = { cur: null, root: 40, step: 0, next: 0, timer: null, bar: 0 };
MUSIC.set = function (name, root) {
  if (root) MUSIC.root = root;
  if (MUSIC.cur === name) return; MUSIC.cur = name; MUSIC.step = 0; MUSIC.bar = 0;
  if (SFX.ready) MUSIC.next = SFX.ctx.currentTime + 0.08;
  if (!MUSIC.timer) MUSIC.timer = setInterval(MUSIC.tick, 30);
};
MUSIC.stop = function () { MUSIC.cur = null; };
const mtof = n => 440 * Math.pow(2, (n - 69) / 12);
MUSIC.tick = function () {
  if (!SFX.ready || !MUSIC.cur || SETTINGS.music <= 0) return;
  const c = SFX.ctx, S = SONGS[MUSIC.cur]; if (!S) return;
  const spb = 60 / S.bpm / 4;
  if (MUSIC.next < c.currentTime - 0.2) MUSIC.next = c.currentTime + 0.05;
  while (MUSIC.next < c.currentTime + 0.15) {
    const t = MUSIC.next, st = MUSIC.step % 16, bar = MUSIC.bar;
    const b = S.bass[bar % S.bass.length][st], l = S.lead[bar % S.lead.length][st], o = SFX.musIn, dr = SFX.musGain, root = MUSIC.root;
    if (b !== null && b !== undefined) { aOsc('sawtooth', mtof(root + b + 12), mtof(root + b + 12), spb * 0.9, 0.2, o, t); aOsc('sawtooth', mtof(root + b + 19), mtof(root + b + 19), spb * 0.9, 0.14, o, t); aOsc('square', mtof(root + b), mtof(root + b), spb * 0.8, 0.12, o, t); if (S.chords && st % 4 === 0) aOsc('sawtooth', mtof(root + b + 24), mtof(root + b + 24), spb * 1.8, 0.07, o, t); }
    if (l !== null && l !== undefined) aOsc('square', mtof(root + l + 24), mtof(root + l + 24), spb * 1.6, 0.13, dr, t, 0.01);
    if (S.drums !== 'none') {
      if (st % 4 === 0 || (S.drums === 'double' && st % 2 === 0)) { aOsc('sine', 190, 55, 0.12, 0.55, dr, t); aOsc('triangle', 1400, 300, 0.03, 0.3, dr, t); }
      if (S.drums !== 'soft' && (st === 4 || st === 12)) { aNoise(0.12, 0.45, 'highpass', 1500, 1500, dr, t, 0.7); aOsc('triangle', 260, 180, 0.08, 0.3, dr, t); }
      if (S.drums === 'soft' && st === 8) aNoise(0.1, 0.2, 'highpass', 1800, 1800, dr, t);
      if (st % 2 === 0) aNoise(0.03, 0.07, 'highpass', 7000, 7000, o, t);
    }
    MUSIC.next += spb; MUSIC.step++;
    if (MUSIC.step % 16 === 0) { MUSIC.bar++; if (S.once && MUSIC.bar >= 1) { MUSIC.cur = null; return; } }
  }
};
