// ===================== midi.js : plays the Freedoom soundtrack =====================
// The music files in music/ are standard MIDI files from the Freedoom project (BSD licensed). Browsers cannot play
// MIDI themselves, so this reads the file and performs it on a small built in synthesizer: distorted guitars,
// basses, leads, pads and a drum kit. If a file cannot be loaded the game falls back to its own riffs.
function parseMidi(buf) {
  const d = new Uint8Array(buf); let p = 0;
  const u32 = () => (d[p++] << 24 | d[p++] << 16 | d[p++] << 8 | d[p++]) >>> 0, u16 = () => d[p++] << 8 | d[p++];
  const vlq = () => { let v = 0, b; do { b = d[p++]; v = (v << 7) | (b & 127); } while (b & 128); return v; };
  if (d[0] !== 0x4D || d[1] !== 0x54 || d[2] !== 0x68 || d[3] !== 0x64) throw new Error('not a MIDI file');
  p = 4; const hl = u32(); p += 2; const ntr = u16(), div = u16(); p = 8 + hl;
  if (div & 0x8000) throw new Error('SMPTE time not supported');
  const ev = [];
  for (let tr = 0; tr < ntr && p < d.length; tr++) {
    p += 4; const len = u32(), end = p + len; let tick = 0, rs = 0;
    while (p < end) {
      tick += vlq(); let b = d[p];
      if (b === 0xFF) { p++; const type = d[p++], l = vlq(); if (type === 0x51 && l === 3) ev.push({ tick, k: 0, us: d[p] << 16 | d[p + 1] << 8 | d[p + 2] }); p += l; continue; }
      if (b === 0xF0 || b === 0xF7) { p++; p += vlq(); continue; }
      if (b & 0x80) { rs = b; p++; }
      const hi = rs & 0xF0, ch = rs & 15, a = d[p++], c = (hi === 0xC0 || hi === 0xD0) ? 0 : d[p++];
      if (hi === 0x90 && c > 0) ev.push({ tick, k: 2, ch, n: a, v: c });
      else if (hi === 0x80 || hi === 0x90) ev.push({ tick, k: 3, ch, n: a });
      else if (hi === 0xC0) ev.push({ tick, k: 1, ch, prog: a });
      else if (hi === 0xB0 && (a === 7 || a === 11)) ev.push({ tick, k: 1, ch, cc: a, val: c });
    }
    p = end;
  }
  ev.sort((x, y) => x.tick - y.tick || x.k - y.k);
  const notes = [], open = new Map(), prog = new Uint8Array(16), vol = new Float32Array(16).fill(100 / 127), expr = new Float32Array(16).fill(1);
  let sec = 0, last = 0, us = 500000;
  for (const e of ev) {
    sec += (e.tick - last) * us / 1e6 / div; last = e.tick;
    if (e.k === 0) us = e.us;
    else if (e.k === 1) { if (e.prog !== undefined) prog[e.ch] = e.prog; else if (e.cc === 7) vol[e.ch] = e.val / 127; else expr[e.ch] = e.val / 127; }
    else if (e.k === 2) { const key = e.ch * 128 + e.n, nt = { t: sec, dur: -1, ch: e.ch, n: e.n, v: e.v / 127 * vol[e.ch] * expr[e.ch], p: prog[e.ch] }; notes.push(nt); if (!open.has(key)) open.set(key, []); open.get(key).push(nt); }
    else { const st = open.get(e.ch * 128 + e.n); if (st && st.length) { const nt = st.shift(); nt.dur = sec - nt.t; } }
  }
  for (const nt of notes) if (nt.dur < 0) nt.dur = Math.max(0.05, sec - nt.t);
  notes.sort((a, b) => a.t - b.t);
  // skip silence before the first note so a level starts with music straight away
  const lead = notes.length ? notes[0].t : 0; if (lead > 0.05) for (const nt of notes) nt.t -= lead;
  return { notes, len: Math.max(1, sec - lead) };
}
// General MIDI program number -> how our synth plays it: wave, level, attack, sustain level, decay, release, bus
const MIDI_FAM = [
  [0, 7, 'triangle', 0.9, 0.004, 0.25, 0.35, 0.12, 'clean'],    // pianos
  [8, 15, 'sine', 0.8, 0.003, 0.1, 0.3, 0.2, 'clean'],          // bells, mallets
  [16, 23, 'square', 0.4, 0.01, 0.9, 0.2, 0.06, 'soft'],        // organs
  [24, 28, 'triangle', 0.8, 0.004, 0.3, 0.3, 0.1, 'clean'],     // clean guitars
  [29, 31, 'sawtooth', 0.55, 0.004, 0.85, 0.25, 0.05, 'dist'],  // overdrive and distortion guitars
  [32, 39, 'square', 0.6, 0.005, 0.8, 0.2, 0.05, 'bass'],       // basses
  [40, 55, 'sawtooth', 0.38, 0.06, 0.9, 0.3, 0.18, 'soft'],     // strings, ensembles, choirs
  [56, 79, 'sawtooth', 0.42, 0.02, 0.85, 0.2, 0.08, 'soft'],    // brass, reeds, pipes
  [80, 80, 'square', 0.4, 0.005, 0.85, 0.2, 0.05, 'clean'],     // square lead
  [81, 87, 'sawtooth', 0.42, 0.005, 0.85, 0.2, 0.05, 'clean'],  // other leads
  [88, 103, 'sawtooth', 0.32, 0.09, 0.9, 0.4, 0.25, 'soft'],    // pads and effects
  [104, 127, 'triangle', 0.6, 0.005, 0.4, 0.3, 0.1, 'clean'],
];
const MIDI_FAMOF = new Uint8Array(128); MIDI_FAM.forEach((f, i) => { for (let p = f[0]; p <= f[1]; p++) MIDI_FAMOF[p] = i; });
const MIDIP = { song: null, idx: 0, base: 0, cache: {}, live: [], file: null };
function midiDrum(n, v, t) {
  const o = SFX.musGain;
  if (n === 35 || n === 36) { aOsc('sine', 210, 70, 0.11, 0.42 * v, o, t); aOsc('triangle', 1300, 280, 0.035, 0.45 * v, o, t); }
  else if (n === 38 || n === 40 || n === 37 || n === 39) { aNoise(0.13, 0.6 * v, 'highpass', 1400, 1400, o, t, 0.7); aOsc('triangle', 250, 170, 0.08, 0.35 * v, o, t); }
  else if (n === 42 || n === 44) aNoise(0.045, 0.28 * v, 'highpass', 6500, 6500, o, t);
  else if (n === 46) aNoise(0.22, 0.26 * v, 'highpass', 5500, 5500, o, t);
  else if (n === 49 || n === 57 || n === 52 || n === 55) aNoise(0.7, 0.3 * v, 'highpass', 3800, 3800, o, t);
  else if (n === 51 || n === 59 || n === 53) aNoise(0.25, 0.16 * v, 'bandpass', 5200, 5200, o, t, 3);
  else if (n >= 41 && n <= 50) { const f = 90 + (n - 41) * 22; aOsc('sine', f * 1.5, f, 0.2, 0.6 * v, o, t); }
  else aNoise(0.05, 0.15 * v, 'highpass', 4000, 4000, o, t);
}
function midiNote(nt, t) {
  const v = Math.pow(nt.v, 0.9); if (v < 0.02) return;
  if (nt.ch === 9) { midiDrum(nt.n, v, t); return; }
  const live = MIDIP.live; while (live.length && live[0] < t) live.shift();
  if (live.length > 44) return;                       // keep the phone from choking on very dense passages
  const c = SFX.ctx, F = MIDI_FAM[MIDI_FAMOF[nt.p]], peak = F[3] * v * 0.4, end = t + Math.max(0.04, Math.min(nt.dur, 8));
  const o = c.createOscillator(), g = c.createGain(); o.type = F[2]; o.frequency.value = 440 * Math.pow(2, (nt.n - 69) / 12);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + F[4]); g.gain.setTargetAtTime(peak * F[5], t + F[4], F[6]); g.gain.setTargetAtTime(0, end, F[7] / 3);
  o.connect(g); g.connect(SFX.musBus[F[8]]); o.start(t); o.stop(end + F[7] + 0.05);
  // phone and tablet speakers cannot move air below about 150 Hz, so low notes also sound an octave (or two) up
  if (nt.n < 50) { const o2 = c.createOscillator(), g2 = c.createGain(); o2.type = F[2]; o2.frequency.value = o.frequency.value * (nt.n < 44 ? 4 : 2); g2.gain.value = 0.7; o2.connect(g2); g2.connect(g); o2.start(t); o2.stop(end + F[7] + 0.05); }
  let i = live.length; live.push(end); while (i > 0 && live[i - 1] > live[i]) { const s = live[i]; live[i] = live[i - 1]; live[i - 1] = s; i--; }
}
function midiTick(now) {
  const s = MIDIP.song; if (!s) return false;
  if (MIDIP.base < now - 1.5 && MIDIP.idx === 0) MIDIP.base = now + 0.1;
  for (let guard = 0; guard < 400; guard++) {
    if (MIDIP.idx >= s.notes.length) { if (MIDIP.base + s.len < now + 0.3) { if (MIDIP.then) { const nx = MIDIP.then; MIDIP.then = null; midiSelect(nx); return true; } MIDIP.base += s.len + 0.6; MIDIP.idx = 0; continue; } break; }
    const nt = s.notes[MIDIP.idx], t = MIDIP.base + nt.t; if (t > now + 0.3) break;
    if (t > now - 0.1) midiNote(nt, Math.max(t, now + 0.005)); MIDIP.idx++;
  }
  return true;
}
// ask for a track; the built in riffs keep playing until it has loaded
function midiSelect(file) {
  MIDIP.file = file; MIDIP.song = null; MIDIP.idx = 0; MIDIP.base = 0; MIDIP.then = null; if (!file) return;
  const tag = t => { const el = typeof document !== 'undefined' && document.getElementById('mustag'); if (el) el.textContent = t; };
  const use = song => { if (MIDIP.file !== file || !song) return; tag('· FREEDOOM MUSIC ON'); MIDIP.song = song; MIDIP.idx = 0; MIDIP.base = SFX.ready ? SFX.ctx.currentTime + 0.15 : 0; };
  if (MIDIP.cache[file] !== undefined) { use(MIDIP.cache[file]); return; }
  if (typeof MIDI_EMBED !== 'undefined' && MIDI_EMBED[file]) { try { const bin = atob(MIDI_EMBED[file]), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); const song = parseMidi(u.buffer); MIDIP.cache[file] = song; use(song); return; } catch (e) {} }
  if (typeof fetch !== 'function' || location.protocol === 'file:') { tag('· OPENED FROM DISK, USING BUILT IN RIFFS'); return; }   // opened straight from disk: keep the built in riffs
  fetch('music/' + file + '.mid').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).then(b => { const song = parseMidi(b); MIDIP.cache[file] = song; use(song); }).catch(() => { MIDIP.cache[file] = null; tag('· MUSIC FILES NOT FOUND, USING BUILT IN RIFFS'); });
}
