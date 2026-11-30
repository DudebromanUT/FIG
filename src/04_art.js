// ===================== art.js : every texture and sprite is drawn here, in code =====================
const C = {
  fur: hx('#8f8f8a'), furD: hx('#56564f'), furL: hx('#cbcac2'), furK: hx('#2c2c29'), pink: hx('#e8909d'), eye: hx('#b9d14a'), claw: hx('#f4f1e6'),
  tan: hx('#c47f3c'), tanL: hx('#dfa463'), tanD: hx('#94592a'), saddle: hx('#2a2320'), nose: hx('#120e0d'),
  white: hx('#ffffff'), black: hx('#0a0a0a'),
};
function rngFor(name) { return makeRng(hashStr(name)); }
function vgrad(b, y0, y1, c0, c1) { for (let y = y0; y < y1; y++) { const c = mixC(c0, c1, (y - y0) / Math.max(1, y1 - y0 - 1)); for (let x = 0; x < b.w; x++) b.d[y * b.w + x] = c; } }

// ---------- wall textures (64x64) ----------
const WALLGEN = {
  wallpaper() { const b = new Bmp(64, 64), r = rngFor('wp'); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { let c = hx('#d8c8a2'); if (x % 16 < 4) c = hx('#a5503f'); else if (x % 16 === 4) c = hx('#7b3a2e'); b.d[y * 64 + x] = shadeC(c, 0.93 + r() * 0.1); }
    for (let y = 44; y < 64; y++) for (let x = 0; x < 64; x++) { let c = hx('#6b4426'); if (x % 16 === 0) c = hx('#3f2614'); b.d[y * 64 + x] = shadeC(c, 0.85 + r() * 0.2 + Math.sin(x * 0.9 + y * 0.2) * 0.04); }
    b.rect(0, 42, 64, 2, hx('#9a6a40')); b.rect(0, 44, 64, 1, hx('#2f1d10')); b.rect(0, 60, 64, 4, hx('#4a2e18')); return b; },
  floral() { const b = new Bmp(64, 64), r = rngFor('fl'); b.fill(hx('#7f9a80')); b.noise(r, 0.08);
    for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 4; gx++) { const x = gx * 16 + (gy % 2) * 8 + 4, y = gy * 12 + 4; b.circ(x, y, 2, hx('#e6a9b8')); b.px(x, y, hx('#f2d65a')); b.px(x + 3, y + 2, hx('#4d6b4e')); b.px(x - 3, y + 2, hx('#4d6b4e')); }
    b.rect(0, 52, 64, 12, hx('#efece2')); b.rect(0, 52, 64, 1, hx('#ffffff')); b.rect(0, 63, 64, 1, hx('#a9a497')); b.rect(0, 50, 64, 2, hx('#5f7a60')); return b; },
  wood() { const b = new Bmp(64, 64), r = rngFor('wd'); for (let x = 0; x < 64; x++) { const plank = x >> 3, base = shadeC(hx('#7a4e2a'), 0.85 + (plank * 37 % 10) / 40); for (let y = 0; y < 64; y++) { let c = shadeC(base, 0.9 + 0.12 * Math.sin(y * 0.45 + plank * 3 + Math.sin(x * 0.5) * 2) + r() * 0.06); if (x % 8 === 0) c = hx('#3a2412'); b.d[y * 64 + x] = c; } } b.rect(0, 0, 64, 2, hx('#4a2e16')); return b; },
  subway() { const b = new Bmp(64, 64), r = rngFor('sw'); b.fill(hx('#8f8b80')); for (let row = 0; row < 8; row++) { const off = (row % 2) * 8; for (let col = -1; col < 4; col++) { const x0 = col * 16 + off, y0 = row * 8, tc = shadeC(hx('#eceae2'), 0.92 + r() * 0.1); b.rect(x0 + 1, y0 + 1, 15, 7, tc); b.rect(x0 + 1, y0 + 1, 15, 1, shadeC(tc, 1.06)); b.rect(x0 + 1, y0 + 7, 15, 1, shadeC(tc, 0.86)); } } return b; },
  brick() { const b = new Bmp(64, 64), r = rngFor('br'); b.fill(hx('#b9a98d')); for (let row = 0; row < 8; row++) { const off = (row % 2) * 8; for (let col = -1; col < 4; col++) { const x0 = col * 16 + off, y0 = row * 8; const bc = shadeC(hx('#8e3b2b'), 0.8 + r() * 0.35); b.rect(x0 + 1, y0 + 1, 15, 6, bc); b.rect(x0 + 1, y0 + 1, 15, 1, shadeC(bc, 1.15)); } } return b.noise(r, 0.12); },
  concrete() { const b = new Bmp(64, 64), r = rngFor('cc'); b.fill(hx('#7a766d')); b.noise(r, 0.22); for (let i = 0; i < 8; i++) b.ell(r.int(0, 63), r.int(0, 63), r.int(2, 6), r.int(1, 4), shadeC(hx('#7a766d'), 0.82)); let x = 20, y = 0; while (y < 64) { b.px(x, y, hx('#4a4740')); x += r.int(-1, 1); y++; } for (let y2 = 50; y2 < 64; y2++) for (let x2 = 0; x2 < 64; x2++) if (r() < 0.3) b.px(x2, y2, shadeC(b.get(x2, y2), 0.8)); return b; },
  pegboard() { const b = new Bmp(64, 64), r = rngFor('pb'); b.fill(hx('#b48e5a')); b.noise(r, 0.1); for (let y = 3; y < 64; y += 6) for (let x = 3; x < 64; x += 6) b.rect(x, y, 2, 2, hx('#4a3418'));
    b.line(10, 12, 10, 30, hx('#5b5f66'), 2); b.rect(7, 28, 7, 4, hx('#c83a2a')); b.rect(40, 14, 14, 4, hx('#5b5f66')); b.rect(52, 12, 3, 8, hx('#3a3a40')); b.circ(30, 44, 6, hx('#d8a03a')); b.circ(30, 44, 3, hx('#b48e5a')); return b; },
  insulation() { const b = new Bmp(64, 64), r = rngFor('in'); b.fill(hx('#df92a0')); for (let i = 0; i < 400; i++) b.px(r.int(0, 63), r.int(0, 63), r() < 0.5 ? hx('#f3b9c4') : hx('#b96d7c')); for (const sx of [0, 32]) { b.rect(sx, 0, 6, 64, hx('#a9824e')); b.rect(sx, 0, 1, 64, hx('#7a5a30')); b.rect(sx + 5, 0, 1, 64, hx('#c9a26a')); } return b; },
  bathtile() { const b = new Bmp(64, 64), r = rngFor('bt'); b.fill(hx('#2f6f74')); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const c = shadeC(hx('#5aa6ab'), 0.9 + r() * 0.15); b.rect(x * 8 + 1, y * 8 + 1, 7, 7, c); b.px(x * 8 + 2, y * 8 + 2, shadeC(c, 1.25)); } b.rect(0, 40, 64, 3, hx('#e9e6dc')); return b; },
  stone() { const b = new Bmp(64, 64), r = rngFor('st'); b.fill(hx('#2a1712')); const blocks = [[0, 0, 22, 14], [22, 0, 20, 14], [42, 0, 22, 14], [0, 14, 14, 18], [14, 14, 26, 18], [40, 14, 24, 18], [0, 32, 24, 16], [24, 32, 18, 16], [42, 32, 22, 16], [0, 48, 18, 16], [18, 48, 24, 16], [42, 48, 22, 16]];
    for (const [x, y, w, h] of blocks) { const c = shadeC(hx('#5b3b2e'), 0.75 + r() * 0.4); b.rect(x + 1, y + 1, w - 2, h - 2, c); b.rect(x + 1, y + 1, w - 2, 1, shadeC(c, 1.2)); }
    b.noise(r, 0.15); for (let i = 0; i < 5; i++) { let x = r.int(2, 60), y = r.int(2, 60); for (let k = 0; k < 7; k++) { b.px(x, y, glow(hx('#ff6a1a'))); x += r.int(-1, 1); y += 1; } } return b; },
  fence() { const b = new Bmp(64, 64), r = rngFor('fe'); b.fill(hx('#1a1410')); for (let p = 0; p < 8; p++) { const c = shadeC(hx('#9b7650'), 0.8 + r() * 0.3); b.rect(p * 8, 0, 7, 64, c); b.rect(p * 8, 0, 1, 64, shadeC(c, 1.2)); for (let k = 0; k < 3; k++) b.px(p * 8 + r.int(2, 5), r.int(0, 63), shadeC(c, 0.6)); } b.rect(0, 14, 64, 4, hx('#7d5c3c')); b.rect(0, 46, 64, 4, hx('#7d5c3c')); return b.noise(r, 0.08); },
  hedge() { const b = new Bmp(64, 64), r = rngFor('he'); b.fill(hx('#24461f')); for (let i = 0; i < 260; i++) { const c = r.pick([hx('#2f5a28'), hx('#3e7232'), hx('#4f8a3c'), hx('#1b3417')]); b.circ(r.int(0, 63), r.int(0, 63), r.range(1, 3), c); } return b; },
  siding() { const b = new Bmp(64, 64), r = rngFor('si'); for (let y = 0; y < 64; y++) { const band = y % 8, c = shadeC(hx('#c9c3b1'), band === 7 ? 0.62 : 0.9 + band * 0.02); for (let x = 0; x < 64; x++) b.d[y * 64 + x] = shadeC(c, 0.97 + r() * 0.05); } return b; },
  window() { const b = WALLGEN.wallpaper(); b.rect(12, 6, 40, 34, hx('#f3efe2')); vgrad(b, 0, 0, 0, 0); for (let y = 9; y < 37; y++) for (let x = 15; x < 49; x++) b.px(x, y, mixC(hx('#0c1030'), hx('#3a2a5a'), (y - 9) / 28)); b.circ(40, 15, 4, glow(hx('#f4eed0'))); for (let i = 0; i < 9; i++) b.px(16 + (i * 37) % 32, 10 + (i * 13) % 18, glow(hx('#e8ecff'))); b.poly([[15, 37], [22, 26], [28, 31], [34, 22], [42, 30], [48, 27], [48, 37]], hx('#101326')); b.rect(31, 9, 2, 28, hx('#f3efe2')); b.rect(15, 22, 34, 2, hx('#f3efe2')); b.rect(10, 38, 44, 3, hx('#d8d2c0')); return b; },
  bedroom() { const b = new Bmp(64, 64), r = rngFor('bd'); b.fill(hx('#8fa3c9')); b.noise(r, 0.06); for (let i = 0; i < 10; i++) { const x = (i * 23) % 60 + 2, y = (i * 17) % 44 + 2; b.px(x, y, hx('#fff7c0')); b.px(x - 1, y, hx('#e8dd90')); b.px(x + 1, y, hx('#e8dd90')); b.px(x, y - 1, hx('#e8dd90')); b.px(x, y + 1, hx('#e8dd90')); } b.circ(48, 12, 4, hx('#fff2b0')); b.circ(50, 10, 3.4, hx('#8fa3c9')); b.rect(0, 54, 64, 10, hx('#e6e0d0')); b.rect(0, 54, 64, 1, hx('#ffffff')); return b; },
  panelDark() { const b = WALLGEN.wood(); return b.map(c => shadeC(c, 0.62)); },
  pillow() { const b = new Bmp(64, 64), r = rngFor('pl'); b.fill(hx('#3a3550')); const cols = ['#e9e4f2', '#f2c9d6', '#c9e2f2', '#f7e7b0', '#d6f0d2']; for (let row = 0; row < 4; row++) for (let i = 0; i < 3; i++) { const x = i * 22 + (row % 2) * 10 - 6, y = row * 16; const c = hx(cols[(row * 3 + i) % cols.length]); b.ell(x + 11, y + 8, 11, 7.5, shadeC(c, 0.8)); b.ell(x + 11, y + 7, 10, 6.5, c); b.ell(x + 8, y + 5, 4, 2, shadeC(c, 1.08)); } return b.noise(r, 0.05); },
  cabinet() { const b = new Bmp(64, 64), r = rngFor('cb'), w = hx('#8a5a32'); b.fill(w); for (const x0 of [2, 33]) { b.rect(x0, 2, 29, 22, shadeC(w, 0.82)); b.rect(x0 + 3, 5, 23, 16, shadeC(w, 1.08)); b.rect(x0 < 30 ? x0 + 24 : x0 + 3, 16, 2, 5, hx('#cfcabc')); }
    b.rect(0, 26, 64, 8, hx('#dcd6c6')); for (let x = 0; x < 64; x += 8) b.rect(x, 26, 1, 8, hx('#b5ae9c')); b.rect(0, 34, 64, 4, hx('#5c5850')); b.rect(0, 34, 64, 1, hx('#8c887f'));
    for (const x0 of [2, 33]) { b.rect(x0, 40, 29, 22, shadeC(w, 0.82)); b.rect(x0 + 3, 43, 23, 16, shadeC(w, 1.08)); b.rect(x0 + 12, 45, 6, 2, hx('#cfcabc')); } b.rect(0, 62, 64, 2, shadeC(w, 0.45)); return b.noise(r, 0.08); },
  bookshelf() { const b = new Bmp(64, 64), r = rngFor('bk'), wood = hx('#5a3a22'); b.fill(wood); for (let s = 0; s < 4; s++) { const y0 = 2 + s * 15; b.rect(3, y0, 58, 12, hx('#24160d')); let x = 4; while (x < 60) { const w = r.int(2, 5), h = r.int(8, 12); if (x + w > 60) break; const col = hx(r.pick(['#8e2a2a', '#2a4f8e', '#2f7a3f', '#c9a23a', '#6b3f8e', '#d9d2c0', '#26262c', '#a9562a'])); b.rect(x, y0 + 12 - h, w, h, col); b.rect(x, y0 + 14 - h, w, 1, shadeC(col, 1.45)); x += w + (r.chance(0.12) ? 2 : 0); } b.rect(2, y0 + 12, 60, 3, shadeC(wood, 1.2)); } b.rect(0, 0, 3, 64, shadeC(wood, 0.8)); b.rect(61, 0, 3, 64, shadeC(wood, 0.8)); return b; },
  fridge() { const b = new Bmp(64, 64), r = rngFor('fr'); b.fill(hx('#e6e3da')); b.rect(0, 22, 64, 2, hx('#9e9a90')); b.rect(53, 6, 3, 12, hx('#b2ada2')); b.rect(53, 28, 3, 26, hx('#b2ada2'));
    b.rect(9, 29, 15, 13, hx('#fbfaf5')); b.rect(9, 29, 15, 1, hx('#cfccc2')); b.poly([[11, 39], [15, 33], [19, 39]], hx('#3a7bd5')); b.rect(12, 36, 6, 4, hx('#3a7bd5')); b.circ(20, 32, 1.8, hx('#e8b13a')); b.circ(16, 29, 1.2, hx('#d83a3a'));
    b.rect(30, 8, 4, 4, hx('#3aa85a')); b.rect(38, 12, 5, 3, hx('#e87b2a')); b.circ(28, 46, 2, hx('#8a3ad8')); b.rect(35, 40, 10, 6, hx('#fff6d0')); b.rect(35, 40, 10, 1, hx('#e8c84a'));
    b.rect(0, 0, 1, 64, hx('#bdb9b0')); b.rect(63, 0, 1, 64, hx('#bdb9b0')); b.rect(0, 62, 64, 2, hx('#5a5750')); return b.noise(r, 0.04); },
  washer() { const b = new Bmp(64, 64), r = rngFor('wa'); b.fill(hx('#dcdcd5')); for (const y0 of [0, 32]) { b.rect(0, y0, 64, 1, hx('#9a9a94')); b.rect(4, y0 + 2, 56, 5, hx('#c3c3bc')); b.circ(52, y0 + 4.5, 1.5, glow(hx('#4ad04a'))); b.rect(8, y0 + 3, 14, 3, hx('#3a3a44')); b.circ(32, y0 + 19, 10.5, hx('#8a8a86')); b.circ(32, y0 + 19, 8.5, hx('#2c3a4a')); b.circ(29, y0 + 16, 2.5, hx('#7d93a8')); } return b.noise(r, 0.04); },
  boxes() { const b = new Bmp(64, 64), r = rngFor('bx'); b.fill(hx('#5a4026')); const bx = [[0, 36, 34, 28], [34, 40, 30, 24], [4, 10, 28, 26], [32, 0, 32, 40], [0, 0, 30, 10]];
    for (const [x, y, w, h] of bx) { const c = shadeC(hx('#c09060'), 0.85 + r() * 0.25); b.rect(x + 1, y + 1, w - 2, h - 2, c); b.rect(x + 1, y + 1, w - 2, 1, shadeC(c, 1.15)); b.rect(x + (w >> 1) - 2, y + 1, 4, h - 2, hx('#d8c08a')); if (r() < 0.6) { b.line(x + 4, y + h - 6, x + 8, y + h - 10, hx('#7a2a1a')); b.line(x + 8, y + h - 10, x + 12, y + h - 6, hx('#7a2a1a')); } } return b.noise(r, 0.06); },
  dresser() { const b = new Bmp(64, 64), r = rngFor('dr'), w = hx('#6e4a2c'); b.fill(shadeC(w, 0.7)); for (let i = 0; i < 5; i++) { const y = 3 + i * 12; b.rect(3, y, 58, 10, w); b.rect(3, y, 58, 1, shadeC(w, 1.25)); b.circ(20, y + 5, 1.6, hx('#d8c07a')); b.circ(44, y + 5, 1.6, hx('#d8c07a')); } return b.noise(r, 0.08); },
  tv() { const b = new Bmp(64, 64), r = rngFor('tv'), w = hx('#3a2a1c'); b.fill(w); b.rect(4, 8, 56, 34, hx('#0c0c0e')); for (let y = 11; y < 39; y++) for (let x = 7; x < 57; x++) b.px(x, y, glow(mixC(hx('#2a5aa8'), hx('#9fd8ff'), r() * 0.5 + (y % 3 === 0 ? 0.2 : 0)))); drawText(b, 17, 21, 'MEOW', glow(hx('#ffffff')));
    b.rect(4, 46, 56, 2, shadeC(w, 1.3)); b.rect(8, 50, 20, 10, hx('#1a120c')); b.rect(36, 50, 20, 10, hx('#1a120c')); for (let i = 0; i < 4; i++) b.rect(10 + i * 5, 52, 3, 6, hx('#7a2a8a')); return b; },
  furnace() { const b = new Bmp(64, 64), r = rngFor('fu'); b.fill(hx('#3a3a3e')); b.noise(r, 0.15); b.rect(10, 20, 44, 30, hx('#1a1a1c')); for (let y = 23; y < 48; y += 4) b.rect(13, y, 38, 2, glow(mixC(hx('#ff5a10'), hx('#ffd23a'), r()))); b.rect(6, 4, 52, 10, hx('#55555c')); b.circ(16, 9, 3, hx('#c8c8c8')); b.circ(48, 9, 3, hx('#c8c8c8')); return b; },
  toolchest() { const b = new Bmp(64, 64), r = rngFor('tc'), red = hx('#b8261e'); b.fill(shadeC(red, 0.6)); for (let i = 0; i < 6; i++) { const y = 4 + i * 10; b.rect(4, y, 56, 8, red); b.rect(4, y, 56, 1, shadeC(red, 1.4)); b.rect(20, y + 3, 24, 2, hx('#c8c8cc')); } return b.noise(r, 0.06); },
  shed() { const b = new Bmp(64, 64), r = rngFor('sh'); for (let x = 0; x < 64; x++) for (let y = 0; y < 64; y++) b.d[y * 64 + x] = shadeC(hx('#6a5440'), 0.85 + ((x >> 4) % 2) * 0.08 + r() * 0.08); for (let x = 0; x < 64; x += 16) b.rect(x, 0, 2, 64, hx('#3c2e22')); b.rect(0, 0, 64, 3, hx('#3c2e22')); b.rect(0, 61, 64, 3, hx('#3c2e22')); return b; },
  door() { return makeDoor(0); }, doorB() { return makeDoor(1); }, doorY() { return makeDoor(2); }, doorR() { return makeDoor(3); },
  frame() { const b = new Bmp(64, 64), r = rngFor('fm'); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) b.d[y * 64 + x] = shadeC(hx('#7d5634'), 0.85 + 0.15 * Math.sin(y * 0.6) + r() * 0.05); b.rect(0, 0, 3, 64, hx('#4a3018')); b.rect(61, 0, 3, 64, hx('#4a3018')); return b; },
  exit() { return makeExit(false); }, sexit() { return makeExit(true); },
  chuteWall() { const b = WALLGEN.concrete(); b.rect(16, 16, 32, 32, hx('#6a6a70')); b.rect(19, 19, 26, 26, hx('#1a1a20')); return b; },
};
function makeDoor(lock) {
  const b = new Bmp(64, 64), r = rngFor('door' + lock), w = hx('#9a6a3e');
  b.fill(shadeC(w, 0.55)); b.rect(4, 0, 56, 64, w);
  for (const [x0, y0, pw, ph] of [[9, 5, 20, 22], [35, 5, 20, 22], [9, 33, 20, 26], [35, 33, 20, 26]]) { b.rect(x0, y0, pw, ph, shadeC(w, 0.8)); b.rect(x0 + 2, y0 + 2, pw - 4, ph - 4, shadeC(w, 1.08)); }
  b.circ(52, 32, 2.5, hx('#d9c27a')); b.px(51, 31, hx('#fff3c0'));
  if (lock) {
    const bc = hx(KEY_COLORS[lock]); b.rect(4, 29, 56, 4, bc);
    b.ell(32, 16, 8, 8, bc); b.rect(24, 16, 16, 7, bc); b.rect(21, 22, 22, 3, shadeC(bc, 0.7)); b.circ(32, 26, 2, hx('#2a2a2a')); b.ell(29, 12, 2, 3, shadeC(bc, 1.6)); b.rect(31, 6, 2, 3, hx('#4a4a4a'));
    for (const y of [4, 58]) for (let x = 6; x < 58; x += 6) b.rect(x, y, 3, 2, bc);
  }
  return b.noise(r, 0.07);
}
function makeExit(secret) {
  const b = WALLGEN.wood();
  b.rect(18, 28, 28, 34, hx('#e8e4d8')); b.rect(21, 31, 22, 28, hx('#2e2a26')); b.rect(21, 31, 22, 4, hx('#4a4540')); b.rect(29, 54, 6, 2, hx('#bdb8aa')); b.rect(16, 60, 32, 4, hx('#cfcabc'));
  const sc = secret ? hx('#2ad46a') : hx('#e8261e');
  b.rect(13, 5, 38, 15, hx('#140e0c')); b.rect(14, 6, 36, 13, glow(shadeC(sc, 0.3)));
  drawText(b, secret ? 23 : 21, 9, secret ? '???' : 'EXIT', glow(sc));
  return b;
}

