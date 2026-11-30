// ===================== game.js : the simulation =====================
const SETTINGS = { gore: 1, autofire: false, sens: 1, music: 0.55, sfx: 0.9, bob: true, lefty: false, aimAssist: true, shake: true, sharp: true };
const G = {
  mode: 'title', map: null, def: null, t: 0, skill: 2, P: null, maple: null, mons: [], projs: [], items: [], props: [], parts: [], splats: [], corpses: [], fx: [],
  msgs: [], center: null, stats: null, flowP: null, flowM: null, flowCellP: -1, flowCellM: -1, seen: null, floorplan: false, cheat: { god: false, noclip: false, used: false },
  nextId: 1, tally: null, endT: 0, bossDown: 0, exitTaken: null, run: null, events: [], automap: false, shake: 0, dmgFx: 0, pickFx: 0, decals: 0,
};
function sfx(name, x, y) { if (typeof SFX !== 'undefined' && SFX.play) SFX.play(name, x, y); }
function msg(text) { G.msgs.unshift({ text, t: 3.2 }); if (G.msgs.length > 3) G.msgs.length = 3; }
function center(text, dur = 1.6, col = '#ffe14a') { G.center = { text, t: dur, col: hx(col) }; }
function cellOf(x, y) { return Math.floor(y) * G.map.W + Math.floor(x); }
function newPlayer() {
  return { x: 0, y: 0, a: 0, z: 0.4, hp: 100, armor: 0, armorCls: 0, ammo: { hair: 50, kibble: 0, tuna: 0, batt: 0 }, backpack: false, weapons: { claws: true, blaster: true }, cur: 'blaster', next: null, wstate: 'up', wtimer: 0, cool: 0, fireT: 0, swing: 0,
    keys: [false, false, false, false], pw: { nine: 0, stripes: 0, booties: 0, eyes: 0, catnip: false, berserkTint: 0 },
    bob: 0, bobAmt: 0, vx: 0, vy: 0, hurtT: 0, grinT: 0, rageT: 0, lookT: 0, look: 'idle', dead: false, deadT: 0, hzT: 0, charge: 0, teleCD: 0, fireHeld: 0, aimTarget: null };
}
const maxAmmo = (P, k) => AMMO[k].max * (P.backpack ? 2 : 1);
function snapshot(P) { return JSON.parse(JSON.stringify({ hp: P.hp, armor: P.armor, armorCls: P.armorCls, ammo: P.ammo, backpack: P.backpack, weapons: P.weapons, cur: P.cur })); }

// ---------------------------------------------------------------- map start
function startMap(id, carry) {
  const def = mapDef(id), m = genMap(def), sk = SKILLS[G.skill];
  Object.assign(G, { def, map: m, t: 0, mons: [], projs: [], items: [], props: [], parts: [], splats: [], corpses: [], fx: [], msgs: [], center: null, tally: null, endT: 0, bossDown: 0, exitTaken: null, automap: false, floorplan: false, shake: 0, bigShake: 0, dmgFx: 0, pickFx: 0, decals: 0, mapleEvt: null, maple: null, freezeT: 0, bossAwake: null, deathShown: false, mapleMeter: id === 'E1M1' ? 55 : 20, mapleReadyShown: false });
  G.cheat.god = false; G.cheat.noclip = false; G.cheat.used = !!(G.run && G.run.cheated);
  ART.walls.length = WALL_TEX.length;
  for (const t of m.things) {
    if (!(t.mask & sk.flag)) continue;
    if (t.kind === 'mon') spawnMonster(t.id, t.x, t.y, t.a || 0, t);
    else if (t.kind === 'item') G.items.push({ id: t.id, x: t.x, y: t.y, def: ITEMS[t.id], taken: false, ph: rnd() * TAU });
    else G.props.push({ id: t.id, x: t.x, y: t.y, def: PROPS[t.id], hp: PROPS[t.id].hp, broken: false });
  }
  G.stats = { kills: 0, killsTotal: G.mons.filter(q => q.d.count !== false).length, items: 0, itemsTotal: G.items.filter(i => i.def.count).length, secrets: 0, secretsTotal: m.secretAreas.length,
    mischief: 0, mischiefTotal: G.props.length, time: 0, points: 0, combo: 0, comboT: 0, maxCombo: 0, mapleKills: 0 };
  G.secretFound = new Uint8Array(m.secretAreas.length + 1);
  const P = G.P = newPlayer();
  if (carry) { Object.assign(P, JSON.parse(JSON.stringify(carry))); }
  P.x = m.start.x; P.y = m.start.y; P.a = m.start.a;
  if (!P.weapons[P.cur]) P.cur = 'blaster';
  G.run.carry = snapshot(P);
  G.run.mapStartScore = G.run.score;
  // Maple is asleep upstairs until things go wrong
  G.seen = new Uint8Array(m.W * m.H);
  G.flowCellP = G.flowCellM = -1; updateFlows(true);
  G.mode = 'play';
  msg(def.id + ': ' + def.name);
  if (def.arena) center(def.bossName + '!', 3, '#ff5a4a');
  G.events.push({ type: 'mapStart', id });
}

// ---------------------------------------------------------------- world queries
function solidAt(x, y) {
  const m = G.map, ix = Math.floor(x), iy = Math.floor(y);
  if (ix < 0 || iy < 0 || ix >= m.W || iy >= m.H) return true;
  const c = iy * m.W + ix, k = m.cell[c];
  if (k === 0) return false; if (k === 1) return true;
  return m.doors[m.doorAt[c]].open < 0.85;
}
// ---- heights. Floors and ceilings are per cell; STEP_MAX is Doom's 24 unit step (p_map.c).
function fhAt(x, y) { const m = G.map, ix = Math.floor(x), iy = Math.floor(y); if (ix < 0 || iy < 0 || ix >= m.W || iy >= m.H) return 0; return m.fh[iy * m.W + ix]; }
function entZ(e) { return e.fz !== undefined ? e.fz : fhAt(e.x, e.y); }
// like Doom, a thing stands on the highest floor it touches
function floorUnder(x, y, r) { let h = -9; for (let i = 0; i < 4; i++) { const px = x + (i & 1 ? r : -r), py = y + (i & 2 ? r : -r); if (!solidAt(px, py)) { const f = fhAt(px, py); if (f > h) h = f; } } return h < -8 ? fhAt(x, y) : h; }
function stepBlocked(x, y, r, e) {
  for (let i = 0; i < 4; i++) {
    const px = x + (i & 1 ? r : -r), py = y + (i & 2 ? r : -r);
    if (solidAt(px, py)) return true;
    if (e.fz === undefined || e.noStep) continue;
    const f = fhAt(px, py);
    if (f - e.fz > STEP_MAX + 1e-4) return true;                          // too tall to step up
    if (e.dropMax !== undefined && e.fz - f > e.dropMax + 1e-4) return true; // monsters will not walk off a ledge
  }
  return false;
}
function blockedCircle(x, y, r) { return solidAt(x - r, y - r) || solidAt(x + r, y - r) || solidAt(x - r, y + r) || solidAt(x + r, y + r); }
function los(ax, ay, bx, by, za, zb) { const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy); if (d < 0.01) return true; if (za === undefined) za = fhAt(ax, ay) + 0.4; if (zb === undefined) zb = fhAt(bx, by) + 0.4; const h = castRay(G.map, ax, ay, dx / d, dy / d, d, za, (zb - za) / d); return h.d >= d - 0.02; }
function rayCircle(ox, oy, dx, dy, cx, cy, r) { const fx = cx - ox, fy = cy - oy, t = fx * dx + fy * dy; if (t < 0) return null; const px = fx - dx * t, py = fy - dy * t, d2 = px * px + py * py; if (d2 > r * r) return null; return t - Math.sqrt(r * r - d2); }

// ---------------------------------------------------------------- flow fields (monsters and Maple find their way through the house)
function bfsFrom(cell, maxDepth) {
  const m = G.map, N = m.W * m.H, dist = new Int16Array(N).fill(-1);
  if (cell < 0) return dist; dist[cell] = 0; const q = new Int32Array(N); let h = 0, tl = 0; q[tl++] = cell;
  while (h < tl) {
    const c = q[h++], d = dist[c]; if (maxDepth && d >= maxDepth) continue;
    const x = c % m.W, y = (c / m.W) | 0;
    for (let f = 0; f < 4; f++) {
      const nx = x + DX[f], ny = y + DY[f]; if (nx < 0 || ny < 0 || nx >= m.W || ny >= m.H) continue;
      const n = ny * m.W + nx; if (dist[n] >= 0) continue; const k = m.cell[n];
      if (k === 1) continue;
      if (k === 2) { const dr = m.doors[m.doorAt[n]]; if ((dr.secret || dr.lock) && dr.open < 0.85) continue; }
      if (Math.abs(m.fh[n] - m.fh[c]) > STEP_MAX + 1e-4 && m.liftAt[n] < 0 && m.liftAt[c] < 0) continue;
      dist[n] = d + 1; q[tl++] = n;
    }
  }
  return dist;
}
function updateFlows(force) {
  const cp = cellOf(G.P.x, G.P.y); if (force || cp !== G.flowCellP) { G.flowCellP = cp; G.flowP = bfsFrom(cp, 0); }
  if (G.maple) { const cm = cellOf(G.maple.x, G.maple.y); if (force || cm !== G.flowCellM) { G.flowCellM = cm; G.flowM = bfsFrom(cm, 40); } }
}
function flowDir(e, flow) {
  const m = G.map, x = Math.floor(e.x), y = Math.floor(e.y), c = y * m.W + x; let best = flow[c], bx = 0, by = 0;
  if (best < 0) return null;
  for (let f = 0; f < 4; f++) { const n = (y + DY[f]) * m.W + x + DX[f]; const v = flow[n]; if (v >= 0 && v < best) { best = v; bx = DX[f]; by = DY[f]; } }
  if (!bx && !by) return null;
  const tx = x + bx + 0.5, ty = y + by + 0.5, dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1;
  return { x: dx / d, y: dy / d };
}

