// ===================== frame.js : builds the picture each frame (world, sprites, paws, HUD, automap) =====================
function lightAt(x, y) { const m = G.map, ix = Math.floor(x), iy = Math.floor(y); if (ix < 0 || iy < 0 || ix >= m.W || iy >= m.H) return 1; return R.cl[iy * m.W + ix] || 0.5; }
function sprOf(id) { return ART.spr[id]; }
function buildSprites(cam) {
  const L = [], P = G.P, t = G.t;
  for (const c of G.corpses) L.push({ x: c.x, y: c.y, z: 0, w: c.bmp.w / 64, h: c.bmp.h / 64, bmp: c.bmp, light: lightAt(c.x, c.y) });
  for (const s of G.splats) L.push({ x: s.x, y: s.y, z: 0, w: 0.09, h: 0.045, bmp: s.bmp, light: lightAt(s.x, s.y) });
  for (const it of G.items) {
    if (it.taken) continue; const b = sprOf(it.def.spr); if (!b) continue;
    const glowy = /sunbeam|nine|catnip|crumb|bell/.test(it.id) || it.def.type === 'key';
    L.push({ x: it.x, y: it.y, z: it.def.type === 'key' ? 0.08 + Math.sin(t * 3 + it.ph) * 0.03 : 0, w: b.w / 64, h: b.h / 64, bmp: b, light: lightAt(it.x, it.y), bright: glowy && ((t * 2 + it.ph) % 1 < 0.5) });
  }
  if (G.map.torches) for (let i = 0; i < G.map.torches.length; i++) { const tc = G.map.torches[i], b = ART.spr.torch[((t * 9 + i * 1.3) | 0) % 3]; L.push({ x: tc.x, y: tc.y, z: 0, w: b.w / 64, h: b.h / 64, bmp: b, light: 1 }); }
  for (const pr of G.props) { const b = pr.broken ? ART.broken[pr.id] : sprOf(pr.def.spr); L.push({ x: pr.x, y: pr.y, z: 0, w: b.w / 64, h: b.h / 64, bmp: b, light: lightAt(pr.x, pr.y) }); }
  for (const m of G.mons) {
    if (m.dead) continue; const S = ART.spr[m.d.spr];
    let b = S.walk[m.moving ? m.frame : 0];
    if (m.state === 'attack' || m.state === 'charge' || m.burst > 0) b = S.atk[0];
    if (m.state === 'pain') b = S.pain;
    const z = m.fz + (m.d.fly ? m.z + Math.sin(m.bob) * 0.03 : 0);
    const flyFrame = m.d.fly && ((t * 14 + m.id) | 0) % 2;
    if (m.d.fly && m.state !== 'attack' && m.state !== 'pain') b = S.walk[flyFrame];
    L.push({ x: m.x, y: m.y, z, w: b.w / 64, h: b.h / 64, bmp: b, light: lightAt(m.x, m.y), abs: true, bright: m.d.bright, fuzz: m.d.fuzz, flash: m.flash > 0 && !m.d.fuzz, flip: m.type !== 'bigcheese' && ((m.id + (t * 2 | 0)) % 2 === 0) && !m.moving && m.state === 'idle' });
  }
  const M = G.maple;
  if (M) {
    let b, flip = false; const firing = M.flashT > 0;
    const toM = Math.atan2(M.y - cam.y, M.x - cam.x), rel = angDiff(toM, M.a), ar = Math.abs(rel);
    if (ar < 0.75) b = ART.maple.back[M.moving ? M.frame : 0];
    else if (ar > 2.4) b = firing ? ART.maple.frontFire : M.barkAnim > 0 || M.poseT > 0 ? ART.maple.frontBark : ART.maple.front[M.moving ? M.frame : 0];
    else { b = firing ? ART.maple.sideFire[M.frame] : M.barkAnim > 0 ? ART.maple.sideBark : ART.maple.side[M.moving ? M.frame : 0]; flip = rel < 0; }
    // Maple is drawn sharper than the rest (b.res pixels for every classic one), at the same size in the house.
    const k = 1.15 / (b.res || 1);
    L.push({ x: M.x, y: M.y, z: 0, w: b.w / 64 * k, h: b.h / 64 * k, bmp: b, light: Math.max(0.7, lightAt(M.x, M.y)), flip });
  }
  for (const p of G.projs) { const b = sprOf(p.d.spr); L.push({ x: p.x, y: p.y, z: p.z - b.h / 128, w: b.w / 64, h: b.h / 64, bmp: b, light: 1, bright: !!p.d.bright, abs: true }); }
  for (const f of G.fx) { const fr = ART.spr[f.spr]; const k = Math.min(fr.length - 1, Math.floor(f.t / f.life * fr.length)); const b = fr[k]; const s = f.size; L.push({ x: f.x, y: f.y, z: f.z, w: s, h: s * b.h / b.w, bmp: b, light: 1, bright: true }); }
  for (const p of G.parts) L.push({ x: p.x, y: p.y, z: p.z, col: p.col, size: p.size, part: true, abs: true, light: lightAt(p.x, p.y), bright: p.bright });
  for (const s of L) if (!s.abs) s.z += fhAt(s.x, s.y);
  return L;
}