// ---------- flats: floors and ceilings (64x64), and the night sky ----------
const FLATGEN = {
  hardwood() { const b = new Bmp(64, 64), r = rngFor('hw'); for (let y = 0; y < 64; y++) { const board = y >> 3; for (let x = 0; x < 64; x++) { const seam = ((x + board * 23) % 32) === 0; let c = shadeC(hx('#8a5a32'), 0.85 + (board * 13 % 7) / 30 + 0.06 * Math.sin(x * 0.3 + board) + r() * 0.05); if (y % 8 === 0 || seam) c = hx('#4a2c16'); b.d[y * 64 + x] = c; } } return b; },
  carpet() { const b = new Bmp(64, 64), r = rngFor('cp'); b.fill(hx('#a8977a')); return b.noise(r, 0.25); },
  rug() { const b = new Bmp(64, 64), r = rngFor('rg'); b.fill(hx('#8a2626')); b.rect(4, 4, 56, 56, hx('#c9a24a')); b.rect(7, 7, 50, 50, hx('#7a1e1e')); for (let i = 0; i < 6; i++) b.ell(32, 32, 22 - i * 3.5, 22 - i * 3.5, i % 2 ? hx('#7a1e1e') : hx('#2a3a6a')); b.circ(32, 32, 3, hx('#c9a24a')); return b.noise(r, 0.12); },
  checker() { const b = new Bmp(64, 64), r = rngFor('ck'); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) b.d[y * 64 + x] = (((x >> 4) + (y >> 4)) & 1) ? hx('#1e1e22') : hx('#e6e4dc'); return b.noise(r, 0.06); },
  lino() { const b = new Bmp(64, 64), r = rngFor('ln'); b.fill(hx('#a7b4a0')); for (let i = 0; i < 160; i++) b.px(r.int(0, 63), r.int(0, 63), r() < 0.5 ? hx('#8a9784') : hx('#c9d4c2')); b.rect(0, 0, 64, 1, hx('#7d8a76')); b.rect(0, 0, 1, 64, hx('#7d8a76')); return b; },
  concreteF() { const b = new Bmp(64, 64), r = rngFor('cf'); b.fill(hx('#6e6b64')); b.noise(r, 0.2); b.rect(0, 0, 64, 1, hx('#4e4b45')); b.rect(0, 0, 1, 64, hx('#4e4b45')); if (true) { b.ell(40, 22, 7, 4, hx('#5c5a54')); } return b; },
  grass() { const b = new Bmp(64, 64), r = rngFor('gr'); b.fill(hx('#2f5a24')); for (let i = 0; i < 500; i++) b.px(r.int(0, 63), r.int(0, 63), r.pick([hx('#3c7030'), hx('#24481c'), hx('#4a8a38'), hx('#2a5020')])); return b; },
  patio() { const b = new Bmp(64, 64), r = rngFor('pt'); b.fill(hx('#3a4a2a')); for (const [x, y, w, h] of [[1, 1, 30, 30], [33, 1, 30, 14], [33, 17, 30, 14], [1, 33, 14, 30], [17, 33, 46, 30]]) { const c = shadeC(hx('#9a9284'), 0.85 + r() * 0.25); b.rect(x, y, w, h, c); } return b.noise(r, 0.12); },
  bathF() { const b = new Bmp(64, 64), r = rngFor('bf'); b.fill(hx('#9fb3b5')); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) b.rect(x * 4, y * 4, 3, 3, ((x * 7 + y * 3) % 5 === 0) ? hx('#3d7f86') : hx('#e8eeee')); return b.noise(r, 0.05); },
  planks() { const b = new Bmp(64, 64), r = rngFor('pk'); for (let x = 0; x < 64; x++) { const pl = x >> 4; for (let y = 0; y < 64; y++) { let c = shadeC(hx('#8f7048'), 0.82 + (pl * 17 % 5) / 20 + r() * 0.08); if (x % 16 === 0) c = hx('#3c2c18'); b.d[y * 64 + x] = c; } } b.circ(8, 20, 1, hx('#2a2a2a')); b.circ(40, 50, 1, hx('#2a2a2a')); return b; },
  bedF() { const b = new Bmp(64, 64), r = rngFor('bF'); b.fill(hx('#c9b7d6')); for (let i = 0; i < 300; i++) b.px(r.int(0, 63), r.int(0, 63), r() < 0.5 ? hx('#e0d2ea') : hx('#a796b5')); return b; },
  water() { const b = new Bmp(64, 64), q = TAU / 64; for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const t = Math.sin((x + y) * q * 2) + Math.sin((x * 2 - y * 3) * q); b.d[y * 64 + x] = mixC(hx('#2a4a6a'), hx('#7aa6c8'), (t + 2) / 4 * 0.8); } return b; },
  sauce() { const b = new Bmp(64, 64), q = TAU / 64; for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const t = Math.sin(x * q * 2 + Math.sin(y * q) * 2) + Math.sin(y * q * 2); b.d[y * 64 + x] = glow(mixC(hx('#8a1206'), hx('#ff7a1a'), (t + 2) / 4)); } return b; },
  sludge() { const b = new Bmp(64, 64), r = rngFor('sl'); const q = TAU / 64; for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const t = Math.sin((x * 2 + y) * q) + Math.sin((y * 3 - x) * q); b.d[y * 64 + x] = glow(mixC(hx('#2f4a12'), hx('#9ac83a'), (t + 2) / 4 * 0.9)); } for (let i = 0; i < 12; i++) { const x = r.int(4, 60), y = r.int(4, 60); b.circ(x, y, 2, glow(hx('#c8ee5a'))); b.px(x - 1, y - 1, glow(hx('#f0ffb0'))); } return b; },
  chute() { const b = new Bmp(64, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const dx = x - 31.5, dy = y - 31.5, a = Math.atan2(dy, dx), d = Math.sqrt(dx * dx + dy * dy); const t = Math.sin(a * 3 + d * 0.35); b.d[y * 64 + x] = glow(mixC(hx('#2a0a4a'), hx('#c87aff'), (t + 1) / 2 * Math.max(0, 1 - d / 40))); } return b; },
  plaster() { const b = new Bmp(64, 64), r = rngFor('ps'); b.fill(hx('#c9c5ba')); return b.noise(r, 0.08); },
  beams() { const b = FLATGEN.plaster(); for (let x = 0; x < 64; x += 32) { b.rect(x, 0, 10, 64, hx('#5c3a20')); b.rect(x, 0, 2, 64, hx('#7a5230')); } return b; },
  joists() { const b = new Bmp(64, 64), r = rngFor('jo'); b.fill(hx('#2a2420')); for (let x = 0; x < 64; x += 16) { b.rect(x, 0, 6, 64, hx('#9a7a4e')); b.rect(x, 0, 1, 64, hx('#c9a26a')); } return b.noise(r, 0.12); },
  acoustic() { const b = new Bmp(64, 64), r = rngFor('ac'); b.fill(hx('#d6d3ca')); for (let i = 0; i < 120; i++) b.px(r.int(0, 63), r.int(0, 63), hx('#a9a59a')); b.rect(0, 0, 64, 1, hx('#8a877e')); b.rect(0, 0, 1, 64, hx('#8a877e')); b.rect(0, 31, 64, 1, hx('#8a877e')); b.rect(31, 0, 1, 64, hx('#8a877e')); return b; },
  rafters() { const b = new Bmp(64, 64), r = rngFor('ra'); b.fill(hx('#d28a98')); b.noise(r, 0.3); for (let y = 0; y < 64; y += 21) b.rect(0, y, 64, 7, hx('#8a6a40')); return b; },
  sky() { return new Bmp(64, 64).fill(hx('#000000')); },
};
function makeSky() {
  const W = 256, H = 100, b = new Bmp(W, H), r = rngFor('sky');
  for (let y = 0; y < H; y++) { const c = mixC(hx('#05081a'), hx('#3d2453'), Math.pow(y / H, 1.6)); for (let x = 0; x < W; x++) b.d[y * W + x] = glow(c); }
  for (let i = 0; i < 170; i++) b.px(r.int(0, W - 1), r.int(0, 62), glow(r() < 0.25 ? hx('#ffe9b0') : hx('#d8e0ff')));
  b.circ(190, 22, 9, glow(hx('#efe9cf'))); b.circ(187, 19, 2, glow(hx('#d6cfb2'))); b.circ(193, 25, 1.6, glow(hx('#d6cfb2'))); b.circ(186, 26, 1.2, glow(hx('#d6cfb2')));
  for (let x = 0; x < W; x++) {
    const a = x / W * TAU;
    const h = 70 - 12 * Math.max(0, Math.sin(a * 2 + 0.6)) - 9 * Math.abs(Math.sin(a * 5 + 1.3)) - 4 * Math.sin(a * 13 + 2) - 2 * Math.sin(a * 29);
    for (let y = Math.round(h); y < H; y++) { const t = (y - h) / (H - h); let c = mixC(hx('#1a2140'), hx('#090b18'), Math.min(1, t * 1.4)); if (y < h + 2 && h < 60) c = hx('#b8c0d8'); b.px(x, y, glow(c)); }
  }
  for (let i = 0; i < 34; i++) b.px(r.int(0, W - 1), r.int(88, 98), glow(r() < 0.7 ? hx('#ffd27a') : hx('#ffffff')));
  return b;
}