// ---------------------------------------------------------------- doors
function useDoor(d, who) {
  if (d.state === 1 || (d.state === 2 && d.stay)) return true;
  if (d.secret) { if (who !== 'player' && who !== 'maple') return false; d.stay = true; d.state = 1; sfx('door', d.x + 0.5, d.y + 0.5); return true; }
  if (d.lock && !d.unlocked) {
    if (who !== 'player') return false;
    if (!G.P.keys[d.lock]) { if (!G.lockMsgT || G.lockMsgT < G.t) { msg('YOU NEED THE ' + KEY_NAMES[d.lock] + ' BELL TO OPEN THIS DOOR.'); sfx('oof'); G.lockMsgT = G.t + 1.2; } return false; }
    d.unlocked = true;
  }
  if (d.state !== 1) { if (d.state === 0) sfx('door', d.x + 0.5, d.y + 0.5); d.state = 1; }
  d.timer = 4; return true;
}
function doorOccupied(d) {
  const cx = d.x + 0.5, cy = d.y + 0.5, near = (e, r) => Math.abs(e.x - cx) < 0.5 + r && Math.abs(e.y - cy) < 0.5 + r;
  if (near(G.P, 0.24)) return true; if (G.maple && near(G.maple, 0.25)) return true;
  for (const m of G.mons) if (!m.dead && near(m, m.d.r)) return true; return false;
}
function updateDoors(dt) {
  for (const d of G.map.doors) {
    if (d.state === 1) { d.open += dt * 2.2; if (d.open >= 1) { d.open = 1; d.state = 2; d.timer = 4; } }
    else if (d.state === 2 && !d.stay) { d.timer -= dt; if (d.timer <= 0) { if (doorOccupied(d)) d.timer = 0.8; else { d.state = 3; sfx('doorclose', d.x + 0.5, d.y + 0.5); } } }
    else if (d.state === 3) { if (doorOccupied(d)) { d.state = 1; continue; } d.open -= dt * 2.2; if (d.open <= 0) { d.open = 0; d.state = 0; } }
  }
}
function probeUse(x, y, who) {
  const m = G.map, ix = Math.floor(x), iy = Math.floor(y); if (ix < 0 || iy < 0 || ix >= m.W || iy >= m.H) return;
  const c = iy * m.W + ix;
  if (m.cell[c] === 2) { useDoor(m.doors[m.doorAt[c]], who); return; }
  if (who !== 'player' || m.cell[c] !== 1) return;
  const pc = cellOf(G.P.x, G.P.y);
  if (m.kind[c] === 4 && m.exit && pc === m.exit.fy * m.W + m.exit.fx) exitLevel(false);
  if (m.kind[c] === 5 && m.sexit && pc === m.sexit.fy * m.W + m.sexit.fx) exitLevel(true);
}

// ---------------------------------------------------------------- player
function moveCircle(e, dx, dy, r, noclip) {
  if (noclip) { e.x += dx; e.y += dy; return [false, false]; }
  let bx = false, by = false;
  const nx = e.x + dx; if (!stepBlocked(nx, e.y, r, e)) e.x = nx; else bx = true;
  const ny = e.y + dy; if (!stepBlocked(e.x, ny, r, e)) e.y = ny; else by = true;
  return [bx, by];
}
function updatePlayer(dt, inp) {
  const P = G.P, m = G.map, sk = SKILLS[G.skill];
  if (P.dead) { P.deadT += dt; P.z = Math.max(0.08, P.z - dt * 0.5); return; }
  P.a += inp.turn;
  // Doom's movement (p_user.c P_Thrust, p_mobj.c friction): thrust is added every tic and momentum decays by 0xE800/0x10000.
  // Running is forwardmove 50 and sidemove 40, which tops out near 16.7 units a tic, a little over 9 cells a second.
  const ca = Math.cos(P.a), sa = Math.sin(P.a), TIC = 35, ACC = 50 * 2048 / 65536 * TIC * TIC / 64, SIDE = 40 / 50;
  P.vx += (ca * inp.fwd - sa * inp.strafe * SIDE) * ACC * dt; P.vy += (sa * inp.fwd + ca * inp.strafe * SIDE) * ACC * dt;
  { const fr = Math.pow(0.90625, dt * TIC); P.vx *= fr; P.vy *= fr; if (!inp.fwd && !inp.strafe && Math.hypot(P.vx, P.vy) < 0.06) P.vx = P.vy = 0; }
  if (P.fz === undefined) { P.fz = fhAt(P.x, P.y); P.fallV = 0; P.viewDz = 0; }
  const [bx, by] = moveCircle(P, P.vx * dt, P.vy * dt, 0.24, G.cheat.noclip);
  // push away from monsters and props
  for (const mo of G.mons) { if (mo.dead) continue; const dx = P.x - mo.x, dy = P.y - mo.y, rr = 0.24 + mo.d.r, d2 = dx * dx + dy * dy; if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2), push = (rr - d); moveCircle(P, dx / d * push, dy / d * push, 0.24, G.cheat.noclip); } }
  for (const pr of G.props) { if (pr.broken) continue; const dx = P.x - pr.x, dy = P.y - pr.y, rr = 0.24 + pr.def.r, d2 = dx * dx + dy * dy; if (d2 < rr * rr && d2 > 1e-6) { if (!pr.def.explode) { damageProp(pr, 99, P); if (!G.knockMsg) { G.knockMsg = true; msg('FIG KNOCKED IT OVER. ON PURPOSE.'); } continue; } const d = Math.sqrt(d2); moveCircle(P, dx / d * (rr - d), dy / d * (rr - d), 0.24, G.cheat.noclip); } }
  // stairs, ledges and lifts: step up at once and let the view catch up (Doom's viewheight trick), fall with gravity
  { const tf = G.cheat.noclip ? fhAt(P.x, P.y) : floorUnder(P.x, P.y, 0.24);
    if (tf > P.fz) { P.viewDz -= tf - P.fz; P.fz = tf; P.fallV = 0; }
    else if (tf < P.fz) { P.fallV += 16 * dt; P.fz -= P.fallV * dt; if (P.fz <= tf) { if (P.fallV > 5) sfx('land'); P.fz = tf; P.fallV = 0; } }
    P.viewDz *= Math.exp(-dt * 11); if (P.viewDz < -0.5) P.viewDz = -0.5; }
  const sp = Math.hypot(P.vx, P.vy); P.bobAmt = Math.min(1, sp / 4); P.bob += dt * (6 + sp * 1.6);
  // auto use: doors, secret walls, the cat flap
  if (inp.fwd > 0.25 || bx || by) { probeUse(P.x + ca * 0.62, P.y + sa * 0.62, 'player'); }
  if (bx) probeUse(P.x + Math.sign(P.vx) * 0.5, P.y, 'player'); if (by) probeUse(P.x, P.y + Math.sign(P.vy) * 0.5, 'player');
  // pickups
  for (const it of G.items) { if (it.taken) continue; if (Math.abs(it.x - P.x) < 0.5 && Math.abs(it.y - P.y) < 0.5) { if (pickup(it)) it.taken = true; } }
  // floor hazards
  const c = cellOf(P.x, P.y), hz = m.hz[c];
  if (hz && P.pw.booties <= 0) { P.hzT -= dt; if (P.hzT <= 0) { P.hzT = 0.92; damagePlayer(HZ_DMG[hz], null, true); } } else P.hzT = Math.min(P.hzT, 0.3);
  // laundry chute teleporters
  P.teleCD -= dt;
  if (m.tele[c] >= 0 && P.teleCD <= 0) { const tc = m.tele[c]; P.x = tc % m.W + 0.5; P.y = Math.floor(tc / m.W) + 0.5; P.teleCD = 1.2; P.vx = P.vy = 0; P.fz = fhAt(P.x, P.y); P.fallV = 0; addFx('fx_tele', P.x + Math.cos(P.a) * 0.6, P.y + Math.sin(P.a) * 0.6, 0.05, 0.6, 0.5); sfx('tele'); if (G.maple) { G.maple.x = P.x - Math.cos(P.a) * 0.5; G.maple.y = P.y - Math.sin(P.a) * 0.5; if (blockedCircle(G.maple.x, G.maple.y, 0.25)) { G.maple.x = P.x; G.maple.y = P.y; } } }
  // secrets
  const s = m.sec[c]; if (s && !G.secretFound[s]) { G.secretFound[s] = 1; G.stats.secrets++; addPoints(PTS.secret, false); center('SECRET FOUND!', 2, '#7aff6a'); sfx('secret'); if (G.maple) G.maple.barkT = 0; }
  // powerups
  const pw = P.pw; for (const k of ['nine', 'stripes', 'booties', 'eyes']) if (pw[k] > 0) { pw[k] -= dt; if (pw[k] <= 0) pw[k] = 0; }
  if (pw.berserkTint > 0) pw.berserkTint = Math.max(0, pw.berserkTint - dt / 10);
  // face
  if (P.hurtT > 0) P.hurtT -= dt; if (P.grinT > 0) P.grinT -= dt;
  if (inp.fire) P.fireHeld += dt; else P.fireHeld = 0;
  P.lookT -= dt; if (P.lookT <= 0) { P.lookT = 0.8 + rnd() * 1.6; P.look = rnd() < 0.5 ? 'idle' : rnd() < 0.5 ? 'left' : 'right'; }
  updateWeapon(dt, inp);
}
function figFaceExpr() {
  const P = G.P;
  if (P.dead) return 'dead';
  if (P.pw.nine > 0 || G.cheat.god) return 'god';
  if (P.fireHeld > 2) return 'rage';
  if (P.hurtT > 0) return 'ouch';
  if (P.grinT > 0) return 'grin';
  return P.look;
}

