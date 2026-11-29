// ===================== render.js : software raycaster (walls, doors, floors, sky, sprites) =====================
const R = { Q: 2, W: 320, H: 200, VH: 168, SB: 32, proj: 160, hor: 84, canvas: null, ctx: null, img: null, fbd: null, fb: null, z: null, rdx: null, rdy: null, skyU: null, cl: null, roomF: null, vign: null, tv: null, frame: 0, inset: { t: 0, l: 0, r: 0, b: 0 } };
// the Gloom swallows distance: light falls away faster than it did in the house
const distL = d => { const v = 1.28 - d * 0.095; return v < 0.1 ? 0.1 : v > 1 ? 1 : v; };

function setupRender(canvas) { R.canvas = canvas; R.ctx = canvas.getContext('2d', { alpha: false }); }
function resizeRender(cssW, cssH) {
  const aspect = Math.max(0.4, cssW / Math.max(1, cssH));
  const LH = Math.round(aspect >= 1 ? clamp(320 / aspect, 200, 270) : clamp(320 / aspect, 200, 560));
  // Q is the sharpness: the 3D view is drawn at Q times the classic resolution, the status bar and text stay classic size
  const Q = R.Q || 1, LW = Math.max(320, Math.round(LH * aspect)), W = LW * Q, H = LH * Q;
  if (W === R.W && H === R.H && R.img) return;
  R.SB = 32 * Q; R.W = W; R.H = H; R.VH = H - R.SB; R.hud = Q > 1 ? new Bmp(LW, LH) : null;
  if (R.canvas) { R.canvas.width = W; R.canvas.height = H; R.img = R.ctx.createImageData(W, H); R.fbd = new Uint32Array(R.img.data.buffer); }
  else { R.fbd = new Uint32Array(W * H); }
  R.zb = new Float32Array(W * H); R.inv = new Float32Array(H);
  R.fb = new Bmp(1, 1); R.fb.w = W; R.fb.h = H; R.fb.d = R.fbd;
  R.z = new Float32Array(W); R.rdx = new Float32Array(W); R.rdy = new Float32Array(W); R.skyU = new Int32Array(W); R.tv = new Int32Array(H);
  R.proj = Math.max(R.VH * 0.95, (W / 2) / Math.tan(52 * Math.PI / 180));
  R.hor = Math.floor(R.VH / 2);
  R.vign = new Float32Array(W * R.VH);
  for (let y = 0; y < R.VH; y++) for (let x = 0; x < W; x++) { const dx = (x / W - 0.5) * 2, dy = (y / R.VH - 0.5) * 2; R.vign[y * W + x] = clamp((dx * dx * 0.8 + dy * dy) - 0.35, 0, 1); }
}
function present() { if (R.ctx && R.img) R.ctx.putImageData(R.img, 0, 0); R.frame++; }

function computeLights(map, t) {
  const n = map.W * map.H;
  if (!R.cl || R.cl.length !== n) R.cl = new Float32Array(n);
  const nr = map.rooms.length; if (!R.roomF || R.roomF.length < nr) R.roomF = new Float32Array(nr + 1);
  const seed = Math.floor(t * 11);
  for (let i = 0; i < nr; i++) {
    const r = map.rooms[i]; let f = 1;
    if (r.lfx === 1) { const h = ((i * 374761393 + seed * 668265263) >>> 0) % 100; if (h < 16) f = 0.45; }
    else if (r.lfx === 2) { if (((t * 0.9 + i * 0.37) % 1) > 0.82) f = 0.38; }
    else if (r.lfx === 3) f = 0.72 + 0.28 * Math.sin(t * 2.4 + i);
    R.roomF[i] = f;
  }
  const L = map.light, room = map.room, lfx = map.lfx, cl = R.cl;
  // the rooms themselves are dim now; braziers carry the light, and they flicker
  const sky = map.ctex;
  for (let c = 0; c < n; c++) { let v = L[c] / 255 * (sky[c] === SKY ? 0.7 : 0.5); if (lfx[c] && room[c] >= 0) v *= R.roomF[room[c]]; cl[c] = v < 0.2 ? 0.2 : v; }
  const ts = map.torches; if (!ts) return;
  if (!map.torchCells) map.torchCells = ts.map(tc => { const out = [], RAD = 4.2; for (let y = Math.floor(tc.y - RAD); y <= tc.y + RAD; y++) for (let x = Math.floor(tc.x - RAD); x <= tc.x + RAD; x++) { if (x < 0 || y < 0 || x >= map.W || y >= map.H) continue; const c = y * map.W + x, d = Math.hypot(x + 0.5 - tc.x, y + 0.5 - tc.y); if (d < RAD && (room[c] === tc.room || map.cell[c] === 2)) out.push(c, Math.pow(1 - d / RAD, 1.4)); } return out; });
  for (let i = 0; i < ts.length; i++) { const f = 0.8 + 0.2 * Math.sin(t * 13 + i * 7.1) * Math.sin(t * 7.3 + i * 1.7) + 0.06 * Math.sin(t * 31 + i), tc = map.torchCells[i]; for (let k = 0; k < tc.length; k += 2) { const v = cl[tc[k]] + tc[k + 1] * f * 0.95; cl[tc[k]] = v > 1.2 ? 1.2 : v; } }
}