// ---------- sprite helpers ----------
function layer(w, h, fn, outline) { const b = new Bmp(w, h); fn(b); if (outline) b.outline(outline); return b; }

// flies: housefly (Zombieman), horsefly (Shotgun guy), bluebottle (Lost Soul)
function sprFly(kind, frame, atk) {
  const big = kind === 'horsefly', W = big ? 30 : 24, H = big ? 24 : 20, cx = W / 2;
  const body = kind === 'bluebottle' ? hx('#1f5fc4') : big ? hx('#5a4630') : hx('#2e2e33');
  const stripe = kind === 'bluebottle' ? hx('#8fd0ff') : big ? hx('#d0aa50') : hx('#6d6d75');
  const eye = kind === 'bluebottle' ? hx('#ff3a2a') : big ? hx('#3fae6a') : hx('#b8261e');
  const b = new Bmp(W, H), wing = hx('#cfdcee'), wy = frame ? H * 0.44 : H * 0.26;
  b.dith(cx - W * 0.27, wy, W * 0.25, H * 0.2, wing, 0); b.dith(cx + W * 0.27, wy, W * 0.25, H * 0.2, wing, 1);
  const bd = layer(W, H, L => {
    for (const s of [-1, 1]) { L.line(cx + s * 3, H * 0.7, cx + s * 8, H * 0.95, hx('#141414')); L.line(cx + s * 2, H * 0.75, cx + s * 4, H * 0.99, hx('#141414')); }
    L.ell(cx, H * 0.68, W * 0.2, H * 0.27, body);
    for (let i = 0; i < 3; i++) L.rect(cx - W * 0.16, H * 0.6 + i * (big ? 4 : 3), W * 0.32, 1, stripe);
    L.ell(cx, H * 0.45, W * 0.19, H * 0.18, shadeC(body, 1.2));
    L.ell(cx, H * 0.3, W * 0.15, H * 0.15, body);
    L.ell(cx - W * 0.15, H * 0.27, W * 0.135, H * 0.18, eye); L.ell(cx + W * 0.15, H * 0.27, W * 0.135, H * 0.18, eye);
    for (let y = 0; y < H * 0.45; y += 2) for (let x = 0; x < W; x += 2) if (L.get(x, y) === eye) L.px(x, y, shadeC(eye, 0.75));
    L.px(cx - W * 0.19, H * 0.19, C.white); L.px(cx + W * 0.11, H * 0.19, C.white);
    if (atk) { L.rect(cx - 1, H * 0.42, 2, 4, hx('#141414')); L.ell(cx, H * 0.6, 2.2, 2.2, glow(hx('#9fe04a'))); }
  }, hx('#08080a'));
  b.blit(bd, 0, 0);
  if (kind === 'bluebottle') { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; b.px(cx + Math.cos(a) * W * 0.46, H * 0.5 + Math.sin(a) * H * 0.46, glow(hx('#9fe8ff'))); } }
  return b;
}
function sprMouse(frame, atk) {
  const W = 28, H = 34, cx = 14, fur = hx('#8b7b6b'), furD = hx('#5f5246'), belly = hx('#cdbba5'), pink = C.pink;
  return layer(W, H, b => {
    b.line(19, 30, 24, 28, pink, 2); b.line(24, 28, 26, 22, pink, 2); b.line(26, 22, 24, 18, pink, 1.5);
    const fo = frame ? 1 : -1;
    b.rect(cx - 7 + fo, 26, 4, 6, furD); b.rect(cx + 3 - fo, 26, 4, 6, furD);
    b.ell(cx - 5 + fo, 32, 3.5, 1.8, pink); b.ell(cx + 5 - fo, 32, 3.5, 1.8, pink);
    b.ell(cx, 22, 8.5, 9.5, fur); b.ell(cx, 23.5, 5.2, 6.5, belly);
    if (atk) {
      b.line(cx - 6, 17, cx - 10, 9, fur, 3);
      b.poly([[cx - 14, 10], [cx - 5, 5], [cx - 5, 11]], hx('#f2c43a')); b.px(cx - 9, 8, hx('#c89a22')); b.px(cx - 7, 9, hx('#c89a22'));
      b.ell(cx - 10, 4, 3.2, 3.4, glow(hx('#ff7a1a'))); b.ell(cx - 9.5, 2.5, 1.8, 2.2, glow(hx('#ffe14a')));
      b.line(cx + 6, 18, cx + 9, 23, fur, 3);
    } else { b.line(cx - 6, 18, cx - 9, 24, fur, 3); b.line(cx + 6, 18, cx + 9, 24, fur, 3); b.ell(cx - 9, 24.5, 1.6, 1.4, pink); b.ell(cx + 9, 24.5, 1.6, 1.4, pink); }
    b.circ(5, 5.5, 5, fur); b.circ(23, 5.5, 5, fur); b.circ(5, 5.5, 3, pink); b.circ(23, 5.5, 3, pink);
    b.ell(cx, 11, 7.5, 6.5, fur); b.ell(cx, 13.5, 4, 3.2, shadeC(fur, 1.2));
    b.circ(cx - 3, 10, 1.4, hx('#140c0c')); b.circ(cx + 3, 10, 1.4, hx('#140c0c')); b.px(cx - 3, 9.5, glow(hx('#ff3020'))); b.px(cx + 3, 9.5, glow(hx('#ff3020')));
    b.circ(cx, 14, 1.2, pink);
    const wh = hx('#e8e0d0'); b.line(cx - 2, 14.5, cx - 8, 13, wh); b.line(cx - 2, 15, cx - 8, 16.5, wh); b.line(cx + 2, 14.5, cx + 8, 13, wh); b.line(cx + 2, 15, cx + 8, 16.5, wh);
    b.rect(cx - 1, 16, 2, 2, hx('#fffbe8'));
  }, hx('#1c1410'));
}
function sprPinkie(frame, atk) {
  const W = 40, H = 38, cx = 20, skin = hx('#e3909c'), skinD = hx('#b8636f'), skinL = hx('#f5b8c0');
  return layer(W, H, b => {
    b.line(31, 32, 37, 28, skinD, 2.5); b.line(37, 28, 38, 21, skinD, 2);
    const fo = frame ? 1.5 : -1.5;
    b.rect(cx - 11 + fo, 28, 6, 7, skinD); b.rect(cx + 5 - fo, 28, 6, 7, skinD);
    b.ell(cx - 8 + fo, 35, 5, 2.5, skinD); b.ell(cx + 8 - fo, 35, 5, 2.5, skinD);
    b.ell(cx, 24, 15, 11, skin); b.ell(cx, 26, 9, 7, skinL);
    b.ell(cx - 15, 23 + (frame ? 1 : 0), 4.5, 7, skin); b.ell(cx + 15, 23 - (frame ? 1 : 0), 4.5, 7, skin);
    b.ell(cx - 15, 29, 3.5, 2.5, skinD); b.ell(cx + 15, 29, 3.5, 2.5, skinD);
    b.circ(8, 6, 5.5, skin); b.circ(32, 6, 5.5, skin); b.circ(8, 6, 3.2, skinD); b.circ(32, 6, 3.2, skinD);
    b.ell(cx, 12, 10, 8.5, skin);
    b.line(cx - 7, 7, cx - 3, 9, hx('#5a2a30'), 1.5); b.line(cx + 7, 7, cx + 3, 9, hx('#5a2a30'), 1.5);
    b.circ(cx - 4, 10.5, 1.3, hx('#160808')); b.circ(cx + 4, 10.5, 1.3, hx('#160808'));
    b.circ(cx, 14, 1.6, hx('#c94a5a'));
    if (atk) { b.ell(cx, 19, 6.5, 5, hx('#5a1418')); b.rect(cx - 3, 14.5, 2.5, 5, hx('#fff7e0')); b.rect(cx + 0.5, 14.5, 2.5, 5, hx('#fff7e0')); b.ell(cx, 22, 3, 1.5, hx('#d9505e')); }
    else { b.line(cx - 5, 16, cx + 5, 16, hx('#7a3038')); b.rect(cx - 3, 16, 2.5, 4, hx('#fff7e0')); b.rect(cx + 0.5, 16, 2.5, 4, hx('#fff7e0')); }
  }, hx('#3a1418'));
}
function sprBloat(frame, atk) {
  const W = 48, H = 44, cx = 24, b = new Bmp(W, H), wing = hx('#cfd9e6'), wy = frame ? 12 : 7;
  b.dith(cx - 15, wy, 11, 6, wing, 0); b.dith(cx + 15, wy, 11, 6, wing, 1);
  const gut = hx('#a6b83a'), gutD = hx('#6e7d1e'), gutL = hx('#d6e46a');
  b.blit(layer(W, H, L => {
    L.ell(cx, 27, 19, 15, gut);
    for (let i = 0; i < 4; i++) L.ell(cx, 18 + i * 6, 18 - Math.abs(i - 1.5) * 2, 1, gutD);
    L.line(cx - 10, 22, cx - 4, 34, hx('#8a3a2a')); L.line(cx + 9, 21, cx + 13, 33, hx('#8a3a2a')); L.ell(cx - 8, 22, 5, 3, gutL);
    L.ell(cx, 11, 9, 7, hx('#2e2e24'));
    L.ell(cx - 5, 9, 4.6, 5, hx('#c0281e')); L.ell(cx + 5, 9, 4.6, 5, hx('#c0281e')); L.px(cx - 7, 7, C.white); L.px(cx + 3, 7, C.white);
    if (atk) { L.ell(cx, 30, 7.5, 6.5, hx('#3a0e0a')); L.ell(cx, 30.5, 4.2, 3.8, glow(hx('#c8f04a'))); for (let i = -5; i <= 5; i += 2.5) L.rect(cx + i, 24, 1.5, 2, hx('#f4f0d8')); }
    else { L.ell(cx, 30, 6.5, 2.6, hx('#3a0e0a')); for (let i = -4; i <= 4; i += 2.6) L.rect(cx + i, 28.4, 1.4, 1.6, hx('#f4f0d8')); }
    for (const s of [-1, 1]) { L.line(cx + s * 6, 40, cx + s * 9, 43, hx('#1a1a14')); L.line(cx + s * 2, 41, cx + s * 3, 44, hx('#1a1a14')); }
  }, hx('#1a1c08')), 0, 0);
  return b;
}
function sprWolf(frame, atk) {
  const W = 56, H = 40, cx = 28, fur = hx('#5e4c3b'), furD = hx('#3a2e24'), furL = hx('#8a735a'), legC = hx('#4a3b2e');
  const b = layer(W, H, L => {
    const lp = frame ? 1.5 : -1.5;
    for (const [kx, ky, fx, fy] of [[12, 8 + lp, 3, 30], [9, 15, 1, 37], [13, 22 - lp, 4, 39], [18, 27, 11, 39]]) {
      L.line(cx - 6, 24, kx, ky, legC, 3); L.line(kx, ky, fx, fy, legC, 2.5); L.line(cx + 6, 24, W - kx, ky, legC, 3); L.line(W - kx, ky, W - fx, fy, legC, 2.5);
    }
    L.ell(cx, 13, 12.5, 9.5, fur); L.ell(cx, 13, 4, 7.5, furD); L.ell(cx - 7, 12, 2, 4, furL); L.ell(cx + 7, 12, 2, 4, furL);
    L.ell(cx, 25, 10, 8, shadeC(fur, 1.1)); L.ell(cx, 24, 3, 6, furD);
    L.noise(rngFor('wolfhair'), 0.25);
    L.circ(cx - 3.5, 23, 2.7, hx('#0a0a0c')); L.circ(cx + 3.5, 23, 2.7, hx('#0a0a0c')); L.px(cx - 4.5, 21.5, C.white); L.px(cx + 2.5, 21.5, C.white);
    for (const ex of [-6, -2, 2, 6]) L.circ(cx + ex, 19, 1, hx('#0a0a0c'));
    const fo = atk ? 2 : 0;
    L.line(cx - 3, 28, cx - 4 - fo, 35, hx('#22180f'), 2.5); L.line(cx + 3, 28, cx + 4 + fo, 35, hx('#22180f'), 2.5);
    L.px(cx - 4 - fo, 36, glow(hx('#9cf05a'))); L.px(cx + 4 + fo, 36, glow(hx('#9cf05a')));
    if (atk) L.circ(cx, 34, 3.2, glow(hx('#8ce048')));
  }, hx('#1a120c'));
  return b;
}
function sprBigCheese(frame, atk) {
  const W = 72, H = 64, cx = 32, fur = hx('#8a8580'), furD = hx('#5a5550'), metal = hx('#9aa2ad'), metalD = hx('#5c636e'), cheese = hx('#f2c43a'), pink = C.pink;
  return layer(W, H, b => {
    const fo = frame ? 2 : -2;
    b.line(46, 56, 58, 52, pink, 3); b.line(58, 52, 62, 42, pink, 2.5);
    b.rect(cx - 13 + fo, 46, 9, 14, furD); b.ell(cx - 9 + fo, 61, 7, 3, pink);
    b.rect(cx + 4 - fo, 46, 9, 14, metalD); b.rect(cx + 6 - fo, 48, 5, 10, metal); b.ell(cx + 8 - fo, 61, 7, 3, metalD);
    b.ell(cx, 36, 19, 15, fur); b.ell(cx, 38, 11, 10, shadeC(fur, 1.25));
    b.poly([[cx - 11, 29], [cx + 11, 29], [cx, 46]], cheese); b.circ(cx - 4, 33, 1.7, hx('#c8981e')); b.circ(cx + 3, 35, 1.4, hx('#c8981e')); b.circ(cx, 40, 1.2, hx('#c8981e'));
    b.ell(cx - 19, 34, 6, 9, fur); b.ell(cx - 20, 43, 5, 4, pink);
    b.rect(cx + 14, 26, 24, 14, metal); b.rect(cx + 14, 26, 24, 3, shadeC(metal, 1.25)); b.rect(cx + 14, 37, 24, 3, metalD);
    b.rect(cx + 36, 23, 4, 20, metalD); b.circ(cx + 38, 33, 4, hx('#1a1a1e'));
    b.rect(cx + 18, 30, 4, 3, cheese); b.rect(cx + 24, 30, 4, 3, cheese);
    if (atk) { b.circ(cx + 38, 33, 5.5, glow(hx('#ffd23a'))); b.circ(cx + 38, 33, 3, glow(hx('#fff6c0'))); }
    b.circ(cx - 12, 7, 7, fur); b.circ(cx + 12, 7, 7, fur); b.circ(cx - 12, 7, 4, pink); b.circ(cx + 12, 7, 4, pink);
    b.ell(cx, 16, 12, 10, fur); b.ell(cx, 20, 6, 4.5, shadeC(fur, 1.2));
    b.circ(cx - 5, 14, 2.2, hx('#120a0a')); b.px(cx - 5, 13, glow(hx('#ff2a1a')));
    b.rect(cx + 1, 10, 9, 8, metalD); b.circ(cx + 5.5, 14, 2.6, glow(hx('#ff2a1a'))); b.px(cx + 5, 13, glow(hx('#fff0a0')));
    b.circ(cx, 21, 1.8, pink); b.rect(cx - 2, 24, 4, 3, hx('#fffbe8'));
    b.poly([[cx - 8, 7], [cx - 6, 0], [cx - 3, 4], [cx, -1], [cx + 3, 4], [cx + 6, 0], [cx + 8, 7]], hx('#e8b82a')); b.rect(cx - 8, 5, 16, 3, hx('#d8a822')); b.px(cx, 2, glow(hx('#3ad1ff')));
  }, hx('#1c1814'));
}
function sprLonglegs(frame, atk) {
  const W = 96, H = 60, cx = 48, body = hx('#1f1b22'), bodyL = hx('#3b3442'), leg = hx('#2e2834');
  return layer(W, H, b => {
    const lp = frame ? 2 : -2;
    for (const [kx, ky, fx, fy] of [[30, 4 + lp, 6, 58], [25, 11, 1, 50], [32, 16 - lp, 12, 59], [37, 21, 23, 59]]) {
      b.line(cx - 8, 30, kx, ky, leg, 2.5); b.line(kx, ky, fx, fy, leg, 2); b.line(cx + 8, 30, W - kx, ky, leg, 2.5); b.line(W - kx, ky, W - fx, fy, leg, 2);
    }
    b.ell(cx, 24, 17, 13, body); b.ell(cx - 6, 19, 5, 4, bodyL);
    b.poly([[cx - 4, 18], [cx + 4, 18], [cx, 24]], glow(hx('#e8202a'))); b.poly([[cx, 24], [cx - 4, 30], [cx + 4, 30]], glow(hx('#e8202a')));
    b.poly([[cx, 10], [cx - 11, 3], [cx - 11, 16]], hx('#ff6fb5')); b.poly([[cx, 10], [cx + 11, 3], [cx + 11, 16]], hx('#ff6fb5')); b.circ(cx, 10, 3, hx('#ff9fd0'));
    b.ell(cx, 38, 9, 7, bodyL);
    for (const [ex, ey] of [[-5, 36], [-2, 35], [2, 35], [5, 36], [-3, 39], [3, 39]]) b.circ(cx + ex, ey, 1.3, glow(hx('#ff3030')));
    b.rect(cx - 7, 44, 14, 7, hx('#7d848f')); b.rect(cx - 7, 44, 14, 2, hx('#a8b0bb'));
    for (const gx of [-5, -1, 3]) b.rect(cx + gx, 50, 3, 5, hx('#4c525c'));
    if (atk) b.circ(cx, 57, 4, glow(hx('#f4f4ff')));
  }, hx('#0c0a0e'));
}
// corpses: what is left on the floor
const GIB_COLORS = {
  fly: ['#4a7a1e', '#9fbf3a', '#d4f070'], blue: ['#3a8a3a', '#7fe07a', '#c6f0a6'], goo: ['#a6b83a', '#6e7d1e', '#e0f070'],
  mouse: ['#3f7d1c', '#8fd43a', '#c9f06a'], spider: ['#2f6a1a', '#7fbf3a', '#b6e85a'], mousebig: ['#3f7d1c', '#8fd43a', '#d8ff7a'], spiderbig: ['#2a5c18', '#7fbf3a', '#c9f06a'],
};
// a glowing heart, the shape of every love beam
function sprHeart(w, c1, c2) {
  const b = new Bmp(w, w), a = hx(c1), i2 = hx(c2);
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const u = ((x + 0.5) / w * 2 - 1) * 1.25, v = (1 - (y + 0.5) / w * 2) * 1.25 + 0.15, q = u * u + v * v - 1; if (q * q * q - u * u * v * v * v <= 0) { const q2 = (u + 0.25) * (u + 0.25) + (v - 0.3) * (v - 0.3); b.px(x, y, glow(q2 < 0.12 ? i2 : a)); } }
  return b;
}
// a freed creature: the same little animal, pale and smiling, with wings and a halo
function sprAngel(src) {
  const f = Math.min(1, 26 / Math.max(src.w, src.h)), body = src.scale(f).map(c => glow(mixC(c, 0xFFFFFFFF, 0.62)));
  const w = body.w + 18, h = body.h + 8, b = new Bmp(w, h), wing = glow(hx('#ffffff')), wsh = glow(hx('#cfe6ff')), gold = glow(hx('#ffd84a'));
  for (const sx of [-1, 1]) { const cx = w / 2 + sx * (body.w / 2 + 3), cy = 8 + body.h * 0.35; b.ell(cx, cy, 6, 4.5, wing); b.ell(cx + sx * 2, cy - 3, 4.5, 3.5, wing); b.ell(cx, cy + 2.5, 4, 2, wsh); }
  b.blit(body, 9, 8);
  b.ell(w / 2, 3, 6, 2.2, gold); b.ell(w / 2, 3, 3.6, 0.9, 0);
  const ey = 8 + Math.round(body.h * 0.62), ex = Math.round(w / 2); b.px(ex - 2, ey, glow(hx('#3a2a2a'))); b.px(ex + 2, ey, glow(hx('#3a2a2a'))); b.px(ex - 1, ey + 1, glow(hx('#3a2a2a'))); b.px(ex, ey + 1, glow(hx('#3a2a2a'))); b.px(ex + 1, ey + 1, glow(hx('#3a2a2a')));
  return b;
}
function sprSplat(kind, w, h, tidy) {
  const b = new Bmp(w, h), r = rngFor('splat' + kind + w);
  const col = tidy ? ['#6a655c', '#8a857a', '#4a463f'] : GIB_COLORS[kind];
  for (let i = 0; i < 20; i++) b.ell(w / 2 + r.range(-w * 0.36, w * 0.36), h * 0.62 + r.range(-h * 0.25, h * 0.2), r.range(w * 0.06, w * 0.17), r.range(h * 0.15, h * 0.35), hx(col[i % 3 === 0 ? 1 : 0]));
  for (let i = 0; i < 6; i++) b.rect(r.int(1, w - 3), r.int(1, h - 2), 2, 1, hx(col[2]));
  return b.outline(shadeC(hx(col[0]), 0.45));
}