// ---------------------------------------------------------------- weapons
function bestWeapon(P) { for (const w of ['bfg', 'laser', 'tuna', 'gatling', 'shotgun', 'blaster', 'clippers', 'claws']) { const W = WEAPONS[w]; if (!P.weapons[w]) continue; if (w === 'bfg' || w === 'tuna') continue; if (!W.ammo || P.ammo[W.ammo] >= W.use) return w; } return 'claws'; }
function selectWeapon(w) { const P = G.P; if (!P.weapons[w]) return; if (P.cur === w && !P.next) return; P.next = w; }
function selectSlot(slot) { const P = G.P; const opts = WEAPON_ORDER.filter(w => WEAPONS[w].slot === slot && P.weapons[w]); if (!opts.length) return; const i = opts.indexOf(P.next || P.cur); selectWeapon(opts[(i + 1) % opts.length]); }
function cycleWeapon(dir) { const P = G.P; const owned = WEAPON_ORDER.filter(w => P.weapons[w]); let i = owned.indexOf(P.next || P.cur); i = (i + dir + owned.length) % owned.length; selectWeapon(owned[i]); }
function findAimTarget(range) {
  const P = G.P; let best = null, bestA = SETTINGS.aimAssist ? 0.09 : 0.03;
  for (const m of G.mons) { if (m.dead) continue; const dx = m.x - P.x, dy = m.y - P.y, d = Math.hypot(dx, dy); if (d > range) continue; const ad = Math.abs(angDiff(P.a, Math.atan2(dy, dx))) - Math.atan2(m.d.r * 0.8, d); if (ad < bestA && los(P.x, P.y, m.x, m.y)) { bestA = ad; best = m; } }
  return best;
}
function updateWeapon(dt, inp) {
  const P = G.P; P.cool -= dt; if (P.fireT > 0) P.fireT -= dt;
  if (P.wstate === 'lower') { P.wtimer -= dt; if (P.wtimer <= 0) { P.cur = P.next; P.next = null; P.wstate = 'raise'; P.wtimer = 0.16; sfx('weaponup'); } return; }
  if (P.wstate === 'raise') { P.wtimer -= dt; if (P.wtimer <= 0) P.wstate = 'up'; return; }
  if (P.next) { if (P.next === P.cur) P.next = null; else { P.wstate = 'lower'; P.wtimer = 0.16; return; } }
  const W = WEAPONS[P.cur];
  P.aimTarget = findAimTarget(W.melee ? 1.6 : 26);
  let want = inp.fire;
  if (!want && SETTINGS.autofire && P.aimTarget) { const d = Math.hypot(P.aimTarget.x - P.x, P.aimTarget.y - P.y); want = W.melee ? d < W.range + P.aimTarget.d.r + 0.2 : d < 18; }
  if (W.charge) {
    if (P.charge > 0) { P.charge -= dt; if (P.charge <= 0) { fireWeapon(W); P.cool = W.rate; } return; }
    if (want && P.cool <= 0) { if (P.ammo.batt < W.use) { P.next = bestWeapon(P); return; } P.charge = W.charge; sfx('bfgcharge'); }
    return;
  }
  if (want && P.cool <= 0) {
    if (W.ammo && P.ammo[W.ammo] < W.use) { if (!G.noAmmoT || G.noAmmoT < G.t) { G.noAmmoT = G.t + 1; sfx('click'); } P.next = bestWeapon(P); return; }
    fireWeapon(W); P.cool = W.rate;
  }
}
function fireWeapon(W) {
  const P = G.P;
  if (W.ammo) P.ammo[W.ammo] -= W.use;
  P.fireT = W.melee ? 0.2 : 0.09; P.swing ^= 1;
  sfx(W.snd);
  noiseAlert();
  const tgt = P.aimTarget, aim = tgt ? Math.atan2(tgt.y - P.y, tgt.x - P.x) : P.a;
  if (W.melee) { meleeAttack(W); return; }
  if (W.proj) { spawnProj(W.proj, P.x, P.y, aim, P); return; }
  for (let i = 0; i < W.pellets; i++) { const sp = W.pellets > 1 ? (rnd() - 0.5) * 2 * W.spread : (P.fireHeld > 0.5 ? (rnd() - 0.5) * 2 * W.spread : 0); hitscan(P.x, P.y, aim + sp, 30, rdmg(W.dmg), P); }
  if (SETTINGS.shake) G.shake = Math.max(G.shake, W.pellets > 1 ? 0.25 : 0.08);
}
function meleeAttack(W) {
  const P = G.P; let best = null, bd = 9;
  for (const m of G.mons) { if (m.dead) continue; const dx = m.x - P.x, dy = m.y - P.y, d = Math.hypot(dx, dy); if (d > W.range + m.d.r) continue; if (Math.abs(angDiff(P.a, Math.atan2(dy, dx))) > 0.75) continue; if (d < bd && los(P.x, P.y, m.x, m.y)) { bd = d; best = m; } }
  if (best) {
    let dmg = rdmg(W.dmg); if (P.cur === 'claws' && P.pw.catnip) dmg *= 10;
    damageMonster(best, dmg, P, Math.cos(P.a) * 0.15, Math.sin(P.a) * 0.15); sfx('scratch', best.x, best.y);
    spawnGore(best.x, best.y, 0.3, best.d.gib, 4); return;
  }
  for (const pr of G.props) { if (pr.broken) continue; const dx = pr.x - P.x, dy = pr.y - P.y, d = Math.hypot(dx, dy); if (d < W.range + pr.def.r && Math.abs(angDiff(P.a, Math.atan2(dy, dx))) < 0.75) { damageProp(pr, rdmg(W.dmg) * (P.pw.catnip ? 10 : 1), P); return; } }
}
function hitscan(ox, oy, ang, maxD, dmg, src) {
  const dx = Math.cos(ang), dy = Math.sin(ang), map = G.map;
  const z0 = (src ? entZ(src) : fhAt(ox, oy)) + (src && src.isMaple ? 0.45 : src && src.isMon && src.d.fly ? src.z : 0.35);
  const wall = castRay(map, ox, oy, dx, dy, maxD);
  // Doom aims shots up and down for you (P_AimLineAttack): try each thing along the line, nearest first, with a sloped sight line
  const cands = [];
  for (const m of G.mons) { if (m.dead || m === src) continue; const t = rayCircle(ox, oy, dx, dy, m.x, m.y, m.d.r + 0.04); if (t !== null && t < wall.d) cands.push({ t, m, z: m.fz + (m.d.fly ? m.z + 0.1 : 0.3) }); }
  for (const pr of G.props) { if (pr.broken) continue; const t = rayCircle(ox, oy, dx, dy, pr.x, pr.y, pr.def.r); if (t !== null && t < wall.d) cands.push({ t, pr, z: fhAt(pr.x, pr.y) + 0.25 }); }
  cands.sort((a, b) => a.t - b.t);
  for (const c of cands) {
    if (c.t > 0.3 && castRay(map, ox, oy, dx, dy, c.t, z0, (c.z - z0) / c.t).d < c.t - 0.05) continue;
    const hx_ = ox + dx * (c.t - 0.05), hy_ = oy + dy * (c.t - 0.05), rz = c.z - fhAt(hx_, hy_);
    loveBeam(ox, oy, hx_, hy_, c.t, z0, c.z, src);
    if (c.m) { damageMonster(c.m, dmg, src, dx * 0.05, dy * 0.05); addFx('fx_goo', hx_, hy_, rz, 0.25, 0.3); addFx('fx_heart', hx_, hy_, rz + 0.08, 0.14, 0.35, 0.5); }
    else damageProp(c.pr, dmg, src);
    return;
  }
  const flat = castRay(map, ox, oy, dx, dy, maxD, z0, 0), ex = ox + dx * (flat.d - 0.05), ey = oy + dy * (flat.d - 0.05);
  loveBeam(ox, oy, ex, ey, flat.d, z0, z0, src);
  addFx('fx_love', ex, ey, z0 - fhAt(ex, ey) + (rnd() - 0.5) * 0.1, 0.25, 0.25);
}
// every shot is a beam of love: a short lived line of glowing pink from the muzzle to wherever it lands
const LOVE_COLS = ['#ff4f9a', '#ff86bd', '#ffd0e4'].map(c => hx(c));
function loveBeam(ox, oy, tx, ty, len, z0, z1, src) {
  const fromFig = src === G.P, n = Math.max(3, Math.min(fromFig ? 9 : 7, Math.round(len * 2)));
  for (let i = 1; i <= n; i++) { const f = (i - 0.5 * rnd()) / n; if (fromFig && f * len < 0.45) continue; const x = ox + (tx - ox) * f, y = oy + (ty - oy) * f; addPart(x, y, z0 - 0.05 + (z1 - z0 + 0.05) * f - fhAt(x, y), 0, 0, 0.9, LOVE_COLS[i % 3], 0.022, true, 0.11 + rnd() * 0.05); }
}