function renderGame() {
  const P = G.P, m = G.map, t = G.t;
  computeLights(m, t);
  const visor = P.pw.eyes > 0 && (P.pw.eyes > 3 || ((t * 4) | 0) % 2 === 0);
  const sh = G.shake > 0 ? G.shake : 0;
  const bob = SETTINGS.bob && !P.dead ? Math.sin(P.bob) * 0.012 * P.bobAmt : 0;
  const bs = G.bigShake || 0;
  const cam = { x: P.x + (bs ? (rnd() - 0.5) * 0.05 * bs : 0), y: P.y + (bs ? (rnd() - 0.5) * 0.05 * bs : 0), a: P.a + (sh ? (rnd() - 0.5) * 0.02 * sh : 0) + (bs ? (rnd() - 0.5) * 0.03 * bs : 0), z: (P.fz || 0) + (P.viewDz || 0) + P.z + bob + (bs ? (rnd() - 0.5) * 0.03 * bs : 0) };
  renderView(cam, m, t, { visor, seen: G.seen });
  drawSprites(cam, buildSprites(cam), visor);
  if (!P.dead) {
    const W = WEAPONS[P.cur]; let frames = ART.vm[P.cur], bmp = frames[0], ox = 0, oy = 0;
    if (P.cur === 'claws') bmp = P.fireT > 0 ? frames[1 + P.swing] : frames[0];
    else if (P.cur === 'clippers') bmp = frames[P.fireT > 0 ? ((t * 30) | 0) % 2 : 0];
    else if (P.cur === 'gatling') bmp = frames[P.fireT > 0 ? 1 : 0];
    else if (P.cur === 'bfg') bmp = frames[P.charge > 0 || P.fireT > 0 ? 1 : 0];
    else bmp = frames[P.fireT > 0 ? 1 : 0];
    const sway = SETTINGS.bob ? P.bobAmt : 0;
    ox = Math.cos(P.bob * 0.5) * 10 * sway; oy = Math.abs(Math.sin(P.bob * 0.5)) * 7 * sway + 4;
    if (P.wstate === 'lower') oy += (1 - P.wtimer / 0.16) * 60; if (P.wstate === 'raise') oy += (P.wtimer / 0.16) * 60;
    if (P.fireT > 0 && !W.melee) oy += 3;
    drawViewModel(bmp, ox, oy, lightAt(P.x, P.y) + (P.fireT > 0 && !W.melee ? 0.5 : 0), P.pw.stripes > 0);
  }
  // screen effects
  if (P.pw.nine > 0 && (P.pw.nine > 4 || ((t * 4) | 0) % 2 === 0)) invertView();
  else {
    if (P.pw.berserkTint > 0) tintView(255, 0, 0, P.pw.berserkTint * 0.35);
    if (P.pw.booties > 0 && (P.pw.booties > 4 || ((t * 4) | 0) % 2 === 0)) tintView(40, 200, 60, 0.18);
  }
  const ev = G.mapleEvt;
  if (ev && ev.phase === 'growl') { tintView(60, 0, 0, Math.min(0.45, ev.t * 0.4)); vignetteView(0, 0, 0, Math.min(1, ev.t)); }
  else if (ev && ev.phase === 'rampage') vignetteView(255, 60, 10, 0.25 + 0.12 * Math.sin(t * 6));
  if (G.dmgFx > 0) tintView(255, 0, 0, G.dmgFx * 0.6);
  if (G.pickFx > 0) tintView(255, 220, 90, G.pickFx * 0.45);
  if (P.dead) tintView(120, 0, 0, Math.min(0.55, P.deadT * 0.4));
  hudBegin();
  if (G.automap) drawAutomap();
  drawHUD();
  hudEnd();
  present();
}