// ---------- projectiles and effects ----------
function sprBall(w, c1, c2, glowIt = true) { const b = new Bmp(w, w), g = glowIt ? glow : (c => c); b.circ(w / 2, w / 2, w / 2 - 0.5, g(c1)); b.circ(w / 2, w / 2, w / 2 - 2.5, g(c2)); b.px(w / 2 - 1.5, w / 2 - 1.5, g(C.white)); return b; }
function sprFuzzBall(w, c1, c2, seed) { const b = new Bmp(w, w), r = rngFor('fz' + seed); for (let i = 0; i < w * 5; i++) { const a = r() * TAU, d = r() * w / 2; b.line(w / 2, w / 2, w / 2 + Math.cos(a) * d, w / 2 + Math.sin(a) * d, glow(r() < 0.5 ? c1 : c2)); } b.circ(w / 2, w / 2, w / 5, glow(hx('#f0fff0'))); return b; }
function sprBoom(f, w, cols) { const b = new Bmp(w, w), r = rngFor('boom' + f + w); const rad = w / 2 * (0.5 + f * 0.25); for (let i = 0; i < 14; i++) b.circ(w / 2 + r.range(-rad / 2, rad / 2), w / 2 + r.range(-rad / 2, rad / 2), r.range(rad * 0.3, rad * 0.6), glow(hx(cols[(i + f) % cols.length]))); if (f === 2) for (let i = 0; i < b.d.length; i++) if (b.d[i] && r() < 0.45) b.d[i] = 0; return b; }
function sprPuff(f, c) { const b = new Bmp(10, 10), r = rngFor('puff' + f + c); for (let i = 0; i < 9 - f * 2; i++) b.circ(5 + r.range(-2, 2) * (1 + f * 0.5), 5 + r.range(-2, 2) * (1 + f * 0.5), r.range(1, 2.4), shadeC(hx(c), 1 - f * 0.15)); return b; }

