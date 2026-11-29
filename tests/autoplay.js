// Plays every level with a simple autopilot (god mode) through the real game code, checking each one can be finished
const load = require('./load');
const ids = (process.env.MAPS || '').split(',').filter(Boolean);
const ctx = load(['01_core.js', '02_content.js', '03_mapgen.js', '04_art.js', '04b_dungeon.js', '05_render.js', '06_game.js'], `
buildArt();
function botPlay(id, maxSec, opts) {
  G.skill = opts.skill ?? 2; G.run = { ep: +id[1] - 1, skill: G.skill, score: 0, mapStartScore: 0, cheated: false, deaths: 0, carry: null };
  startMap(id, null); G.cheat.god = true; cheat('IDKFA'); G.cheat.used = false;
  if (opts.maple) G.mapleMeter = 100;
  const m = G.map, P = G.P, W = m.W; let path = [], repath = 0, stuckT = 0, lx = P.x, ly = P.y, t = 0, err = null, firstMaple = null;
  const sodaCells = () => { const set = new Set(); for (const pr of G.props) if (!pr.broken && pr.def.explode) set.add(cellOf(pr.x, pr.y)); return set; }; let soda = sodaCells();
  const pass = (c, keys) => { if (soda.has(c) || m.tele[c] >= 0) return false; const k = m.cell[c]; if (k === 1) return false; if (k === 2) { const d = m.doors[m.doorAt[c]]; if (d.secret) return false; if (d.lock && !keys[d.lock] && !d.unlocked) return false; } return true; };
  const bfs = (from, to) => { const prev = new Int32Array(W * m.H).fill(-1); prev[from] = from; const q = [from]; let h = 0; while (h < q.length) { const c = q[h++]; if (c === to) break; const x = c % W, y = (c / W) | 0; for (let f = 0; f < 4; f++) { const n = (y + DY[f]) * W + x + DX[f]; if (prev[n] >= 0 || !pass(n, P.keys)) continue; if (m.liftAt[n] < 0 && m.liftAt[c] < 0 && m.fh[n] - m.fh[c] > STEP_MAX + 1e-4) continue; prev[n] = c; q.push(n); } } if (prev[to] < 0) return null; const out = []; let c = to; while (c !== from) { out.unshift(c); c = prev[c]; } return out; };
  const goal = () => {
    if (m.def.arena) { const b = G.mons.find(q => (q.boss || q.d.boss) && !q.dead); return b ? { c: cellOf(b.x, b.y), mon: b } : null; }
    for (const pd of m.path) { const d = m.doors[pd.door]; if (d.lock && !P.keys[d.lock]) { const it = G.items.find(i => !i.taken && i.def.type === 'key' && i.def.key === d.lock); if (it) return { c: cellOf(it.x, it.y) }; } }
    return { c: m.exit.fy * W + m.exit.fx, exit: true };
  };
  const STEP = 1 / 60;
  while (t < maxSec && G.mode === 'play') {
    t += STEP;
    const inp = { fwd: 0, strafe: 0, turn: 0, fire: false };
    let aim = null, bd = 1e9;
    for (const mo of G.mons) { if (mo.dead) continue; const d = Math.hypot(mo.x - P.x, mo.y - P.y); if (d < 8 && d < bd && los(P.x, P.y, mo.x, mo.y)) { bd = d; aim = mo; } }
    repath -= STEP;
    const g = goal();
    if (g && repath <= 0) { repath = 0.25; soda = sodaCells(); path = bfs(cellOf(P.x, P.y), g.c) || []; if (!path.length && cellOf(P.x, P.y) !== g.c) { err = 'no path to goal'; } }
    let tx = P.x, ty = P.y;
    if (path.length) { const c = path[0]; tx = c % W + 0.5; ty = Math.floor(c / W) + 0.5; if (Math.hypot(tx - P.x, ty - P.y) < 0.3) { path.shift(); if (path.length) { tx = path[0] % W + 0.5; ty = Math.floor(path[0] / W) + 0.5; } } }
    let want;
    if (g && g.exit && cellOf(P.x, P.y) === g.c) { want = Math.atan2(m.exit.y + 0.5 - P.y, m.exit.x + 0.5 - P.x); inp.fwd = 1; }
    else {
      const mvx = tx - P.x, mvy = ty - P.y, ml = Math.hypot(mvx, mvy) || 1;
      want = aim ? Math.atan2(aim.y - P.y, aim.x - P.x) : Math.atan2(mvy, mvx);
      const ca = Math.cos(P.a), sa = Math.sin(P.a);
      inp.fwd = (mvx * ca + mvy * sa) / ml; inp.strafe = (-mvx * sa + mvy * ca) / ml;
      if (aim) { inp.fire = Math.abs(angDiff(P.a, want)) < 0.15; if (bd < 1.2) { inp.fwd = -0.3; } }
    }
    inp.turn = clamp(angDiff(P.a, want), -0.25, 0.25);
    if (aim && P.cur !== 'gatling' && P.cur !== 'laser' && !m.def.arena) selectWeapon(bd < 3 ? 'shotgun' : 'gatling');
    if (m.def.arena && P.cur !== 'laser') selectWeapon('laser');
    if (P.ammo.hair < 50) P.ammo.hair = 400; if (P.ammo.batt < 50) P.ammo.batt = 600; if (P.ammo.kibble < 10) P.ammo.kibble = 100;
    if (opts.maple && G.mapleMeter >= 100 && !G.mapleEvt && aim) { summonMaple(false); if (firstMaple === null) firstMaple = t; }
    stepGame(STEP, inp);
    if (opts.trace && Math.abs(t % 20) < STEP && path.length) { const c0 = path[0], c1 = path[1]; const desc = c => { const k = m.cell[c]; return (c % W) + "," + Math.floor(c / W) + ":" + k + (k === 2 ? "(door open " + m.doors[m.doorAt[c]].open.toFixed(2) + " st " + m.doors[m.doorAt[c]].state + " lock " + m.doors[m.doorAt[c]].lock + ")" : ""); }; console.log("  next", desc(c0), desc(c1), "props near", G.props.filter(p => !p.broken && Math.hypot(p.x - P.x, p.y - P.y) < 1.2).map(p => p.id + "@" + p.x.toFixed(1) + "," + p.y.toFixed(1)).join(" "), "mons near", G.mons.filter(q => !q.dead && Math.hypot(q.x - P.x, q.y - P.y) < 1.2).map(q => q.type).join(" ")); }
    if (opts.trace && Math.abs(t % 20) < STEP) console.log("t", Math.round(t), "pos", P.x.toFixed(2), P.y.toFixed(2), "goal", g && g.c % W, g && Math.floor(g.c / W), "path", path.length, "aim", aim && aim.type, aim && Math.hypot(aim.x-P.x,aim.y-P.y).toFixed(2), "hp", aim && aim.hp, "cur", P.cur, "keys", P.keys.join());
    stuckT += STEP; if (stuckT > 2) { if (Math.hypot(P.x - lx, P.y - ly) < 0.3) { P.a += 1.2; repath = 0; } stuckT = 0; lx = P.x; ly = P.y; }
  }
  const s = G.stats;
  return { id, ok: G.mode === 'tally', t: Math.round(t), kills: s.kills + '/' + s.killsTotal, secrets: s.secrets + '/' + s.secretsTotal, pts: G.tally ? G.tally.final : 0, lifts: m.lifts.length, stairs: m.stair.reduce((a, b) => a + b, 0), mapleKills: s.mapleKills, mapleAt: firstMaple === null ? '-' : firstMaple.toFixed(1), err };
}
globalThis.botPlay = botPlay;
`);
const all = []; for (const ep of ctx.EPISODES || []) {}
const list = ids.length ? ids : ['E1M1','E1M2','E1M3','E1M4','E1M5','E1M6','E1M7','E1M8','E1M9','E2M1','E2M2','E2M3','E2M4','E2M5','E2M6','E2M7','E2M8','E2M9','E3M1','E3M2','E3M3','E3M4','E3M5','E3M6','E3M7','E3M8','E3M9','E4M1','E4M2','E4M3','E4M4','E4M5','E4M6','E4M7','E4M8','E4M9'];
let fails = 0; const t0 = Date.now();
for (const id of list) {
  let r; try { r = ctx.botPlay(id, +(process.env.SECS || 900), { maple: !!process.env.MAPLE, skill: +(process.env.SKILL || 2), trace: !!process.env.TRACE }); } catch (e) { r = { id, ok: false, err: e.stack.split('\n').slice(0, 3).join(' | ') }; }
  if (!r.ok) fails++;
  console.log(r.id, r.ok ? 'OK  ' : 'FAIL', 'sim', String(r.t).padStart(4) + 's', 'caught', (r.kills || '').padEnd(8), 'secrets', (r.secrets || '').padEnd(5), 'score', String(r.pts).padStart(6), 'stairs', r.stairs ?? '', 'lifts', r.lifts ?? '', 'maple', r.mapleKills ?? '', '@', r.mapleAt ?? '', r.err || '');
}
console.log('fails', fails, 'wall', ((Date.now() - t0) / 1000).toFixed(1) + 's');
