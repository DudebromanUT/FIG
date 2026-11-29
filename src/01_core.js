'use strict';
// ===================== core.js : math, rng, colors, bitmaps, fonts =====================
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
function angDiff(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
function hashStr(s) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
function makeRng(seed) {
  let a = seed >>> 0;
  const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  r.pick = arr => arr[Math.floor(r() * arr.length)];
  r.chance = p => r() < p;
  r.range = (lo, hi) => lo + r() * (hi - lo);
  r.wpick = obj => { let tot = 0; for (const k in obj) tot += obj[k]; let x = r() * tot; for (const k in obj) { x -= obj[k]; if (x <= 0) return k; } return Object.keys(obj)[0]; };
  r.shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; };
  return r;
}
const rnd = makeRng((Date.now() ^ 0x9e3779b9) >>> 0);
const rint = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
// Doom's own random number table (m_random.c). Combat rolls step through it exactly as P_Random does.
const RNDTABLE = [0,8,109,220,222,241,149,107,75,248,254,140,16,66,74,21,211,47,80,242,154,27,205,128,161,89,77,36,95,110,85,48,212,140,211,249,22,79,200,50,28,188,52,140,202,120,68,145,62,70,184,190,91,197,152,224,149,104,25,178,252,182,202,182,141,197,4,81,181,242,145,42,39,227,156,198,225,193,219,93,122,175,249,0,175,143,70,239,46,246,163,53,163,109,168,135,2,235,25,92,20,145,138,77,69,166,78,176,173,212,166,113,94,161,41,50,239,49,111,164,70,60,2,37,171,75,136,156,11,56,42,146,138,229,73,146,77,61,98,196,135,106,63,197,195,86,96,203,113,101,170,247,181,113,80,250,108,7,255,237,129,226,79,107,112,166,103,241,24,223,239,120,198,58,60,82,128,3,184,66,143,224,145,224,81,206,163,45,63,90,168,114,59,33,159,95,28,139,123,98,125,196,15,70,194,253,54,14,109,226,71,17,161,93,186,87,244,138,20,52,123,251,26,36,17,46,52,231,232,76,31,221,84,37,216,165,212,106,197,242,98,43,39,175,254,145,190,84,118,222,187,136,120,163,236,249];
let prndindex = 0;
function P_Random() { prndindex = (prndindex + 1) & 0xff; return RNDTABLE[prndindex]; }
// damage ranges are stored as [step, step * n], the way Doom rolls them: (P_Random() % n + 1) * step
const rdmg = d => { const step = d[0] || 1, n = Math.max(1, Math.round(d[1] / step)); return (P_Random() % n + 1) * step; };