// ---------- items ----------
const ITEMGEN = {
  i_treat() { return layer(16, 12, b => { b.ell(8, 6, 6, 3.5, hx('#a0642e')); b.poly([[1, 2], [4, 6], [1, 10]], hx('#a0642e')); b.circ(12, 5, 1, hx('#2a1a0a')); b.line(5, 5, 9, 5, hx('#7a4a1e')); b.ell(7, 4.5, 3, 1, hx('#c88a4a')); }, hx('#3a2210')); },
  i_wetfood() { return layer(16, 14, b => { b.rect(2, 2, 12, 11, hx('#bfc4cc')); b.rect(2, 4, 12, 7, hx('#2a6ad0')); b.ell(8, 7.5, 4, 2, hx('#f0a04a')); b.poly([[11, 7.5], [13, 5.5], [13, 9.5]], hx('#f0a04a')); b.rect(2, 2, 12, 1, hx('#e8ecf2')); }, hx('#2a2e36')); },
  i_crumb() { return layer(8, 8, b => { b.circ(4, 5, 2.4, hx('#b07a3a')); b.px(3, 4, hx('#d8a060')); b.px(6, 1, glow(hx('#fff6c0'))); b.px(1, 2, glow(hx('#fff6c0'))); }); },
  i_sock() { return layer(12, 16, b => { b.rect(3, 0, 6, 10, hx('#e8e4dc')); for (let y = 1; y < 10; y += 3) b.rect(3, y, 6, 1, hx('#d23a3a')); b.ell(6, 12, 5, 3.5, hx('#e8e4dc')); b.rect(3, 0, 6, 2, hx('#2a6ad0')); }, hx('#3a3a40')); },
  i_box() { return layer(22, 18, b => { b.poly([[2, 6], [11, 2], [20, 6], [11, 10]], hx('#d8ac70')); b.rect(2, 6, 9, 10, hx('#b8864a')); b.rect(11, 6, 9, 10, hx('#a07440')); b.poly([[2, 6], [11, 10], [11, 16], [2, 12]], hx('#b8864a')); b.poly([[11, 10], [20, 6], [20, 12], [11, 16]], hx('#9a6e3a')); b.line(6, 4, 15, 8, hx('#e8d4a0')); b.px(14, 11, hx('#3aa84a')); b.px(15, 12, hx('#3aa84a')); }, hx('#3a2410')); },
  i_basket() { return layer(24, 16, b => { b.rect(1, 3, 22, 12, hx('#2a6ad0')); b.rect(1, 3, 22, 2, hx('#5a92f0')); for (let x = 3; x < 22; x += 4) for (let y = 6; y < 14; y += 3) b.rect(x, y, 2, 2, hx('#173e80')); b.rect(5, 0, 4, 4, hx('#e8e4dc')); b.rect(14, 1, 5, 3, hx('#e87b8b')); }, hx('#0c1e44')); },
  i_sunbeam() { const b = new Bmp(22, 22); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.line(11, 11, 11 + Math.cos(a) * 10, 11 + Math.sin(a) * 10, glow(hx('#ffe28a'))); } b.circ(11, 11, 6.5, glow(hx('#ffd23a'))); b.circ(11, 11, 4, glow(hx('#fff6c8'))); return b; },
  i_catnip() { return layer(18, 18, b => { b.ell(9, 13, 6, 4.5, hx('#c0392b')); b.rect(6, 8, 6, 3, hx('#c0392b')); for (const [x, y, a] of [[9, 4, 0], [5, 6, -0.6], [13, 6, 0.6], [7, 2, -0.3], [11, 2, 0.3]]) b.ell(x, y, 2.2, 3.4, hx(a ? '#3caa3c' : '#4fc84a')); b.px(3, 2, glow(hx('#f0fff0'))); b.px(15, 3, glow(hx('#f0fff0'))); b.px(9, 13, hx('#ffffff')); }, hx('#14300f')); },
  i_nine() { const b = new Bmp(20, 20); b.circ(10, 10, 9.5, glow(hx('#c89a1a'))); b.circ(10, 10, 8, glow(hx('#ffd23a'))); drawText(b, 8, 7, '9', glow(hx('#7a4a00'))); b.px(6, 5, glow(C.white)); return b; },
  i_stripes() { const b = new Bmp(20, 20); b.circ(10, 10, 9, hx('#4a4a52')); for (let y = 3; y < 18; y += 4) b.rect(2, y, 16, 2, hx('#1e1e24')); for (let i = 0; i < b.d.length; i++) if (b.d[i] && (i % 3 === 0)) b.d[i] = 0; return b; },
  i_booties() { return layer(22, 14, b => { for (const [x, y] of [[1, 1], [11, 1], [3, 7], [13, 7]]) { b.rect(x, y, 4, 5, hx('#f2c81e')); b.rect(x, y + 4, 7, 2, hx('#d8a80e')); } }, hx('#5a4200')); },
  i_plan() { return layer(20, 14, b => { b.rect(2, 2, 16, 10, hx('#2a5aa8')); b.rect(1, 1, 2, 12, hx('#a8c4f0')); b.rect(17, 1, 2, 12, hx('#a8c4f0')); b.rect(5, 4, 5, 3, hx('#e8f0ff')); b.rect(11, 4, 4, 5, hx('#e8f0ff')); b.rect(5, 8, 5, 2, hx('#e8f0ff')); }, hx('#0c1e44')); },
  i_eyes() { const b = new Bmp(22, 12); b.rect(2, 4, 18, 4, hx('#2a2a30')); b.ell(6, 6, 4.5, 4, hx('#3a3a42')); b.ell(16, 6, 4.5, 4, hx('#3a3a42')); b.ell(6, 6, 3, 2.5, glow(hx('#9ae83a'))); b.ell(16, 6, 3, 2.5, glow(hx('#9ae83a'))); b.rect(5.5, 4.5, 1, 3, hx('#0a0a0a')); b.rect(15.5, 4.5, 1, 3, hx('#0a0a0a')); return b.outline(hx('#0a0a0c')); },
  i_pouch() { return layer(18, 18, b => { b.ell(9, 11, 7.5, 6.5, hx('#8a5a32')); b.rect(4, 3, 10, 4, hx('#6e4426')); b.circ(9, 12, 2, hx('#e8c8a0')); for (const [x, y] of [[6, 8.5], [8, 7.5], [10, 7.5], [12, 8.5]]) b.circ(x, y, 1, hx('#e8c8a0')); }, hx('#2a180a')); },
  k_1() { return makeBell(1); }, k_2() { return makeBell(2); }, k_3() { return makeBell(3); },
  a_hair() { const b = new Bmp(12, 10), r = rngFor('hair'); for (let i = 0; i < 40; i++) { const a = r() * TAU, d = r() * 5; b.line(6, 6, 6 + Math.cos(a) * d, 6 + Math.sin(a) * d * 0.7, r() < 0.5 ? hx('#8a8580') : hx('#5a5550')); } return b.outline(hx('#2a2826')); },
  a_hairbox() { return layer(20, 14, b => { b.rect(1, 3, 18, 10, hx('#c09060')); b.rect(1, 3, 18, 2, hx('#d8b080')); const r = rngFor('hb'); for (let i = 0; i < 5; i++) b.circ(4 + i * 3, 3, 2, r() < 0.5 ? hx('#8a8580') : hx('#6a6560')); }, hx('#3a2410')); },
  a_kibble() { const b = new Bmp(14, 10), r = rngFor('kb'); for (let i = 0; i < 14; i++) b.ell(r.range(3, 11), r.range(4, 8), 1.6, 1.2, r() < 0.5 ? hx('#9a5a24') : hx('#c07a34')); return b.outline(hx('#3a1e08')); },
  a_kibblebag() { return layer(18, 20, b => { b.rect(2, 4, 14, 15, hx('#c0392b')); b.poly([[2, 4], [9, 1], [16, 4]], hx('#a02a20')); b.ell(9, 12, 4, 2.4, hx('#f0d04a')); b.poly([[12.5, 12], [15, 10], [15, 14]], hx('#f0d04a')); }, hx('#3a0c08')); },
  a_tuna() { return layer(10, 8, b => { b.rect(1, 1, 8, 6, hx('#c4c8d0')); b.rect(1, 3, 8, 2, hx('#2a6ad0')); b.rect(1, 1, 8, 1, hx('#eef0f4')); }, hx('#2a2e36')); },
  a_tunacrate() { return layer(22, 14, b => { b.rect(1, 4, 20, 9, hx('#8a6a3a')); for (let i = 0; i < 4; i++) { b.rect(2 + i * 5, 1, 4, 4, hx('#c4c8d0')); b.rect(2 + i * 5, 2, 4, 1, hx('#2a6ad0')); } b.rect(1, 8, 20, 1, hx('#5a4220')); }, hx('#2a1a08')); },
  a_batt() { return layer(8, 14, b => { b.rect(1, 2, 6, 11, hx('#2a2a30')); b.rect(1, 2, 6, 4, hx('#e8a21e')); b.rect(3, 0, 2, 2, hx('#c8c8cc')); }, hx('#0a0a0c')); },
  a_battpack() { return layer(20, 16, b => { b.rect(1, 3, 18, 12, hx('#3a3a44')); for (let i = 0; i < 4; i++) b.rect(3 + i * 4, 5, 3, 8, hx('#e8a21e')); b.rect(7, 0, 6, 3, hx('#5a5a66')); b.px(10, 9, glow(hx('#8af04a'))); }, hx('#0a0a0c')); },
};
function makeBell(k) { const c = hx(KEY_COLORS[k]); return layer(12, 14, b => { b.rect(5, 0, 2, 2, hx('#4a4a4a')); b.ell(6, 6, 4.5, 4.5, c); b.rect(1.5, 6, 9, 4, c); b.rect(0, 9, 12, 2, shadeC(c, 0.7)); b.circ(6, 12, 1.5, hx('#2a2a2a')); b.ell(4, 4, 1.2, 2, glow(shadeC(c, 1.7))); }, hx('#101010')); }

// ---------- props ----------
const PROPGEN = {
  pr_vase() { return layer(14, 24, b => { b.ell(7, 15, 6, 8, hx('#3f6fb0')); b.rect(4, 2, 6, 6, hx('#3f6fb0')); b.rect(3, 1, 8, 2, hx('#2a4f8e')); for (let y = 11; y < 21; y += 4) b.rect(2, y, 10, 1, hx('#e8e4d8')); b.ell(5, 13, 1.2, 3, hx('#8fb0e0')); b.ell(4, 0.5, 1, 1.5, hx('#e86a8a')); b.ell(9, 0, 1, 1.5, hx('#f0d04a')); }, hx('#14203a')); },
  pr_mug() { return layer(12, 10, b => { b.rect(1, 1, 8, 8, hx('#eeeae0')); b.ell(10, 5, 2, 2.5, hx('#eeeae0')); b.ell(10, 5, 0.8, 1.3, 0); b.circ(5, 5, 1.6, hx('#d23a3a')); b.rect(1, 1, 8, 1, hx('#5a3a20')); }, hx('#3a3630')); },
  pr_plant() { return layer(20, 30, b => { b.poly([[4, 18], [16, 18], [14, 29], [6, 29]], hx('#b5643a')); b.rect(3, 17, 14, 3, hx('#c97a4a')); const r = rngFor('pl'); for (let i = 0; i < 11; i++) { const a = -Math.PI / 2 + r.range(-1.2, 1.2), L = r.range(8, 15); b.line(10, 17, 10 + Math.cos(a) * L, 17 + Math.sin(a) * L, i % 2 ? hx('#3c8a3a') : hx('#2a6a2a'), 2.5); } }, hx('#122a10')); },
  pr_lamp() { const b = layer(16, 46, b => { b.rect(7, 12, 2, 30, hx('#5a4a3a')); b.ell(8, 44, 6, 2, hx('#3a2e22')); b.poly([[2, 13], [5, 2], [11, 2], [14, 13]], hx('#e8d8a8')); }, hx('#2a2018')); for (let y = 4; y < 13; y++) for (let x = 4; x < 12; x++) if (b.get(x, y) === hx('#e8d8a8')) b.px(x, y, glow(hx('#fff0c0'))); return b; },
  pr_soda() { return layer(14, 30, b => { b.rect(5, 0, 4, 3, hx('#e8e8ea')); b.rect(4, 3, 6, 4, hx('#2e8b3e')); b.ell(7, 18, 6, 11, hx('#2e8b3e')); b.rect(1, 14, 12, 7, hx('#d23a2a')); drawTiny(b, 2, 15, 'FIZZ', hx('#ffffff')); b.ell(4, 12, 1, 4, hx('#7ad08a')); b.rect(2, 27, 10, 2, hx('#1e6a2e')); }, hx('#0c2a12')); },
};
function brokenProp(id) { const src = PROPS[id], b = new Bmp(16, 6), r = rngFor('broke' + id); for (let i = 0; i < 9; i++) b.rect(r.int(0, 14), r.int(2, 5), r.int(1, 3), 1, hx(r.pick(src.shards))); return b; }

// ---------- weapon pickups (side view) and rail icons ----------
const WPGEN = {
  w_clippers() { return layer(26, 12, b => { b.ell(10, 6, 9, 4, hx('#3a6fd8')); b.rect(18, 3, 7, 6, hx('#c8ccd4')); for (let y = 3; y < 9; y += 2) b.px(25, y, hx('#5a5e66')); b.rect(2, 5, 3, 2, hx('#1a1a1a')); b.ell(8, 4, 4, 1, hx('#7aa6ff')); }, hx('#0c1a3a')); },
  w_blaster() { return layer(22, 14, b => { b.rect(2, 2, 16, 6, hx('#e8892b')); b.rect(14, 3, 7, 3, hx('#8a8a92')); b.rect(4, 7, 5, 6, hx('#4a4a52')); b.rect(10, 8, 2, 2, hx('#4a4a52')); b.rect(3, 2, 10, 1, hx('#ffb060')); }, hx('#2a1400')); },
  w_shotgun() { return layer(32, 12, b => { b.rect(0, 5, 12, 5, hx('#7a4a24')); b.rect(10, 3, 21, 2, hx('#7d828c')); b.rect(10, 5, 21, 2, hx('#5a5f68')); b.rect(16, 7, 8, 3, hx('#8a5a2a')); b.rect(12, 1, 6, 2, hx('#c07a34')); }, hx('#101010')); },
  w_gatling() { return layer(32, 14, b => { b.rect(4, 4, 12, 8, hx('#4a4e56')); b.circ(6, 8, 4, hx('#8a8580')); for (let i = 0; i < 3; i++) b.rect(16, 3 + i * 3, 15, 2, hx('#9aa2ad')); b.rect(16, 2, 3, 10, hx('#5c636e')); }, hx('#0c0c0e')); },
  w_tuna() { return layer(34, 14, b => { b.rect(2, 3, 30, 8, hx('#2a5aa8')); b.rect(2, 3, 30, 2, hx('#5a8ae0')); b.circ(31, 7, 4, hx('#c4c8d0')); b.rect(8, 10, 5, 4, hx('#3a3a44')); b.rect(14, 1, 6, 2, hx('#3a3a44')); }, hx('#0c1a3a')); },
  w_laser() { return layer(32, 10, b => { b.rect(2, 3, 26, 4, hx('#26262c')); for (let x = 6; x < 26; x += 6) b.rect(x, 3, 2, 4, hx('#c8ccd4')); b.rect(28, 2, 3, 6, glow(hx('#ff2a1a'))); b.px(31, 5, glow(hx('#ffd0c0'))); }, hx('#000000')); },
  w_bfg() { const b = layer(36, 22, b => { b.rect(4, 5, 26, 14, hx('#2f8a3a')); b.rect(4, 5, 26, 3, hx('#5ac86a')); const r = rngFor('bfgp'); for (let i = 0; i < 16; i++) b.line(r.int(5, 28), 5, r.int(4, 30), r.int(0, 4), hx('#7ae87a')); b.circ(31, 12, 5, hx('#1a4a20')); b.rect(10, 18, 6, 4, hx('#2a2a30')); }, hx('#06200a')); b.circ(31, 12, 3, glow(hx('#b8ff9a'))); return b; },
  w_claws() { return layer(22, 16, b => { b.ell(11, 10, 8, 5.5, C.fur); for (let i = 0; i < 4; i++) { b.circ(5 + i * 4, 6, 2.6, C.fur); b.line(5 + i * 4, 4, 5.5 + i * 4, 0, C.claw, 1.2); } b.ell(11, 11, 4, 2.5, C.pink); }, C.furK); },
};

