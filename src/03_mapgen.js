// ===================== mapgen.js : seeded house levels (same layout for every player) =====================
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0]; // N E S W
const HZ = { water: 1, sauce: 2, sludge: 3 };
const HZ_DMG = [0, 5, 10, 20];
const PROP_BY_THEME = {
  mudroom: ['plant', 'lamp', 'vase'], living: ['vase', 'plant', 'lamp'], hall: ['plant', 'lamp', 'vase'], kitchen: ['mug', 'vase', 'mug'],
  laundry: ['soda', 'mug'], bath: ['vase', 'mug'], office: ['mug', 'lamp', 'plant'], bedroom: ['lamp', 'plant', 'vase'],
  basement: ['soda', 'lamp'], garage: ['soda', 'soda', 'lamp'], attic: ['lamp', 'vase', 'soda'], furnace: ['soda', 'soda'], yard: ['plant', 'soda'], fort: ['lamp', 'mug', 'plant'],
};

function genMap(def) {
  let lastErr = '';
  for (let attempt = 0; attempt < 60; attempt++) {
    const rng = makeRng(hashStr(def.id + '#' + attempt));
    let m = null;
    try { m = buildMap(def, rng); } catch (e) { lastErr = e.message; m = null; }
    if (!m) continue;
    const v = validateMap(m);
    if (v.ok) { m.attempt = attempt; return m; }
    lastErr = v.reason;
  }
  throw new Error('Could not build ' + def.id + ': ' + lastErr);
}