// ---------------------------------------------------------------- HUD (Doom status bar)
const RED1 = hx('#ff4a3a'), RED2 = hx('#9a1208'), YEL = hx('#ffd84a'), GRY = hx('#6a625a'), WHT = hx('#f4ecd8');
function drawHUD() {
  const fb = R.fb, W = R.W, VH = R.VH, P = G.P, sb = ART.sbar;
  const it = Math.round(R.inset.t), il = Math.round(R.inset.l);
  // status bar background
  for (let y = 0; y < R.SB; y++) for (let x = 0; x < W; x++) R.fbd[(VH + y) * W + x] = sb.d[(y & 31) * 64 + (x & 63)];
  const bx = Math.floor((W - 320) / 2), y0 = VH;
  const panel = (x, w) => { fb.rect(bx + x + 1, y0 + 2, w - 2, 28, hx('#2b2420')); fb.rect(bx + x + 1, y0 + 29, w - 2, 1, hx('#7a6a5c')); fb.rect(bx + x + w - 2, y0 + 2, 1, 28, hx('#7a6a5c')); };
  [[0, 48], [48, 56], [104, 40], [144, 32], [176, 56], [232, 16], [248, 72]].forEach(([x, w]) => panel(x, w));
  fb.rect(0, y0, W, 1, hx('#1a1410'));
  const W_ = WEAPONS[P.cur];
  const rnum = (n, xr, suf = '') => { const s = String(Math.max(0, Math.floor(n))) + suf; drawBig(fb, bx + xr - s.length * 12, y0 + 4, s, RED1, RED2); };
  if (W_.ammo) rnum(P.ammo[W_.ammo], 46);
  rnum(P.hp, 103, '%'); rnum(P.armor, 231, '%');
  drawTiny(fb, bx + 24 - 8, y0 + 23, 'AMMO', WHT); drawTiny(fb, bx + 76 - 12, y0 + 23, 'HEALTH', WHT); drawTiny(fb, bx + 124 - 8, y0 + 23, 'ARMS', WHT); drawTiny(fb, bx + 204 - 10, y0 + 23, 'ARMOR', WHT);
  for (let i = 0; i < 6; i++) { const slot = i + 2, owned = WEAPON_ORDER.some(w => WEAPONS[w].slot === slot && P.weapons[w]); drawText(fb, bx + 108 + (i % 3) * 12, y0 + 4 + Math.floor(i / 3) * 9, String(slot), owned ? YEL : GRY); }
  // face
  const tier = P.hp >= 80 ? 0 : P.hp >= 60 ? 1 : P.hp >= 40 ? 2 : P.hp >= 20 ? 3 : 4;
  const face = ART.face[SETTINGS.gore ? 1 : 0][tier][figFaceExpr()];
  fb.blit(face, bx + 148, y0 + 2);
  // keys (bells)
  for (let k = 1; k <= 3; k++) { const yy = y0 + 3 + (k - 1) * 9; if (P.keys[k]) { const c = hx(KEY_COLORS[k]); fb.circ(bx + 240, yy + 3, 3, c); fb.rect(bx + 236, yy + 3, 8, 3, c); fb.px(bx + 240, yy + 7, hx('#202020')); fb.px(bx + 239, yy + 1, shadeC(c, 1.6)); } }
  // ammo table
  AMMO_KEYS.forEach((k, i) => { const yy = y0 + 4 + i * 7, act = W_.ammo === k; drawTiny(fb, bx + 252, yy, AMMO[k].short, act ? YEL : WHT); const s = P.ammo[k] + '/' + maxAmmo(P, k); drawTiny(fb, bx + 316 - tinyW(s), yy, s, act ? YEL : hx('#d8c8a8')); });
  // Maple's meter (just above the status bar)
  const ev = G.mapleEvt, zm = ev ? (ev.phase === 'rampage' ? 1 - ev.t / MAPLE_TIME : 0) : G.mapleMeter / 100, full = G.mapleMeter >= 100 || !!ev;
  fb.rect(bx, y0 - 3, 320, 3, hx('#140c0a'));
  fb.rect(bx + 1, y0 - 2, Math.round(318 * clamp(zm, 0, 1)), 1, full ? (((G.t * 6) | 0) % 2 ? hx('#ffe0a0') : hx('#ff5a1a')) : hx('#c47f3c'));
  // messages (Doom style, top left)
  const mt = it + Math.round(R.topPad || 0);
  G.msgs.forEach((mm, i) => drawText(fb, 4 + il, 4 + mt + i * 9, mm.text.length * 6 > W - 8 ? mm.text.slice(0, Math.floor((W - 8 - il) / 6)) : mm.text, WHT, 1, hx('#000000')));
  // crosshair
  const cx = W >> 1, cy = R.hor, cc = P.aimTarget ? hx('#ff5a4a') : hx('#e8e0d0');
  if (!G.automap && !P.dead) { for (const [dx, dy] of [[-3, 0], [-2, 0], [2, 0], [3, 0], [0, -3], [0, -2], [0, 2], [0, 3]]) { fb.px(cx + dx + 1, cy + dy + 1, hx('#000000')); fb.px(cx + dx, cy + dy, cc); } }
  // center messages and combos
  if (G.center) { const lines = G.center.text.split('\n'), sc = 2; lines.forEach((s, i) => drawText(fb, (W - textW(s, sc)) >> 1, R.hor - 52 + i * 20 - (lines.length - 1) * 6, s, G.center.col, sc, hx('#000000'))); }
  if (G.comboPop) { const s = 'COMBO X' + G.comboPop.n; drawText(fb, (W - textW(s, 1)) >> 1, R.hor + 22, s, hx('#ffb02a'), 1, hx('#000000')); }
  // boss health bar
  const boss = G.bossAwake && !G.bossAwake.dead ? G.bossAwake : null;
  if (boss) { const bw = 140, x0 = (W - bw) >> 1, yb = 4 + mt + 28; fb.rect(x0 - 1, yb - 1, bw + 2, 6, hx('#000000')); fb.rect(x0, yb, Math.round(bw * boss.hp / boss.d.hp), 4, hx('#d01a10')); drawTiny(fb, (W - tinyW(boss.d.name)) >> 1, yb + 7, boss.d.name, WHT); }
  // tiny stats line when the automap is open
  if (G.automap) { const s = G.stats; const line = `CAUGHT ${s.kills}/${s.killsTotal}  ITEMS ${s.items}/${s.itemsTotal}  SECRETS ${s.secrets}/${s.secretsTotal}  POINTS ${Math.round(s.points)}`; drawTiny(fb, 4 + il, VH - 8, line, WHT); drawTiny(fb, 4 + il, VH - 15, G.def.id + ': ' + G.def.name, YEL); }
}