// colors are stored little endian: 0xAABBGGRR
const RGB = (r, g, b, a = 255) => (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;
function hx(s, a = 255) { const n = parseInt(s.replace('#', ''), 16); return RGB((n >> 16) & 255, (n >> 8) & 255, n & 255, a); }
const GLOW = 254; // alpha marker: texel ignores lighting
const glow = c => (((c & 0x00FFFFFF) | (GLOW << 24)) >>> 0);
function shadeC(c, f) {
  let r = (c & 255) * f, g = ((c >>> 8) & 255) * f, b = ((c >>> 16) & 255) * f;
  if (r > 255) r = 255; if (g > 255) g = 255; if (b > 255) b = 255; if (r < 0) r = 0; if (g < 0) g = 0; if (b < 0) b = 0;
  return ((c & 0xFF000000) | (b << 16) | (g << 8) | r) >>> 0;
}
function mixC(c1, c2, t) {
  const r = (c1 & 255) + ((c2 & 255) - (c1 & 255)) * t;
  const g = ((c1 >>> 8) & 255) + (((c2 >>> 8) & 255) - ((c1 >>> 8) & 255)) * t;
  const b = ((c1 >>> 16) & 255) + (((c2 >>> 16) & 255) - ((c1 >>> 16) & 255)) * t;
  return RGB(r, g, b, c1 >>> 24);
}
const cssC = c => `rgb(${c & 255},${(c >>> 8) & 255},${(c >>> 16) & 255})`;

class Bmp {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  px(x, y, c) { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
  get(x, y) { x = Math.floor(x); y = Math.floor(y); return (x >= 0 && y >= 0 && x < this.w && y < this.h) ? this.d[y * this.w + x] : 0; }
  fill(c) { this.d.fill(c); return this; }
  rect(x, y, w, h, c) {
    const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y)), x1 = Math.min(this.w, Math.floor(x + w)), y1 = Math.min(this.h, Math.floor(y + h));
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) this.d[j * this.w + i] = c; return this;
  }
  ell(cx, cy, rx, ry, c) {
    const x0 = Math.floor(cx - rx), x1 = Math.ceil(cx + rx), y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; if (dx * dx + dy * dy <= 1) this.px(x, y, c); }
    return this;
  }
  circ(cx, cy, r, c) { return this.ell(cx, cy, r, r, c); }
  // checkerboard ellipse (fake translucency)
  dith(cx, cy, rx, ry, c, ph = 0) {
    const x0 = Math.floor(cx - rx), x1 = Math.ceil(cx + rx), y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (((x + y + ph) & 1) === 0) continue; const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; if (dx * dx + dy * dy <= 1) this.px(x, y, c); }
    return this;
  }
  line(x0, y0, x1, y1, c, t = 1) {
    const dx = x1 - x0, dy = y1 - y0, n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * 2));
    for (let i = 0; i <= n; i++) { const x = x0 + dx * i / n, y = y0 + dy * i / n; if (t <= 1) this.px(x, y, c); else this.ell(x, y, t / 2, t / 2, c); }
    return this;
  }
  poly(pts, c) {
    let minY = Infinity, maxY = -Infinity; for (const p of pts) { if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]; }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      const yc = y + 0.5, xs = [];
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) this.px(x, y, c);
    }
    return this;
  }
  outline(c) {
    const o = new Uint32Array(this.d);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.d[y * this.w + x]) continue;
      if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) o[y * this.w + x] = c;
    }
    this.d = o; return this;
  }
  noise(rng, amt) { for (let i = 0; i < this.d.length; i++) { const c = this.d[i]; if (!c || (c >>> 24) === GLOW) continue; this.d[i] = shadeC(c, 1 + (rng() - 0.5) * amt); } return this; }
  blit(src, x, y) { for (let j = 0; j < src.h; j++) for (let i = 0; i < src.w; i++) { const c = src.d[j * src.w + i]; if (c) this.px(x + i, y + j, c); } return this; }
  clone() { const b = new Bmp(this.w, this.h); b.d.set(this.d); return b; }
  flipX() { const b = new Bmp(this.w, this.h); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) b.d[y * this.w + x] = this.d[y * this.w + (this.w - 1 - x)]; return b; }
  tint(c, t) { const b = this.clone(); for (let i = 0; i < b.d.length; i++) { const p = b.d[i]; if (p) b.d[i] = ((mixC(p, c, t) & 0x00FFFFFF) | (p & 0xFF000000)) >>> 0; } return b; }
  scale(f) { const b = new Bmp(Math.max(1, Math.round(this.w * f)), Math.max(1, Math.round(this.h * f))); for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) b.d[y * b.w + x] = this.get(x / f, y / f); return b; }
  map(fn) { const b = this.clone(); for (let i = 0; i < b.d.length; i++) if (b.d[i]) b.d[i] = fn(b.d[i]); return b; }
}