function buildMap(def, rng) {
  const W = def.sz, H = def.sz, B = 4, N = W * H;
  const m = {
    def, W, H, cell: new Uint8Array(N).fill(1), kind: new Uint8Array(N), furn: new Uint8Array(N), wtex: new Uint8Array(N * 4),
    ftex: new Uint8Array(N).fill(255), ctex: new Uint8Array(N).fill(255), light: new Uint8Array(N), lfx: new Uint8Array(N), hz: new Uint8Array(N),
    room: new Int16Array(N).fill(-1), sec: new Uint8Array(N), tele: new Int32Array(N).fill(-1), doorAt: new Int16Array(N).fill(-1),
    doors: [], rooms: [], things: [], secretAreas: [], exit: null, sexit: null,
  };
  const I = (x, y) => y * W + x;
  const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  // ---------- BSP floor plan ----------
  const leaves = [], inner = [];
  const minL = def.minLeaf, maxL = def.maxLeaf;
  function split(x, y, w, h, depth) {
    const node = { x, y, w, h, kids: null };
    const canV = w >= minL * 2 + 1, canH = h >= minL * 2 + 1, big = w > maxL || h > maxL;
    if ((!canV && !canH) || (!big && depth > 1 && rng() < 0.3)) { leaves.push(node); return node; }
    let vert;
    if (canV && !canH) vert = true; else if (canH && !canV) vert = false;
    else if (w > h * 1.25) vert = true; else if (h > w * 1.25) vert = false; else vert = rng() < 0.5;
    const len = vert ? w : h, at = (vert ? x : y) + rng.int(minL, len - minL - 1);
    node.vert = vert; node.at = at;
    node.kids = vert ? [split(x, y, at - x, h, depth + 1), split(at + 1, y, x + w - at - 1, h, depth + 1)]
      : [split(x, y, w, at - y, depth + 1), split(x, at + 1, w, y + h - at - 1, depth + 1)];
    inner.push(node);
    return node;
  }
  const rx = B, ry = B, rw = W - 2 * B, rh = H - 2 * B;
  if (def.arena) {
    const flipX = rng() < 0.5, flipY = rng() < 0.5;
    const aw = Math.max(minL * 2 + 3, Math.floor(rw * 0.52)), ah = Math.max(minL * 2 + 3, Math.floor(rh * 0.58));
    const at = flipX ? rx + aw : rx + rw - aw - 1;
    const ax = flipX ? rx : at + 1, otherX = flipX ? at + 1 : rx, otherW = rw - aw - 1;
    const at2 = flipY ? ry + ah : ry + rh - ah - 1;
    const ay = flipY ? ry : at2 + 1, colOtherY = flipY ? at2 + 1 : ry, colOtherH = rh - ah - 1;
    const arenaLeaf = { x: ax, y: ay, w: aw, h: ah, kids: null, arena: true }; leaves.push(arenaLeaf);
    const colOther = split(ax, colOtherY, aw, colOtherH, 2);
    const col = { x: ax, y: ry, w: aw, h: rh, vert: false, at: at2, kids: flipY ? [arenaLeaf, colOther] : [colOther, arenaLeaf] };
    inner.push(col);
    const other = split(otherX, ry, otherW, rh, 1);
    inner.push({ x: rx, y: ry, w: rw, h: rh, vert: true, at, kids: flipX ? [col, other] : [other, col] });
  } else split(rx, ry, rw, rh, 0);

  leaves.forEach((L, id) => {
    for (let y = L.y; y < L.y + L.h; y++) for (let x = L.x; x < L.x + L.w; x++) { m.cell[I(x, y)] = 0; m.room[I(x, y)] = id; }
    m.rooms.push({ id, x: L.x, y: L.y, w: L.w, h: L.h, area: L.w * L.h, nb: [], arena: !!L.arena });
  });
  const rooms = m.rooms;
  function addDoor(x, y, vplane, ra, rb) {
    const d = { id: m.doors.length, x, y, vplane, lock: 0, secret: false, open: 0, state: 0, timer: 0, ra, rb, texA: WT.door, texB: WT.door };
    m.doors.push(d); m.cell[I(x, y)] = 2; m.doorAt[I(x, y)] = d.id;
    if (rb >= 0) { rooms[ra].nb.push({ room: rb, door: d.id }); rooms[rb].nb.push({ room: ra, door: d.id }); }
    return d;
  }
  for (const n of inner) {
    const cand = [], good = [];
    if (n.vert) {
      const x = n.at;
      for (let y = n.y; y < n.y + n.h; y++) {
        const a = m.room[I(x - 1, y)], b = m.room[I(x + 1, y)];
        if (a < 0 || b < 0 || m.cell[I(x, y)] !== 1 || m.cell[I(x, y - 1)] !== 1 || m.cell[I(x, y + 1)] !== 1) continue;
        const c = { x, y, a, b }; cand.push(c);
        if (m.room[I(x - 1, y - 1)] >= 0 && m.room[I(x - 1, y + 1)] >= 0 && m.room[I(x + 1, y - 1)] >= 0 && m.room[I(x + 1, y + 1)] >= 0) good.push(c);
      }
    } else {
      const y = n.at;
      for (let x = n.x; x < n.x + n.w; x++) {
        const a = m.room[I(x, y - 1)], b = m.room[I(x, y + 1)];
        if (a < 0 || b < 0 || m.cell[I(x, y)] !== 1 || m.cell[I(x - 1, y)] !== 1 || m.cell[I(x + 1, y)] !== 1) continue;
        const c = { x, y, a, b }; cand.push(c);
        if (m.room[I(x - 1, y - 1)] >= 0 && m.room[I(x + 1, y - 1)] >= 0 && m.room[I(x - 1, y + 1)] >= 0 && m.room[I(x + 1, y + 1)] >= 0) good.push(c);
      }
    }
    const pool = good.length ? good : cand;
    if (!pool.length) return null;
    const c = rng.pick(pool);
    addDoor(c.x, c.y, !!n.vert, c.a, c.b);
  }
  // ---------- room graph: start, exit, critical path ----------
  const bfs = src => {
    const dist = new Array(rooms.length).fill(-1), par = new Array(rooms.length).fill(-1), pdoor = new Array(rooms.length).fill(-1);
    dist[src] = 0; const q = [src];
    while (q.length) { const r = q.shift(); for (const e of rooms[r].nb) if (dist[e.room] < 0) { dist[e.room] = dist[r] + 1; par[e.room] = r; pdoor[e.room] = e.door; q.push(e.room); } }
    return { dist, par, pdoor };
  };
  const argmax = arr => { let bi = 0; for (let i = 1; i < arr.length; i++) if (arr[i] > arr[bi]) bi = i; return bi; };
  let startId, exitId;
  if (def.arena) { exitId = rooms.findIndex(r => r.arena); startId = argmax(bfs(exitId).dist); }
  else { const b0 = bfs(rng.int(0, rooms.length - 1)); startId = argmax(b0.dist); exitId = argmax(bfs(startId).dist); }
  if (startId === exitId || rooms.length < 4) return null;
  const T = bfs(startId);
  if (T.dist.some(d => d < 0)) return null;
  const path = []; { let cur = exitId; while (cur !== startId) { path.unshift({ room: cur, door: T.pdoor[cur] }); cur = T.par[cur]; } }
  const onPath = new Set([startId, ...path.map(p => p.room)]);
  rooms.forEach(r => { r.dist = T.dist[r.id]; r.onPath = onPath.has(r.id); });
  m.startRoom = startId; m.exitRoom = exitId;
  // ---------- locks and keys ----------
  const nLocks = Math.min(def.k, Math.max(0, path.length - 1), 3);
  const colors = rng.shuffle([1, 2, 3]).slice(0, nLocks);
  const lockIdx = [];
  for (let i = 1; i <= nLocks; i++) {
    let idx = clamp(Math.round(i * path.length / (nLocks + 1)), 1, path.length - 1);
    while (lockIdx.includes(idx) && idx < path.length - 1) idx++;
    if (lockIdx.includes(idx)) return null;
    lockIdx.push(idx);
  }
  lockIdx.sort((a, b) => a - b).forEach((idx, i) => { m.doors[path[idx].door].lock = colors[i]; });
  const region = new Array(rooms.length).fill(-1); region[startId] = 0;
  { const q = [startId]; while (q.length) { const r = q.shift(); for (const e of rooms[r].nb) if (region[e.room] < 0) { region[e.room] = region[r] + (m.doors[e.door].lock ? 1 : 0); q.push(e.room); } } }
  rooms.forEach(r => { r.region = region[r.id]; });
  const used = new Set([startId, exitId]);
  const keyRooms = [];
  for (let i = 0; i < nLocks; i++) {
    const inReg = rooms.filter(r => region[r.id] === i && !used.has(r.id));
    const side = inReg.filter(r => !r.onPath);
    let pool = side.length ? side : inReg;
    if (!pool.length) pool = rooms.filter(r => region[r.id] === i);
    pool.sort((a, b) => T.dist[b.id] - T.dist[a.id]);
    used.add(pool[0].id); keyRooms.push({ room: pool[0].id, key: colors[i] });
  }
  const doorNear = (x, y, r) => { for (let yy = y - r; yy <= y + r; yy++) for (let xx = x - r; xx <= x + r; xx++) if (inb(xx, yy) && m.cell[I(xx, yy)] === 2) return true; return false; };
  // ---------- exit switch (the cat flap) ----------
  const entry = m.doors[T.pdoor[exitId]] || null;
  if (!def.arena) {
    const er = rooms[exitId]; const cand = [];
    for (let y = er.y; y < er.y + er.h; y++) for (let x = er.x; x < er.x + er.w; x++) for (let f = 0; f < 4; f++) {
      const wx = x + DX[f], wy = y + DY[f];
      if (!inb(wx, wy) || m.cell[I(wx, wy)] !== 1 || m.room[I(x, y)] !== er.id) continue;
      if (doorNear(wx, wy, 1)) continue;
      const bx = wx + DX[f], by = wy + DY[f];
      const behindSolid = !inb(bx, by) || m.cell[I(bx, by)] === 1;
      const dd = entry ? Math.abs(entry.x - x) + Math.abs(entry.y - y) : 0;
      cand.push({ x: wx, y: wy, fx: x, fy: y, face: (f + 2) % 4, score: (behindSolid ? 100 : 0) + dd + rng() });
    }
    if (!cand.length) return null;
    cand.sort((a, b) => b.score - a.score);
    const e = cand[0]; m.kind[I(e.x, e.y)] = 4; m.exit = e;
  }
  // ---------- secrets: dead end rooms behind fake walls, and alcoves in the outer wall ----------
  const secretAreas = m.secretAreas;
  let want = def.s;
  const deadEnds = rng.shuffle(rooms.filter(r => r.nb.length === 1 && !used.has(r.id) && !r.onPath && r.area <= 36 && !r.arena));
  for (const r of deadEnds) {
    if (want <= 0 || secretAreas.length >= Math.ceil(def.s / 2)) break;
    const d = m.doors[r.nb[0].door]; if (d.lock) continue;
    d.secret = true; r.secret = true; used.add(r.id);
    const cells = []; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) cells.push([x, y]);
    secretAreas.push({ type: 'room', room: r.id, cells, door: d.id }); want--;
  }
  const alcoveBusy = new Set();
  const tryAlcove = r => {
    const opts = [];
    if (r.x === B) for (let y = r.y + 1; y < r.y + r.h - 2; y++) opts.push({ side: 3, x: B - 1, y });
    if (r.x + r.w - 1 === W - B - 1) for (let y = r.y + 1; y < r.y + r.h - 2; y++) opts.push({ side: 1, x: W - B, y });
    if (r.y === B) for (let x = r.x + 1; x < r.x + r.w - 2; x++) opts.push({ side: 0, x, y: B - 1 });
    if (r.y + r.h - 1 === H - B - 1) for (let x = r.x + 1; x < r.x + r.w - 2; x++) opts.push({ side: 2, x, y: H - B });
    rng.shuffle(opts);
    for (const o of opts) {
      const cells = [];
      for (let a = 1; a <= 2; a++) for (let b = 0; b < 2; b++) {
        if (o.side === 3) cells.push([o.x - a, o.y + b]); else if (o.side === 1) cells.push([o.x + a, o.y + b]);
        else if (o.side === 0) cells.push([o.x + b, o.y - a]); else cells.push([o.x + b, o.y + a]);
      }
      let clash = false;
      for (const c of cells) { for (let ox = -2; ox <= 2 && !clash; ox++) for (let oy = -2; oy <= 2; oy++) if (alcoveBusy.has((c[0] + ox) + ',' + (c[1] + oy))) { clash = true; break; } if (clash) break; }
      if (clash) continue;
      const front = o.side === 3 ? [o.x + 1, o.y] : o.side === 1 ? [o.x - 1, o.y] : o.side === 0 ? [o.x, o.y + 1] : [o.x, o.y - 1];
      if (m.cell[I(o.x, o.y)] !== 1 || m.kind[I(o.x, o.y)] || m.room[I(front[0], front[1])] !== r.id || m.cell[I(front[0], front[1])] !== 0) continue;
      if (doorNear(front[0], front[1], 1) || doorNear(o.x, o.y, 1)) continue;
      let nearExit = false; for (const c of [[o.x, o.y], ...cells]) for (let f = 0; f < 4; f++) { const nx = c[0] + DX[f], ny = c[1] + DY[f]; if (inb(nx, ny) && m.kind[I(nx, ny)]) nearExit = true; }
      if (nearExit) continue;
      if (cells.some(c => !inb(c[0], c[1]) || c[0] < 1 || c[1] < 1 || c[0] > W - 2 || c[1] > H - 2)) continue;
      for (const c of cells) { m.cell[I(c[0], c[1])] = 0; m.room[I(c[0], c[1])] = r.id; alcoveBusy.add(c[0] + ',' + c[1]); }
      const d = addDoor(o.x, o.y, o.side === 1 || o.side === 3, r.id, -1); d.secret = true;
      return { type: 'alcove', room: r.id, cells, door: d.id, side: o.side };
    }
    return null;
  };
  // the arena alcove first when the boss guards a hidden BFG (E4M8)
  const alcoveRooms = rng.shuffle(rooms.filter(r => !r.secret && r.id !== startId));
  if (def.bfgBehindBoss) { const ar = rooms[exitId]; alcoveRooms.splice(alcoveRooms.indexOf(ar), 1); alcoveRooms.unshift(ar); }
  for (const r of alcoveRooms) { if (want <= 0) break; const a = tryAlcove(r); if (a) { secretAreas.push(a); want--; } }
  if (want > 0) { const a = tryAlcove(rooms[startId]); if (a) { secretAreas.push(a); want--; } }
  secretAreas.forEach((sa, i) => { for (const c of sa.cells) m.sec[I(c[0], c[1])] = i + 1; });
  // secret exit (Doom: E1M3, E2M5, E3M6, E4M2)
  if (def.secretExit) {
    let placed = false;
    for (const sa of secretAreas) {
      for (const c of sa.cells) {
        for (let f = 0; f < 4 && !placed; f++) {
          const wx = c[0] + DX[f], wy = c[1] + DY[f];
          if (!inb(wx, wy) || m.cell[I(wx, wy)] !== 1 || m.kind[I(wx, wy)] || doorNear(wx, wy, 1)) continue;
          const bx = wx + DX[f], by = wy + DY[f];
          if (inb(bx, by) && m.cell[I(bx, by)] !== 1) continue;
          m.kind[I(wx, wy)] = 5; m.sexit = { x: wx, y: wy, fx: c[0], fy: c[1], face: (f + 2) % 4 }; placed = true;
        }
        if (placed) break;
      }
      if (placed) { sa.hasExit = true; break; }
    }
    if (!placed) return null;
  }
  // ---------- themes, lights ----------
  rooms.forEach(r => {
    const tn = r.arena ? def.themes[0] : rng.pick(def.themes), th = THEMES[tn];
    r.theme = tn; r.outdoor = !!th.outdoor;
    r.wall = WT[rng.pick(th.walls)]; r.floor = FT[rng.pick(th.floors)]; r.ceil = FT[rng.pick(th.ceil)]; r.furnTex = WT[rng.pick(th.furn)];
    let L = rng.range(def.light[0], def.light[1]);
    if (th.dark && rng() < 0.6) L = rng.range(0.32, 0.5); else if (rng() < def.dark) L = rng.range(0.3, 0.46);
    if (r.outdoor) L = Math.max(L, 0.66);
    r.light = L; r.lfx = rng() < def.flicker ? rng.int(1, 3) : 0;
    if (r.id === startId) { r.light = Math.max(L, 0.82); r.lfx = 0; }
    if (r.arena) { r.light = Math.max(L, 0.7); }
  });
  // ---------- furniture (full height blocks: a cat's eye view) ----------
  const roomOK = r => {
    let total = 0, first = -1;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { const c = I(x, y); if (m.cell[c] === 0) { total++; if (first < 0) first = c; } }
    if (first < 0) return false;
    const seen = new Set([first]), q = [first];
    while (q.length) { const c = q.pop(), x = c % W, y = (c / W) | 0; for (let f = 0; f < 4; f++) { const nx = x + DX[f], ny = y + DY[f]; if (nx < r.x || ny < r.y || nx >= r.x + r.w || ny >= r.y + r.h) continue; const n = I(nx, ny); if (m.cell[n] === 0 && !seen.has(n)) { seen.add(n); q.push(n); } } }
    return seen.size === total;
  };
  for (const r of rooms) {
    if (r.secret || r.w < 6 || r.h < 6 || rng() > (r.arena ? 1 : def.furn)) continue;
    const pts = [];
    const pat = r.arena ? 'pillars' : rng.pick(['pillars', 'island', 'shelf', 'rows']);
    if (pat === 'pillars') { const ox = Math.max(1, Math.floor(r.w / 4)), oy = Math.max(1, Math.floor(r.h / 4)); pts.push([r.x + ox, r.y + oy], [r.x + r.w - 1 - ox, r.y + oy], [r.x + ox, r.y + r.h - 1 - oy], [r.x + r.w - 1 - ox, r.y + r.h - 1 - oy]); }
    else if (pat === 'island') { const iw = r.w >= 9 ? 3 : 2, ih = r.h >= 9 ? 2 : 1, cx = r.x + Math.floor((r.w - iw) / 2), cy = r.y + Math.floor((r.h - ih) / 2); for (let y = 0; y < ih; y++) for (let x = 0; x < iw; x++) pts.push([cx + x, cy + y]); }
    else if (pat === 'shelf') { if (r.w >= r.h) { const y = r.y + Math.floor(r.h / 2); for (let x = r.x + 2; x < r.x + r.w - 2; x++) if ((x - r.x) % 4 !== 1) pts.push([x, y]); } else { const x = r.x + Math.floor(r.w / 2); for (let y = r.y + 2; y < r.y + r.h - 2; y++) if ((y - r.y) % 4 !== 1) pts.push([x, y]); } }
    else { for (let x = r.x + 2; x < r.x + r.w - 2; x += 3) { pts.push([x, r.y + 1]); pts.push([x, r.y + r.h - 2]); } }
    const put = pts.filter(([x, y]) => m.cell[I(x, y)] === 0 && !doorNear(x, y, 1) && m.room[I(x, y)] === r.id);
    if (!put.length) continue;
    for (const [x, y] of put) { m.cell[I(x, y)] = 1; m.furn[I(x, y)] = 1; }
    if (!roomOK(r)) for (const [x, y] of put) { m.cell[I(x, y)] = 0; m.furn[I(x, y)] = 0; }
  }
  // ---------- hazards (Doom nukage: here mop water, hot sauce, litter sludge) ----------
  if (def.hazard) for (const r of rooms) {
    if (r.id === startId || r.secret || r.arena || r.w < 5 || r.h < 5 || rng() > def.hazard) continue;
    const t = HZ[def.hz];
    for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) { const c = I(x, y); if (m.cell[c] === 0) { m.hz[c] = t; m.ftex[c] = FT[def.hz]; } }
    r.hazard = t;
  }
  // ---------- teleporters (laundry chutes) ----------
  if (def.tele) {
    const byReg = {};
    rooms.forEach(r => { if (r.id !== startId && r.id !== exitId && !r.secret && !r.arena && r.area >= 20) (byReg[r.region] = byReg[r.region] || []).push(r); });
    const regs = Object.values(byReg).filter(a => a.length >= 2);
    if (regs.length) {
      const grp = rng.pick(regs); rng.shuffle(grp);
      const pads = [];
      for (const r of grp.slice(0, 2)) { for (let t = 0; t < 60; t++) { const x = rng.int(r.x + 1, r.x + r.w - 2), y = rng.int(r.y + 1, r.y + r.h - 2), c = I(x, y); if (m.cell[c] === 0 && !doorNear(x, y, 1)) { pads.push(c); break; } } }
      if (pads.length === 2) { m.tele[pads[0]] = pads[1]; m.tele[pads[1]] = pads[0]; for (const c of pads) { m.ftex[c] = FT.chute; m.hz[c] = 0; } }
    }
  }
  // ---------- fill cell textures and light ----------
  for (let c = 0; c < N; c++) {
    if (m.cell[c] === 1) continue;
    let r;
    if (m.cell[c] === 2) { const d = m.doors[m.doorAt[c]]; r = rooms[d.ra]; const r2 = d.rb >= 0 ? rooms[d.rb] : r; m.light[c] = Math.round(Math.max(r.light, r2.light) * 255); }
    else { r = rooms[m.room[c]]; m.light[c] = Math.round(r.light * 255); m.lfx[c] = r.lfx; }
    if (m.ftex[c] === 255) m.ftex[c] = r.floor;
    m.ctex[c] = r.ceil;
  }
  // wall faces
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = I(x, y); if (m.cell[c] !== 1) continue;
    for (let f = 0; f < 4; f++) {
      const nx = x + DX[f], ny = y + DY[f]; if (!inb(nx, ny)) continue;
      const n = I(nx, ny);
      if (m.cell[n] === 0) { const r = rooms[m.room[n]]; m.wtex[c * 4 + f] = m.furn[c] ? r.furnTex : r.wall; }
      else if (m.cell[n] === 2) m.wtex[c * 4 + f] = WT.frame;
    }
  }
  if (m.exit) m.wtex[I(m.exit.x, m.exit.y) * 4 + m.exit.face] = WT.exit;
  if (m.sexit) m.wtex[I(m.sexit.x, m.sexit.y) * 4 + m.sexit.face] = WT.sexit;
  for (const d of m.doors) {
    const ax = d.vplane ? d.x - 1 : d.x, ay = d.vplane ? d.y : d.y - 1, bx = d.vplane ? d.x + 1 : d.x, by = d.vplane ? d.y : d.y + 1;
    if (d.secret) { const ra = rooms[m.room[I(ax, ay)]], rb = rooms[m.room[I(bx, by)]]; d.texA = ra ? ra.wall : WT.wood; d.texB = rb ? rb.wall : WT.wood; }
    else if (d.lock) d.texA = d.texB = WT['door' + 'BYR'[d.lock - 1]];
  }
  // ---------- things ----------
  const occ = new Uint8Array(N);
  const okCell = (x, y, avoidHz) => { const c = I(x, y); return m.cell[c] === 0 && !occ[c] && !(avoidHz && m.hz[c]) && m.tele[c] < 0 && !doorNear(x, y, 1); };
  const freeCell = (r, avoidHz = true) => { for (let t = 0; t < 50; t++) { const x = rng.int(r.x, r.x + r.w - 1), y = rng.int(r.y, r.y + r.h - 1); if (okCell(x, y, avoidHz)) { occ[I(x, y)] = 1; return { x: x + 0.5, y: y + 0.5 }; } } return null; };
  const centerCell = r => { const cx = r.x + (r.w >> 1), cy = r.y + (r.h >> 1); for (let rad = 0; rad < 8; rad++) for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) { const x = cx + dx, y = cy + dy; if (x < r.x || y < r.y || x >= r.x + r.w || y >= r.y + r.h) continue; if (okCell(x, y, true)) { occ[I(x, y)] = 1; return { x: x + 0.5, y: y + 0.5 }; } } return freeCell(r, false); };
  const wallCell = r => { for (let t = 0; t < 60; t++) { const x = rng.int(r.x, r.x + r.w - 1), y = rng.int(r.y, r.y + r.h - 1); let wall = false; for (let f = 0; f < 4; f++) if (m.cell[I(x + DX[f], y + DY[f])] === 1) wall = true; if (wall && okCell(x, y, true)) { occ[I(x, y)] = 1; return { x: x + 0.5, y: y + 0.5 }; } } return null; };
  const add = (kind, id, pos, mask = 7, extra) => { if (!pos) return null; const t = Object.assign({ kind, id, x: pos.x, y: pos.y, mask }, extra || {}); m.things.push(t); return t; };
  // player start
  const sr = rooms[startId]; const sp = centerCell(sr); if (!sp) return null;
  const firstDoor = path.length ? m.doors[path[0].door] : null;
  m.start = { x: sp.x, y: sp.y, a: firstDoor ? Math.atan2(firstDoor.y + 0.5 - sp.y, firstDoor.x + 0.5 - sp.x) : 0 };
  for (let f = 0; f < 4; f++) { const c = I(Math.floor(sp.x) + DX[f], Math.floor(sp.y) + DY[f]); occ[c] = 1; }
  // keys
  for (const kr of keyRooms) if (!add('item', 'bell' + kr.key, centerCell(rooms[kr.room]))) return null;
  // weapons: the first one early, the rest along the way
  const early = rooms.filter(r => r.region === 0 && r.id !== startId && !r.secret).sort((a, b) => a.dist - b.dist);
  def.weapons.forEach((w, i) => {
    const pool = i === 0 ? (early.length ? [early[0]] : [sr]) : rooms.filter(r => !r.secret && r.id !== startId && (r.region <= i || rng() < 0.3));
    add('item', w, freeCell(rng.pick(pool.length ? pool : [sr])) || freeCell(sr));
  });
  // secret stashes
  const loot = def.secret.slice();
  secretAreas.forEach((sa, i) => {
    const want = [];
    if (def.bfgBehindBoss && i === 0) { want.push(...loot.splice(0, 3)); }
    else { if (loot.length) want.push(loot.shift()); want.push(rng.pick(['wetfood', 'hairbox', 'kibblebag', 'tunacrate', 'box', 'crumb'])); }
    if (i === secretAreas.length - 1) want.push(...loot.splice(0));
    const cells = rng.shuffle(sa.cells.slice()).filter(([x, y]) => m.cell[I(x, y)] === 0 && !occ[I(x, y)] && !doorNear(x, y, 0));
    want.forEach((id, k) => { const c = cells[k % Math.max(1, cells.length)]; if (!c) return; occ[I(c[0], c[1])] = 1; add('item', id, { x: c[0] + 0.5 + (k >= cells.length ? 0.25 : 0), y: c[1] + 0.5 }); });
  });
  // monsters
  const maxDist = Math.max(1, ...T.dist);
  const monHP = new Array(rooms.length).fill(0);
  for (const r of rooms) {
    if (r.id === startId) continue;
    let n = Math.round(r.area * def.d * rng.range(0.7, 1.35));
    if (r.secret) n = Math.min(n, rng.int(0, 2));
    if (r.arena) n = Math.round(n * 0.7);
    const f = T.dist[r.id] / maxDist;
    for (let i = 0; i < n; i++) {
      const w = {}; for (const k in def.roster) w[k] = def.roster[k] * (MONS[k].tier <= 1.5 + f * 4 ? 1 : 0.12);
      const t = rng.wpick(w), mask = i < Math.ceil(n * 0.45) ? 7 : i < Math.ceil(n * 0.75) ? 6 : 4;
      const pos = freeCell(r, !MONS[t].fly); if (!pos) continue;
      add('mon', t, pos, mask, { a: rng() * TAU, ambush: rng() < 0.15 });
      if (mask & 2) monHP[r.id] += MONS[t].hp;
    }
  }
  if (def.arena) {
    const ar = rooms[exitId];
    def.bosses.forEach((b, i) => {
      const fx = ar.x + ar.w * (0.3 + 0.4 * ((i + 1) / (def.bosses.length + 1))), fy = ar.y + ar.h * 0.5;
      let pos = null;
      for (let t = 0; t < 80 && !pos; t++) { const x = Math.floor(fx + rng.range(-2, 2)), y = Math.floor(fy + rng.range(-3, 3)); if (x >= ar.x + 1 && y >= ar.y + 1 && x < ar.x + ar.w - 1 && y < ar.y + ar.h - 1 && okCell(x, y, true)) { occ[I(x, y)] = 1; pos = { x: x + 0.5, y: y + 0.5 }; } }
      if (!pos) pos = freeCell(ar); if (!pos) return;
      add('mon', b, pos, 7, { a: 0, boss: true });
      monHP[ar.id] += MONS[b].hp;
    });
  }
  if (def.extraBoss) {
    const big = rooms.filter(r => !r.secret && r.id !== startId && r.region === Math.max(...rooms.map(q => q.region)) && r.area >= 30).sort((a, b) => b.area - a.area)[0] || rooms.filter(r => !r.secret && r.id !== startId).sort((a, b) => b.area - a.area)[0];
    const p = centerCell(big); if (p) { add('mon', def.extraBoss, p, 7, { a: 0 }); monHP[big.id] += 2000; }
  }
  // ammo, health, bonuses
  const ammoTypes = ['hair', 'kibble'];
  if (def.ep > 0 || def.idx >= 2 || def.weapons.includes('w_tuna')) ammoTypes.push('tuna');
  if (def.ep > 0) ammoTypes.push('batt');
  const ammoItem = { hair: ['hairclump', 'hairbox'], kibble: ['kibblescoop', 'kibblebag'], tuna: ['tunacan', 'tunacrate'], batt: ['battery', 'battpack'] };
  for (const r of rooms) {
    if (r.secret) continue;
    const hp = monHP[r.id];
    const nA = clamp(Math.round(hp / 150 + rng.range(0, 1.3)), r.id === startId ? 1 : 0, 5);
    for (let i = 0; i < nA; i++) { const at = rng.pick(ammoTypes); add('item', ammoItem[at][rng() < 0.2 ? 1 : 0], freeCell(r)); }
    const nH = clamp(Math.round(hp / 280 + rng.range(-0.3, 0.9)), 0, 3);
    for (let i = 0; i < nH; i++) add('item', rng() < 0.7 ? 'treat' : 'wetfood', freeCell(r));
    if (rng() < 0.45) for (let i = 0, k = rng.int(1, 4); i < k; i++) add('item', rng() < 0.5 ? 'crumb' : 'sock', freeCell(r, false));
    if (rng() < 0.07) add('item', 'box', freeCell(r));
  }
  // powerups
  for (const p of def.powers) {
    let pool = rooms.filter(r => !r.secret && r.id !== startId);
    if (p === 'booties') { const hzRooms = rooms.filter(r => r.hazard); const near = rooms.filter(r => !r.hazard && !r.secret && r.nb.some(e => rooms[e.room].hazard)); if (near.length) pool = near; else if (!hzRooms.length) pool = pool; }
    add('item', p, freeCell(rng.pick(pool)));
  }
  // props (stuff to knock over) and shaken soda (Doom's exploding barrels)
  for (const r of rooms) {
    if (r.secret) continue;
    const kinds = PROP_BY_THEME[r.theme] || ['vase'];
    const n = rng.int(0, r.area > 40 ? 4 : 2);
    for (let i = 0; i < n; i++) { const k = rng.pick(kinds); if (k === 'soda' && r.id === startId) continue; add('prop', k, wallCell(r)); }
    if (r.id !== startId && rng() < def.soda) { const p = freeCell(r); if (p) { add('prop', 'soda', p); for (let i = 0; i < rng.int(1, 2); i++) { const q = { x: p.x + rng.pick([-1, 1]), y: p.y + rng.pick([-1, 0, 1]) }; if (okCell(Math.floor(q.x), Math.floor(q.y), false)) { occ[I(Math.floor(q.x), Math.floor(q.y))] = 1; add('prop', 'soda', q); } } } }
  }
  m.region = region; m.path = path; m.keyRooms = keyRooms;
  addHeights(m, def, rng);
  addTorches(m, rng);
  return m;
}