// ---------------------------------------------------------------- items
function pickup(it) {
  const d = it.def, P = G.P, sk = SKILLS[G.skill]; let text = d.msg, snd = 'item';
  switch (d.type) {
    case 'health': if (!d.always && P.hp >= d.max) return false; text = d.low && P.hp < 25 ? d.low : d.msg; P.hp = Math.min(d.max, P.hp + d.amt); break;
    case 'armorbonus': P.armor = Math.min(200, P.armor + 1); if (!P.armorCls) P.armorCls = 1; break;
    case 'armor': if (P.armor >= d.amt) return false; P.armor = d.amt; P.armorCls = d.cls; break;
    case 'soul': P.hp = Math.min(200, P.hp + 100); snd = 'power'; break;
    case 'berserk': P.pw.catnip = true; P.pw.berserkTint = 1; if (P.hp < 100) P.hp = 100; selectWeapon('claws'); snd = 'power'; break;
    case 'invuln': P.pw.nine = d.dur; snd = 'power'; break;
    case 'invis': P.pw.stripes = d.dur; snd = 'power'; break;
    case 'suit': P.pw.booties = d.dur; snd = 'power'; break;
    case 'visor': P.pw.eyes = d.dur; snd = 'power'; break;
    case 'map': G.floorplan = true; snd = 'power'; break;
    case 'backpack': P.backpack = true; for (const [k, n] of [['hair', 10], ['kibble', 4], ['tuna', 1], ['batt', 20]]) P.ammo[k] = Math.min(maxAmmo(P, k), P.ammo[k] + n * sk.ammo); break;
    case 'key': P.keys[d.key] = true; snd = 'power'; break;
    case 'ammo': if (P.ammo[d.ammo] >= maxAmmo(P, d.ammo)) return false; { const was = P.ammo[d.ammo]; P.ammo[d.ammo] = Math.min(maxAmmo(P, d.ammo), was + d.amt * sk.ammo); if (was === 0) autoSwitchOnAmmo(d.ammo); } break;
    case 'weapon': {
      const w = d.weapon, W = WEAPONS[w], had = P.weapons[w];
      if (had && (!W.ammo || P.ammo[W.ammo] >= maxAmmo(P, W.ammo))) return false;
      if (W.ammo) P.ammo[W.ammo] = Math.min(maxAmmo(P, W.ammo), P.ammo[W.ammo] + W.give * sk.ammo);
      if (!had) { P.weapons[w] = true; selectWeapon(w); P.grinT = 1.6; text = W.msg; G.events.push({ type: 'weapon', w }); } else text = 'PICKED UP SOME ' + AMMO[W.ammo].name + '.';
      snd = 'weapon'; break;
    }
  }
  if (d.count) G.stats.items++;
  msg(text); sfx(snd); G.pickFx = Math.max(G.pickFx, snd === 'power' ? 0.35 : 0.18);
  return true;
}
function autoSwitchOnAmmo(ammo) { const P = G.P; if (P.cur !== 'claws' && P.cur !== 'blaster') return; const pref = { kibble: 'shotgun', hair: 'gatling', tuna: null, batt: 'laser' }[ammo]; if (pref && P.weapons[pref]) selectWeapon(pref); }

// ---------------------------------------------------------------- damage to Fig
function damagePlayer(dmg, src, floor) {
  const P = G.P; if (P.dead || dmg <= 0) return;
  if (P.pw.nine > 0 || G.cheat.god) return;
  dmg *= SKILLS[G.skill].dmg;
  if (P.armor > 0) { const save = Math.min(P.armor, Math.floor(dmg * (P.armorCls === 2 ? 0.5 : 0.334))); P.armor -= save; dmg -= save; if (P.armor <= 0) P.armorCls = 0; }
  dmg = Math.max(1, Math.round(dmg));
  P.hp -= dmg; P.hurtT = 0.5; G.dmgFx = Math.min(0.7, G.dmgFx + dmg / 50 + 0.1); if (SETTINGS.shake) G.shake = Math.max(G.shake, Math.min(0.6, dmg / 40));
  sfx(floor ? 'splash' : 'figHurt');
  addMapleMeter(dmg * 1.6);
  if (P.hp > 0 && P.hp <= 25 && G.mapleMeter >= 100 && !G.mapleEvt) summonMaple(true);
  if (P.hp <= 0) { P.hp = 0; P.dead = true; P.deadT = 0; sfx('figDie'); G.events.push({ type: 'death' }); }
}