// ---------- 5x7 font ----------
const FONT_SRC = {
  A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110', C: '01110 10001 10000 10000 10000 10001 01110',
  D: '11110 10001 10001 10001 10001 10001 11110', E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01110 10001 10000 10111 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001', I: '01110 00100 00100 00100 00100 00100 01110',
  J: '00111 00010 00010 00010 00010 10010 01100', K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 10001 11001 10101 10011 10001 10001', O: '01110 10001 10001 10001 10001 10001 01110',
  P: '11110 10001 10001 11110 10000 10000 10000', Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100', U: '10001 10001 10001 10001 10001 10001 01110',
  V: '10001 10001 10001 10001 10001 01010 00100', W: '10001 10001 10001 10101 10101 10101 01010', X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111',
  0: '01110 10001 10011 10101 11001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110', 2: '01110 10001 00001 00010 00100 01000 11111',
  3: '11111 00010 00100 00010 00001 10001 01110', 4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110',
  6: '00110 01000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000', 8: '01110 10001 10001 01110 10001 10001 01110',
  9: '01110 10001 10001 01111 00001 00010 01100',
  ' ': '00000 00000 00000 00000 00000 00000 00000', '.': '00000 00000 00000 00000 00000 01100 01100', ',': '00000 00000 00000 00000 01100 00100 01000',
  '!': '00100 00100 00100 00100 00100 00000 00100', '?': '01110 10001 00001 00010 00100 00000 00100', ':': '00000 01100 01100 00000 01100 01100 00000',
  "'": '00100 00100 01000 00000 00000 00000 00000', '-': '00000 00000 00000 11111 00000 00000 00000', '+': '00000 00100 00100 11111 00100 00100 00000',
  '/': '00001 00010 00010 00100 01000 01000 10000', '%': '11001 11001 00010 00100 01000 10011 10011', '(': '00010 00100 01000 01000 01000 00100 00010',
  ')': '01000 00100 00010 00010 00010 00100 01000', '#': '01010 01010 11111 01010 11111 01010 01010', '*': '00000 10101 01110 11111 01110 10101 00000',
  '=': '00000 00000 11111 00000 11111 00000 00000', '>': '01000 00100 00010 00001 00010 00100 01000', '<': '00010 00100 01000 10000 01000 00100 00010',
  '"': '01010 01010 00000 00000 00000 00000 00000', '&': '01100 10010 10100 01000 10101 10010 01101',
};
const FONT = {}; for (const k in FONT_SRC) FONT[k] = FONT_SRC[k].split(' ').map(r => parseInt(r, 2));
const TINY_SRC = {
  0: '111 101 101 101 111', 1: '010 110 010 010 111', 2: '111 001 111 100 111', 3: '111 001 011 001 111', 4: '101 101 111 001 001',
  5: '111 100 111 001 111', 6: '111 100 111 101 111', 7: '111 001 010 010 010', 8: '111 101 111 101 111', 9: '111 101 111 001 111',
  A: '010 101 111 101 101', B: '110 101 110 101 110', C: '011 100 100 100 011', D: '110 101 101 101 110', E: '111 100 110 100 111',
  F: '111 100 110 100 100', G: '011 100 101 101 011', H: '101 101 111 101 101', I: '111 010 010 010 111', J: '001 001 001 101 010',
  K: '101 101 110 101 101', L: '100 100 100 100 111', M: '101 111 111 101 101', N: '110 101 101 101 101', O: '010 101 101 101 010',
  P: '110 101 110 100 100', Q: '010 101 101 110 011', R: '110 101 110 101 101', S: '011 100 010 001 110', T: '111 010 010 010 010',
  U: '101 101 101 101 111', V: '101 101 101 101 010', W: '101 101 111 111 101', X: '101 101 010 101 101', Y: '101 101 010 010 010',
  Z: '111 001 010 100 111', ' ': '000 000 000 000 000', '/': '001 001 010 100 100', ':': '000 010 000 010 000', '%': '101 001 010 100 101',
  '.': '000 000 000 000 010', '-': '000 000 111 000 000', '!': '010 010 010 000 010', '+': '000 010 111 010 000', "'": '010 010 000 000 000',
};
const TINY = {}; for (const k in TINY_SRC) TINY[k] = TINY_SRC[k].split(' ').map(r => parseInt(r, 2));
function textW(s, sc = 1) { return Math.max(0, String(s).length * 6 * sc - sc); }
function tinyW(s) { return Math.max(0, String(s).length * 4 - 1); }
function drawText(b, x, y, s, c, sc = 1, sh = 0) {
  s = String(s).toUpperCase();
  const pass = (col, off) => {
    let cx = x;
    for (const ch of s) {
      const g = FONT[ch] || FONT['?'];
      for (let r = 0; r < 7; r++) { const row = g[r]; if (!row) continue; for (let k = 0; k < 5; k++) if (row & (16 >> k)) b.rect(cx + k * sc + off, y + r * sc + off, sc, sc, col); }
      cx += 6 * sc;
    }
  };
  if (sh) pass(sh, Math.max(1, sc >> 1) || 1);
  pass(c, 0);
}
function drawTiny(b, x, y, s, c) {
  s = String(s).toUpperCase(); let cx = x;
  for (const ch of s) { const g = TINY[ch]; if (g) for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) if (g[r] & (4 >> k)) b.px(cx + k, y + r, c); cx += 4; }
}
// big gradient digits (status bar numbers)
function drawBig(b, x, y, s, c1, c2) {
  s = String(s); let cx = x;
  for (const ch of s) {
    const g = FONT[ch]; if (!g) { cx += 12; continue; }
    for (let r = 0; r < 7; r++) for (let k = 0; k < 5; k++) if (g[r] & (16 >> k)) {
      b.rect(cx + k * 2 + 1, y + r * 2 + 1, 2, 2, 0xFF100808);
    }
    for (let r = 0; r < 7; r++) for (let k = 0; k < 5; k++) if (g[r] & (16 >> k)) {
      const col = mixC(c1, c2, r / 6);
      b.rect(cx + k * 2, y + r * 2, 2, 2, col); b.px(cx + k * 2, y + r * 2, shadeC(col, 1.25));
    }
    cx += 12;
  }
}