// one ray through the grid: used by gameplay (hitscan, sight) as well as the renderer
// z0 and slope are optional: with them the ray is a sloped line that floors and ceilings can block (Doom's P_CheckSight idea)
function castRay(map, ox, oy, dx, dy, maxD, z0, slope) {
  const MW = map.W, MH = map.H; let mx = Math.floor(ox), my = Math.floor(oy);
  const ddx = dx === 0 ? 1e30 : Math.abs(1 / dx), ddy = dy === 0 ? 1e30 : Math.abs(1 / dy);
  let stepX, stepY, sdx, sdy;
  if (dx < 0) { stepX = -1; sdx = (ox - mx) * ddx; } else { stepX = 1; sdx = (mx + 1 - ox) * ddx; }
  if (dy < 0) { stepY = -1; sdy = (oy - my) * ddy; } else { stepY = 1; sdy = (my + 1 - oy) * ddy; }
  let side = 0, prev = my * MW + mx;
  for (let g = 0; g < 256; g++) {
    const p = my * MW + mx;
    if (sdx < sdy) { sdx += ddx; mx += stepX; side = 0; } else { sdy += ddy; my += stepY; side = 1; }
    const dist = side === 0 ? sdx - ddx : sdy - ddy;
    if (dist > maxD) return { d: maxD, cell: -1 };
    if (mx < 0 || my < 0 || mx >= MW || my >= MH) return { d: dist, cell: -1 };
    const ci = my * MW + mx, k = map.cell[ci];
    if (z0 !== undefined && k !== 1) { const zl = z0 + (slope || 0) * dist; if (map.fh[ci] > zl + 0.02 || map.ch[ci] < zl) return { d: dist, cell: ci, prev: p, step: true }; }
    if (k === 0) { prev = ci; continue; }
    if (k === 1) return { d: dist, cell: ci, prev: p, face: side === 0 ? (stepX > 0 ? 3 : 1) : (stepY > 0 ? 0 : 2), side };
    const d = map.doors[map.doorAt[ci]];
    let t, frac;
    if (d.vplane) { t = (mx + 0.5 - ox) / dx; frac = oy + t * dy - my; } else { t = (my + 0.5 - oy) / dy; frac = ox + t * dx - mx; }
    if (frac >= 0 && frac < 1 && frac >= d.open) { if (t > maxD) return { d: maxD, cell: -1 }; return { d: t, cell: ci, prev: p, door: d }; }
    prev = ci;
  }
  return { d: maxD, cell: -1 };
}