// ---------------------------------------------------------------- monsters
function spawnMonster(type, x, y, a, t) {
  const d = MONS[type];
  const m = { id: G.nextId++, type, d, x, y, a, hp: d.hp, state: 'idle', st: rnd() * 0.5, target: null, cd: 0.6 + rnd(), frame: 0, frameT: 0, flash: 0, burst: 0, burstT: 0, vx: 0, vy: 0, chargeT: 0,
    z: d.fly ? d.z : 0, bob: rnd() * TAU, dead: false, deadT: 0, ambush: !!(t && t.ambush), boss: !!(t && t.boss) || !!d.boss, home: { x, y, a }, moving: false, strafe: 0, strafeT: 0, stuckT: 0, lx: x, ly: y, isMon: true, sighted: false };
  m.fz = fhAt(x, y); if (d.fly) m.noStep = true; else m.dropMax = STEP_MAX;
  G.mons.push(m); return m;
}
function canSee(m, tgt, maxD = 22) { const dx = tgt.x - m.x, dy = tgt.y - m.y, d = Math.hypot(dx, dy); if (d > maxD) return false; if (d > 2.2 && Math.abs(angDiff(m.a, Math.atan2(dy, dx))) > 1.75) return false; return los(m.x, m.y, tgt.x, tgt.y); }
function wake(m, tgt) {
  if (m.state !== 'idle') return; m.state = 'chase'; m.target = tgt; m.cd = 0.4 + rnd() * 0.8;
  if (!m.sighted) { m.sighted = true; sfx(m.d.sight, m.x, m.y); if (m.boss || m.d.boss) { G.bossAwake = m; center(m.d.name + '!', 2.4, '#ff5a4a'); if (typeof MUSIC !== 'undefined') MUSIC.set('boss'); } }
}
function noiseAlert() { if (G.noiseT > G.t) return; G.noiseT = G.t + 0.4; noiseAlertFrom(G.P.x, G.P.y, G.P); }
function noiseAlertFrom(x, y, who) {
  const dist = bfsFrom(cellOf(x, y), 18), W = G.map.W;
  for (const m of G.mons) { if (m.dead || m.state !== 'idle' || m.ambush) continue; const c = Math.floor(m.y) * W + Math.floor(m.x); if (dist[c] >= 0) wake(m, who || G.P); }
}
function monTarget(m) {
  let t = m.target;
  if (t && t.isMon && t.dead) t = null;
  if (t && !t.isMon && t !== G.P && t !== G.maple) t = null;
  if (!t || G.P.dead && t === G.P) t = G.P;
  m.target = t; return t;
}
function updateMonster(m, dt) {
  // Doom's A_Chase: an awake monster makes its noise now and then (3 in 256 per chase step), so you hear them before you see them
  if (m.sighted && !m.dead && rnd() < 0.11 * dt) sfx(m.d.sight, m.x, m.y);
  { const tf = floorUnder(m.x, m.y, m.d.r * 0.8); m.fz = tf >= m.fz ? tf : Math.max(tf, m.fz - 5 * dt); }
  const d = m.d, sk = SKILLS[G.skill];
  if (m.dead) { m.deadT += dt; if (sk.respawn && m.deadT > 12 && !m.d.boss) tryRespawn(m); return; }
  if (m.flash > 0) m.flash -= dt;
  m.bob += dt * 6;
  if (m.state === 'idle') {
    m.st -= dt; if (m.st > 0) return; m.st = 0.3 + rnd() * 0.25;
    if (canSee(m, G.P)) wake(m, G.P); else if (G.maple && canSee(m, G.maple, 9)) wake(m, G.maple);
    return;
  }
  if (m.state === 'pain') { m.st -= dt; if (m.st <= 0) m.state = 'chase'; return; }
  const tgt = monTarget(m), dx = tgt.x - m.x, dy = tgt.y - m.y, dist = Math.hypot(dx, dy) || 0.001;
  m.a = Math.atan2(dy, dx);
  if (m.state === 'attack') { m.st -= dt; if (m.st <= 0) performAttack(m, tgt, dist); return; }
  if (m.state === 'charge') {
    m.chargeT -= dt; const step = d.charge.spd * dt;
    const [bx, by] = moveCircle(m, m.vx * step, m.vy * step, d.r, false);
    const hitT = (tg, r) => Math.hypot(tg.x - m.x, tg.y - m.y) < d.r + r;
    if (hitT(G.P, 0.26) && !G.P.dead) { damagePlayer(rdmg(d.charge.dmg), m); m.state = 'chase'; m.cd = 1 + rnd(); sfx('bite', m.x, m.y); }
    else if (G.maple && hitT(G.maple, 0.25)) { damageMaple(rdmg(d.charge.dmg), m); m.state = 'chase'; m.cd = 1; }
    else if (bx || by || m.chargeT <= 0) { m.state = 'chase'; m.cd = 0.8 + rnd(); }
    return;
  }
  if (m.burst > 0) { m.burstT -= dt; if (m.burstT <= 0) { m.burst--; m.burstT = d.burstGap; if (los(m.x, m.y, tgt.x, tgt.y)) fireMissile(m, tgt); } if (m.burst > 0) return; }
  m.cd -= dt * (sk.fast ? 2 : 1);
  const see = dist < 26 && los(m.x, m.y, tgt.x, tgt.y);
  if (see && m.cd <= 0) {
    const tr = tgt === G.P ? 0.26 : 0.26;
    if (d.melee && dist < d.mrange + tr + d.r * 0.4) { m.state = 'attack'; m.atk = 'melee'; m.st = 0.22; return; }
    if (d.proj && rnd() < clamp(1.2 - dist / 22, 0.25, 0.95)) { m.state = 'attack'; m.atk = 'missile'; m.st = d.windup * (sk.fast ? 0.6 : 1); m.cd = d.cd[0] + rnd() * (d.cd[1] - d.cd[0]); return; }
    if (d.charge && dist < 9) { m.state = 'attack'; m.atk = 'charge'; m.st = d.windup; m.cd = d.cd[0] + rnd() * (d.cd[1] - d.cd[0]); return; }
    m.cd = 0.25 + rnd() * 0.4;
  }
  // move
  let mvx = 0, mvy = 0;
  const near = (d.melee && !d.proj) ? 0.15 : d.proj ? 1.4 : 0.6;
  if (see && dist < 14) { if (dist > near + d.r + 0.3) { mvx = dx / dist; mvy = dy / dist; } }
  else { const fl = tgt === G.P ? G.flowP : (tgt === G.maple ? G.flowM : null); const f = fl ? flowDir(m, fl) : null; if (f) { mvx = f.x; mvy = f.y; } else if (dist > 0.5) { mvx = dx / dist; mvy = dy / dist; } }
  if (d.proj && see) { m.strafeT -= dt; if (m.strafeT <= 0) { m.strafeT = 0.6 + rnd(); m.strafe = rnd() < 0.5 ? (rnd() < 0.5 ? -1 : 1) : 0; } mvx += -dy / dist * m.strafe * 0.7; mvy += dx / dist * m.strafe * 0.7; }
  for (const o of G.mons) { if (o === m || o.dead) continue; const ox = m.x - o.x, oy = m.y - o.y, od = Math.hypot(ox, oy), rr = d.r + o.d.r; if (od < rr && od > 0.001) { mvx += ox / od * 0.8; mvy += oy / od * 0.8; } }
  const ml = Math.hypot(mvx, mvy);
  m.moving = ml > 0.01;
  if (m.moving) {
    const spd = d.spd * (sk.fast ? 1.5 : 1) * dt;
    const [bx, by] = moveCircle(m, mvx / ml * spd, mvy / ml * spd, d.r, false);
    if (bx || by) { const pc = cellOf(m.x + mvx / ml * (d.r + 0.3), m.y + mvy / ml * (d.r + 0.3)); if (G.map.cell[pc] === 2) useDoor(G.map.doors[G.map.doorAt[pc]], 'monster'); }
    m.frameT += dt; if (m.frameT > 0.2) { m.frameT = 0; m.frame ^= 1; }
  }
  // unstick
  m.stuckT += dt; if (m.stuckT > 1.5) { if (Math.hypot(m.x - m.lx, m.y - m.ly) < 0.2) { m.strafe = rnd() < 0.5 ? -1 : 1; m.strafeT = 1; } m.stuckT = 0; m.lx = m.x; m.ly = m.y; }
}
function performAttack(m, tgt, dist) {
  const d = m.d; m.state = 'chase';
  if (m.atk === 'melee') {
    if (dist < d.mrange + 0.5 + d.r * 0.4) { const dmg = rdmg(d.melee); if (tgt === G.P) damagePlayer(dmg, m); else if (tgt === G.maple) damageMaple(dmg, m); else if (tgt.isMon) damageMonster(tgt, dmg, m, 0, 0); sfx('bite', m.x, m.y); }
    m.cd = d.mcd || 0.9; return;
  }
  if (m.atk === 'charge') { const dd = Math.hypot(tgt.x - m.x, tgt.y - m.y) || 1; m.vx = (tgt.x - m.x) / dd; m.vy = (tgt.y - m.y) / dd; m.state = 'charge'; m.chargeT = 1.1; sfx('zzz', m.x, m.y); return; }
  if (!los(m.x, m.y, tgt.x, tgt.y)) return;
  fireMissile(m, tgt);
  if (d.burst > 1) { m.burst = d.burst - 1; m.burstT = d.burstGap; }
}
function fireMissile(m, tgt) {
  G.aimAt = tgt;
  const d = m.d; let ang = Math.atan2(tgt.y - m.y, tgt.x - m.x);
  if (tgt === G.P && G.P.pw.stripes > 0) ang += (rnd() - 0.5) * 0.7;
  const n = d.pellets || 1;
  for (let i = 0; i < n; i++) { const a = ang + (n > 1 ? (rnd() - 0.5) * 2 * (d.spread || 0.1) : 0); spawnProj(d.proj, m.x, m.y, a, m); }
  sfx(d.proj === 'web' ? 'web' : d.proj === 'cheeserocket' ? 'rocket' : d.proj === 'cheese' ? 'fireball' : 'spit', m.x, m.y);
}
function damageMonster(m, dmg, src, kx, ky) {
  if (m.dead) return;
  m.hp -= dmg; m.flash = 0.07;
  if (kx || ky) { const s = m.d.boss ? 0.1 : clamp(dmg / (m.d.hp * 0.5), 0.05, 1); moveCircle(m, kx * s * 3, ky * s * 3, m.d.r, false); }
  if (src) {
    if (src.isMon) { if (src !== m && src.type !== m.type) { m.target = src; if (m.state === 'idle') { m.state = 'chase'; } } }
    else { if (m.state === 'idle') wake(m, src.isMaple ? src : G.P); if (src.isMaple && rnd() < 0.6) m.target = src; else if (src === G.P && m.target !== G.P && rnd() < 0.5) m.target = G.P; }
  }
  if (m.hp <= 0) { killMonster(m, src); return; }
  if (rnd() < m.d.pain && m.state !== 'charge') { m.state = 'pain'; m.st = 0.2; m.burst = 0; if (rnd() < 0.5) sfx(m.d.gib === 'mouse' ? 'squeak' : m.d.gib === 'spider' || m.d.gib === 'spiderbig' ? 'hiss' : 'buzz', m.x, m.y); }
}
function killMonster(m, src) {
  m.dead = true; m.deadT = 0; m.state = 'dead';
  const d = m.d, gore = SETTINGS.gore;
  G.corpses.push({ x: m.x, y: m.y, bmp: gore ? ART.corpse[d.gib] : ART.dust[d.gib], mon: m });
  spawnGore(m.x, m.y, d.fly ? m.z + 0.12 : 0.22, d.gib, d.boss ? 60 : d.hp >= 400 ? 26 : 14);
  sfx(gore ? 'splat' : 'poof', m.x, m.y);
  { const g = d.gib; sfx(d.boss ? 'dieBoss' : g === 'mouse' ? (d.hp >= 100 ? 'dieMouseBig' : 'dieMouse') : g === 'mousebig' ? 'dieMouseBig' : g === 'spider' || g === 'spiderbig' ? 'dieSpider' : d.hp >= 100 ? 'dieFlyBig' : 'dieFly', m.x, m.y); }
  // the Gloom splats out as green muck, and the creature it was hiding floats up free
  { const big = d.boss ? 0.95 : d.hp >= 400 ? 0.62 : 0.4, z0 = d.fly ? m.z : 0.12; addFx('angel_' + d.spr, m.x, m.y, z0, big, 1.9, (0.9 - big * 0.55 - z0) / 1.9 + 0.12); for (let i = 0; i < (d.boss ? 9 : 3); i++) addFx('fx_heart', m.x + (rnd() - 0.5) * 0.5, m.y + (rnd() - 0.5) * 0.5, z0 + 0.15 + rnd() * 0.2, 0.1 + rnd() * 0.06, 0.7 + rnd() * 0.6, 0.35 + rnd() * 0.3); sfx('angel', m.x, m.y); }
  if (d.count !== false) G.stats.kills++;
  if (d.drop && rnd() < (d.dropP || 0)) G.items.push({ id: d.drop, x: m.x, y: m.y, def: ITEMS[d.drop], taken: false, ph: 0, dropped: true });
  const P = G.P;
  if (src && src.isMaple) { G.stats.mapleKills++; addPoints(d.pts * 2, false); }
  else if (src === P || (src && src.fromPlayer)) {
    const s = G.stats; s.combo = s.comboT > 0 ? s.combo + 1 : 1; s.comboT = 2.2; s.maxCombo = Math.max(s.maxCombo, s.combo);
    const mul = Math.min(8, s.combo);
    addPoints(d.pts * mul, false);
    if (s.combo >= 2) G.comboPop = { n: mul, t: 1.2 };
    addMapleMeter(3);
  } else addPoints(Math.round(d.pts / 2), false);
  if (d.boss || m.boss) { G.bossDown++; if (G.def.arena && G.mons.filter(q => (q.boss || q.d.boss) && !q.dead).length === 0) { G.endT = 3; center(G.def.bossName + ' DOWN!', 3, '#7aff6a'); if (typeof MUSIC !== 'undefined') MUSIC.set('victory'); } }
}
function tryRespawn(m) {
  const P = G.P; if (Math.hypot(P.x - m.home.x, P.y - m.home.y) < 3) return;
  if (blockedCircle(m.home.x, m.home.y, m.d.r)) return;
  const i = G.corpses.findIndex(c => c.mon === m); if (i >= 0) G.corpses.splice(i, 1);
  Object.assign(m, { x: m.home.x, y: m.home.y, hp: m.d.hp, dead: false, state: 'idle', st: 0.5, sighted: false, target: null });
  addFx('fx_tele', m.x, m.y, 0.05, 0.6, 0.5);
}
function addPoints(n, raw) { G.stats.points += Math.round(n); }

// ---------------------------------------------------------------- props (mischief) and shaken soda
function damageProp(pr, dmg, src) {
  if (pr.broken) return; pr.hp -= dmg; if (pr.hp > 0) return;
  pr.broken = true; G.stats.mischief++;
  addPoints(pr.def.pts, false); addMapleMeter(1);
  for (let i = 0; i < 8; i++) addPart(pr.x, pr.y, 0.2, (rnd() - 0.5) * 2.4, (rnd() - 0.5) * 2.4, 1 + rnd() * 2, hx(pr.def.shards[i % 2]), 0.035, false);
  if (pr.def.explode) { G.fx.push({ spr: 'fx_fizz', x: pr.x, y: pr.y, z: 0.05, size: 0.9, t: 0, life: 0.45 }); sfx('fizz', pr.x, pr.y); setTimeoutGame(0.12, () => explode(pr.x, pr.y, 128, src && src.isMon ? src : G.P, null)); }
  else sfx('shatter', pr.x, pr.y);
}
const timers = [];
function setTimeoutGame(t, fn) { timers.push({ t: G.t + t, fn }); }