// ---------- view models: Fig's paws and weapons (drawn at the bottom of the screen) ----------
function paw(b, cx, cy, s, claws, flip) {
  const fur = C.fur, furD = C.furD;
  b.ell(cx, cy + 18 * s, 10 * s, 18 * s, fur);
  for (let i = 0; i < 4; i++) b.line(cx - 8 * s, cy + (10 + i * 7) * s, cx + 8 * s, cy + (12 + i * 7) * s, furD, 2 * s);
  b.ell(cx, cy, 11 * s, 8.5 * s, fur);
  for (let i = 0; i < 4; i++) b.circ(cx + (-7.5 + i * 5) * s, cy - 6 * s, 3.4 * s, fur);
  for (let i = 0; i < 3; i++) b.line(cx + (-5 + i * 5) * s, cy - 8 * s, cx + (-5 + i * 5) * s, cy - 4 * s, furD, 1);
  if (claws) for (let i = 0; i < 4; i++) { const x = cx + (-7.5 + i * 5) * s; b.line(x, cy - 9 * s, x + (flip ? -1.5 : 1.5) * s, cy - 15 * s, C.claw, 1.6 * s); }
}
function vmCanvas() { return new Bmp(160, 84); }
const VMGEN = {
  claws(f) { const b = vmCanvas();
    if (f === 0) { paw(b, 30, 62, 1.55, false, false); paw(b, 130, 62, 1.55, false, true); }
    else if (f === 1) { paw(b, 26, 70, 1.45, false, false); paw(b, 98, 34, 1.6, true, true); for (let i = 0; i < 3; i++) b.line(58 + i * 6, 10 + i * 4, 112 + i * 6, 46 + i * 4, hx('#e8e4d8'), 1); }
    else { paw(b, 134, 70, 1.45, false, true); paw(b, 62, 34, 1.6, true, false); for (let i = 0; i < 3; i++) b.line(102 - i * 6, 10 + i * 4, 48 - i * 6, 46 + i * 4, hx('#e8e4d8'), 1); }
    return b.outline(C.furK); },
  clippers(f) { const b = vmCanvas(), j = f ? 1 : 0; paw(b, 104, 66, 1, false, true);
    b.poly([[70 + j, 74], [90 + j, 74], [86 + j, 26], [74 + j, 26]], hx('#3a6fd8')); b.rect(73 + j, 18, 14, 10, hx('#c8ccd4')); for (let x = 74; x < 87; x += 2) b.rect(x + j, 14, 1, 4, hx('#8a8e96')); b.line(75 + j, 30, 77 + j, 66, hx('#7aa6ff'), 2); b.rect(78 + j, 50, 4, 4, glow(hx('#5aff5a')));
    paw(b, 60, 76, 1.25, false, false); if (f) { b.line(60, 18, 66, 22, hx('#ffffff')); b.line(100, 18, 94, 22, hx('#ffffff')); } return b.outline(hx('#0a0c18')); },
  blaster(f) { const b = vmCanvas(); b.poly([[64, 84], [96, 84], [92, 40], [68, 40]], hx('#c86a1a')); b.poly([[66, 46], [94, 46], [92, 34], [68, 34]], hx('#e8892b')); b.rect(73, 22, 14, 14, hx('#7d828c')); b.rect(73, 22, 14, 3, hx('#a8aeb8')); b.circ(80, 23, 4, hx('#1a1a1e')); b.rect(70, 50, 20, 3, hx('#ffb060'));
    paw(b, 102, 74, 1.25, false, true); if (f) { const r = rngFor('mz' + f); for (let i = 0; i < 26; i++) { const a = r() * TAU, d = r() * 11; b.line(80, 16, 80 + Math.cos(a) * d, 16 + Math.sin(a) * d * 0.8, glow(r() < 0.5 ? hx('#c8b8a0') : hx('#fff4d0'))); } } return b.outline(hx('#1a0c00')); },
  shotgun(f) { const b = vmCanvas(); b.poly([[58, 84], [102, 84], [88, 30], [72, 30]], hx('#7a4a24')); b.rect(70, 14, 9, 30, hx('#7d828c')); b.rect(81, 14, 9, 30, hx('#5a5f68')); b.circ(74.5, 15, 3.4, hx('#141418')); b.circ(85.5, 15, 3.4, hx('#141418')); b.rect(66, 44, 28, 10, hx('#8a5a2a')); for (let i = 0; i < 4; i++) b.circ(70 + i * 6, 41, 2.2, hx('#c07a34'));
    paw(b, 46, 74, 1.25, false, false); paw(b, 114, 74, 1.25, false, true); if (f) { b.circ(80, 8, 10, glow(hx('#ffd060'))); b.circ(80, 8, 6, glow(hx('#fff6d0'))); for (let i = 0; i < 6; i++) b.circ(70 + i * 4, 2 + (i % 2) * 3, 1.5, glow(hx('#c07a34'))); } return b.outline(hx('#100804')); },
  gatling(f) { const b = vmCanvas(); b.poly([[60, 84], [100, 84], [94, 42], [66, 42]], hx('#4a4e56')); b.circ(80, 34, 13, hx('#5c636e')); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + (f ? 0.5 : 0); b.circ(80 + Math.cos(a) * 8, 34 + Math.sin(a) * 8, 3, hx('#9aa2ad')); b.circ(80 + Math.cos(a) * 8, 34 + Math.sin(a) * 8, 1.4, hx('#141418')); } b.circ(80, 34, 3, hx('#2a2e36')); b.ell(52, 64, 12, 14, hx('#8a8580')); b.ell(52, 64, 8, 9, hx('#6a6560'));
    paw(b, 112, 74, 1.25, false, true); if (f) { b.circ(80, 18, 9, glow(hx('#ffd060'))); b.circ(80, 18, 5, glow(hx('#fff6d0'))); } return b.outline(hx('#0c0c0e')); },
  tuna(f) { const b = vmCanvas(); b.poly([[54, 84], [106, 84], [96, 30], [64, 30]], hx('#2a5aa8')); b.poly([[60, 50], [100, 50], [97, 38], [63, 38]], hx('#5a8ae0')); b.circ(80, 30, 15, hx('#1e3e78')); b.circ(80, 30, 11, f ? glow(hx('#ffb040')) : hx('#c4c8d0')); if (!f) { b.rect(70, 27, 20, 6, hx('#2a6ad0')); b.ell(80, 30, 5, 2, hx('#f0a04a')); } b.rect(76, 10, 8, 6, hx('#3a3a44'));
    paw(b, 42, 76, 1.25, false, false); paw(b, 118, 76, 1.25, false, true); if (f) { b.circ(80, 22, 13, glow(hx('#ff9a2a'))); b.circ(80, 22, 7, glow(hx('#fff0a0'))); } return b.outline(hx('#081424')); },
  laser(f) { const b = vmCanvas(); b.poly([[86, 84], [104, 84], [86, 26], [78, 26]], hx('#26262c')); for (let y = 36; y < 80; y += 10) b.line(80 + (y - 26) * 0.12, y, 94 + (y - 26) * 0.2, y, hx('#c8ccd4'), 2); b.rect(77, 18, 9, 9, f ? glow(hx('#ff3a2a')) : hx('#a01a10')); b.circ(81.5, 18, 3, glow(hx('#ff6a5a')));
    paw(b, 108, 74, 1.25, false, true); if (f) { b.circ(81.5, 14, 8, glow(hx('#ff2a1a'))); b.circ(81.5, 14, 4, glow(hx('#ffe0d8'))); } return b.outline(hx('#000000')); },
  bfg(f) { const b = vmCanvas(); b.poly([[36, 84], [124, 84], [110, 26], [50, 26]], hx('#2f8a3a')); b.poly([[46, 46], [114, 46], [110, 32], [50, 32]], hx('#5ac86a')); const r = rngFor('bfgvm'); for (let i = 0; i < 40; i++) { const x = r.int(44, 116); b.line(x, 32, x + r.int(-4, 4), 32 - r.int(3, 9), hx(r() < 0.5 ? '#7ae87a' : '#4ab04a'), 2); }
    b.circ(80, 52, 15, hx('#14401c')); b.circ(80, 52, f ? 12 : 8, glow(f ? hx('#d8ffc0') : hx('#7aff6a'))); for (let i = 0; i < 4; i++) b.ell(54 + i * 17, 70, 5, 3, hx('#1e5a28'));
    paw(b, 30, 80, 1.25, false, false); paw(b, 130, 80, 1.25, false, true); if (f) for (let i = 0; i < 10; i++) { const a = r() * TAU; b.line(80, 52, 80 + Math.cos(a) * 26, 52 + Math.sin(a) * 18, glow(hx('#b8ff9a'))); } return b.outline(hx('#041a08')); },
};

// ---------- Fig's face for the status bar (Doom's mugshot) ----------
function figFace(tier, expr, gore) {
  const b = new Bmp(24, 28), F = C.fur, D = C.furD, Lc = C.furL, K = hx('#262624');
  b.poly([[1, 12], [4, 0], [10, 7]], F); b.poly([[14, 7], [20, 0], [23, 12]], F);
  b.poly([[3, 9], [4.5, 3], [8, 7]], C.pink); b.poly([[16, 7], [19.5, 3], [21, 9]], C.pink);
  if (tier >= 2) { b.px(20, 1, 0); b.px(19, 2, 0); }
  b.ell(12, 15.5, 10.5, 10, F); b.ell(12, 21, 6.5, 4.5, Lc);
  // tabby M and cheek stripes
  b.line(8, 10, 9, 6, D); b.line(9, 6, 12, 9, D); b.line(12, 9, 15, 6, D); b.line(15, 6, 16, 10, D); b.line(12, 5, 12, 8, D);
  b.line(1, 14, 5, 15, D); b.line(1, 17, 5, 17, D); b.line(19, 15, 23, 14, D); b.line(19, 17, 23, 17, D);
  const ey = 14, lx = 8, rx = 16;
  let eyeC = C.eye; if (expr === 'god') eyeC = glow(hx('#ffd23a')); if (expr === 'rage') eyeC = glow(hx('#ff3a2a'));
  const look = expr === 'left' ? -1 : expr === 'right' ? 1 : 0;
  if (expr === 'dead') { for (const x of [lx, rx]) { b.line(x - 2, ey - 2, x + 2, ey + 2, K); b.line(x - 2, ey + 2, x + 2, ey - 2, K); } }
  else if (expr === 'ouch') { b.line(lx - 2, ey - 2, lx + 2, ey, K, 1.4); b.line(lx - 2, ey + 2, lx + 2, ey, K, 1.4); b.line(rx + 2, ey - 2, rx - 2, ey, K, 1.4); b.line(rx + 2, ey + 2, rx - 2, ey, K, 1.4); }
  else {
    const big = expr === 'grin' || expr === 'rage' || expr === 'god';
    b.ell(lx, ey, big ? 3 : 2.7, big ? 2.6 : 2.2, eyeC); b.ell(rx, ey, big ? 3 : 2.7, big ? 2.6 : 2.2, eyeC);
    if (tier >= 4) b.rect(rx - 3, ey - 3, 6, 3, F);
    if (expr === 'rage' || expr === 'god') { b.circ(lx + look, ey, 1.6, K); b.circ(rx + look, ey, 1.6, K); b.line(lx - 3, ey - 4, lx + 2, ey - 2.5, K); b.line(rx + 3, ey - 4, rx - 2, ey - 2.5, K); }
    else { b.rect(lx - 0.5 + look, ey - 2, 1, 4, K); b.rect(rx - 0.5 + look, ey - 2, 1, 4, K); }
    b.px(lx - 1 + look, ey - 1, C.white); b.px(rx - 1 + look, ey - 1, C.white);
  }
  b.poly([[10.5, 18], [13.5, 18], [12, 19.6]], C.pink);
  if (expr === 'ouch' || expr === 'rage') { b.ell(12, 22, 3.2, 2.4, hx('#5a1418')); b.poly([[9.5, 20.5], [10.8, 20.5], [10.2, 23]], C.white); b.poly([[13.2, 20.5], [14.5, 20.5], [13.8, 23]], C.white); }
  else if (expr === 'grin' || expr === 'god') { b.line(8, 20.5, 16, 20.5, K); b.line(8, 20.5, 9, 22, K); b.line(16, 20.5, 15, 22, K); b.rect(9, 21, 6, 1, C.white); }
  else if (expr === 'dead') { b.line(10, 21, 14, 21, K); b.ell(13, 23, 1.6, 2.2, C.pink); }
  else { b.line(12, 19.6, 10.5, 21, K); b.line(12, 19.6, 13.5, 21, K); }
  const wh = hx('#f2f0e8'); b.line(6, 19, 0, 18, wh); b.line(6, 20.5, 0, 21.5, wh); b.line(18, 19, 24, 18, wh); b.line(18, 20.5, 24, 21.5, wh);
  b.rect(6, 25, 12, 2, hx('#2a8a3a')); b.rect(6, 25, 12, 1, hx('#4ab85a')); b.circ(12, 27, 1.5, hx('#e8b82a'));
  const blood = gore ? hx('#c0281e') : hx('#7a6a6a');
  if (tier >= 1) { b.line(17, 9, 20, 12, blood); }
  if (tier >= 2) { b.line(4, 11, 6, 14, blood); }
  if (tier >= 3) { b.rect(13, 4, 7, 3, hx('#e8c8a0')); b.px(15, 5, hx('#c8a080')); b.px(17, 5, hx('#c8a080')); if (gore) { b.line(19, 12, 19, 16, blood); b.px(18, 17, blood); } }
  if (tier >= 4 && gore) { b.line(5, 14, 5, 19, blood); b.px(6, 20, blood); b.line(14, 23, 15, 26, blood); }
  return b.outline(hx('#121210'));
}