// The view is drawn the way Doom's r_segs.c and r_plane.c think about it, adapted to a grid: each screen column
// walks outward cell by cell keeping an open window [yT, yB). Every cell paints its strip of floor and ceiling,
// every change of height paints a lower or upper wall, and each of those narrows the window until it closes.
function renderView(cam, map, t, opt) {
  const W = R.W, VH = R.VH, fbd = R.fbd, zb = R.zb, MW = map.W, MH = map.H, proj = R.proj, eye = cam.z, hor = R.hor;
  const dirX = Math.cos(cam.a), dirY = Math.sin(cam.a), k = (W / 2) / proj, plX = -dirY * k, plY = dirX * k;
  const visor = !!opt.visor, cl = R.cl, sky = ART.sky, skyD = sky.d, SKW = sky.w, SKH = sky.h;
  const cell = map.cell, fhA = map.fh, chA = map.ch, ftex = map.ftex, ctex = map.ctex, wtex = map.wtex, rtex = map.rtex, doors = map.doors, doorAt = map.doorAt;
  const WL = ART.walls, FL = ART.flats, seen = opt.seen, anim = (t * 10) | 0, inv = R.inv;
  for (let y = 0; y < VH; y++) { const dy = y + 0.5 - hor; inv[y] = proj / (Math.abs(dy) < 0.01 ? 0.01 : dy); }
  const wallCol = (x, y0, y1, d, tex, u, zPeg, L) => {
    if (y0 < 0) y0 = 0; if (y1 > VH) y1 = VH; if (y0 >= y1) return;
    const td = WL[tex].d, tu = (u * TS) & TMASK, zs = d / proj * TS;
    let v = (zPeg - eye) * TS + (y0 + 0.5 - hor) * zs;
    for (let y = y0, i = y0 * W + x; y < y1; y++, i += W, v += zs) {
      const c = td[((Math.floor(v) & TMASK) << TSHIFT) | tu]; zb[i] = d;
      if ((c >>> 24) === 254) { fbd[i] = c | 0xFF000000; continue; }
      const r = ((c & 255) * L) >> 8, g = (((c >>> 8) & 255) * L) >> 8, b = (((c >>> 16) & 255) * L) >> 8;
      fbd[i] = 0xFF000000 | ((b > 255 ? 255 : b) << 16) | ((g > 255 ? 255 : g) << 8) | (r > 255 ? 255 : r);
    }
  };
  for (let x = 0; x < W; x++) {
    const cx = (2 * (x + 0.5) / W) - 1, rdx = dirX + plX * cx, rdy = dirY + plY * cx;
    const ang = cam.a + Math.atan(cx * k), skyU = ((((ang * 512 / TAU) | 0) % SKW) + SKW) % SKW;
    let mx = Math.floor(cam.x), my = Math.floor(cam.y);
    const ddx = rdx === 0 ? 1e30 : Math.abs(1 / rdx), ddy = rdy === 0 ? 1e30 : Math.abs(1 / rdy);
    let stepX, stepY, sdx, sdy;
    if (rdx < 0) { stepX = -1; sdx = (cam.x - mx) * ddx; } else { stepX = 1; sdx = (mx + 1 - cam.x) * ddx; }
    if (rdy < 0) { stepY = -1; sdy = (cam.y - my) * ddy; } else { stepY = 1; sdy = (my + 1 - cam.y) * ddy; }
    let yT = 0, yB = VH, ci = my * MW + mx, dIn = 0, f = fhA[ci], c = chA[ci], wallD = 1e9;
    if (mx < 0 || my < 0 || mx >= MW || my >= MH) { R.z[x] = 1e9; continue; }
    for (let g = 0; g < 256 && yT < yB; g++) {
      const side = sdx < sdy ? 0 : 1; let dOut = side === 0 ? sdx : sdy, door = null, du = 0;
      if (cell[ci] === 2) {
        const d = doors[doorAt[ci]]; let ht, frac;
        if (d.vplane) { ht = (mx + 0.5 - cam.x) / rdx; frac = cam.y + ht * rdy - my; } else { ht = (my + 0.5 - cam.y) / rdy; frac = cam.x + ht * rdx - mx; }
        if (ht > dIn && ht <= dOut && frac >= 0 && frac < 1 && frac >= d.open) { door = d; dOut = ht; du = frac - d.open; if (d.secret && d.open === 0) du = (du + 0.06) % 1; }
      }
      const lightC = cl[ci];
      // floor of this cell
      if (f < eye) {
        const y0 = Math.max(yT, Math.ceil(hor + (eye - f) * proj / dOut - 0.5));
        if (y0 < yB) {
          const ti = ftex[ci], hgt = eye - f;
          if (ti === 255) { for (let y = y0, i = y0 * W + x; y < yB; y++, i += W) { fbd[i] = 0xFF000000; zb[i] = hgt * inv[y]; } }
          else {
            const td = FL[ti].d, liquid = ti >= FT.water && ti <= FT.sludge, ao = liquid ? anim : 0;
            for (let y = y0, i = y0 * W + x; y < yB; y++, i += W) {
              const dist = hgt * inv[y]; zb[i] = dist;
              const col = td[((((cam.y + dist * rdy) * TS + ao) & TMASK) << TSHIFT) | (((cam.x + dist * rdx) * TS + ao * 2) & TMASK)];
              if ((col >>> 24) === 254) { fbd[i] = col | 0xFF000000; continue; }
              const L = (lightC * (visor ? 1 : distL(dist)) * 256) | 0;
              const r = ((col & 255) * L) >> 8, gg = (((col >>> 8) & 255) * L) >> 8, b = (((col >>> 16) & 255) * L) >> 8;
              fbd[i] = 0xFF000000 | ((b > 255 ? 255 : b) << 16) | ((gg > 255 ? 255 : gg) << 8) | (r > 255 ? 255 : r);
            }
          }
          yB = y0;
        }
      }
      // ceiling of this cell
      if (c > eye && yT < yB) {
        const y1 = Math.min(yB, Math.ceil(hor - (c - eye) * proj / dOut - 0.5));
        if (y1 > yT) {
          const ti = ctex[ci], hgt = eye - c;
          if (ti === SKY) { for (let y = yT, i = yT * W + x; y < y1; y++, i += W) { fbd[i] = skyD[Math.min(SKH - 1, ((y / Math.max(1, hor)) * (SKH - 1)) | 0) * SKW + skyU] | 0xFF000000; zb[i] = hgt * inv[y]; } }
          else if (ti === 255) { for (let y = yT, i = yT * W + x; y < y1; y++, i += W) { fbd[i] = 0xFF000000; zb[i] = hgt * inv[y]; } }
          else {
            const td = FL[ti].d;
            for (let y = yT, i = yT * W + x; y < y1; y++, i += W) {
              const dist = hgt * inv[y]; zb[i] = dist;
              const col = td[((((cam.y + dist * rdy) * TS) & TMASK) << TSHIFT) | (((cam.x + dist * rdx) * TS) & TMASK)];
              if ((col >>> 24) === 254) { fbd[i] = col | 0xFF000000; continue; }
              const L = (lightC * (visor ? 1 : distL(dist)) * 256) | 0;
              const r = ((col & 255) * L) >> 8, gg = (((col >>> 8) & 255) * L) >> 8, b = (((col >>> 16) & 255) * L) >> 8;
              fbd[i] = 0xFF000000 | ((b > 255 ? 255 : b) << 16) | ((gg > 255 ? 255 : gg) << 8) | (r > 255 ? 255 : r);
            }
          }
          yT = y1;
        }
      }
      if (yT >= yB) break;
      if (door) {
        const tex = (door.vplane ? rdx > 0 : rdy > 0) ? door.texA : door.texB;
        wallCol(x, yT, yB, dOut, tex, du, f + 1, (lightC * (visor ? 1 : distL(dOut)) * (door.vplane ? 1 : 0.84) * 256) | 0);
        if (seen) seen[ci] = 1; wallD = dOut; yT = yB; break;
      }
      // cross into the next cell
      if (side === 0) { sdx += ddx; mx += stepX; } else { sdy += ddy; my += stepY; }
      if (mx < 0 || my < 0 || mx >= MW || my >= MH) break;
      const ni = my * MW + mx, kk = cell[ni], d = dOut;
      let wx = side === 0 ? cam.y + d * rdy : cam.x + d * rdx; wx -= Math.floor(wx);
      if ((side === 0 && stepX < 0) || (side === 1 && stepY > 0)) wx = 1 - wx;
      const Lw = (lightC * (visor ? 1 : distL(d)) * (side ? 0.84 : 1) * 256) | 0;
      if (kk === 1) {
        const face = side === 0 ? (stepX > 0 ? 3 : 1) : (stepY > 0 ? 0 : 2);
        wallCol(x, yT, yB, d, wtex[ni * 4 + face], wx, f + 1, Lw);
        if (seen) seen[ni] = 1; wallD = d; yT = yB; break;
      }
      const f2 = fhA[ni], c2 = chA[ni];
      if (f2 > f) { const y0 = Math.max(yT, Math.ceil(hor + (eye - f2) * proj / d - 0.5)); if (y0 < yB) { wallCol(x, y0, yB, d, rtex[ni], wx, f2, Lw); yB = y0; } }
      if (c2 < c && !(ctex[ni] === SKY && ctex[ci] === SKY)) { const y1 = Math.min(yB, Math.ceil(hor - (c2 - eye) * proj / d - 0.5)); if (y1 > yT) { wallCol(x, yT, y1, d, rtex[ni], wx, c, Lw); yT = y1; } }
      ci = ni; f = f2; c = c2; dIn = d;
    }
    if (yT < yB) for (let y = yT, i = yT * W + x; y < yB; y++, i += W) { fbd[i] = 0xFF000000; zb[i] = 1e9; }
    R.z[x] = wallD;
  }
}