// ---------------------------------------------------------------- projectiles
function spawnProj(type, x, y, ang, owner) {
  const d = PROJS[type], o = owner.isMon ? owner.d.r + 0.12 : 0.35;
  const tgt = owner === G.P ? G.P.aimTarget : G.aimAt, z = entZ(owner) + (owner.isMon && owner.d.fly ? owner.z + 0.05 : d.z);
  let vz = 0; if (tgt && !tgt.dead) { const td = Math.hypot(tgt.x - x, tgt.y - y) || 1, tz = entZ(tgt) + (tgt.isMon && tgt.d.fly ? tgt.z : 0.3); vz = clamp((tz - z) / td, -0.9, 0.9) * d.spd; }
  G.projs.push({ type, d, x: x + Math.cos(ang) * o, y: y + Math.sin(ang) * o, vx: Math.cos(ang) * d.spd, vy: Math.sin(ang) * d.spd, owner, t: 0, fromPlayer: !!d.fromPlayer, z, vz });
}
function updateProjectiles(dt) {
  const P = G.P;
  for (let i = G.projs.length - 1; i >= 0; i--) {
    const p = G.projs[i]; p.t += dt; let done = false;
    const steps = Math.max(1, Math.ceil(p.d.spd * dt / 0.15)), sdt = dt / steps;
    for (let s = 0; s < steps && !done; s++) {
      const nx = p.x + p.vx * sdt, ny = p.y + p.vy * sdt;
      const nz = p.z + p.vz * sdt;
      if (solidAt(nx, ny) || fhAt(nx, ny) > nz || G.map.ch[cellOf(nx, ny)] < nz) { impact(p, p.x, p.y, null); done = true; break; }
      p.x = nx; p.y = ny; p.z = nz;
      for (const m of G.mons) { if (m.dead || m === p.owner) continue; if (Math.hypot(m.x - p.x, m.y - p.y) < m.d.r + p.d.r && Math.abs(p.z - m.fz - (m.d.fly ? m.z : 0.3)) < 0.5 + m.d.r) { if (!p.fromPlayer && p.owner.isMon && p.owner.type === m.type) continue; impact(p, p.x, p.y, m); done = true; break; } }
      if (done) break;
      if (!p.fromPlayer && !P.dead && Math.hypot(P.x - p.x, P.y - p.y) < 0.26 + p.d.r && Math.abs(p.z - P.fz - 0.3) < 0.6) { impact(p, p.x, p.y, P); done = true; break; }
      const M = G.maple; if (!p.fromPlayer && M && Math.hypot(M.x - p.x, M.y - p.y) < 0.24 + p.d.r) { impact(p, p.x, p.y, M); done = true; break; }
      for (const pr of G.props) { if (pr.broken) continue; if (Math.hypot(pr.x - p.x, pr.y - p.y) < pr.def.r + p.d.r) { impact(p, p.x, p.y, pr); done = true; break; } }
    }
    if (done || p.t > 6) G.projs.splice(i, 1);
    else if (p.type === 'tunacan' || p.type === 'cheeserocket') { if (rnd() < 0.6) addPart(p.x - p.vx * 0.02, p.y - p.vy * 0.02, p.z + 0.04 - fhAt(p.x, p.y), 0, 0, 0.3, hx('#ff9ac8'), 0.03, true, 0.35); }
  }
}
function impact(p, x, y, hit) {
  const d = p.d, src = p.fromPlayer ? G.P : p.owner;
  if (hit) {
    const dmg = rdmg(d.dmg);
    if (hit === G.P) damagePlayer(dmg, p.owner);
    else if (hit === G.maple) damageMaple(dmg, p.owner);
    else if (hit.isMon) damageMonster(hit, dmg, src.isMon ? src : (p.fromPlayer ? { fromPlayer: true, isMon: false } : src), p.vx / d.spd * 0.06, p.vy / d.spd * 0.06);
    else if (hit.def && hit.def.hp) damageProp(hit, dmg, src);
    if (hit.isMon && hit.dead === true && p.fromPlayer) {}
  }
  if (d.splash) explode(x, y, d.splash, src, hit);
  else if (d.bfg) { bfgBlast(x, y, hit); }
  else { const fx = { goo: 'fx_goo', fire: 'fx_fire', venom: 'fx_goo', puff: 'fx_puff', laser: 'fx_laser' }[d.hit] || 'fx_puff'; addFx(fx, x, y, p.z - fhAt(x, y), 0.32, 0.3); if (d.hit === 'laser') sfx('zap', x, y); }
}
function explode(x, y, power, src, direct) {
  addFx('fx_boom', x, y, 0.05, 1.0, 0.5); sfx('boom', x, y); G.shake = Math.max(G.shake, 0.45);
  const R2 = 2.0;
  const hitE = (e, r) => { const dd = Math.max(0, Math.hypot(e.x - x, e.y - y) - r); if (dd > R2) return 0; if (!los(x, y, e.x, e.y)) return 0; return power * (1 - dd / R2); };
  for (const m of G.mons) { if (m.dead || m.d.noSplash) continue; const dmg = hitE(m, m.d.r); if (dmg > 0) damageMonster(m, dmg, src && src.isMon ? src : { fromPlayer: src === G.P, isMon: false }, (m.x - x) * 0.05, (m.y - y) * 0.05); }
  const pd = hitE(G.P, 0.24); if (pd > 0) damagePlayer(src === G.P ? pd * 0.5 : pd, src);
  if (G.maple) { const md = hitE(G.maple, 0.25); if (md > 0) damageMaple(md, src); }
  for (const pr of G.props) { if (pr.broken) continue; const pdm = hitE(pr, pr.def.r); if (pdm > 0) setTimeoutGame(0.08 + rnd() * 0.1, () => damageProp(pr, pdm, src)); }
}
function bfgBlast(x, y, direct) {
  addFx('fx_bfg', x, y, 0.05, 1.4, 0.6); sfx('bfgboom', x, y); G.shake = 0.7;
  const P = G.P;
  for (let i = 0; i < 40; i++) {
    const ang = P.a - Math.PI / 4 + (Math.PI / 2) * i / 39;
    const dx = Math.cos(ang), dy = Math.sin(ang), wall = castRay(G.map, P.x, P.y, dx, dy, 16);
    let best = null, bt = wall.d;
    for (const m of G.mons) { if (m.dead) continue; const t = rayCircle(P.x, P.y, dx, dy, m.x, m.y, m.d.r); if (t !== null && t < bt) { bt = t; best = m; } }
    if (best) { let dmg = 0; for (let k = 0; k < 15; k++) dmg += rint(1, 8); damageMonster(best, dmg, P, 0, 0); addFx('fx_bfg', best.x, best.y, 0.1, 0.5, 0.3); }
  }
}

// ---------------------------------------------------------------- particles, gore, fx
function addPart(x, y, z, vx, vy, vz, col, size, bright, life = 2.5) { if (G.parts.length > 420) G.parts.shift(); G.parts.push({ x, y, z: z + fhAt(x, y), vx, vy, vz, col, size, bright, life, t: 0, part: true }); }
function spawnGore(x, y, z, kind, n) {
  const g = SETTINGS.gore, cols = (g ? GIB_COLORS[kind] : ['#8a857a', '#a8a090', '#6a655c']).map(c => hx(c));
  const count = Math.round(n * (g === 2 ? 2.2 : g === 1 ? 1 : 0.6));
  for (let i = 0; i < count; i++) { const a = rnd() * TAU, s = 0.6 + rnd() * (g === 2 ? 3.2 : 2); addPart(x, y, z, Math.cos(a) * s, Math.sin(a) * s, 0.6 + rnd() * 2.6, cols[i % cols.length], g ? 0.02 + rnd() * 0.035 : 0.03, false, g ? 3 : 0.8); }
}
function updateParticles(dt) {
  const keep = [];
  for (const p of G.parts) {
    p.t += dt; if (p.t > p.life) continue;
    p.vz -= 9 * dt; let nx = p.x + p.vx * dt, ny = p.y + p.vy * dt; p.z += p.vz * dt;
    if (solidAt(nx, ny) || fhAt(nx, ny) > p.z + 0.05) { if (SETTINGS.gore === 2 && solidAt(nx, ny) && !p.bright && rnd() < 0.5) wallSplat(p.x, p.y, nx, ny, p.col); p.vx *= -0.3; p.vy *= -0.3; nx = p.x; ny = p.y; }
    p.x = nx; p.y = ny;
    const pf = fhAt(p.x, p.y) + 0.01;
    if (p.z <= pf) { p.z = pf; if (SETTINGS.gore && !p.bright && p.life > 1 && rnd() < 0.35) { floorSplat(p.x, p.y, p.col); continue; } p.vx *= 0.5; p.vy *= 0.5; p.vz = Math.abs(p.vz) * 0.25; }
    keep.push(p);
  }
  G.parts = keep;
}
function floorSplat(x, y, col) {
  if (G.splats.length > 160) G.splats.shift();
  const b = new Bmp(6, 3); b.ell(3, 1.5, 3, 1.5, col); if (rnd() < 0.5) b.px(rint(0, 5), 0, shadeC(col, 0.7));
  G.splats.push({ x, y, bmp: b });
}
function wallSplat(x, y, nx, ny, col) {
  const m = G.map; if (G.decals > 200 || ART.walls.length > 250) return;
  const dx = nx - x, dy = ny - y, d = Math.hypot(dx, dy) || 1, h = castRay(m, x, y, dx / d, dy / d, 1.5);
  if (h.cell < 0 || h.door || h.face === undefined) return;
  const key = h.cell * 4 + h.face; let ti = m.wtex[key];
  if (!m.decalOwn) m.decalOwn = new Set();
  if (!m.decalOwn.has(key)) { const nb = ART.walls[ti].clone(); ART.walls.push(nb); ti = ART.walls.length - 1; m.wtex[key] = ti; m.decalOwn.add(key); }
  const b = ART.walls[ti], cx = rint(8, TS - 8), cy = rint(32, TS - 16);
  b.ell(cx, cy, 2 + rnd() * 5, 2 + rnd() * 4, col); for (let k = 0; k < 9; k++) { b.px(cx + rint(-2, 2), cy + 3 + k, col); b.px(cx + rint(-2, 2) + 1, cy + 3 + k, col); }
  G.decals++;
}
function addFx(spr, x, y, z, size, life, vz = 0) { G.fx.push({ spr, x, y, z, size, t: 0, life, vz }); }
function updateFx(dt) { for (const f of G.fx) { f.t += dt; if (f.vz) f.z += f.vz * dt; } G.fx = G.fx.filter(f => f.t < f.life); }