// ---------- Maple, the Welsh Terrier of Doom (red eyes, collar tag, harness minigun) ----------
// Drawn MAPLE_RES times sharper than the other sprites, after the cover art: a wiry tan coat with a black saddle, a
// square head with a shaggy beard and folded ears, glowing red eyes, a red collar with her gold MAPLE tag, and the
// minigun on her harness. Shapes are laid out in the old 1x units (so her size in the house is unchanged: see `res`,
// used in 07_frame.js), then the coat is given hair at full detail.
const MAPLE_RES = 3;
const MAPLE_EYE = glow(hx('#ff2a1a')), GUN = hx('#7d848f'), GUND = hx('#4a4f58'), GUNL = hx('#b8c0cc'), BRASS = hx('#d8a93a');
const M_TAN = C.tan, M_TANL = C.tanL, M_TAND = C.tanD, M_SAD = C.saddle, M_BEARD = hx('#e2b878'), M_COLLAR = hx('#8a1a12'), M_INK = hx('#1a120c');
const MAPLE_FUR = new Set([M_TAN, M_TANL, M_TAND, M_SAD, M_BEARD].map(c => c >>> 0));

// A painter that takes the old 1x coordinates and draws them MAPLE_RES times sharper.
function mapleCanvas(w, h) {
  const R = MAPLE_RES, b = new Bmp(w * R, h * R);
  const p = {
    b, R,
    rect(x, y, ww, hh, c) { b.rect(x * R, y * R, ww * R, hh * R, c); return p; },
    ell(x, y, rx, ry, c) { b.ell(x * R, y * R, rx * R, ry * R, c); return p; },
    circ(x, y, r, c) { b.ell(x * R, y * R, r * R, r * R, c); return p; },
    poly(pts, c) { b.poly(pts.map(q => [q[0] * R, q[1] * R]), c); return p; },
    line(x0, y0, x1, y1, c, t = 1) { b.line(x0 * R, y0 * R, x1 * R, y1 * R, c, t * R); return p; },
  };
  return p;
}

// The wiry coat on the fur already drawn: tufts poking out past the edge (mostly downward), short strokes of darker and
// lighter hair running at angle `ang`, and light from above.
function wiryCoat(b, rng, ang) {
  const W = b.w, H = b.h, d = b.d, fur = new Uint8Array(W * H);
  for (let i = 0; i < d.length; i++) if (MAPLE_FUR.has(d[i] >>> 0)) fur[i] = 1;
  const tufts = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x; if (!fur[i]) continue;
    for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) {
      if (d[i + dy * W + dx]) continue;
      if (rng() < (dy === 1 ? 0.5 : dy === 0 ? 0.25 : 0.15)) tufts.push([x, y, dx, dy, 1 + Math.floor(rng() * 3), d[i]]);
    }
  }
  for (const [x, y, dx, dy, n, c] of tufts) {
    for (let k = 1; k <= n; k++) {
      const xx = x + dx * k + (k > 1 && rng() < 0.4 ? (rng() < 0.5 ? -1 : 1) : 0), yy = y + dy * k;
      if (xx < 0 || yy < 0 || xx >= W || yy >= H) break;
      const j = yy * W + xx; if (d[j]) break;
      d[j] = c; fur[j] = 1;
    }
  }
  const n = Math.round(W * H * 0.4), ca = Math.cos(ang), sa = Math.sin(ang);
  for (let s = 0; s < n; s++) {
    const x0 = Math.floor(rng() * W), y0 = Math.floor(rng() * H); if (!fur[y0 * W + x0]) continue;
    const f = rng() < 0.6 ? 0.68 + rng() * 0.12 : 1.16 + rng() * 0.14, len = 2 + Math.floor(rng() * 4), wob = (rng() - 0.5) * 0.7;
    for (let k = 0; k < len; k++) {
      const x = Math.round(x0 + (ca - wob * sa) * k), y = Math.round(y0 + (sa + wob * ca) * k);
      if (x < 0 || y < 0 || x >= W || y >= H) break;
      const j = y * W + x; if (!fur[j]) break;
      d[j] = shadeC(d[j], f);
    }
  }
  for (let y = 0; y < H; y++) {
    const f = 1.16 - 0.34 * y / H;
    for (let x = 0; x < W; x++) { const j = y * W + x; if (fur[j]) d[j] = shadeC(d[j], f + (rng() - 0.5) * 0.06); }
  }
}

// Her gold tag on the red collar, with MAPLE stamped on it (readable on the big ones, a glint on the small ones).
function mapleTag(P, x, y, r) {
  P.ell(x, y, r * 1.35, r, BRASS); P.ell(x - r * 0.3, y - r * 0.35, r * 0.5, r * 0.3, hx('#fff0b0'));
  P.ell(x, y + r * 0.15, r * 0.9, r * 0.35, hx('#8a6416'));
}

// The minigun's barrels: a cluster of three with bands, lit from above.
function mapleBarrels(P, x0, x1, y, h) {
  const step = h / 3;
  for (let i = 0; i < 3; i++) P.rect(x0, y + i * step, x1 - x0, step * 0.8, i === 1 ? GUND : GUNL);
  for (let x = x0 + 1.5; x < x1 - 1; x += 3.5) P.rect(x, y - 0.3, 0.8, h + 0.6, GUND);
  P.rect(x0 - 0.6, y - 0.4, 0.9, h + 0.8, hx('#2a2d33'));
}

function mapleSide(frame, bark, fire) {
  const W = 50, H = 36, P = mapleCanvas(W, H), b = P.b, oy = 6, lp = frame ? 2.5 : -2.5;
  // legs, with shaggy furnishings at the bottom (the coat pass adds them), and paws
  P.rect(13 + lp, 19 + oy, 3.6, 9.5, M_TAND); P.rect(17 - lp, 19 + oy, 3.6, 9.5, M_TAN); P.rect(32 - lp, 19 + oy, 3.6, 9.5, M_TAND); P.rect(36 + lp, 19 + oy, 3.6, 9.5, M_TAN);
  for (const [x, c] of [[13 + lp, M_TAND], [17 - lp, M_TAN], [32 - lp, M_TAND], [36 + lp, M_TAN]]) P.ell(x + 1.8, 28.6 + oy, 2.5, 1.3, c);
  // a deep chest and a tucked belly
  P.ell(26, 15 + oy, 14, 6.5, M_TAN); P.ell(15, 15.5 + oy, 6.2, 7.2, M_TAN);
  // the black saddle over her back, and her tail up and proud, black on top
  P.ell(28.5, 11.5 + oy, 12.5, 4.6, M_SAD); P.rect(17, 9 + oy, 23.5, 4, M_SAD); P.ell(38, 12 + oy, 3, 3.4, M_SAD);
  P.poly([[38, 12 + oy], [41.4, 11 + oy], [43.6, 3.4 + oy], [42.4, 2.6 + oy]], M_TAN); P.poly([[42.1, 5.4 + oy], [43.4, 4.6 + oy], [43.6, 3.4 + oy], [42.4, 2.6 + oy]], M_SAD);
  // neck, and a long square Welsh terrier head
  P.poly([[11, 3.5 + oy], [18.5, 6 + oy], [19.5, 13 + oy], [11, 14 + oy]], M_TAN);
  P.rect(5.5, 3.5 + oy, 11.5, 9.5, M_TAN); P.ell(11.5, 4.2 + oy, 6, 2.8, M_TAN);
  P.rect(1.4, 8 + oy, 9.5, 5.5, M_TANL);
  // the beard: a shaggy fringe under the muzzle
  P.poly([[1.4, 12.8 + oy], [10.5, 12.2 + oy], [9.5, 17.8 + oy], [7, 16.2 + oy], [5, 18.6 + oy], [3.2, 15.8 + oy], [1.6, 16.4 + oy]], M_BEARD);
  // the folded ear, and a bushy brow
  P.poly([[9.5, 2 + oy], [16.2, 3 + oy], [12.8, 8.8 + oy], [10, 6.2 + oy]], M_TAND); P.poly([[10, 2.2 + oy], [15.6, 3 + oy], [13, 5.2 + oy]], M_SAD);
  P.poly([[5.2, 5 + oy], [11.2, 4.2 + oy], [10.6, 6.3 + oy], [5.8, 6.7 + oy]], M_BEARD);
  wiryCoat(b, rngFor('maple' + frame + (bark ? 'b' : '') + (fire ? 'f' : '')), 0.5);
  // face: nose, a glowing red eye under the brow, and a snarl when she barks or fires
  P.ell(2.2, 8.7 + oy, 1.9, 1.6, C.nose); P.circ(1.8, 8.2 + oy, 0.5, hx('#5a5048'));
  P.circ(8.3, 7.4 + oy, 1.3, MAPLE_EYE); P.circ(8.6, 7.1 + oy, 0.45, glow(hx('#ffd0b0')));
  if (bark || fire) {
    P.poly([[1.6, 12.4 + oy], [9.8, 12 + oy], [8, 16.2 + oy], [3.2, 16 + oy]], hx('#3a1010'));
    for (const x of [2.4, 7.6]) P.poly([[x, 12.2 + oy], [x + 1.2, 12.2 + oy], [x + 0.6, 14.4 + oy]], hx('#f4f0e0'));
    for (const x of [3.4, 6.6]) P.poly([[x, 16 + oy], [x + 1, 16 + oy], [x + 0.5, 14.4 + oy]], hx('#f4f0e0'));
    P.ell(5.6, 15.2 + oy, 1.8, 0.9, C.pink);
  } else P.line(2, 12.6 + oy, 9, 12.4 + oy, hx('#3a2418'), 0.5);
  // the red collar and her gold tag
  P.poly([[13.2, 9.6 + oy], [15, 9.8 + oy], [16.4, 15.4 + oy], [14.6, 15.4 + oy]], M_COLLAR); P.line(13.4, 9.8 + oy, 14.9, 15.2 + oy, hx('#c8382a'), 0.5);
  mapleTag(P, 15.6, 17 + oy, 1.4);
  // the minigun on her harness, barrels forward over her shoulder, and the brass ammunition belt
  P.line(18, 7, 20, 15, GUND, 1.5); P.line(30, 7, 29, 16, GUND, 1.5); P.line(18.4, 7, 20.2, 14, GUNL, 0.5);
  P.rect(14, 0.6, 20, 6.4, GUN); P.rect(14, 0.6, 20, 1.1, GUNL); P.rect(14, 6, 20, 1, GUND); P.rect(20, 1.8, 7, 3.4, GUND); P.rect(20.5, 2.2, 6, 1, hx('#5c626c'));
  mapleBarrels(P, 2, 14, 1.4, 4.4); P.rect(12, 0, 3, 7.2, GUND); P.rect(12.3, 0.3, 0.8, 6.6, GUNL);
  P.rect(31.5, 10.2, 5, 3.4, GUND); P.rect(31.5, 10.2, 5, 0.7, GUNL);
  for (let i = 0; i < 5; i++) { const x = 30.6 + i * 0.9, y = 6.6 + i * 0.75; P.rect(x, y, 1.2, 1, BRASS); P.rect(x, y, 1.2, 0.35, hx('#fff0b0')); }
  b.outline(M_INK).outline(M_INK);
  if (fire) { P.ell(2.5, 3.6, 3.4, 3.6, glow(hx('#ffd23a'))); P.ell(1.5, 3.6, 1.8, 1.9, glow(hx('#fff6c0'))); }
  b.res = MAPLE_RES;
  return b;
}