// sprites: {x, y, z, w, h, bmp, light, bright, fuzz, flash, flip} or particles {x,y,z,col,size,part:true}
function drawSprites(cam, list, visor) {
  const W = R.W, VH = R.VH, fbd = R.fbd, proj = R.proj, hor = R.hor, eye = cam.z, halfW = W / 2, tv = R.tv;
  const dirX = Math.cos(cam.a), dirY = Math.sin(cam.a), zbuf = R.zb;
  for (const s of list) { const dx = s.x - cam.x, dy = s.y - cam.y; s._f = dx * dirX + dy * dirY; s._r = -dx * dirY + dy * dirX; }
  list.sort((a, b) => b._f - a._f);
  for (const s of list) {
    const f = s._f; if (f < 0.08) continue;
    const scale = proj / f;
    if (s.part) {
      const sx = halfW + s._r * scale, sy = hor - (s.z - eye) * scale, sz = Math.max(1, s.size * scale);
      const x0 = Math.round(sx - sz / 2), y0 = Math.round(sy - sz / 2);
      const zc = Math.round(sx), zr = Math.round(sy); if (zc < 0 || zc >= W || zr < 0 || zr >= VH || f >= R.zb[zr * W + zc] + 0.1) continue;
      const c = s.bright ? s.col : shadeC(s.col, (visor ? 1 : distL(f)) * s.light);
      for (let y = Math.max(0, y0); y < Math.min(VH, y0 + sz); y++) for (let x = Math.max(0, x0); x < Math.min(W, x0 + sz); x++) fbd[y * W + x] = c | 0xFF000000;
      continue;
    }
    const bmp = s.bmp; if (!bmp) continue;
    const sw = s.w * scale, sh = s.h * scale, left = halfW + s._r * scale - sw / 2, top = hor - (s.z + s.h - eye) * scale;
    let x0 = Math.ceil(left - 0.5), x1 = Math.ceil(left + sw - 0.5), y0 = Math.ceil(top - 0.5), y1 = Math.ceil(top + sh - 0.5);
    if (x0 < 0) x0 = 0; if (x1 > W) x1 = W; if (y0 < 0) y0 = 0; if (y1 > VH) y1 = VH;
    if (x0 >= x1 || y0 >= y1) continue;
    const bw = bmp.w, bh = bmp.h, bd = bmp.d;
    for (let y = y0; y < y1; y++) { let v = (((y + 0.5 - top) / sh) * bh) | 0; tv[y] = (v >= bh ? bh - 1 : v) * bw; }
    const L = s.bright ? 256 : ((s.light * (visor ? 1 : distL(f))) * 256) | 0;
    for (let x = x0; x < x1; x++) {
      let tu = (((x + 0.5 - left) / sw) * bw) | 0; if (tu >= bw) tu = bw - 1; if (s.flip) tu = bw - 1 - tu;
      for (let y = y0; y < y1; y++) {
        const c = bd[tv[y] + tu]; if (!c) continue;
        const i = y * W + x; if (f >= zbuf[i] + 0.1) continue;
        if (s.fuzz) { const off = (((x * 7 + y * 13 + R.frame * 5) >> 1) & 3) - 1; const j = i + off * W; const src = fbd[j >= 0 && j < W * VH ? j : i]; fbd[i] = 0xFF000000 | ((((src >>> 16) & 255) * 0.5) << 16) | ((((src >>> 8) & 255) * 0.5) << 8) | ((src & 255) * 0.5); continue; }
        if (s.flash) { fbd[i] = 0xFFF0F0F0; continue; }
        if ((c >>> 24) === 254 || L === 256) { fbd[i] = c | 0xFF000000; continue; }
        const r = ((c & 255) * L) >> 8, g = (((c >>> 8) & 255) * L) >> 8, b = (((c >>> 16) & 255) * L) >> 8;
        fbd[i] = 0xFF000000 | ((b > 255 ? 255 : b) << 16) | ((g > 255 ? 255 : g) << 8) | (r > 255 ? 255 : r);
      }
    }
  }
}