// ---------------------------------------------------------------- Maple, the Welsh Terrier of Doom
// Fig fights strategically. Maple is what happens when strategy stops working.
const MAPLE_TIME = 18;
function addMapleMeter(n) {
  if (G.mapleEvt || !G.P) return; const was = G.mapleMeter; G.mapleMeter = Math.min(100, G.mapleMeter + n);
  if (was < 100 && G.mapleMeter >= 100) { msg('MAPLE IS AWAKE. CALL HER IN!'); sfx('growlshort'); G.events.push({ type: 'mapleReady' }); }
}
function summonMaple(auto) {
  if (G.mapleEvt || G.mapleMeter < 100 || !G.P || G.P.dead) return false;
  G.mapleMeter = 0; G.mapleEvt = { phase: 'growl', t: 0, banner: false, auto };
  G.freezeT = 1.35; sfx('growl'); G.events.push({ type: 'maple' });
  if (typeof MUSIC !== 'undefined') MUSIC.stop();
  return true;
}
function spawnMaple() {
  const P = G.P, ca = Math.cos(P.a), sa = Math.sin(P.a);
  let x = P.x - ca * 0.6, y = P.y - sa * 0.6, found = false;
  for (const da of [0, 0.3, -0.3, 0.6, -0.6]) { for (const d of [3.2, 2.7, 2.2, 1.7, 1.3]) { const tx = P.x + Math.cos(P.a + da) * d, ty = P.y + Math.sin(P.a + da) * d; if (!blockedCircle(tx, ty, 0.3) && los(P.x, P.y, tx, ty)) { x = tx; y = ty; found = true; break; } } if (found) break; }
  if (!found && blockedCircle(x, y, 0.25)) { x = P.x; y = P.y; }
  G.maple = { isMaple: true, x, y, a: Math.atan2(P.y - y, P.x - x), poseT: 0.7, target: null, biteCD: 0, gunCD: 0, flashT: 0, barkT: 0.8, frame: 0, frameT: 0, moving: false, sicT: 0, lookT: 0, lx: x, ly: y, stuckT: 0, barkAnim: 0.7 };
  for (let i = 0; i < 30; i++) { const a = rnd() * TAU, s = 1 + rnd() * 3; addPart(x, y, 0.12, Math.cos(a) * s, Math.sin(a) * s, 1 + rnd() * 2.5, hx(rnd() < 0.5 ? '#c47f3c' : '#8a7a6a'), 0.035, false, 0.9); }
  addFx('fx_puff', x, y, 0.1, 0.9, 0.5);
  sfx('bigbark', x, y); G.pickFx = 0.6; G.shake = 1; G.bigShake = 0.8;
  P.grinT = 3; G.stats.mapleVisits = (G.stats.mapleVisits || 0) + 1;
  noiseAlertFrom(x, y, G.maple);
}
function updateMapleEvent(dt) {
  const E = G.mapleEvt; if (!E) return;
  E.t += dt;
  if (E.phase === 'growl') {
    G.bigShake = Math.min(1, 0.2 + E.t * 0.75);
    if (!E.banner && E.t > 0.72) { E.banner = true; center('THE WELSH TERRIER\nOF DOOM', 2.8, '#ff4a2a'); sfx('sting'); }
    if (E.t >= 1.3) { spawnMaple(); E.phase = 'rampage'; E.t = 0; if (typeof MUSIC !== 'undefined') MUSIC.set('maple'); }
    return;
  }
  if (E.phase === 'rampage') {
    updateMaple(dt);
    if (E.t >= MAPLE_TIME) { E.phase = 'leave'; E.t = 0; msg('MAPLE TROTS BACK TO BED. BEST PLAYDATE EVER.'); if (G.maple) sfx('bark', G.maple.x, G.maple.y); }
    return;
  }
  const M = G.maple, P = G.P; if (!M) { G.mapleEvt = null; return; }
  const dx = M.x - P.x, dy = M.y - P.y, d = Math.hypot(dx, dy) || 1;
  M.a = Math.atan2(dy, dx); M.moving = true; M.target = null; moveCircle(M, dx / d * 5 * dt, dy / d * 5 * dt, 0.25, false);
  M.frameT += dt; if (M.frameT > 0.1) { M.frameT = 0; M.frame ^= 1; }
  if (E.t > 1.1) { addFx('fx_puff', M.x, M.y, 0.15, 0.6, 0.4); G.maple = null; G.mapleEvt = null; G.mapleReadyShown = false; if (typeof MUSIC !== 'undefined') MUSIC.set(G.def.arena && G.mons.some(q => q.d.boss && !q.dead) ? 'boss' : 'level'); }
}
function damageMaple(dmg, src) { const M = G.maple; if (!M) return; if (rnd() < 0.12) sfx('growlshort', M.x, M.y); }
function sicEm() {
  const M = G.maple, P = G.P; if (!M || !G.mapleEvt || G.mapleEvt.phase !== 'rampage') return false;
  let best = null, bs = 1e9;
  for (const m of G.mons) { if (m.dead) continue; const dx = m.x - P.x, dy = m.y - P.y, d = Math.hypot(dx, dy); if (d > 18) continue; const s = Math.abs(angDiff(P.a, Math.atan2(dy, dx))) * 6 + d * 0.3; if (s < bs && los(P.x, P.y, m.x, m.y)) { bs = s; best = m; } }
  if (best) { M.target = best; M.sicT = 4; M.poseT = 0; sfx('bark', M.x, M.y); M.barkAnim = 0.4; msg('SIC \'EM, MAPLE!'); }
  return true;
}
function updateMaple(dt) {
  const M = G.maple, P = G.P; if (!M) return;
  M.barkAnim = Math.max(0, M.barkAnim - dt); M.biteCD -= dt; M.gunCD -= dt; M.barkT -= dt; M.flashT = Math.max(0, M.flashT - dt); if (M.sicT > 0) M.sicT -= dt;
  if (M.poseT > 0) { M.poseT -= dt; M.a = Math.atan2(P.y - M.y, P.x - M.x); M.moving = false; return; }
  let tgt = M.target; if (tgt && tgt.dead) tgt = M.target = null;
  M.lookT -= dt;
  if ((!tgt || M.lookT <= 0) && M.sicT <= 0) {
    M.lookT = 0.35; let best = null, bs = 1e9;
    for (const m of G.mons) { if (m.dead) continue; const d = Math.hypot(m.x - M.x, m.y - M.y); if (d > 16) continue; const seen = los(M.x, M.y, m.x, m.y); if (!seen && d > 7) continue; const s = d * (seen ? 1 : 2.5) * (m.target === P ? 0.7 : 1) * (m.d.gib === 'mouse' ? 0.8 : 1); if (s < bs) { bs = s; best = m; } }
    if (best && best !== tgt) { M.target = tgt = best; if (best.state === 'idle') wake(best, M); }
  }
  let mvx = 0, mvy = 0, spd = 6.2;
  if (tgt) {
    const dx = tgt.x - M.x, dy = tgt.y - M.y, d = Math.hypot(dx, dy) || 0.01, see = los(M.x, M.y, tgt.x, tgt.y);
    M.a = Math.atan2(dy, dx);
    if (see && M.gunCD <= 0 && d < 12 && d > 0.95) { M.gunCD = 0.1; M.flashT = 0.06; hitscan(M.x, M.y, M.a + (rnd() - 0.5) * 0.12, 14, rint(5, 15), M); sfx('maplegun', M.x, M.y); }
    if (d > tgt.d.r + 0.45) { if (see) { mvx = dx / d; mvy = dy / d; } else { const f = flowDir(M, bfsFrom(cellOf(tgt.x, tgt.y), 30)); if (f) { mvx = f.x; mvy = f.y; } } }
    else if (M.biteCD <= 0) { M.biteCD = 0.4; M.barkAnim = 0.25; damageMonster(tgt, rint(40, 90) * (tgt.d.gib === 'mouse' ? 1.5 : 1), M, dx / d * 0.15, dy / d * 0.15); sfx('bark', M.x, M.y); addFx('fx_heart', tgt.x, tgt.y, 0.45, 0.2, 0.5, 0.6); spawnGore(tgt.x, tgt.y, 0.25, tgt.d.gib, 3); }
    if (M.barkT <= 0) { M.barkT = 1.6 + rnd(); M.barkAnim = 0.3; sfx('bark', M.x, M.y); }
  } else {
    const dP = Math.hypot(P.x - M.x, P.y - M.y);
    if (dP > 1.8) { if (dP < 5 && los(M.x, M.y, P.x, P.y)) { mvx = (P.x - M.x) / dP; mvy = (P.y - M.y) / dP; } else { const f = flowDir(M, G.flowP); if (f) { mvx = f.x; mvy = f.y; } } spd = dP > 4 ? 6.5 : 4.2; }
    if (dP > 16 || (M.stuckT > 2.5 && dP > 3)) { const bx = P.x - Math.cos(P.a) * 0.7, by = P.y - Math.sin(P.a) * 0.7; if (!blockedCircle(bx, by, 0.25)) { M.x = bx; M.y = by; } M.stuckT = 0; }
  }
  for (const o of G.mons) { if (o.dead || o === tgt) continue; const ox = M.x - o.x, oy = M.y - o.y, od = Math.hypot(ox, oy), rr = 0.25 + o.d.r; if (od < rr && od > 0.001) { mvx += ox / od * 0.6; mvy += oy / od * 0.6; } }
  const ml = Math.hypot(mvx, mvy); M.moving = ml > 0.05;
  if (M.moving) {
    if (!tgt) M.a = Math.atan2(mvy, mvx);
    const [bx, by] = moveCircle(M, mvx / ml * spd * dt, mvy / ml * spd * dt, 0.25, false);
    if (bx || by) { const pc = cellOf(M.x + mvx / ml * 0.55, M.y + mvy / ml * 0.55); if (G.map.cell[pc] === 2) { const dr = G.map.doors[G.map.doorAt[pc]]; if (!dr.secret && (!dr.lock || dr.unlocked)) useDoor(dr, 'maple'); } }
    M.frameT += dt; if (M.frameT > 0.09) { M.frameT = 0; M.frame ^= 1; }
  }
  M.stuckT += dt; if (Math.hypot(M.x - M.lx, M.y - M.ly) > 0.3) { M.stuckT = 0; M.lx = M.x; M.ly = M.y; }
}

