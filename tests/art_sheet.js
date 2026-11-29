const load = require('./load');
const sharp = require('/opt/npm-tools/node_modules/sharp');
const ctx = load(['01_core.js', '02_content.js', '04_art.js'], `
  buildArt();
  globalThis.__sheets = {};
  function sheet(items, cols, scale, cell) {
    const rows = Math.ceil(items.length / cols); const W = cols * cell * scale, H = rows * (cell * scale + 10);
    const S = new Bmp(W, H).fill(hx('#202830'));
    items.forEach(([name, b], i) => { const x0 = (i % cols) * cell * scale, y0 = Math.floor(i / cols) * (cell * scale + 10); const sb = b.scale(scale);
      for (let y = 0; y < sb.h; y++) for (let x = 0; x < sb.w; x++) { const c = sb.d[y * sb.w + x]; if (c) S.px(x0 + x + 2, y0 + y + 9, c | 0xFF000000); }
      drawTiny(S, x0 + 2, y0 + 2, name.slice(0, Math.floor(cell * scale / 4)), hx('#ffffff')); });
    return S;
  }
  __sheets.walls = sheet(WALL_TEX.map((n, i) => [n, ART.walls[i]]), 9, 2, 66);
  __sheets.flats = sheet(FLAT_TEX.map((n, i) => [n, ART.flats[i]]).concat([['sky', ART.sky.scale(0.25)]]), 8, 2, 66);
  const S = ART.spr; const list = [];
  for (const k of ['fly','horsefly','bluebottle','mouse','pinkie','bloatfly','wolfspider','bigcheese','longlegs']) { list.push([k, S[k].walk[0]], [k + '2', S[k].walk[1]], [k + 'A', S[k].atk[0]]); }
  __sheets.mons = sheet(list, 9, 3, 100);
  const it = []; for (const k in S) if (/^(i_|k_|a_|w_|pr_|p_)/.test(k)) it.push([k, S[k]]);
  for (const k in ART.corpse) it.push(['c_' + k, ART.corpse[k]]);
  __sheets.items = sheet(it, 10, 3, 40);
  const vm = []; for (const k in ART.vm) if (k !== 'clawsFuzz') ART.vm[k].forEach((b, f) => vm.push([k + f, b]));
  __sheets.vm = sheet(vm, 5, 2, 162);
  const fc = []; for (let t = 0; t < 5; t++) for (const e of ['idle','left','ouch','grin','rage','god','dead']) fc.push([t + e, ART.face[1][t][e]]);
  fc.push(['m_side', ART.maple.side[0]], ['m_fire', ART.maple.sideFire[1]], ['m_bark', ART.maple.sideBark], ['m_front', ART.maple.front[0]], ['m_ffire', ART.maple.frontFire], ['m_back', ART.maple.back[0]], ['logo', ART.logo.scale(0.25)]);
  __sheets.faces = sheet(fc, 7, 4, 48);
`);
(async () => {
  for (const name in ctx.__sheets) {
    const b = ctx.__sheets[name];
    const buf = Buffer.from(b.d.buffer.slice(0));
    // ABGR little endian -> RGBA bytes already in memory order R,G,B,A
    for (let i = 3; i < buf.length; i += 4) buf[i] = 255;
    await sharp(buf, { raw: { width: b.w, height: b.h, channels: 4 } }).png().toFile(`shots/art_${name}.png`);
    console.log('wrote', name, b.w, b.h);
  }
})();