// ---------------------------------------------------------------- automap
function drawAutomap() {
  const m = G.map, fb = R.fb, W = R.W, VH = R.VH, P = G.P, sc = Math.max(4, Math.round(VH / 34));
  for (let i = 0; i < W * VH; i++) R.fbd[i] = 0xFF0A0806;
  const ox = W / 2 - P.x * sc, oy = VH / 2 - P.y * sc, seen = G.seen, fp = G.floorplan;
  const segH = (x0, x1, y, c) => { for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) if (y >= 0 && y < VH) R.fbd[y * W + x] = c; };
  const segV = (x, y0, y1, c) => { if (x < 0 || x >= W) return; for (let y = Math.max(0, y0); y <= Math.min(VH - 1, y1); y++) R.fbd[y * W + x] = c; };
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
    const c = y * m.W + x, sx = Math.round(ox + x * sc), sy = Math.round(oy + y * sc);
    if (sx < -sc || sy < -sc || sx > W || sy > VH) continue;
    const k = m.cell[c]; if (k === 0) { if (m.tele[c] >= 0 && (seen[c] || fp)) fb.rect(sx + 1, sy + 1, sc - 2, sc - 2, hx('#9a4ad8')); continue; }
    const known = seen[c];
    if (!known && !fp) continue;
    if (k === 2) {
      const d = m.doors[m.doorAt[c]]; if (d.secret && d.open === 0 && !known) continue;
      const col = d.secret && d.open === 0 ? hx('#c8281e') : d.lock ? hx(KEY_COLORS[d.lock]) : hx('#e8c83a');
      if (d.vplane) segV(sx + (sc >> 1), sy, sy + sc, col); else segH(sx, sx + sc, sy + (sc >> 1), col); continue;
    }
    const col = known ? (m.kind[c] ? hx('#ffffff') : hx('#c8281e')) : hx('#5a5550');
    for (let f = 0; f < 4; f++) {
      const nx = x + DX[f], ny = y + DY[f]; if (nx < 0 || ny < 0 || nx >= m.W || ny >= m.H) continue; const n = ny * m.W + nx;
      if (m.cell[n] !== 0 && m.cell[n] !== 2) continue;
      if (f === 0) segH(sx, sx + sc, sy, col); else if (f === 2) segH(sx, sx + sc, sy + sc, col); else if (f === 3) segV(sx, sy, sy + sc, col); else segV(sx + sc, sy, sy + sc, col);
    }
  }
  if (fp) for (const it of G.items) if (!it.taken && it.def.type === 'key') fb.circ(ox + it.x * sc, oy + it.y * sc, 2, hx(KEY_COLORS[it.def.key]));
  const M = G.maple; if (M) fb.circ(ox + M.x * sc, oy + M.y * sc, 1.6, hx('#e8892b'));
  const px = W / 2, py = VH / 2, a = P.a;
  fb.line(px - Math.cos(a) * 4, py - Math.sin(a) * 4, px + Math.cos(a) * 5, py + Math.sin(a) * 5, hx('#ffffff'));
  fb.line(px + Math.cos(a) * 5, py + Math.sin(a) * 5, px + Math.cos(a + 2.5) * 3, py + Math.sin(a + 2.5) * 3, hx('#ffffff'));
  fb.line(px + Math.cos(a) * 5, py + Math.sin(a) * 5, px + Math.cos(a - 2.5) * 3, py + Math.sin(a - 2.5) * 3, hx('#ffffff'));
}