// ---------------------------------------------------------------- the main step
// Lifts follow Doom's p_plats.c: lower at speed, wait three seconds (PLATWAIT), then raise again.
function updateLifts(dt) {
  const m = G.map, P = G.P; if (!m.lifts) return;
  for (const L of m.lifts) {
    const on = !P.dead && Math.floor(P.x) === L.x && Math.floor(P.y) === L.y, near = Math.hypot(P.x - L.x - 0.5, P.y - L.y - 0.5) < 1.45;
    if (!on) L.rode = false;
    if (L.state === 0) {
      L.onT = on && !L.rode ? (L.onT || 0) + dt : 0;
      if (L.onT > 0.9 || (near && !on && P.fz < L.hi - STEP_MAX)) { L.state = 1; L.onT = 0; sfx('lift', L.x + 0.5, L.y + 0.5); }
    } else if (L.state === 1) { L.z -= 2.2 * dt; if (L.z <= L.lo) { L.z = L.lo; L.state = 2; L.t = 3; sfx('liftstop', L.x + 0.5, L.y + 0.5); } }
    else if (L.state === 2) { L.t -= dt; if (L.t <= 0) { L.state = 3; sfx('lift', L.x + 0.5, L.y + 0.5); } }
    else { L.z += 2.2 * dt; if (on) L.rode = true; if (L.z >= L.hi) { L.z = L.hi; L.state = 0; sfx('liftstop', L.x + 0.5, L.y + 0.5); } }
    m.fh[L.cell] = L.z;
  }
}
function stepGame(dt, inp) {
  updateLifts(dt);
  if (G.mode !== 'play') return;
  G.t += dt;
  for (let i = timers.length - 1; i >= 0; i--) if (timers[i].t <= G.t) { const f = timers[i].fn; timers.splice(i, 1); f(); }
  if (!G.P.dead) G.stats.time += dt;
  updateDoors(dt);
  updatePlayer(dt, inp);
  updateFlows(false);
  updateMapleEvent(dt);
  addMapleMeter(dt * 0.35);
  if (G.freezeT > 0) G.freezeT -= dt;
  else { for (const m of G.mons) updateMonster(m, dt); updateProjectiles(dt); }
  updateParticles(dt);
  updateFx(dt);
  const s = G.stats; if (s.comboT > 0) { s.comboT -= dt; if (s.comboT <= 0) s.combo = 0; }
  if (G.comboPop) { G.comboPop.t -= dt; if (G.comboPop.t <= 0) G.comboPop = null; }
  for (const mm of G.msgs) mm.t -= dt; G.msgs = G.msgs.filter(mm => mm.t > 0);
  if (G.center) { G.center.t -= dt; if (G.center.t <= 0) G.center = null; }
  G.dmgFx = Math.max(0, G.dmgFx - dt * 1.4); G.pickFx = Math.max(0, G.pickFx - dt * 1.6); G.shake = Math.max(0, G.shake - dt * 2.5); if (!G.mapleEvt || G.mapleEvt.phase !== 'growl') G.bigShake = Math.max(0, G.bigShake - dt * 2);
  if (G.endT > 0) { G.endT -= dt; if (G.endT <= 0) exitLevel(false); }
  if (G.P.dead && G.P.deadT > 1.6 && !G.deathShown) { G.deathShown = true; G.events.push({ type: 'dead' }); }
}
function exitLevel(secret) {
  if (G.mode !== 'play') return;
  G.mode = 'tally'; G.exitTaken = secret ? 'secret' : 'normal';
  sfx('exit');
  const s = G.stats, def = G.def, sk = SKILLS[G.skill];
  const pct = (a, b) => b ? Math.floor(a * 100 / b) : 100;
  const kp = pct(s.kills, s.killsTotal), ip = pct(s.items, s.itemsTotal), sp = pct(s.secrets, s.secretsTotal), mp = pct(s.mischief, s.mischiefTotal);
  const t = Math.floor(s.time), under = Math.max(0, def.par - t);
  const bonus = [
    ['LEVEL CLEAR', PTS.level], ['ALL CAUGHT', kp === 100 ? PTS.allKills : 0], ['ALL ITEMS', ip === 100 ? PTS.allItems : 0],
    ['ALL SECRETS', sp === 100 && s.secretsTotal ? PTS.allSecrets : 0], ['UNDER PAR', under * PTS.parSec], ['GOOD GIRL MAPLE', s.mapleKills * PTS.mapleKill],
  ];
  const raw = s.points + bonus.reduce((a, b) => a + b[1], 0);
  const final = Math.round(raw * sk.mul);
  G.tally = { id: def.id, name: def.name, kills: kp, items: ip, secrets: sp, mischief: mp, time: t, par: def.par, points: s.points, bonus, raw, mul: sk.mul, final, cheated: G.cheat.used,
    k: s.kills, kt: s.killsTotal, it: s.items, itt: s.itemsTotal, se: s.secrets, set: s.secretsTotal, mi: s.mischief, mit: s.mischiefTotal, maple: s.mapleKills, maxCombo: s.maxCombo, secretExit: !!secret };
  G.run.score = G.run.mapStartScore + final;
  G.run.carry = snapshot(G.P);
  G.events.push({ type: 'tally' });
}
function nextMapId() {
  const def = G.def, ep = EPISODES[def.ep];
  if (G.exitTaken === 'secret') return 'E' + (def.ep + 1) + 'M9';
  if (def.idx === 8) return 'E' + (def.ep + 1) + 'M' + (ep.secretReturn + 1);
  if (def.idx === 7) return null; // episode done
  return 'E' + (def.ep + 1) + 'M' + (def.idx + 2);
}

// ---------------------------------------------------------------- cheats (Doom codes work too)
function cheat(code) {
  code = String(code || '').toUpperCase().replace(/\s+/g, '');
  const P = G.P, inGame = G.mode === 'play' && P;
  if (code === 'UNLOCKALL') return 'unlock';
  if (!inGame) return 'START A LEVEL FIRST.';
  if (SKILLS[G.skill].nocheat) return 'NO CHEATING ON NIGHTMEOW!';
  const all = () => { for (const w of WEAPON_ORDER) P.weapons[w] = true; P.backpack = true; for (const k of AMMO_KEYS) P.ammo[k] = maxAmmo(P, k); P.armor = 200; P.armorCls = 2; };
  let r = null;
  if (code === 'IDDQD' || code === 'MEOWMEOW') { G.cheat.god = !G.cheat.god; r = G.cheat.god ? 'NINE HUNDRED LIVES MODE ON' : 'NINE HUNDRED LIVES MODE OFF'; }
  else if (code === 'IDKFA' || code === 'FIGFIGFIG') { all(); P.keys = [false, true, true, true]; r = 'VERY HAPPY CAT ADDED'; }
  else if (code === 'IDFA') { all(); r = 'AMMO (NO BELLS) ADDED'; }
  else if (code === 'IDCLIP' || code === 'IDSPISPOPD') { G.cheat.noclip = !G.cheat.noclip; r = G.cheat.noclip ? 'FIG WALKS THROUGH WALLS NOW' : 'WALLS ARE BACK'; }
  else if (code === 'IDDT' || code === 'FLOORPLAN') { G.floorplan = true; r = 'FLOOR PLAN REVEALED'; }
  else if (code === 'IDCHOPPERS') { P.weapons.clippers = true; selectWeapon('clippers'); r = '...DOESN\'T SUCK. GROOM AWAY.'; }
  else if (code === 'GOODGIRL' || code === 'MAPLE') { G.mapleMeter = 100; r = 'MAPLE IS WIDE AWAKE'; }
  else if (code.startsWith('IDBEHOLD')) { const k = code[8]; const m = { V: 'ninelives', S: 'catnip', I: 'stripes', R: 'booties', A: 'floorplan', L: 'cateyes' }[k]; if (m) { pickup({ def: ITEMS[m] }); r = 'POWER UP!'; } }
  if (!r) return 'NOTHING HAPPENS.';
  G.cheat.used = true; if (G.run) G.run.cheated = true;
  return r + '. (CHEATERS DON\'T MAKE THE BOARD.)';
}
