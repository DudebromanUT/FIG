// ===================== dungeon.js : the Gloom is turning the house to stone =====================
// Every house texture is redrawn at 128 x 128 (twice the detail of the originals) and partly taken over, block by
// block, by dungeon masonry: more stone near the floor, less near the ceiling, with moss, cracks and glowing veins.
const TS = 128, TMASK = TS - 1, TSHIFT = 7;
function dgNoise(rng, c, amt) { if ((c >>> 24) === GLOW) return c; return shadeC(c, 1 + (rng() - 0.5) * amt); }
// lay out one course of blocks that tiles sideways: returns the left edge of each block
function dgCourse(rng, minW, maxW) { const xs = [0]; let x = 0; while (true) { const w = minW + Math.floor(rng() * (maxW - minW + 1)); if (x + w > TS - minW) break; x += w; xs.push(x); } return xs; }
// masonry: rowH tall courses of random width blocks, bevelled, with mortar, chips, moss low down and a few cracks
function dgStone(seed, pal, rowH, minW, maxW, opt = {}) {
  const rng = makeRng(seed), b = new Bmp(TS, TS), rows = TS / rowH, blockOf = new Int16Array(TS * TS), info = [];
  const rnd01 = typeof rng === 'function' ? rng : () => rng.range(0, 1);
  const mortar = hx(pal.mortar);
  for (let r = 0; r < rows; r++) {
    const xs = dgCourse(rnd01, minW, maxW), sh = Math.floor(rnd01() * maxW);
    for (let k = 0; k < xs.length; k++) {
      const x0 = xs[k], x1 = k + 1 < xs.length ? xs[k + 1] : TS, id = info.length, tone = 0.78 + rnd01() * 0.36, base = hx(pal.stone[Math.floor(rnd01() * pal.stone.length)]);
      info.push({ r, x0, x1, tone });
      for (let y = r * rowH; y < (r + 1) * rowH; y++) for (let x = x0; x < x1; x++) {
        const px = (x + sh) & TMASK, ly = y - r * rowH, lx = x - x0, w = x1 - x0; let c;
        if (ly === 0 || lx === 0) c = shadeC(mortar, 0.85 + rnd01() * 0.3);
        else { let f = tone * (0.9 + rnd01() * 0.2); if (ly === 1 || lx === 1) f *= 1.22; else if (ly === rowH - 1 || lx === w - 1) f *= 0.68; else if (ly === 2 || lx === 2) f *= 1.08; if (rnd01() < 0.035) f *= 0.6; c = shadeC(base, f); }
        b.d[y * TS + px] = c; blockOf[y * TS + px] = id;
      }
    }
  }
  // grime gathers toward the floor, moss in the lowest courses
  const moss = [hx('#3f6a2a'), hx('#56803a'), hx('#2f5222')];
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const i = y * TS + x; if (opt.grime !== false && y > TS * 0.62) b.d[i] = shadeC(b.d[i], 1 - (y - TS * 0.62) / TS * 0.75); if (opt.moss !== false && y > TS * 0.7 && rnd01() < (y / TS - 0.7) * 1.3) b.d[i] = mixC(b.d[i], moss[(x * 7 + y * 3) % 3], 0.55 + rnd01() * 0.3); }
  // damp streaks
  for (let k = 0; k < 5; k++) { const x = Math.floor(rnd01() * TS), y0 = Math.floor(rnd01() * TS * 0.5), len = 20 + Math.floor(rnd01() * 50); for (let y = y0; y < Math.min(TS, y0 + len); y++) { const i = y * TS + x; b.d[i] = shadeC(b.d[i], 0.78); if (x + 1 < TS) b.d[i + 1] = shadeC(b.d[i + 1], 0.9); } }
  // cracks, some of them leaking Gloom light
  const crack = (glowing) => { let x = Math.floor(rnd01() * TS), y = Math.floor(rnd01() * TS * 0.7); const n = 14 + Math.floor(rnd01() * 26), gc = glow(hx('#6dff4a')), gd = glow(hx('#2f9a2a'));
    for (let k = 0; k < n && y < TS; k++) { const i = y * TS + (x & TMASK); b.d[i] = glowing ? (rnd01() < 0.6 ? gc : gd) : shadeC(b.d[i], 0.4); if (glowing && rnd01() < 0.5) { const j = y * TS + ((x + 1) & TMASK); b.d[j] = mixC(b.d[j], hx('#3fae2a'), 0.45); } x += Math.floor(rnd01() * 3) - 1; if (rnd01() < 0.75) y++; } };
  for (let k = 0; k < (opt.cracks === undefined ? 3 : opt.cracks); k++) crack(false);
  for (let k = 0; k < (opt.veins || 0); k++) crack(true);
  return { b, blockOf, info, rows };
}
const DG_PAL = {
  grey: { stone: ['#5d6068', '#666a70', '#54585f', '#6a6660'], mortar: '#1e2024' },
  cold: { stone: ['#4a5560', '#525e6a', '#445058'], mortar: '#171c22' },
  warm: { stone: ['#6a4a3c', '#7a5444', '#5e4034', '#70503a'], mortar: '#221814' },
  dark: { stone: ['#3a3c44', '#42444c', '#34363e'], mortar: '#101216' },
  floor: { stone: ['#55585c', '#5e6064', '#4c4f54', '#625c54'], mortar: '#17181b' },
};
// how much of each surface the stone has claimed (0 leaves it as the house made it)
const DG_WALL_AMT = { door: 0, doorB: 0, doorY: 0, doorR: 0, frame: 0.5, exit: 0, sexit: 0, chuteWall: 0.3, window: 0.5, stone: 1, brick: 1, concrete: 1, fence: 0.45, hedge: 0.25, shed: 0.4,
  cabinet: 0.4, bookshelf: 0.4, fridge: 0.35, washer: 0.35, boxes: 0.4, dresser: 0.4, tv: 0.3, furnace: 0.5, toolchest: 0.4, pillow: 0.4 };