function drawViewModel(bmp, ox, oy, light, fuzz) {
  const S = R.VH / 150, W = R.W, VH = R.VH, fbd = R.fbd; ox *= R.Q || 1; oy *= R.Q || 1;
  const w = Math.round(bmp.w * S), h = Math.round(bmp.h * S);
  const x0 = Math.round(W / 2 - w / 2 + ox), y0 = Math.round(VH - h + oy);
  const L = (clamp(light, 0.3, 1.2) * 256) | 0;
  for (let y = Math.max(0, y0); y < Math.min(VH, y0 + h); y++) {
    const tv = Math.min(bmp.h - 1, ((y - y0) / S) | 0) * bmp.w;
    for (let x = Math.max(0, x0); x < Math.min(W, x0 + w); x++) {
      const c = bmp.d[tv + Math.min(bmp.w - 1, ((x - x0) / S) | 0)]; if (!c) continue;
      const i = y * W + x;
      if (fuzz) { const src = fbd[Math.max(0, i - W * 2)]; fbd[i] = 0xFF000000 | ((((src >>> 16) & 255) * 0.55) << 16) | ((((src >>> 8) & 255) * 0.55) << 8) | ((src & 255) * 0.55); continue; }
      if ((c >>> 24) === 254) { fbd[i] = c | 0xFF000000; continue; }
      const r = ((c & 255) * L) >> 8, g = (((c >>> 8) & 255) * L) >> 8, b = (((c >>> 16) & 255) * L) >> 8;
      fbd[i] = 0xFF000000 | ((b > 255 ? 255 : b) << 16) | ((g > 255 ? 255 : g) << 8) | (r > 255 ? 255 : r);
    }
  }
}