function mapleFront(frame, bark, fire) {
  const W = 34, H = 34, cx = 16, P = mapleCanvas(W, H), b = P.b, oy = 2, lp = frame ? 1 : 0;
  // legs and chest
  P.rect(cx - 7.2, 22 + oy + lp, 4.2, 9 - lp, M_TAN); P.rect(cx + 3, 22 + oy + (1 - lp), 4.2, 9 - (1 - lp), M_TAN);
  P.ell(cx - 5.1, 31 + oy, 2.6, 1.3, M_TAN); P.ell(cx + 5.1, 31 + oy, 2.6, 1.3, M_TAN);
  P.ell(cx - 8.4, 20 + oy, 2.6, 3.8, M_SAD); P.ell(cx + 8.4, 20 + oy, 2.6, 3.8, M_SAD); P.ell(cx, 21 + oy, 8.6, 7.2, M_TAN);
  // a square head, folded ears, bushy brows
  P.rect(cx - 7.2, 3 + oy, 14.4, 12, M_TAN); P.ell(cx, 3.6 + oy, 7, 2.4, M_TAN);
  P.poly([[cx - 6.2, 2.6 + oy], [cx - 12.6, 4.6 + oy], [cx - 8.4, 11.4 + oy]], M_TAND); P.poly([[cx + 6.2, 2.6 + oy], [cx + 12.6, 4.6 + oy], [cx + 8.4, 11.4 + oy]], M_TAND);
  P.poly([[cx - 6.4, 2.8 + oy], [cx - 11.4, 4.6 + oy], [cx - 8.2, 7.4 + oy]], M_SAD); P.poly([[cx + 6.4, 2.8 + oy], [cx + 11.4, 4.6 + oy], [cx + 8.2, 7.4 + oy]], M_SAD);
  P.poly([[cx - 6.6, 5 + oy], [cx - 1, 6.4 + oy], [cx - 1.6, 7.6 + oy], [cx - 6.8, 7 + oy]], M_BEARD); P.poly([[cx + 6.6, 5 + oy], [cx + 1, 6.4 + oy], [cx + 1.6, 7.6 + oy], [cx + 6.8, 7 + oy]], M_BEARD);
  // muzzle and the big shaggy beard
  P.rect(cx - 5, 10.5 + oy, 10, 5.5, M_TANL);
  P.poly([[cx - 6, 14 + oy], [cx + 6, 14 + oy], [cx + 5, 19.5 + oy], [cx + 2.5, 18 + oy], [cx, 20.5 + oy], [cx - 2.5, 18 + oy], [cx - 5, 19.5 + oy]], M_BEARD);
  wiryCoat(b, rngFor('maplef' + frame + (bark ? 'b' : '') + (fire ? 'f' : '')), Math.PI / 2);
  P.circ(cx - 3.6, 8.4 + oy, 1.45, MAPLE_EYE); P.circ(cx + 3.6, 8.4 + oy, 1.45, MAPLE_EYE);
  P.circ(cx - 3.3, 8.1 + oy, 0.45, glow(hx('#ffd0b0'))); P.circ(cx + 3.9, 8.1 + oy, 0.45, glow(hx('#ffd0b0')));
  P.ell(cx, 11.6 + oy, 2.5, 1.8, C.nose); P.circ(cx - 0.8, 11.1 + oy, 0.5, hx('#5a5048'));
  if (bark || fire) {
    P.ell(cx, 16.2 + oy, 3.8, 2.8, hx('#3a1010'));
    for (const x of [-3, 2.2]) P.poly([[cx + x, 14 + oy], [cx + x + 0.9, 14 + oy], [cx + x + 0.45, 16.2 + oy]], hx('#f4f0e0'));
    P.ell(cx, 17.8 + oy, 1.8, 1.1, C.pink);
  }
  P.rect(cx - 6.4, 21 + oy, 12.8, 2.2, M_COLLAR); P.rect(cx - 6.4, 21 + oy, 12.8, 0.6, hx('#c8382a'));
  mapleTag(P, cx, 24.8 + oy, 1.7);
  // the minigun over her shoulder, barrels toward you
  P.rect(cx + 8.6, 5.6, 7.6, 8.6, GUN); P.rect(cx + 8.6, 5.6, 7.6, 1.2, GUNL); P.rect(cx + 8.6, 13.2, 7.6, 1, GUND);
  P.circ(cx + 12.4, 10, 3.2, GUND); P.circ(cx + 12.4, 10, 2.4, hx('#3a3e46'));
  for (const [ox, oyy] of [[-1.1, -1], [1.1, -1], [0, 1.2]]) P.circ(cx + 12.4 + ox, 10 + oyy, 0.6, hx('#141418'));
  b.outline(M_INK).outline(M_INK);
  if (fire) { P.circ(28.6, 10, 4.8, glow(hx('#ffd23a'))); P.circ(28.6, 10, 2.4, glow(hx('#fff6c0'))); }
  b.res = MAPLE_RES;
  return b;
}

function mapleBack(frame) {
  const P = mapleCanvas(32, 32), b = P.b, lp = frame ? 1 : 0, oy = 2;
  P.rect(9, 21 + oy + lp, 4.2, 8 - lp, M_TAN); P.rect(19, 21 + oy + (1 - lp), 4.2, 8 - (1 - lp), M_TAN);
  P.ell(16, 18 + oy, 10.2, 7.2, M_TAN); P.ell(16, 15 + oy, 9.2, 6.2, M_SAD);
  P.line(16, 10 + oy, 16, 1 + oy, M_TAN, 3.4); P.line(16, 9 + oy, 16, 1.6 + oy, M_SAD, 1.4);
  P.rect(10, 6 + oy, 12, 6, M_TAN);
  P.poly([[10, 6 + oy], [5.6, 9 + oy], [10, 11.4 + oy]], M_TAND); P.poly([[22, 6 + oy], [26.4, 9 + oy], [22, 11.4 + oy]], M_TAND);
  wiryCoat(b, rngFor('mapleb' + frame), Math.PI / 2);
  P.rect(10.5, 11.4 + oy, 11, 1.6, M_COLLAR);
  P.rect(19, 9, 8.4, 6.4, GUN); P.rect(19, 9, 8.4, 1.1, GUNL); P.rect(21, 15, 4.4, 3, GUND);
  b.outline(M_INK).outline(M_INK);
  b.res = MAPLE_RES;
  return b;
}
// the FIG logo, a paw print in the I
function figLogo() {
  const U = 4, gw = 14, gh = 18, gap = 3, W = (gw * 3 + gap * 2 + 4) * U, H = (gh + 4) * U, b = new Bmp(W, H), r = rngFor('logo');
  const shapes = [
    [[0, 0, 14, 4], [0, 0, 5, 18], [0, 7, 11, 4]],
    [[0, 0, 14, 3], [3, 0, 8, 18], [0, 15, 14, 3]],
    [[0, 0, 14, 4], [0, 0, 5, 18], [0, 14, 14, 4], [9, 8, 5, 10], [7, 8, 7, 3]],
  ];
  const mask = new Uint8Array(W * H);
  shapes.forEach((rects, i) => { const ox = 2 + i * (gw + gap); for (const [x, y, w, h] of rects) for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) for (let py = 0; py < U; py++) for (let px = 0; px < U; px++) mask[((2 + yy) * U + py) * W + (ox + xx) * U + px] = 1; });
  const inM = (x, y) => x >= 0 && y >= 0 && x < W && y < H && mask[y * W + x];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (inM(x, y)) { const t = (y - 2 * U) / (gh * U); let c = t < 0.35 ? mixC(hx('#e6e6ee'), hx('#9a9aa8'), t / 0.35) : mixC(hx('#ffd25a'), hx('#e2501a'), (t - 0.35) / 0.65); c = shadeC(c, 0.85 + r() * 0.3); if (r() < 0.04) c = shadeC(c, 0.55); b.d[y * W + x] = c; }
    else { let near = 0; for (let k = 1; k <= 4 && !near; k++) if (inM(x - k, y) || inM(x + k, y) || inM(x, y - k) || inM(x, y + k)) near = k; if (near) b.d[y * W + x] = near <= 2 ? hx('#ff5a1a') : hx('#2a0604'); }
  }
  for (let y = 1; y < H; y++) for (let x = 1; x < W; x++) if (inM(x, y) && !inM(x - 1, y - 1)) b.d[y * W + x] = shadeC(b.d[y * W + x], 1.35);
  const ix = (2 + gw + gap) * U + 7 * U, iy = (2 + 9) * U;
  b.ell(ix, iy + 4, 9, 7, hx('#140806')); for (const [dx, dy] of [[-9, -6], [-3, -10], [3, -10], [9, -6]]) b.ell(ix + dx, iy + dy, 3.2, 3.8, hx('#140806'));
  return b;
}

// ---------- build everything ----------
const ART = { walls: [], flats: [], sky: null, spr: {}, vm: {}, face: [], maple: {}, broken: {}, gibs: GIB_COLORS };
function buildArt() {
  ART.walls = WALL_TEX.map(n => WALLGEN[n]());
  ART.flats = FLAT_TEX.map(n => FLATGEN[n]());
  ART.sky = makeSky();
  const S = ART.spr;
  const mk = (fn, ...a) => [fn(0, ...a), fn(1, ...a)];
  S.fly = { walk: [sprFly('fly', 0), sprFly('fly', 1)], atk: [sprFly('fly', 0, true)] };
  S.horsefly = { walk: [sprFly('horsefly', 0), sprFly('horsefly', 1)], atk: [sprFly('horsefly', 1, true)] };
  S.bluebottle = { walk: [sprFly('bluebottle', 0), sprFly('bluebottle', 1)], atk: [sprFly('bluebottle', 0, true)] };
  S.mouse = { walk: mk(sprMouse), atk: [sprMouse(0, true)] };
  S.pinkie = { walk: mk(sprPinkie), atk: [sprPinkie(0, true)] };
  S.bloatfly = { walk: mk(sprBloat), atk: [sprBloat(0, true)] };
  S.wolfspider = { walk: mk(sprWolf), atk: [sprWolf(0, true)] };
  S.bigcheese = { walk: mk(sprBigCheese), atk: [sprBigCheese(0, true)] };
  S.longlegs = { walk: mk(sprLonglegs), atk: [sprLonglegs(0, true)] };
  for (const k in S) { S[k].pain = S[k].walk[0].tint(hx('#ffffff'), 0.55); }
  const corpse = { fly: [16, 6], blue: [16, 6], goo: [30, 8], mouse: [24, 7], spider: [34, 8], mousebig: [52, 12], spiderbig: [60, 12] };
  ART.corpse = {}; ART.dust = {};
  for (const k in corpse) { ART.corpse[k] = sprSplat(k, corpse[k][0], corpse[k][1], false); ART.dust[k] = sprSplat(k, corpse[k][0], corpse[k][1], true); }
  S.p_spit = sprBall(8, hx('#4a8a1a'), hx('#b8f05a')); S.p_cheese = (() => { const b = new Bmp(12, 12); b.poly([[1, 9], [10, 3], [10, 10]], glow(hx('#f2c43a'))); b.circ(5, 4, 3, glow(hx('#ff7a1a'))); b.circ(5, 3, 1.5, glow(hx('#ffe14a'))); return b; })();
  S.p_goo = sprBall(14, hx('#7a9a1a'), hx('#e0f070')); S.p_venom = sprBall(14, hx('#2a8a2a'), hx('#9af05a'));
  S.p_crocket = (() => { const b = new Bmp(16, 12); b.poly([[1, 10], [12, 2], [12, 10]], glow(hx('#f2c43a'))); b.circ(13, 6, 3, glow(hx('#ff8a1e'))); b.circ(14, 6, 1.5, glow(hx('#fff0a0'))); return b; })();
  S.p_web = sprBall(8, hx('#c8c8d8'), hx('#ffffff')); S.p_laser = sprHeart(9, '#ff3f8a', '#ffd0e4');
  S.p_tuna = sprHeart(18, '#e8204a', '#ff9ab8');
  S.p_furball = sprHeart(34, '#ff5fb0', '#fff0f8');
  S.fx_love = [0, 1, 2].map(f => sprPuff(f, '#ff7ab8')); S.fx_heart = [sprHeart(9, '#ff3f8a', '#ffd0e4'), sprHeart(11, '#ff6fa8', '#ffe4f0'), sprHeart(13, '#ffa6c8', '#ffffff')];
  for (const k in MONS) { const key = MONS[k].spr; if (!S['angel_' + key]) S['angel_' + key] = [sprAngel(S[key].walk[0])]; }
  S.fx_puff = [0, 1, 2].map(f => sprPuff(f, '#a8a090')); S.fx_blood = [0, 1, 2].map(f => sprPuff(f, '#c0281e')); S.fx_goo = [0, 1, 2].map(f => sprPuff(f, '#9fd03a'));
  S.fx_boom = [0, 1, 2].map(f => sprBoom(f, 40, ['#ff9a2a', '#ffd23a', '#ff5a1a', '#fff0b0'])); S.fx_bfg = [0, 1, 2].map(f => sprBoom(f, 56, ['#4ae84a', '#b8ff9a', '#2ab82a', '#f0fff0']));
  S.fx_fizz = [0, 1, 2].map(f => sprBoom(f, 36, ['#8a5a2a', '#e8d8b0', '#ffffff', '#c07a34'])); S.fx_tele = [0, 1, 2].map(f => sprBoom(f, 30, ['#c87aff', '#ffffff', '#7a3ad8']));
  S.fx_laser = [0, 1, 2].map(f => sprPuff(f, '#ff5a4a')); S.fx_fire = [0, 1, 2].map(f => sprBoom(f, 22, ['#ff7a1a', '#ffd23a']));
  for (const k in ITEMGEN) S[k] = ITEMGEN[k]();
  for (const k in PROPGEN) S[k] = PROPGEN[k]();
  for (const k in PROPS) ART.broken[k] = brokenProp(k);
  for (const k in WPGEN) S[k] = WPGEN[k]();
  for (const k in VMGEN) { const n = k === 'claws' ? 3 : 2; ART.vm[k] = []; for (let f = 0; f < n; f++) ART.vm[k].push(VMGEN[k](f)); }
  ART.vm.clawsFuzz = ART.vm.claws;
  const exprs = ['idle', 'left', 'right', 'ouch', 'grin', 'rage', 'god', 'dead'];
  for (const gore of [0, 1]) { ART.face[gore] = []; for (let t = 0; t < 5; t++) { ART.face[gore][t] = {}; for (const e of exprs) ART.face[gore][t][e] = figFace(t, e, gore); } }
  ART.maple = { side: [mapleSide(0), mapleSide(1)], sideBark: mapleSide(0, true), sideFire: [mapleSide(0, false, true), mapleSide(1, false, true)], front: [mapleFront(0), mapleFront(1)], frontBark: mapleFront(0, true), frontFire: mapleFront(0, true, true), back: [mapleBack(0), mapleBack(1)] };
  ART.logo = figLogo();
  // ammo is love now: single hearts, and boxes with a heart on the lid
  { const S = ART.spr, mk = (c1, c2, n) => layer(n, n, b => b.blit(sprHeart(n, c1, c2), 0, 0)), box = (c1, c2, bc) => layer(18, 14, b => { b.rect(1, 3, 16, 10, hx(bc)); b.rect(1, 3, 16, 2, shadeC(hx(bc), 1.3)); b.blit(sprHeart(9, c1, c2), 4.5, 3.5); }, hx('#2a1a22'));
    S.a_hair = mk('#ff4f9a', '#ffd0e4', 9); S.a_hairbox = box('#ff4f9a', '#ffd0e4', '#7a3a5a');
    S.a_kibble = mk('#ff9a3a', '#ffe0b0', 10); S.a_kibblebag = box('#ff9a3a', '#ffe0b0', '#7a4a2a');
    S.a_tuna = mk('#e8204a', '#ff9ab8', 12); S.a_tunacrate = box('#e8204a', '#ff9ab8', '#6a2a2a');
    S.a_batt = mk('#5fd8ff', '#e8faff', 9); S.a_battpack = box('#5fd8ff', '#e8faff', '#2a4a6a'); }
  gloomify();
  // status bar stone
  const sb = new Bmp(64, 32), r = rngFor('sbar'); sb.fill(hx('#5a4e45')); sb.noise(r, 0.28); for (let i = 0; i < 6; i++) { let x = r.int(0, 63), y = 0; while (y < 32) { sb.px(x, y, hx('#3a322c')); x += r.int(-1, 1); y++; } } ART.sbar = sb;
  return ART;
}