// ---------------------------------------------------------------- braziers: the light sources of the dungeon
function addTorches(m, rng) {
  const { W, H } = m, I = (x, y) => y * W + x; m.torches = [];
  const nearDoor = c => { for (let f = 0; f < 4; f++) if (m.cell[c + DX[f] + DY[f] * W] === 2) return true; return false; };
  for (const r of m.rooms) {
    const want = r.area < 30 ? 1 : r.area < 70 ? 2 : r.area < 120 ? 3 : 4, cands = [];
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      const c = I(x, y); if (m.cell[c] !== 0 || m.room[c] !== r.id || m.stair[c] || m.liftAt[c] >= 0 || m.tele[c] >= 0 || m.hz[c] || m.kind[c] || nearDoor(c)) continue;
      if ((m.exit && m.exit.fx === x && m.exit.fy === y) || (m.sexit && m.sexit.fx === x && m.sexit.fy === y)) continue;
      for (let f = 0; f < 4; f++) if (m.cell[I(x + DX[f], y + DY[f])] === 1) { cands.push({ x: x + 0.5 + DX[f] * 0.36, y: y + 0.5 + DY[f] * 0.36, room: r.id }); break; }
    }
    rng.shuffle(cands); const got = [];
    for (const c of cands) { if (got.length >= want) break; if (got.every(g => Math.hypot(g.x - c.x, g.y - c.y) > 3.5)) got.push(c); }
    for (const g of got) m.torches.push(g);
  }
}
// ---------------------------------------------------------------- floors, ceilings, stairs and lifts
// Doom levels are sectors with their own floor and ceiling heights. Here every cell carries one of each.
// Heights are in cells (one cell = 64 Doom units). STEP_MAX is Doom's 24 unit step limit from p_map.c.
const STEP_MAX = 24 / 64, STAIR = 8 / 64;
function addHeights(m, def, rng) {
  const { W, H } = m, N = W * H, I = (x, y) => y * W + x, rooms = m.rooms;
  m.fh = new Float32Array(N); m.ch = new Float32Array(N).fill(1); m.rtex = new Uint8Array(N); m.stair = new Uint8Array(N); m.liftAt = new Int16Array(N).fill(-1); m.lifts = [];
  for (let c = 0; c < N; c++) { const r = m.room[c]; m.rtex[c] = r >= 0 ? rooms[r].wall : WT.frame; }
  for (const d of m.doors) { const r = rooms[d.ra]; if (r) m.rtex[I(d.x, d.y)] = r.wall; }
  const flat = !!def.arena || def.flat;
  const level = new Array(rooms.length).fill(null);
  const doorTouch = (c, except) => { for (let f = 0; f < 4; f++) { const n = c + DX[f] + DY[f] * W; if (m.cell[n] === 2 && m.doorAt[n] !== except) return true; } return false; };
  const freeStrip = (d, dx, dy, n, rid) => {
    const out = [];
    for (let i = 1; i <= n; i++) {
      const x = d.x + dx * i, y = d.y + dy * i; if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return null;
      const c = I(x, y);
      if (m.cell[c] !== 0 || m.room[c] !== rid || m.tele[c] >= 0 || m.kind[c] || m.hz[c] || m.stair[c] || m.liftAt[c] >= 0 || m.sec[c]) return null;
      if (i < n && doorTouch(c, d.id)) return null;
      if (m.exit && m.exit.fx === x && m.exit.fy === y) return null;
      if (m.sexit && m.sexit.fx === x && m.sexit.fy === y) return null;
      if (Math.floor(m.start.x) === x && Math.floor(m.start.y) === y) return null;
      out.push(c);
    }
    return out;
  };
  // build the change of level for door d, walking from the known side (height ha) into room rid (height hb)
  const connect = (d, rid, ha, hb) => {
    let dx = 0, dy = 0;
    for (let f = 0; f < 4; f++) { const n = I(d.x + DX[f], d.y + DY[f]); if (m.cell[n] === 0 && m.room[n] === rid) { dx = DX[f]; dy = DY[f]; } }
    if (!dx && !dy) return false;
    const diff = hb - ha, steps = Math.round(Math.abs(diff) / STAIR);
    if (steps === 0) return true;
    if (Math.abs(diff) >= 0.74) {            // a lift, like Doom's "lower, wait, raise" platforms
      const cells = freeStrip(d, dx, dy, 2, rid); if (!cells) return false;
      const c = cells[0], lo = Math.min(ha, hb), hi = Math.max(ha, hb);
      m.liftAt[c] = m.lifts.length; m.lifts.push({ id: m.lifts.length, cell: c, x: c % W, y: (c / W) | 0, lo, hi, z: hi, state: 0, t: 0 }); m.fh[c] = hi;
      return true;
    }
    const cells = freeStrip(d, dx, dy, steps, rid); if (!cells) return false;
    for (let i = 0; i < steps - 1; i++) { m.fh[cells[i]] = ha + Math.sign(diff) * STAIR * (i + 1); m.stair[cells[i]] = 1; }
    return true;
  };
  const setRoom = (rid, h) => { level[rid] = h; for (let c = 0; c < N; c++) if (m.room[c] === rid && m.cell[c] === 0) m.fh[c] = h; };
  setRoom(m.startRoom, flat ? 0 : 0.5);
  const q = [m.startRoom];
  const opts = [0.5, -0.5, 0.25, -0.25, 0.375, -0.375, 0.5, -0.5, 0.25, -0.25, 0.75, -1];
  while (q.length) {
    const ra = q.shift(), ha = level[ra];
    for (const e of rooms[ra].nb) {
      const d = m.doors[e.door], rb = e.room;
      if (level[rb] !== null) {                // a loop in the floor plan: both sides already have a height
        if (d.hdone) continue; d.hdone = true;
        const hb = level[rb];
        if (Math.abs(hb - ha) > 1e-6) { m.fh[I(d.x, d.y)] = ha; if (!connect(d, rb, ha, hb)) { m.fh[I(d.x, d.y)] = hb; if (!connect(d, ra, hb, ha)) throw new Error('heights: cannot join loop'); } }
        else m.fh[I(d.x, d.y)] = ha;
        continue;
      }
      d.hdone = true; m.fh[I(d.x, d.y)] = ha;
      let done = false;
      if (!flat && !rooms[rb].arena && !d.secret && rng.chance(0.72)) {
        for (const o of rng.shuffle(opts.slice())) {
          const hb = ha + o; if (hb < 0 || hb > 1.5) continue;
          setRoom(rb, hb);
          if (connect(d, rb, ha, hb)) { done = true; break; }
        }
      }
      if (!done) setRoom(rb, ha);
      q.push(rb);
    }
  }
  for (let r = 0; r < rooms.length; r++) if (level[r] === null) setRoom(r, 0);
  for (const d of m.doors) if (!d.hdone) { const r = d.ra >= 0 ? d.ra : d.rb; m.fh[I(d.x, d.y)] = level[r] || 0; }
  // ceilings: bigger rooms get taller, doors and alcoves stay low so you see a lintel above them
  for (const r of rooms) {
    const tall = flat ? 1 : r.area >= 90 ? rng.pick([1.5, 1.75, 2]) : r.area >= 42 ? rng.pick([1.25, 1.5]) : rng.pick([1, 1, 1.25]);
    r.floorH = level[r.id]; r.ceilH = level[r.id] + tall;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { const c = I(x, y); if (m.cell[c] === 0 && m.room[c] === r.id) m.ch[c] = m.ctex[c] === SKY ? level[r.id] + 2 : r.ceilH; }
  }
  for (let c = 0; c < N; c++) {
    if (m.cell[c] === 2) m.ch[c] = m.fh[c] + 1;
    else if (m.cell[c] === 0 && m.room[c] >= 0) { const r = rooms[m.room[c]], x = c % W, y = (c / W) | 0; if (x < r.x || y < r.y || x >= r.x + r.w || y >= r.y + r.h) m.ch[c] = m.fh[c] + 1; }
  }
  if (flat) return;
  // puddles and sludge sit in a shallow basin, the way Doom sinks its nukage
  for (let c = 0; c < N; c++) if (m.hz[c] && m.cell[c] === 0 && !m.stair[c] && m.liftAt[c] < 0) m.fh[c] -= STAIR;
  // a raised platform in the larger rooms
  for (const r of rooms) {
    if (r.area < 48 || r.secret || !rng.chance(0.6)) continue;
    for (let t = 0; t < 12; t++) {
      const w = rng.int(2, 3), h = rng.int(2, 3), x0 = rng.int(r.x + 1, r.x + r.w - w - 1), y0 = rng.int(r.y + 1, r.y + r.h - h - 1); let ok = x0 >= r.x + 1 && y0 >= r.y + 1;
      for (let y = y0 - 1; y <= y0 + h && ok; y++) for (let x = x0 - 1; x <= x0 + w; x++) { const c = I(x, y); if (m.cell[c] !== 0 || m.stair[c] || m.liftAt[c] >= 0 || m.hz[c] || m.tele[c] >= 0 || m.room[c] !== r.id) { ok = false; break; } }
      if (!ok) continue;
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) m.fh[I(x, y)] += 2 * STAIR;
      break;
    }
  }
  // furniture props would block a one cell wide staircase, so they move out of the way
  m.things = m.things.filter(t => !(t.kind === 'prop' && (m.stair[I(Math.floor(t.x), Math.floor(t.y))] || m.liftAt[I(Math.floor(t.x), Math.floor(t.y))] >= 0)));
}