// full view color effects
// The status bar, text and map are drawn at classic size into their own layer, then laid over the sharp view.
function hudBegin() {
  const Q = R.Q || 1; if (Q === 1 || !R.hud) return; const h = R.hud; h.d.fill(0);
  R._s = { fb: R.fb, fbd: R.fbd, W: R.W, H: R.H, VH: R.VH, SB: R.SB, hor: R.hor, topPad: R.topPad, inset: R.inset };
  R.fb = h; R.fbd = h.d; R.W = h.w; R.H = h.h; R.SB = 32; R.VH = h.h - 32; R.hor = Math.round(R._s.hor / Q); R.topPad = (R._s.topPad || 0) / Q;
  if (R._s.inset) { R.inset = {}; for (const k in R._s.inset) R.inset[k] = R._s.inset[k] / Q; }
}
function hudEnd() {
  const s = R._s; if (!s) return; const h = R.hud, Q = R.Q, hd = h.d, lw = h.w, lh = h.h; Object.assign(R, s); R._s = null;
  const d = R.fbd, W = R.W;
  for (let y = 0; y < lh; y++) for (let x = 0, i = y * lw; x < lw; x++, i++) { const c = hd[i]; if (!c) continue; const p = c | 0xFF000000; for (let q = 0, o = y * Q * W + x * Q; q < Q; q++, o += W) for (let r = 0; r < Q; r++) d[o + r] = p; }
}
function tintView(r, g, b, a) {
  if (a <= 0) return; const n = R.W * R.VH, d = R.fbd, ia = 1 - a, ra = r * a, ga = g * a, ba = b * a;
  for (let i = 0; i < n; i++) { const c = d[i]; d[i] = 0xFF000000 | ((((c >>> 16) & 255) * ia + ba) << 16) | ((((c >>> 8) & 255) * ia + ga) << 8) | ((c & 255) * ia + ra); }
}
function invertView() { const n = R.W * R.VH, d = R.fbd; for (let i = 0; i < n; i++) { const c = d[i]; const l = 255 - (((c & 255) * 77 + ((c >>> 8) & 255) * 150 + ((c >>> 16) & 255) * 29) >> 8); const v = 40 + (l * 215 >> 8); d[i] = 0xFF000000 | (v << 16) | (v << 8) | v; } }
function vignetteView(r, g, b, k) { if (k <= 0) return; const n = R.W * R.VH, d = R.fbd, vg = R.vign; for (let i = 0; i < n; i++) { const a = vg[i] * k; if (a <= 0.01) continue; const c = d[i], ia = 1 - a; d[i] = 0xFF000000 | ((((c >>> 16) & 255) * ia + b * a) << 16) | ((((c >>> 8) & 255) * ia + g * a) << 8) | ((c & 255) * ia + r * a); } }