const DG_WALL_PAL = { brick: 'warm', furnace: 'warm', concrete: 'cold', bathtile: 'cold', subway: 'cold', insulation: 'warm', wood: 'warm', panelDark: 'dark', fence: 'dark', siding: 'cold' };
function dgUpscale(src, rng) { const up = src.scale(TS / src.w); for (let i = 0; i < up.d.length; i++) up.d[i] = dgNoise(rng, up.d[i], 0.11); return up; }
function dgWall(src, name, idx) {
  const rng = makeRng(hashStr('dgw' + name)), rr = typeof rng === 'function' ? rng : () => rng.range(0, 1), up = dgUpscale(src, rr);
  const amt = DG_WALL_AMT[name] === undefined ? 0.8 : DG_WALL_AMT[name];
  if (amt <= 0) { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const i = y * TS + x; if (y > TS * 0.8 && (up.d[i] >>> 24) !== GLOW) up.d[i] = shadeC(up.d[i], 1 - (y - TS * 0.8) / TS * 1.2); } return up; }
  const st = dgStone(hashStr('dgs' + name), DG_PAL[DG_WALL_PAL[name] || 'grey'], 16, 20, 44, { veins: amt >= 0.8 ? (idx % 3 === 0 ? 2 : 1) : 0 });
  const take = st.info.map(bk => rr() < amt * [0.12, 0.18, 0.3, 0.48, 0.7, 0.9, 1, 1][bk.r]);
  const out = new Bmp(TS, TS);
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
    const i = y * TS + x, id = st.blockOf[i];
    if (take[id]) { out.d[i] = st.b.d[i]; continue; }
    let c = up.d[i]; if ((c >>> 24) !== GLOW) { c = mixC(shadeC(c, 0.74), hx('#1c2a22'), 0.16); if ((x + 1 < TS && take[st.blockOf[i + 1]]) || (y + 1 < TS && take[st.blockOf[i + TS]])) c = shadeC(c, 0.55); }
    out.d[i] = c;
  }
  return out;
}
const DG_FLAT_AMT = { water: 0, sauce: 0, sludge: 0, chute: 0, sky: 0, grass: 0.35, patio: 1, concreteF: 1, carpet: 0.6, rug: 0.5, bedF: 0.55, plaster: 0.9, beams: 0.75, joists: 0.8, acoustic: 0.9, rafters: 0.7 };
const DG_CEIL = { plaster: 1, beams: 1, joists: 1, acoustic: 1, rafters: 1 };
function dgFlat(src, name) {
  const rng = makeRng(hashStr('dgf' + name)), rr = typeof rng === 'function' ? rng : () => rng.range(0, 1), up = dgUpscale(src, rr);
  const amt = DG_FLAT_AMT[name] === undefined ? 0.72 : DG_FLAT_AMT[name]; if (amt <= 0) return up;
  const st = dgStone(hashStr('dgq' + name), DG_PAL[DG_CEIL[name] ? 'dark' : 'floor'], 32, 24, 48, { moss: false, grime: false, cracks: 4, veins: DG_CEIL[name] ? 0 : 1 });
  const take = st.info.map(() => rr() < amt), out = new Bmp(TS, TS);
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const i = y * TS + x; if (take[st.blockOf[i]]) out.d[i] = st.b.d[i]; else { const c = up.d[i]; out.d[i] = (c >>> 24) === GLOW ? c : mixC(shadeC(c, 0.7), hx('#1c2a22'), 0.18); } }
  return out;
}
// an iron brazier burning green and gold: the only light the Gloom allows
function sprTorch(f) {
  const b = new Bmp(18, 50), iron = hx('#2a2c32'), ironL = hx('#4a4e58');
  b.rect(8, 16, 2, 30, iron); b.rect(9, 16, 1, 30, ironL); b.rect(5, 46, 8, 2, iron); b.rect(3, 48, 12, 2, iron); b.rect(4, 13, 10, 3, iron); b.rect(3, 12, 12, 1, ironL);
  const cols = [glow(hx('#ffe9a0')), glow(hx('#ffb02a')), glow(hx('#e8641a')), glow(hx('#8fe04a'))], wob = [0, 1, -1][f];
  for (let y = 0; y < 12; y++) { const w = Math.max(1, Math.round((y < 4 ? y + 1 : 5 - (y - 4) * 0.25) * 0.9)), cx = 9 + (y < 6 ? wob * (6 - y) / 6 : 0); for (let x = -w; x <= w; x++) { const d = Math.abs(x) / (w + 0.01); b.px(cx + x, y, y < 3 && f === 2 ? cols[3] : d < 0.35 && y > 4 ? cols[0] : d < 0.7 ? cols[1] : cols[2]); } }
  return b;
}
function gloomify() {
  ART.walls = WALL_TEX.map((n, i) => dgWall(ART.walls[i], n, i));
  ART.flats = FLAT_TEX.map((n, i) => dgFlat(ART.flats[i], n));
  ART.spr.torch = [0, 1, 2].map(sprTorch);
}
