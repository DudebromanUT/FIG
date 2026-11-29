const load = require('./load');
const ctx = load(['01_core.js', '02_content.js', '03_mapgen.js'], `
  globalThis.__out = [];
  const t0 = Date.now();
  for (const ep of EPISODES) for (const def of ep.maps) {
    const t = Date.now();
    let m;
    try { m = genMap(def); } catch (e) { __out.push(def.id + ' FAIL ' + e.message); continue; }
    const mons = [0, 0, 0]; const masks = [1, 2, 4];
    for (const th of m.things) if (th.kind === 'mon') masks.forEach((k, i) => { if (th.mask & k) mons[i]++; });
    const items = m.things.filter(t => t.kind === 'item').length, props = m.things.filter(t => t.kind === 'prop').length;
    const locks = m.doors.filter(d => d.lock).map(d => 'BYR'[d.lock - 1]).join('');
    __out.push(def.id.padEnd(5) + ' ' + def.name.padEnd(24) + ' try' + String(m.attempt).padEnd(3) + ' rooms ' + String(m.rooms.length).padEnd(3) +
      ' doors ' + String(m.doors.length).padEnd(3) + ' locks ' + (locks || '-').padEnd(4) + ' secrets ' + m.secretAreas.length + (m.sexit ? '+X' : '  ') +
      ' mons e/m/h ' + mons.join('/').padEnd(10) + ' items ' + String(items).padEnd(4) + ' props ' + String(props).padEnd(3) + ' par ' + def.par + ' ' + (Date.now() - t) + 'ms');
  }
  __out.push('total ' + (Date.now() - t0) + 'ms');
  // ascii dump of one map
  const m = genMap(mapDef(process.env.DUMP || 'E1M1'));
  const W = m.W; let s = '';
  for (let y = 0; y < m.H; y++) { for (let x = 0; x < W; x++) { const c = y * W + x; let ch = m.cell[c] === 1 ? (m.furn[c] ? '%' : '#') : m.cell[c] === 2 ? (() => { const d = m.doors[m.doorAt[c]]; return d.secret ? 'S' : d.lock ? 'byr'[d.lock - 1] : 'D'; })() : (m.hz[c] ? '~' : m.tele[c] >= 0 ? 'T' : m.sec[c] ? ',' : '.');
    if (m.kind[c] === 4) ch = 'E'; if (m.kind[c] === 5) ch = 'X';
    for (const t of m.things) if (Math.floor(t.x) === x && Math.floor(t.y) === y) ch = t.kind === 'mon' ? 'm' : t.kind === 'prop' ? 'p' : (ITEMS[t.id].type === 'key' ? 'K' : ITEMS[t.id].type === 'weapon' ? 'W' : 'i');
    if (Math.floor(m.start.x) === x && Math.floor(m.start.y) === y) ch = '@';
    s += ch; } s += '\\n'; }
  __out.push(s);
`);
console.log(ctx.__out.join('\n'));
