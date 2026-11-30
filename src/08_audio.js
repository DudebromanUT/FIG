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
    // stone rooms echo: every effect also goes through a short dungeon reverb
    try { const len = Math.floor(ctx.sampleRate * 1.5), ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const k = i / len, n = (Math.random() * 2 - 1) * Math.pow(1 - k, 2.6) * (i < ctx.sampleRate * 0.012 ? 0 : 1); lp += (n - lp) * (0.55 - 0.4 * k); d[i] = lp; } }
      const cv = ctx.createConvolver(); cv.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.5; SFX.sfxGain.connect(cv); cv.connect(wet); wet.connect(SFX.out); SFX.wet = wet; } catch (e) {}
    SFX.musGain = ctx.createGain(); SFX.musGain.gain.value = SETTINGS.music * 0.8; { const hpAll = ctx.createBiquadFilter(); hpAll.type = 'highpass'; hpAll.frequency.value = 135; hpAll.Q.value = 0.7; SFX.musGain.connect(hpAll); hpAll.connect(SFX.out); SFX.musOut = hpAll; }
    // music runs through an amp: soft clipping adds the harmonics that let phone and tablet speakers carry the low riffs
    { const sh = ctx.createWaveShaper(), n = 1024, cv = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; cv[i] = Math.tanh(x * 3.2); } sh.curve = cv;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 110; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
      SFX.musIn = ctx.createGain(); SFX.musIn.gain.value = 1.6; SFX.musIn.connect(sh); sh.connect(hp); hp.connect(lp); lp.connect(SFX.musGain);
      // buses for the MIDI band: guitars and bass go through the amp, pads through a soft filter, the rest straight in
      // a guitar cabinet has little below 150 Hz and a hump in the mids; without it low riffs vanish on small speakers
      hp.frequency.value = 170; const mid = ctx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 1300; mid.Q.value = 0.8; mid.gain.value = 7; lp.disconnect(); lp.connect(mid); mid.connect(SFX.musGain);
      const dist = ctx.createGain(); dist.gain.value = 0.6; dist.connect(sh); const bass = ctx.createGain(); bass.gain.value = 0.7; bass.connect(sh);
      const soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 2600; soft.connect(SFX.musGain);
      SFX.musBus = { dist, bass, soft, clean: SFX.musGain }; }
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
// a throat: a harsh tone pushed through two or three resonances, with a rattle in the volume. This is what makes the
// creatures sound like animals instead of beeps. rough = rattle speed in Hz, formants = [frequency, sharpness] pairs.
function aVoice(f0, f1, dur, vol, out, t0, o = {}) {
  const c = SFX.ctx, src = c.createOscillator(), am = c.createGain(), g = c.createGain(), depth = o.depth === undefined ? 0.7 : o.depth;
  src.type = o.type || 'sawtooth'; src.frequency.setValueAtTime(f0, t0); src.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  am.gain.value = 1 - depth / 2;
  if (o.rough) { const l = c.createOscillator(), lg = c.createGain(); l.type = 'sawtooth'; l.frequency.setValueAtTime(o.rough, t0); l.frequency.exponentialRampToValueAtTime(Math.max(2, o.rough2 || o.rough), t0 + dur); lg.gain.value = depth / 2; l.connect(lg); lg.connect(am.gain); l.start(t0); l.stop(t0 + dur + 0.1); }
  if (o.jit) { const j = c.createOscillator(), jg = c.createGain(); j.frequency.value = o.jitHz || 9; jg.gain.value = f0 * o.jit; j.connect(jg); jg.connect(src.frequency); j.start(t0); j.stop(t0 + dur + 0.1); }
  src.connect(am);
  for (const [ff, q] of (o.formants || [[700, 4], [1900, 5]])) { const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(ff, t0); if (o.fslide) bp.frequency.exponentialRampToValueAtTime(ff * o.fslide, t0 + dur); am.connect(bp); bp.connect(g); }
  aEnv(g, t0, o.a === undefined ? 0.02 : o.a, vol * 2, dur); g.connect(out); src.start(t0); src.stop(t0 + dur + 0.1);
}
// the tiny bright ping that rides on every shot: these are love beams, after all
function aPing(out, t0, f = 1976, vol = 0.07) { aOsc('sine', f, f * 1.5, 0.09, vol, out, t0); }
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
  door: (o, t) => { aNoise(0.55, 0.7, 'bandpass', 650, 320, o, t, 1.4, 0.03); aVoice(72, 58, 0.55, 0.5, o, t, { rough: 13, depth: 0.9, formants: [[320, 2], [850, 2]], a: 0.04 }); },
  doorclose: (o, t) => { aNoise(0.4, 0.6, 'bandpass', 600, 300, o, t, 1.4, 0.03); aNoise(0.1, 0.9, 'lowpass', 1100, 200, o, t + 0.36, 1); aOsc('sine', 160, 50, 0.12, 0.7, o, t + 0.36); },
  oof: (o, t) => { aOsc('sawtooth', 220, 140, 0.18, 0.25, o, t); aNoise(0.15, 0.15, 'bandpass', 700, 400, o, t, 3); },
  swipe: (o, t) => { aNoise(0.14, 0.5, 'bandpass', 2600, 600, o, t, 1.2); aNoise(0.06, 0.6, 'lowpass', 900, 200, o, t + 0.08, 1); aOsc('sine', 190, 70, 0.09, 0.5, o, t + 0.08); },
  scratch: (o, t) => { aNoise(0.12, 0.4, 'bandpass', 3200, 1200, o, t, 2); aNoise(0.08, 0.3, 'bandpass', 4200, 2200, o, t + 0.05, 3); },
  clip: (o, t) => { aVoice(118, 126, 0.13, 0.9, o, t, { rough: 62, depth: 0.9, formants: [[500, 2], [1600, 3], [3200, 3]], a: 0.005 }); aNoise(0.12, 0.2, 'highpass', 3500, 3500, o, t); },
  blaster: (o, t) => { aNoise(0.012, 1.0, 'highpass', 2500, 2500, o, t, 0.7, 0.001); aNoise(0.16, 0.8, 'bandpass', 1500, 500, o, t, 0.9, 0.002); aOsc('square', 420, 110, 0.09, 0.45, o, t, 0.002); aOsc('sine', 210, 60, 0.12, 0.6, o, t, 0.002); aPing(o, t + 0.02); },
  shotgun: (o, t) => { aNoise(0.015, 1.2, 'highpass', 2000, 2000, o, t, 0.7, 0.001); aNoise(0.5, 1.2, 'lowpass', 3800, 220, o, t, 0.7, 0.002); aNoise(0.3, 0.7, 'bandpass', 900, 350, o, t, 0.8, 0.002); aOsc('sine', 170, 42, 0.3, 0.9, o, t, 0.002); aOsc('square', 300, 70, 0.12, 0.4, o, t, 0.002); aNoise(0.05, 0.5, 'bandpass', 1300, 900, o, t + 0.5, 3); aNoise(0.06, 0.55, 'bandpass', 800, 600, o, t + 0.66, 3); aOsc('square', 180, 120, 0.04, 0.2, o, t + 0.66); aPing(o, t + 0.03, 1568, 0.08); },
  gatling: (o, t) => { aNoise(0.01, 0.9, 'highpass', 2800, 2800, o, t, 0.7, 0.001); aNoise(0.1, 0.75, 'bandpass', 1700, 600, o, t, 0.9, 0.002); aOsc('square', 380, 120, 0.06, 0.4, o, t, 0.002); aOsc('sine', 190, 70, 0.08, 0.45, o, t, 0.002); },
  tuna: (o, t) => { aNoise(0.55, 0.8, 'bandpass', 350, 2200, o, t, 1.2, 0.01); aNoise(0.2, 0.8, 'lowpass', 1500, 250, o, t, 0.8, 0.003); aOsc('sine', 150, 50, 0.22, 0.8, o, t, 0.003); aOsc('sawtooth', 240, 620, 0.5, 0.2, o, t, 0.02); aPing(o, t + 0.05, 1318, 0.09); },
  laser: (o, t) => { aOsc('sawtooth', 2100, 380, 0.11, 0.4, o, t, 0.002); aOsc('square', 1300, 260, 0.1, 0.28, o, t, 0.002); aNoise(0.07, 0.4, 'bandpass', 3200, 1200, o, t, 2, 0.002); aOsc('sine', 300, 120, 0.07, 0.3, o, t, 0.002); },
  bfgcharge: (o, t) => { aOsc('sawtooth', 90, 1100, 0.86, 0.4, o, t, 0.1); aOsc('square', 180, 2200, 0.86, 0.2, o, t, 0.1); aVoice(60, 240, 0.86, 0.6, o, t, { rough: 18, rough2: 90, depth: 0.8, formants: [[400, 2], [1500, 2]], fslide: 3, a: 0.1 }); for (let i = 0; i < 6; i++) aPing(o, t + 0.14 * i, 1318 * Math.pow(1.12, i), 0.08); },
  bfg: (o, t) => { aNoise(0.5, 1.0, 'bandpass', 500, 3000, o, t, 0.9, 0.005); aOsc('sine', 120, 40, 0.4, 0.9, o, t, 0.003); aOsc('sawtooth', 900, 200, 0.4, 0.4, o, t, 0.003); },
  bfgboom: (o, t) => { aNoise(0.02, 1.2, 'highpass', 1500, 1500, o, t, 0.7, 0.001); aNoise(1.6, 1.3, 'lowpass', 3200, 120, o, t, 0.7, 0.003); aNoise(1.2, 0.7, 'bandpass', 700, 250, o, t, 0.8, 0.003); aOsc('sine', 160, 32, 1.1, 1.0, o, t, 0.003); aOsc('sawtooth', 700, 90, 0.9, 0.35, o, t, 0.003); for (let i = 0; i < 5; i++) aPing(o, t + 0.2 + i * 0.11, 2093 / Math.pow(1.12, i), 0.12); },
  boom: (o, t) => { aNoise(0.02, 1.1, 'highpass', 1800, 1800, o, t, 0.7, 0.001); aNoise(1.1, 1.2, 'lowpass', 2800, 110, o, t, 0.7, 0.003); aNoise(0.7, 0.7, 'bandpass', 800, 250, o, t, 0.8, 0.003); aOsc('sine', 170, 36, 0.7, 0.95, o, t, 0.003); for (let i = 0; i < 6; i++) aNoise(0.05, 0.3, 'bandpass', 1200 + Math.random() * 1500, 600, o, t + 0.25 + Math.random() * 0.6, 3); },
  fizz: (o, t) => { aNoise(0.5, 0.35, 'highpass', 3000, 6000, o, t, 1, 0.02); },
  splash: (o, t) => aNoise(0.25, 0.25, 'bandpass', 900, 500, o, t, 1.5),
  figHurt: (o, t) => { aNoise(0.22, 0.32, 'highpass', 2500, 1800, o, t, 0.7, 0.01); aMeow(o, t + 0.02, 1.25, 0.22, 0.25); },
  figDie: (o, t) => { aMeow(o, t, 0.9, 0.9, 0.5); aMeow(o, t + 0.5, 0.7, 1.1, 0.35); },
  yowl: (o, t) => { aMeow(o, t, 1.1, 0.7, 0.55); aMeow(o, t + 0.25, 1.5, 0.6, 0.35); },
  ready: (o, t) => { aOsc('square', 660, 660, 0.08, 0.12, o, t); aOsc('square', 990, 990, 0.14, 0.12, o, t + 0.09); },
  item: (o, t) => { aOsc('square', 880, 1320, 0.08, 0.28, o, t); aOsc('sine', 1760, 2640, 0.1, 0.2, o, t + 0.05); },
  weapon: (o, t) => { aOsc('square', 440, 440, 0.08, 0.12, o, t); aOsc('square', 660, 660, 0.08, 0.12, o, t + 0.08); aOsc('square', 880, 880, 0.12, 0.12, o, t + 0.16); },
  power: (o, t) => { for (let i = 0; i < 5; i++) aOsc('triangle', 520 * Math.pow(1.26, i), 520 * Math.pow(1.26, i), 0.09, 0.14, o, t + i * 0.06); },
  secret: (o, t) => { [523, 659, 784, 1047].forEach((f, i) => aOsc('triangle', f, f, 0.18, 0.18, o, t + i * 0.1)); },
  tele: (o, t) => { aOsc('sine', 200, 1600, 0.4, 0.2, o, t); aNoise(0.4, 0.15, 'bandpass', 1200, 4000, o, t, 2); },
  click: (o, t) => aOsc('square', 1800, 1800, 0.02, 0.08, o, t),
  // menu sounds in the spirit of Doom's: a thunk to move, a switch to choose, a lower switch to back out
  menuMove: (o, t) => { aNoise(0.05, 0.55, 'bandpass', 950, 450, o, t, 1.5); aOsc('square', 240, 120, 0.05, 0.3, o, t); },
  menuSel: (o, t) => { aNoise(0.07, 0.6, 'bandpass', 1900, 700, o, t, 2); aOsc('square', 620, 330, 0.08, 0.32, o, t); aOsc('square', 990, 940, 0.06, 0.22, o, t + 0.07); },
  menuBack: (o, t) => { aNoise(0.1, 0.5, 'bandpass', 800, 300, o, t, 1.5); aOsc('square', 420, 150, 0.15, 0.32, o, t); },
  weaponup: (o, t) => aNoise(0.08, 0.1, 'bandpass', 1500, 2500, o, t, 2),
  exit: (o, t) => { aOsc('square', 330, 330, 0.1, 0.15, o, t); aOsc('square', 440, 440, 0.25, 0.15, o, t + 0.1); },
  buzz: (o, t) => { aVoice(190, 150, 0.6, 0.9, o, t, { rough: 34, rough2: 22, depth: 0.9, formants: [[650, 3], [1500, 4], [2900, 4]], jit: 0.03, jitHz: 13, a: 0.04 }); aNoise(0.5, 0.25, 'bandpass', 2600, 1400, o, t, 3, 0.05); },
  buzzbig: (o, t) => { aVoice(120, 82, 0.9, 1.1, o, t, { rough: 27, rough2: 15, depth: 0.95, formants: [[420, 3], [1100, 4], [2300, 4]], jit: 0.04, jitHz: 9, a: 0.05 }); aVoice(243, 160, 0.8, 0.5, o, t + 0.05, { rough: 31, depth: 0.8, formants: [[900, 3], [2000, 4]], a: 0.05 }); },
  zzz: (o, t) => { aVoice(330, 720, 0.45, 0.9, o, t, { rough: 55, rough2: 90, depth: 0.85, formants: [[1100, 3], [2600, 4]], fslide: 1.6, a: 0.03 }); },
  squeak: (o, t) => { aVoice(900, 520, 0.4, 0.9, o, t, { rough: 48, rough2: 30, depth: 0.8, formants: [[1300, 4], [2800, 5]], jit: 0.05, a: 0.015 }); aOsc('sine', 3000, 1700, 0.18, 0.3, o, t); },
  squeakbig: (o, t) => { aVoice(260, 150, 0.75, 1.1, o, t, { rough: 30, rough2: 18, depth: 0.9, formants: [[600, 3], [1300, 4], [2600, 4]], jit: 0.05, a: 0.04 }); aVoice(780, 420, 0.5, 0.45, o, t + 0.08, { rough: 44, depth: 0.7, formants: [[1700, 4], [3100, 5]], a: 0.03 }); },
  hiss: (o, t) => { aNoise(0.45, 0.5, 'bandpass', 4200, 2600, o, t, 1.5, 0.04); aVoice(140, 110, 0.4, 0.35, o, t, { rough: 24, depth: 0.9, formants: [[900, 3], [2400, 3]], a: 0.04 }); },
  hissbig: (o, t) => { aNoise(0.95, 0.7, 'bandpass', 3600, 1900, o, t, 1.3, 0.06); aVoice(95, 62, 0.95, 1.0, o, t, { rough: 19, rough2: 11, depth: 0.95, formants: [[380, 3], [1000, 3], [2200, 4]], jit: 0.04, a: 0.06 }); for (let i = 0; i < 7; i++) aNoise(0.02, 0.35, 'bandpass', 2600, 2200, o, t + 0.12 + i * 0.075, 5); },
  roar: (o, t) => { aVoice(150, 58, 1.5, 1.4, o, t, { rough: 26, rough2: 12, depth: 0.95, formants: [[350, 2.5], [850, 3], [1900, 4]], fslide: 0.7, jit: 0.05, jitHz: 7, a: 0.08 }); aVoice(300, 120, 1.3, 0.6, o, t + 0.05, { rough: 33, rough2: 16, depth: 0.9, formants: [[700, 3], [1700, 4]], fslide: 0.7, a: 0.08 }); aNoise(1.3, 0.4, 'bandpass', 900, 350, o, t, 1, 0.08); },
  lift: (o, t) => { aNoise(0.5, 0.2, 'lowpass', 220, 140, o, t, 2); aOsc('sawtooth', 70, 55, 0.5, 0.08, o, t); },
  liftstop: (o, t) => { aNoise(0.12, 0.3, 'lowpass', 400, 120, o, t, 2); aOsc('square', 90, 50, 0.1, 0.12, o, t); },
  land: (o, t) => { aNoise(0.1, 0.25, 'lowpass', 300, 100, o, t, 2); },
  angel: (o, t) => { aOsc('sine', 880, 1320, 0.22, 0.45, o, t + 0.25); aOsc('sine', 1320, 1760, 0.3, 0.36, o, t + 0.36); aOsc('triangle', 1760, 2640, 0.45, 0.24, o, t + 0.48); },
  // death cries, one per kind of creature, pitched where small speakers can carry them
  dieFly: (o, t) => { aVoice(360, 90, 0.55, 1.0, o, t, { rough: 46, rough2: 9, depth: 0.95, formants: [[800, 3], [1700, 4], [3000, 4]], fslide: 0.55, a: 0.01 }); aNoise(0.3, 0.4, 'bandpass', 2600, 700, o, t + 0.05, 2); },
  dieFlyBig: (o, t) => { aVoice(240, 55, 0.9, 1.2, o, t, { rough: 34, rough2: 6, depth: 0.95, formants: [[500, 3], [1200, 4], [2400, 4]], fslide: 0.5, jit: 0.04, a: 0.015 }); aVoice(480, 110, 0.7, 0.5, o, t, { rough: 40, rough2: 8, depth: 0.9, formants: [[1000, 3], [2200, 4]], fslide: 0.5, a: 0.015 }); aNoise(0.5, 0.4, 'bandpass', 1800, 450, o, t + 0.1, 2); },
  dieMouse: (o, t) => { aVoice(1500, 380, 0.5, 1.0, o, t, { rough: 52, rough2: 10, depth: 0.85, formants: [[1500, 3], [3000, 4]], fslide: 0.5, jit: 0.06, a: 0.008 }); aOsc('sine', 3400, 900, 0.3, 0.35, o, t); aVoice(300, 110, 0.35, 0.5, o, t + 0.3, { rough: 20, rough2: 7, depth: 0.9, formants: [[600, 3], [1400, 4]], a: 0.03 }); },
  dieMouseBig: (o, t) => { aVoice(520, 85, 1.0, 1.3, o, t, { rough: 38, rough2: 6, depth: 0.95, formants: [[650, 3], [1400, 4], [2700, 4]], fslide: 0.5, jit: 0.06, a: 0.012 }); aVoice(1100, 260, 0.6, 0.5, o, t, { rough: 50, rough2: 12, depth: 0.8, formants: [[1800, 4], [3200, 5]], fslide: 0.6, a: 0.012 }); aNoise(0.5, 0.35, 'bandpass', 1200, 350, o, t + 0.35, 1.5); },
  dieSpider: (o, t) => { aNoise(0.8, 0.8, 'bandpass', 4600, 900, o, t, 2, 0.01); aVoice(210, 48, 0.9, 1.1, o, t, { rough: 28, rough2: 5, depth: 0.95, formants: [[450, 3], [1100, 3], [2500, 4]], fslide: 0.5, a: 0.015 }); for (let i = 0; i < 9; i++) aNoise(0.02, 0.4, 'bandpass', 2800, 2200, o, t + 0.1 + i * i * 0.011, 5); aNoise(0.1, 0.5, 'lowpass', 900, 200, o, t + 0.85, 1); },
  dieBoss: (o, t) => { aVoice(300, 40, 2.4, 1.6, o, t, { rough: 30, rough2: 4, depth: 0.97, formants: [[400, 2.5], [950, 3], [2100, 4]], fslide: 0.45, jit: 0.07, jitHz: 6, a: 0.03 }); aVoice(600, 80, 2.0, 0.7, o, t + 0.05, { rough: 37, rough2: 6, depth: 0.9, formants: [[800, 3], [1900, 4]], fslide: 0.45, a: 0.03 }); aNoise(2.0, 0.6, 'bandpass', 1500, 250, o, t + 0.1, 1.1, 0.05); aNoise(0.5, 0.9, 'lowpass', 1200, 90, o, t + 2.2, 0.8); aOsc('sine', 120, 35, 0.5, 0.9, o, t + 2.2); aOsc('sine', 1760, 2640, 0.8, 0.3, o, t + 2.5); },
  bite: (o, t) => { aNoise(0.08, 0.35, 'bandpass', 1200, 600, o, t, 2); aOsc('square', 160, 90, 0.08, 0.15, o, t); },
  spit: (o, t) => aNoise(0.12, 0.2, 'bandpass', 1800, 900, o, t, 2),
  fireball: (o, t) => { aNoise(0.35, 0.3, 'lowpass', 1200, 300, o, t, 1, 0.02); },
  rocket: (o, t) => { aNoise(0.5, 0.45, 'lowpass', 900, 250, o, t, 1); aOsc('sawtooth', 180, 70, 0.4, 0.15, o, t); },
  web: (o, t) => { aNoise(0.06, 0.25, 'bandpass', 2200, 1500, o, t, 3); aOsc('square', 400, 200, 0.05, 0.08, o, t); },
  splat: (o, t) => { aNoise(0.24, 0.7, 'lowpass', 2200, 300, o, t, 1.5); aNoise(0.1, 0.4, 'bandpass', 1500, 600, o, t + 0.05, 2); aOsc('triangle', 320, 110, 0.15, 0.35, o, t); },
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
  maplegun: (o, t) => { aNoise(0.01, 0.8, 'highpass', 2800, 2800, o, t, 0.7, 0.001); aNoise(0.08, 0.7, 'bandpass', 1900, 700, o, t, 0.9, 0.002); aOsc('square', 420, 130, 0.05, 0.35, o, t, 0.002); aPing(o, t + 0.01, 2349, 0.05); },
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
// which Freedoom track goes with which moment; Maple keeps her own riff
function musicFile(name) {
  if (name === 'title') return 'd_intro'; if (name === 'tally') return 'd_inter'; if (name === 'victory') return 'd_victor';
  if ((name === 'level' || name === 'boss') && typeof G !== 'undefined' && G.def && G.def.id) return 'd_' + G.def.id.toLowerCase();
  return null;
}
MUSIC.set = function (name, root) {
  if (root) MUSIC.root = root;
  const file = musicFile(name);
  if (MUSIC.cur === name && (MIDIP.file === file || name === 'title')) return;
  if (MIDIP.file !== file) midiSelect(file);
  // like Doom, the title jingle plays once; then the music of the first demo level takes over
  if (name === 'title') MIDIP.then = 'd_e1m5';
  if (MUSIC.cur === name) return; MUSIC.cur = name; MUSIC.step = 0; MUSIC.bar = 0;
  if (SFX.ready) MUSIC.next = SFX.ctx.currentTime + 0.08;
  if (!MUSIC.timer) MUSIC.timer = setInterval(MUSIC.tick, 30);
};
MUSIC.stop = function () { MUSIC.cur = null; midiSelect(null); };
const mtof = n => 440 * Math.pow(2, (n - 69) / 12);
MUSIC.tick = function () {
  if (!SFX.ready || !MUSIC.cur || SETTINGS.music <= 0) return;
  const c = SFX.ctx; if (midiTick(c.currentTime)) return;
  const S = SONGS[MUSIC.cur]; if (!S) return;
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