// ---------------------------------------------------------------- title screen backdrop: a slow tour of the Coat Hangar
const ATTRACT = { map: null, t: 0 };
function renderAttract(dt) {
  if (!ATTRACT.map) { ATTRACT.map = genMap(mapDef('E1M1')); ATTRACT.mons = ATTRACT.map.things.filter(t => t.kind === 'mon').slice(0, 30); }
  ATTRACT.t += dt; const m = ATTRACT.map, t = ATTRACT.t;
  computeLights(m, t);
  const r = m.rooms[m.startRoom], cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  const cam = { x: m.start.x, y: m.start.y, a: m.start.a + Math.sin(t * 0.12) * 1.4, z: 0.4 + m.fh[Math.floor(m.start.y) * m.W + Math.floor(m.start.x)] };
  renderView(cam, m, t, {});
  const L = [];
  for (const th of m.things) { if (th.kind === 'mon') { const b = ART.spr[MONS[th.id].spr].walk[((t * (MONS[th.id].fly ? 14 : 3) + th.x) | 0) % 2]; L.push({ x: th.x, y: th.y, z: m.fh[Math.floor(th.y) * m.W + Math.floor(th.x)] + (MONS[th.id].fly ? MONS[th.id].z + Math.sin(t * 3 + th.x) * 0.04 : 0), w: b.w / 64, h: b.h / 64, bmp: b, light: R.cl[Math.floor(th.y) * m.W + Math.floor(th.x)] || 0.6, bright: MONS[th.id].bright, fuzz: MONS[th.id].fuzz }); }
    else if (th.kind === 'prop') { const b = ART.spr[PROPS[th.id].spr]; L.push({ x: th.x, y: th.y, z: m.fh[Math.floor(th.y) * m.W + Math.floor(th.x)], w: b.w / 64, h: b.h / 64, bmp: b, light: R.cl[Math.floor(th.y) * m.W + Math.floor(th.x)] || 0.6 }); } }
  drawSprites(cam, L, false);
  tintView(20, 8, 6, 0.35);
  // the status bar bezel, dimmed and empty, so the menus sit on the game's own frame
  hudBegin();
  const sb = ART.sbar, bx = Math.floor((R.W - 320) / 2);
  for (let y = 0; y < R.SB; y++) for (let x = 0; x < R.W; x++) R.fbd[(R.VH + y) * R.W + x] = shadeC(sb.d[(y & 31) * 64 + (x & 63)], 0.42);
  [[0, 48], [48, 56], [104, 40], [144, 32], [176, 56], [232, 16], [248, 72]].forEach(([x, w]) => R.fb.rect(bx + x + 1, R.VH + 2, w - 2, 28, hx('#120e0c')));
  R.fb.rect(0, R.VH, R.W, 1, hx('#0a0806'));
  hudEnd();
  present();
}