function validateMap(m) {
  const { W, H } = m, N = W * H, I = (x, y) => y * W + x;
  const keyAt = new Map();
  for (const t of m.things) {
    const c = I(Math.floor(t.x), Math.floor(t.y));
    if (t.x < 1 || t.y < 1 || t.x >= W - 1 || t.y >= H - 1 || m.cell[c] !== 0) return { ok: false, reason: 'thing in wall: ' + t.id };
    if (t.kind === 'item' && ITEMS[t.id].type === 'key') keyAt.set(c, ITEMS[t.id].key);
  }
  const sc = I(Math.floor(m.start.x), Math.floor(m.start.y));
  if (m.cell[sc] !== 0) return { ok: false, reason: 'bad start' };
  const keys = new Set(); let seen;
  for (let iter = 0; iter < 6; iter++) {
    seen = new Uint8Array(N); seen[sc] = 1; const q = [sc]; let got = false;
    while (q.length) {
      const c = q.pop();
      if (keyAt.has(c) && !keys.has(keyAt.get(c))) { keys.add(keyAt.get(c)); got = true; }
      const x = c % W, y = (c / W) | 0;
      for (let f = 0; f < 4; f++) {
        const nx = x + DX[f], ny = y + DY[f]; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const n = I(nx, ny); if (seen[n] || m.cell[n] === 1) continue;
        if (m.fh && m.liftAt[n] < 0 && m.liftAt[c] < 0 && m.fh[n] - m.fh[c] > STEP_MAX + 1e-6) continue;
        if (m.cell[n] === 2) { const d = m.doors[m.doorAt[n]]; if (d.secret || (d.lock && !keys.has(d.lock))) continue; }
        seen[n] = 1; q.push(n);
      }
    }
    if (!got) break;
  }
  for (const d of m.doors) if (d.lock && !keys.has(d.lock)) return { ok: false, reason: 'key unreachable ' + d.lock };
  if (m.exit) { if (!seen[I(m.exit.fx, m.exit.fy)]) return { ok: false, reason: 'exit unreachable' }; }
  else { const ar = m.rooms.find(r => r.arena); let ok = false; if (ar) for (let y = ar.y; y < ar.y + ar.h && !ok; y++) for (let x = ar.x; x < ar.x + ar.w; x++) if (seen[I(x, y)]) { ok = true; break; } if (!ok) return { ok: false, reason: 'arena unreachable' }; }
  for (const r of m.rooms) { if (r.secret) continue; let ok = false; for (let y = r.y; y < r.y + r.h && !ok; y++) for (let x = r.x; x < r.x + r.w; x++) if (seen[I(x, y)]) { ok = true; break; } if (!ok) return { ok: false, reason: 'room unreachable ' + r.id }; }
  if (m.def.secretExit && !m.sexit) return { ok: false, reason: 'no secret exit' };
  if (m.secretAreas.length < Math.min(1, m.def.s)) return { ok: false, reason: 'no secrets' };
  return { ok: true };
}
