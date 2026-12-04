// ===================== ui.js : menus, tally, leaderboard, settings, saving, Supabase =====================
// ---- Family leaderboard: paste your Supabase project URL and anon (public) key here. Leave blank to keep scores on this device. ----

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STORE_KEY = 'fig.v1';
let STORE = { players: ['Maddy', 'Dad', 'Mom'], current: null, progress: {}, runs: {}, settings: {}, scores: [], queue: [], client: '' };
function loadStore() { try { const s = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); if (s) STORE = Object.assign(STORE, s); } catch (e) {} if (!STORE.client) STORE.client = Math.random().toString(36).slice(2, 10); Object.assign(SETTINGS, STORE.settings || {});
  // auto fire used to be on by default; Doom never fires for you, so it is now off until someone turns it on
  if (!STORE.autofireReset) { STORE.autofireReset = true; SETTINGS.autofire = false; } }
function saveStore() { STORE.settings = Object.assign({}, SETTINGS); try { localStorage.setItem(STORE_KEY, JSON.stringify(STORE)); } catch (e) {} }
function prog(p = STORE.current) { if (!STORE.progress[p]) STORE.progress[p] = { reached: { E1M1: true }, epDone: {} }; return STORE.progress[p]; }
function epUnlocked(e) { const pr = prog(); return e === 0 || !!pr.epDone[e] || !!pr.all; }
function mapReached(id) { const pr = prog(); return !!pr.reached[id] || !!pr.all || id.endsWith('M1') && epUnlocked(+id[1] - 1); }

// ---------------------------------------------------------------- Supabase (REST, no library needed)
const tfetch = (u, o = {}) => { const c = new AbortController(), id = setTimeout(() => c.abort(), 9000); return fetch(u, Object.assign(o, { signal: c.signal })).finally(() => clearTimeout(id)); };
const httpErr = r => { const e = new Error('HTTP ' + r.status); e.status = r.status; return e; };
// 400/409/422 mean Supabase looked at the row and refused it, so retrying it later would never work
const refused = e => e && (e.status === 400 || e.status === 409 || e.status === 422);
const SB = {
  on() { return !!(SUPABASE.url && SUPABASE.anonKey); },
  headers() { const h = { apikey: SUPABASE.anonKey, 'Content-Type': 'application/json' }; if (SUPABASE.anonKey.startsWith('eyJ')) h.Authorization = 'Bearer ' + SUPABASE.anonKey; return h; },
  base() { return SUPABASE.url.replace(/\/+$/, '') + '/rest/v1/' + SUPABASE.table; },
  async insert(rows) { const r = await tfetch(SB.base(), { method: 'POST', headers: Object.assign(SB.headers(), { Prefer: 'return=minimal' }), body: JSON.stringify(rows) }); if (!r.ok) throw httpErr(r); },
  async fetchAll() { const r = await fetch(SB.base() + '?select=player,map_id,episode,skill,score,kills,kills_total,secrets,secrets_total,time_s,created_at&order=score.desc&limit=1000', { headers: SB.headers() }); if (!r.ok) throw httpErr(r); return r.json(); },
  async flush() { if (!SB.on() || !STORE.queue.length) return; const rows = STORE.queue.slice(0, 50); try { await SB.insert(rows); STORE.queue.splice(0, rows.length); saveStore(); BOARD.cache = null; } catch (e) { if (refused(e)) { STORE.queue.splice(0, rows.length); saveStore(); } } },
};
const BOARD = { cache: null, at: 0, status: '' };
async function boardRows(force) {
  if (SB.on()) {
    if (!force && BOARD.cache && Date.now() - BOARD.at < 60000) return BOARD.cache;
    try { await SB.flush(); const rows = await SB.fetchAll(); BOARD.cache = rows.concat(STORE.queue); BOARD.at = Date.now(); BOARD.status = 'FAMILY BOARD, SYNCED WITH SUPABASE'; return BOARD.cache; }
    catch (e) { BOARD.status = 'COULD NOT REACH SUPABASE. SHOWING SCORES FROM THIS DEVICE.'; return STORE.scores; }
  }
  BOARD.status = 'SCORES SAVED ON THIS DEVICE. ADD SUPABASE TO SHARE THEM ACROSS DEVICES.'; return STORE.scores;
}
async function postScore(t) {
  const row = { player: STORE.current, map_id: t.id, episode: +t.id[1], skill: G.skill + 1, score: t.final, kills: t.k, kills_total: t.kt, items: t.it, items_total: t.itt, secrets: t.se, secrets_total: t.set,
    mischief: t.mi, mischief_total: t.mit, time_s: t.time, deaths: G.run.deaths || 0, maple_kills: t.maple, max_combo: t.maxCombo, client_id: STORE.client, game_version: GAME_VERSION, created_at: new Date().toISOString() };
  if (t.cheated) return 'CHEATERS DON\'T MAKE THE BOARD.';
  STORE.scores.push(row); if (STORE.scores.length > 600) STORE.scores.splice(0, STORE.scores.length - 600);
  if (!SB.on()) { saveStore(); return 'SAVED ON THIS DEVICE.'; }
  const { created_at, ...send } = row;
  try { await SB.insert([send]); BOARD.cache = null; saveStore(); return 'POSTED TO THE FAMILY BOARD!'; }
  catch (e) { if (refused(e)) { saveStore(); return 'THE FAMILY BOARD TURNED THAT ONE DOWN. IT IS SAVED ON THIS DEVICE.'; } STORE.queue.push(send); saveStore(); return 'OFFLINE. WILL POST WHEN WE ARE BACK ONLINE.'; }
}

// ---------------------------------------------------------------- screens
const UI = { screen: 'start', prev: 'title', epSel: 0, boardTab: 'champs', boardMap: 'E1M1', paused: false, textNext: null, tallyTimer: null };
// ---- the Doom style menu cursor
function menuCur(el, quiet) {
  const box = el && el.closest ? el.closest('.dmenu') : null; if (!box || el.tagName !== 'BUTTON' || el.hidden) return false;
  const old = box.querySelector('.dcur'); if (old === el) return true; if (old) old.classList.remove('dcur');
  el.classList.add('dcur'); if (!quiet) sfx('menuMove'); return true;
}
function menuEnsure() {
  document.querySelectorAll('.screen.on .dmenu, .dmenu').forEach(box => {
    const cur = box.querySelector('.dcur'); if (cur && !cur.hidden && cur.offsetParent !== null) return; if (cur) cur.classList.remove('dcur');
    const items = Array.from(box.querySelectorAll('button')).filter(b => !b.hidden && !b.dataset.del);
    const pick = items.find(b => b.classList.contains('sel')) || items.find(b => b.id === 'b-continue') || items[0]; if (pick) pick.classList.add('dcur');
  });
}
function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === 's-' + id));
  UI.screen = id;
  const playing = id === 'play';
  if (!playing) menuEnsure();
  $('controls').classList.toggle('hidden', !playing); INPUT.enabled = playing; $('touch').style.pointerEvents = playing ? 'auto' : 'none';
  if (!playing) { INPUT.move = null; INPUT.look = null; INPUT.fire.clear(); showJoy(false); }
}
// Doom's screen melt (f_wipe.c wipe_initMelt / wipe_doMelt): the old picture slides off in columns, each starting a little
// after its neighbour, eight rows a tic on a 200 row screen.
const MELT = { on: false, y: null, src: null, acc: 0 };
function startMelt() {
  try {
    const c = $('melt'), sc = R.canvas; if (!c || !sc || !sc.width || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const src = MELT.src || (MELT.src = document.createElement('canvas')); src.width = sc.width; src.height = sc.height; src.getContext('2d').drawImage(sc, 0, 0);
    c.width = sc.width; c.height = sc.height; const n = 160, y = new Float32Array(n); y[0] = -(P_Random() % 16);
    for (let i = 1; i < n; i++) y[i] = clamp(y[i - 1] + (P_Random() % 3) - 1, -15, 0);
    MELT.y = y; MELT.on = true; MELT.acc = 0; c.style.display = 'block'; c.getContext('2d').drawImage(src, 0, 0);
  } catch (e) { MELT.on = false; }
}
function updateMelt(dt) {
  if (!MELT.on) return; const c = $('melt'), g = c.getContext('2d'), W = c.width, H = c.height, y = MELT.y, n = y.length, cw = W / n, u = H / 200;
  MELT.acc += dt * 35; let done = true;
  while (MELT.acc >= 1) { MELT.acc -= 1; for (let i = 0; i < n; i++) { if (y[i] < 0) y[i]++; else if (y[i] < 200) y[i] += y[i] < 16 ? y[i] + 1 : 8; } }
  g.clearRect(0, 0, W, H);
  for (let i = 0; i < n; i++) { const off = Math.max(0, y[i]) * u; if (off < H) { done = false; const x0 = Math.floor(i * cw), x1 = Math.floor((i + 1) * cw); g.drawImage(MELT.src, x0, 0, x1 - x0, H - off, x0, off, x1 - x0, H - off); } }
  if (done) { MELT.on = false; c.style.display = 'none'; }
}
function bmpURL(b, scale = 1) { const c = document.createElement('canvas'); c.width = b.w * scale; c.height = b.h * scale; const x = c.getContext('2d'); const img = x.createImageData(b.w, b.h); const d = new Uint32Array(img.data.buffer); for (let i = 0; i < b.d.length; i++) d[i] = b.d[i] ? (b.d[i] | 0xFF000000) : 0; const t = document.createElement('canvas'); t.width = b.w; t.height = b.h; t.getContext('2d').putImageData(img, 0, 0); x.imageSmoothingEnabled = false; x.drawImage(t, 0, 0, c.width, c.height); return c.toDataURL(); }
function drawLogo(canvas) {
  const word = 'ZOOMIES', sc = 4, w = textW(word, sc) + 16, h = 7 * sc + 16, b = new Bmp(w, h);
  for (let pass = 0; pass < 2; pass++) {
    let cx = 8;
    for (const ch of word) { const g = FONT[ch]; for (let r = 0; r < 7; r++) for (let k = 0; k < 5; k++) if (g[r] & (16 >> k)) { const x = cx + k * sc, y = 8 + r * sc; if (pass === 0) b.rect(x - 2, y - 2, sc + 4, sc + 4, hx('#1a0604')); else { const col = mixC(hx('#ffd84a'), hx('#d01a10'), r / 6); b.rect(x, y, sc, sc, col); b.rect(x, y, sc, 1, shadeC(col, 1.3)); } } cx += 6 * sc; }
  }
  canvas.width = w; canvas.height = h; const x = canvas.getContext('2d'); const img = x.createImageData(w, h); new Uint32Array(img.data.buffer).set(b.d.map(c => c ? (c | 0xFF000000) >>> 0 : 0)); x.putImageData(img, 0, 0);
}
function buildStaticUI() {
  document.querySelectorAll('img.logo').forEach(i => { i.src = bmpURL(ART.logo, 1); });
  $('dead-face').src = bmpURL(ART.face[1][4].dead, 5);
  $('maple-icon').src = bmpURL(ART.maple.frontBark, ART.maple.frontBark.res ? 1 : 2);
  // bestiary and the Doom mapping
  const mons = Object.keys(MONS).map(k => { const d = MONS[k]; return `<div class="beast"><img alt="" src="${bmpURL(ART.spr[d.spr].walk[0], 2)}" class="${d.fuzz ? 'fuzz' : ''}"><div><b>${esc(d.name)}</b><small>DOOM: ${esc(d.doom)}</small><small>${d.hp} HP${d.boss ? ', BOSS' : ''}</small></div></div>`; }).join('');
  $('h-beasts').innerHTML = mons;
  const wmap = [['claws', 'Fist'], ['clippers', 'Chainsaw'], ['blaster', 'Pistol'], ['shotgun', 'Shotgun'], ['gatling', 'Chaingun'], ['tuna', 'Rocket launcher'], ['laser', 'Plasma rifle'], ['bfg', 'BFG 9000']];
  $('h-weapons').innerHTML = wmap.map(([w, d]) => `<div class="beast"><img alt="" src="${bmpURL(ART.spr['w_' + w], 2)}"><div><b>${WEAPONS[w].slot}. ${esc(WEAPONS[w].name)}</b><small>DOOM: ${d}</small><small>${WEAPONS[w].ammo ? 'USES ' + AMMO[WEAPONS[w].ammo].name : 'NO AMMO NEEDED'}</small></div></div>`).join('');
  const imap = [['i_treat', 'CAT TREAT', 'Stimpack, +10 health'], ['i_wetfood', 'WET FOOD', 'Medikit, +25 health'], ['i_crumb', 'TREAT CRUMB', 'Health bonus, +1 up to 200'], ['i_sock', 'STOLEN SOCK', 'Armor bonus, +1'],
    ['i_box', 'CARDBOARD BOX', 'Green armor, 100'], ['i_basket', 'LAUNDRY BASKET', 'Blue mega armor, 200'], ['i_sunbeam', 'SUNBEAM', 'Soul sphere, +100 health'], ['i_catnip', 'CATNIP', 'Berserk: claws hit 10x'],
    ['i_nine', 'NINE LIVES', 'Invulnerability, 30 s'], ['i_stripes', 'SHADOW STRIPES', 'Partial invisibility, 60 s'], ['i_booties', 'RUBBER BOOTIES', 'Radiation suit, 60 s'], ['i_plan', 'FLOOR PLAN', 'Computer area map'],
    ['i_eyes', 'CAT EYES', 'Light amp visor, 120 s'], ['i_pouch', 'TREAT POUCH', 'Backpack, double ammo'], ['k_1', 'BELLS', 'Keycards and skull keys'], ['pr_soda', 'SHAKEN SODA', 'Exploding barrel']];
  $('h-items').innerHTML = imap.map(([s, n, d]) => `<div class="beast"><img alt="" src="${bmpURL(ART.spr[s], 2)}"><div><b>${n}</b><small>DOOM: ${d}</small></div></div>`).join('');
  $('h-maps').innerHTML = EPISODES.map((ep, e) => `<div class="epmap"><b>EPISODE ${e + 1}: ${esc(ep.name)}</b><small>DOOM: ${esc(ep.doom)}</small><ol>${ep.maps.map(m => `<li>${m.id} ${esc(m.name)} <i>(${esc(m.doom.split(': ')[1])})</i></li>`).join('')}</ol></div>`).join('');
  $('h-skills').innerHTML = SKILLS.map((s, i) => `<li>${esc(s.name)} <i>x${s.mul} points</i></li>`).join('');
}
// ---- title
function goTitle() {
  G.mode = 'title'; UI.paused = false; show('title'); if (typeof MUSIC !== 'undefined') MUSIC.set('title', 40);
  const p = STORE.current; $('t-who').textContent = p ? 'PLAYING AS ' + p.toUpperCase() : 'PICK A PLAYER TO START';
  const run = p && STORE.runs[p]; $('b-continue').hidden = !run; if (run) $('b-continue').textContent = 'CONTINUE ' + run.mapId;
}
// ---- players
function renderPlayers() {
  const box = $('p-list');
  box.innerHTML = STORE.players.map((n, i) => `<div class="prow"><button class="btn big ${n === STORE.current ? 'sel' : ''}" data-i="${i}">${esc(n)}</button>${UI.editPlayers ? `<button class="btn icon" data-del="${i}" aria-label="Remove ${esc(n)}">X</button>` : ''}</div>`).join('');
}
function pickPlayer(name) { STORE.current = name; saveStore(); if (UI.afterPlayer) { const f = UI.afterPlayer; UI.afterPlayer = null; f(); } else goTitle(); }
// ---- episodes and maps
function renderEpisodes() {
  $('e-list').innerHTML = EPISODES.map((ep, e) => { const ok = epUnlocked(e), pr = prog(), done = ep.maps.filter(m => pr.reached[m.id]).length;
    return `<button class="epcard ${ok ? '' : 'locked'} ${UI.epSel === e ? 'sel' : ''}" data-e="${e}" ${ok ? '' : 'aria-disabled="true"'}><b>${e + 1}. ${esc(ep.name)}</b><small>${esc(ep.blurb)}</small><i>${ok ? done + ' OF ' + ep.maps.length + ' LEVELS REACHED' : 'BEAT EPISODE ' + e + ' TO UNLOCK'}</i></button>`; }).join('');
  renderMaps();
}
function renderMaps() {
  const ep = EPISODES[UI.epSel], ok = epUnlocked(UI.epSel), best = bestByMap(STORE.scores.filter(r => r.player === STORE.current));
  $('m-list').innerHTML = !ok ? '' : ep.maps.map(m => { const r = mapReached(m.id), secret = m.idx === 8; if (secret && !r) return ''; return `<button class="mapbtn ${r ? '' : 'locked'}" data-m="${m.id}" ${r ? '' : 'aria-disabled="true"'}><span>${m.id}</span><b>${esc(m.name)}</b><i>${r ? (best[m.id] ? 'BEST ' + best[m.id].toLocaleString() : 'NOT FINISHED YET') : 'LOCKED'}</i></button>`; }).join('');
}
function bestByMap(rows) { const b = {}; for (const r of rows) b[r.map_id] = Math.max(b[r.map_id] || 0, r.score); return b; }
// ---- skill
function renderSkills() { $('k-list').innerHTML = SKILLS.map((s, i) => `<button class="btn skill ${i === (STORE.lastSkill ?? 2) ? 'sel' : ''}" data-k="${i}"><img alt="" src="${bmpURL(ART.face[1][Math.min(4, i)][i >= 3 ? 'rage' : i === 0 ? 'grin' : 'idle'], 2)}">${esc(s.name)}</button>`).join(''); }
function beginRun(mapId, skill) {
  STORE.lastSkill = skill; G.skill = skill;
  G.run = { ep: +mapId[1] - 1, skill, score: 0, mapStartScore: 0, cheated: false, deaths: 0, carry: null };
  if (mapId === 'E1M1') showText(INTRO_TEXT, () => launchMap(mapId, null)); else launchMap(mapId, null);
}
function launchMap(id, carry) {
  if (!clockOk()) return;   // her screen-time clock from Book Dude (src/10b_clock.js)
  const pr = prog(); pr.reached[id] = true;
  startMelt();
  try { startMap(id, carry); } catch (e) { console.error(e); alertBox('That level failed to load: ' + e.message); goTitle(); return; }
  STORE.runs[STORE.current] = { mapId: id, skill: G.skill, score: G.run.score, carry: G.run.carry, cheated: G.run.cheated, deaths: G.run.deaths };
  saveStore(); buildRail(); show('play'); UI.paused = false;
  if (typeof MUSIC !== 'undefined') MUSIC.set(G.def.arena ? 'boss' : 'level', [40, 42, 38, 37][G.def.ep]);
  { const cr = typeof MUSIC_CREDITS !== 'undefined' && MUSIC_CREDITS[G.def.id], id = G.def.id; if (cr) setTimeout(() => { if (G.def && G.def.id === id && G.mode === 'play' && MIDIP.song) msg('MUSIC: ' + cr.replace(/["“”]/g, '').toUpperCase()); }, 3500); }
  if (!STORE.seenHint) { STORE.seenHint = true; saveStore(); $('hint').classList.add('on'); setTimeout(() => $('hint').classList.remove('on'), 6000); }
}
function alertBox(text) { $('a-text').textContent = text; show('alert'); }
// ---- story text screens (Doom's between-episode text)
function showText(text, next) {
  show('text'); UI.textNext = next; const el = $('x-body'); el.textContent = ''; let i = 0;
  clearInterval(UI.textTimer); UI.textTimer = setInterval(() => { i += 2; el.textContent = text.slice(0, i); if (i >= text.length) clearInterval(UI.textTimer); }, 30);
  UI.textFull = text;
}
// ---- pause
function pauseGame() { if (G.mode !== 'play' || UI.screen !== 'play') return; UI.paused = true; show('pause'); const s = G.stats; $('ps-stats').textContent = `${G.def.id}: ${G.def.name}   CAUGHT ${s.kills}/${s.killsTotal}   ITEMS ${s.items}/${s.itemsTotal}   SECRETS ${s.secrets}/${s.secretsTotal}   POINTS ${Math.round(s.points).toLocaleString()}`; $('ps-cheat-out').textContent = ''; }
function resumeGame() { if (!clockOk()) return; UI.paused = false; show('play'); }
// ---- tally (Doom's intermission screen)
function showTally() {
  const t = G.tally; show('tally'); if (typeof MUSIC !== 'undefined') MUSIC.set('tally');
  $('t-name').textContent = t.name; $('t-post').textContent = '';
  const nid = nextMapId(); $('t-next').textContent = nid ? 'ENTERING: ' + mapDef(nid).name : 'EPISODE COMPLETE!';
  $('t-go').textContent = nid ? 'NEXT LEVEL' : 'THE END?';
  $('t-map').innerHTML = EPISODES[G.def.ep].maps.map(m => `<span class="${m.id === t.id ? 'here' : prog().reached[m.id] ? 'done' : ''}" title="${esc(m.name)}">${m.id.slice(2)}</span>`).join('');
  const rows = [['t-kills', t.kills, '%'], ['t-items', t.items, '%'], ['t-secrets', t.secrets, '%'], ['t-mischief', t.mischief, '%']];
  rows.forEach(([id]) => { $(id).textContent = '0%'; });
  $('t-time').textContent = fmtTime(t.time); $('t-par').textContent = fmtTime(t.par);
  $('t-pts').innerHTML = `<div><span>POINTS</span><b>${t.points.toLocaleString()}</b></div>` + t.bonus.filter(b => b[1]).map(b => `<div><span>${b[0]}</span><b>+${b[1].toLocaleString()}</b></div>`).join('') + `<div><span>${esc(SKILLS[G.skill].short)} SKILL</span><b>X${t.mul}</b></div>`;
  $('t-total').textContent = '0';
  let step = 0; clearInterval(UI.tallyTimer);
  UI.tallyTimer = setInterval(() => {
    step++; let doneAll = true;
    rows.forEach(([id, v]) => { const cur = Math.min(v, step * 4); $(id).textContent = cur + '%'; if (cur < v) doneAll = false; });
    const tot = Math.min(t.final, Math.round(step * Math.max(50, t.final / 30))); $('t-total').textContent = tot.toLocaleString(); if (tot < t.final) doneAll = false;
    if (step % 2 === 0) sfx('click');
    if (doneAll) { clearInterval(UI.tallyTimer); sfx('boom'); }
  }, 45);
  postScore(t).then(s => { $('t-post').textContent = s; const pb = bestByMap(STORE.scores.filter(r => r.player === STORE.current && r !== STORE.scores[STORE.scores.length - 1])); if (!t.cheated && t.final > (pb[t.id] || 0)) $('t-post').textContent += '  NEW PERSONAL BEST!'; });
  const pr = prog(); const nidp = nextMapId(); if (nidp) pr.reached[nidp] = true; else { pr.epDone[G.def.ep + 1] = true; }
  if (nidp) STORE.runs[STORE.current] = { mapId: nidp, skill: G.skill, score: G.run.score, carry: G.run.carry, cheated: G.run.cheated, deaths: G.run.deaths }; else delete STORE.runs[STORE.current];
  saveStore();
}
function fmtTime(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function tallyNext() {
  clearInterval(UI.tallyTimer);
  const nid = nextMapId();
  if (nid) launchMap(nid, G.run.carry);
  else showText(EPISODES[G.def.ep].end, () => { UI.epSel = Math.min(3, G.def.ep + 1); goTitle(); });
}
// ---- death
function showDead() { show('dead'); $('d-msg').textContent = ['FIG NEEDS A NAP.', 'EVEN CATS ONLY GET NINE.', 'THE FLIES ARE LAUGHING.', 'MAPLE IS SAD. TRY AGAIN!'][rint(0, 3)]; }
function retryMap() { G.run.deaths = (G.run.deaths || 0) + 1; G.run.score = G.run.mapStartScore; G.deathShown = false; launchMap(G.def.id, G.run.carry); }
// ---- leaderboard
async function showBoard(from) {
  UI.boardFrom = from || UI.screen; show('board'); $('b-status').textContent = 'LOADING...'; $('b-body').innerHTML = '';
  const rows = await boardRows(false); renderBoard(rows);
}
function renderBoard(rows) {
  $('b-status').textContent = BOARD.status;
  document.querySelectorAll('#b-tabs button').forEach(b => b.classList.toggle('sel', b.dataset.tab === UI.boardTab));
  $('b-mapsel').hidden = UI.boardTab !== 'map';
  const sk = i => SKILLS[(i || 3) - 1] ? SKILLS[(i || 3) - 1].short : '';
  let html = '';
  if (UI.boardTab === 'champs') {
    const per = {};
    for (const r of rows) { const p = per[r.player] = per[r.player] || { maps: {}, top: 0 }; p.maps[r.map_id] = Math.max(p.maps[r.map_id] || 0, r.score); p.top = Math.max(p.top, r.score); }
    const list = Object.entries(per).map(([n, p]) => ({ n, total: Object.values(p.maps).reduce((a, b) => a + b, 0), maps: Object.keys(p.maps).length, top: p.top })).sort((a, b) => b.total - a.total);
    html = list.length ? `<table><thead><tr><th>#</th><th>PLAYER</th><th class="num">TOTAL</th><th class="num">LEVELS</th><th class="num">BEST LEVEL</th></tr></thead><tbody>${list.map((p, i) => `<tr class="${p.n === STORE.current ? 'me' : ''}"><td>${i + 1}</td><td>${esc(p.n)}</td><td class="num">${p.total.toLocaleString()}</td><td class="num">${p.maps}</td><td class="num">${p.top.toLocaleString()}</td></tr>`).join('')}</tbody></table><p class="note">TOTAL ADDS UP EACH PLAYER'S BEST SCORE ON EVERY LEVEL.</p>` : '<p class="note">NO SCORES YET. GO CATCH SOME FLIES!</p>';
  } else if (UI.boardTab === 'map') {
    const id = UI.boardMap, list = rows.filter(r => r.map_id === id).sort((a, b) => b.score - a.score).slice(0, 15);
    html = list.length ? `<table><thead><tr><th>#</th><th>PLAYER</th><th class="num">SCORE</th><th>SKILL</th><th class="num">TIME</th></tr></thead><tbody>${list.map((r, i) => `<tr class="${r.player === STORE.current ? 'me' : ''}"><td>${i + 1}</td><td>${esc(r.player)}</td><td class="num">${(+r.score).toLocaleString()}</td><td>${esc(sk(r.skill))}</td><td class="num">${fmtTime(r.time_s || 0)}</td></tr>`).join('')}</tbody></table>` : '<p class="note">NOBODY HAS FINISHED THIS LEVEL YET.</p>';
  } else {
    const list = rows.slice().sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))).slice(0, 15);
    html = list.length ? `<table><thead><tr><th>PLAYER</th><th>LEVEL</th><th class="num">SCORE</th><th>WHEN</th></tr></thead><tbody>${list.map(r => `<tr><td>${esc(r.player)}</td><td>${esc(r.map_id)}</td><td class="num">${(+r.score).toLocaleString()}</td><td>${r.created_at ? esc(new Date(r.created_at).toLocaleDateString()) : 'NOT SYNCED'}</td></tr>`).join('')}</tbody></table>` : '<p class="note">NO SCORES YET.</p>';
  }
  $('b-body').innerHTML = html;
}
// ---- settings
function renderSettings() {
  const seg = (key, opts) => `<div class="seg" data-key="${key}">${opts.map(([v, l]) => `<button class="${SETTINGS[key] === v ? 'sel' : ''}" data-v="${v}">${l}</button>`).join('')}</div>`;
  const rng = (key, min, max, step) => `<input type="range" data-key="${key}" min="${min}" max="${max}" step="${step}" value="${SETTINGS[key]}" aria-label="${key}">`;
  $('st-body').innerHTML = `
    <label>GORE</label>${seg('gore', [[0, 'TIDY'], [1, 'MESSY'], [2, 'FERAL']])}
    <label>AUTO FIRE</label>${seg('autofire', [[true, 'ON'], [false, 'OFF']])}
    <label>AIM HELP</label>${seg('aimAssist', [[true, 'ON'], [false, 'OFF']])}
    <label>LOOK SPEED</label>${rng('sens', 0.4, 2.2, 0.1)}
    <label>MUSIC</label>${rng('music', 0, 1, 0.05)}
    <label>SOUND</label>${rng('sfx', 0, 1, 0.05)}
    <label>HEAD BOB</label>${seg('bob', [[true, 'ON'], [false, 'OFF']])}
    <label>SCREEN SHAKE</label>${seg('shake', [[true, 'ON'], [false, 'OFF']])}
    <label>GRAPHICS</label>${seg('sharp', [[true, 'SHARP'], [false, 'CLASSIC']])}
    <label>LEFT HANDED</label>${seg('lefty', [[false, 'OFF'], [true, 'ON']])}`;
  $('st-sb').textContent = SB.on() ? 'FAMILY BOARD: SUPABASE IS SET UP.' + (STORE.queue.length ? ' ' + STORE.queue.length + ' SCORES WAITING TO SEND.' : '') : 'FAMILY BOARD: NOT SET UP. SCORES STAY ON THIS DEVICE. (SEE README: ADD YOUR SUPABASE URL AND ANON KEY.)';
}
function applySettings() { saveStore(); { const q = SETTINGS.sharp === false ? 1 : 2; if (R.Q !== q) { R.Q = q; R.img = null; resizeRender(window.innerWidth, window.innerHeight); if (typeof measureInsets === 'function') measureInsets(); } } if (typeof SFX !== 'undefined') SFX.setVolumes(); document.body.classList.toggle('lefty', !!SETTINGS.lefty); }
// ---- weapon rail
function buildRail() {
  const P = G.P; if (!P) return;
  const own = WEAPON_ORDER.filter(w => P.weapons[w]); const key = own.join(',');
  if (UI.railKey !== key) { UI.railKey = key; $('wrail').innerHTML = own.map(w => `<button data-w="${w}" aria-label="${esc(WEAPONS[w].name)}"><img alt="" src="${UI.icons[w] || (UI.icons[w] = bmpURL(ART.spr['w_' + w], 2))}"><span>${WEAPONS[w].slot}</span></button>`).join(''); }
  const cur = P.next || P.cur; document.querySelectorAll('#wrail button').forEach(b => b.classList.toggle('sel', b.dataset.w === cur));
}
UI.icons = {};
function updateControls() {
  const P = G.P; if (!P) return;
  buildRail();
  const mb = $('b-maple'), ev = G.mapleEvt, p = ev ? (ev.phase === 'rampage' ? (1 - ev.t / MAPLE_TIME) * 100 : 100) : G.mapleMeter;
  mb.style.setProperty('--p', clamp(p, 0, 100).toFixed(1)); mb.classList.toggle('ready', G.mapleMeter >= 100 && !ev); mb.classList.toggle('active', !!ev);
  const lbl = ev ? 'GO PLAY' : G.mapleMeter >= 100 ? 'MAPLE!' : 'MAPLE'; if (mb._l !== lbl) { mb._l = lbl; $('maple-lbl').textContent = lbl; }
}
function wireUI() {
  const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', e => { e.preventDefault(); if (typeof SFX !== 'undefined') { SFX.init(); sfx(/-back$|^ps-resume$/.test(id) ? 'menuBack' : 'menuSel'); } fn(e); }); };
  // the cursor follows a finger, a mouse or the controller
  for (const ev of ['pointerover', 'focusin']) document.addEventListener(ev, e => { const b = e.target && e.target.closest ? e.target.closest('.dmenu button') : null; if (b) menuCur(b); }, { passive: true });
  try { document.documentElement.style.setProperty('--cur1', `url(${bmpURL(ART.face[1][0].idle, 2)})`); document.documentElement.style.setProperty('--cur2', `url(${bmpURL(ART.face[1][0].rage, 2)})`); } catch (e) {}
  { const r1 = renderEpisodes, r2 = renderSkills, r3 = renderPlayers; renderEpisodes = function () { r1.apply(this, arguments); menuEnsure(); }; renderSkills = function () { r2.apply(this, arguments); menuEnsure(); }; renderPlayers = function () { r3.apply(this, arguments); menuEnsure(); }; }
  // click (not pointerdown) because Safari only lets sound start from a finished tap
  $('s-start').addEventListener('click', () => { SFX.init(); MUSIC.set('title', 40); goTitle(); });
  for (const ev of ['touchend', 'pointerup', 'click', 'keydown']) document.addEventListener(ev, () => { if (SFX.ctx && SFX.ctx.state !== 'running') SFX.ctx.resume().catch(() => {}); }, { passive: true, capture: true });
  on('b-new', () => { if (!STORE.current) { UI.afterPlayer = () => { renderEpisodes(); show('episode'); }; renderPlayers(); show('player'); } else { renderEpisodes(); show('episode'); } });
  on('b-continue', () => { const run = STORE.runs[STORE.current]; if (!run) return; G.skill = run.skill; G.run = { ep: +run.mapId[1] - 1, skill: run.skill, score: run.score, mapStartScore: run.score, cheated: run.cheated, deaths: run.deaths || 0, carry: run.carry }; launchMap(run.mapId, run.carry); });
  on('b-board', () => showBoard('title')); on('b-settings', () => { UI.setFrom = 'title'; renderSettings(); show('settings'); }); on('b-help', () => show('help'));
  on('t-who', () => { UI.afterPlayer = null; renderPlayers(); show('player'); });
  on('p-edit', () => { UI.editPlayers = !UI.editPlayers; renderPlayers(); });
  $('p-list').addEventListener('click', e => { const d = e.target.closest('[data-del]'); if (d) { const n = STORE.players[+d.dataset.del]; if (STORE.players.length > 1) { STORE.players.splice(+d.dataset.del, 1); if (STORE.current === n) STORE.current = null; saveStore(); renderPlayers(); } return; } const b = e.target.closest('[data-i]'); if (b) { sfx('click'); pickPlayer(STORE.players[+b.dataset.i]); } });
  $('p-form').addEventListener('submit', e => { e.preventDefault(); const v = $('p-name').value.trim().slice(0, 14); if (!v) return; if (!STORE.players.includes(v)) STORE.players.push(v); $('p-name').value = ''; saveStore(); pickPlayer(v); });
  on('p-back', () => goTitle());
  $('e-list').addEventListener('click', e => { const b = e.target.closest('[data-e]'); if (!b) return; UI.epSel = +b.dataset.e; sfx('menuSel'); renderEpisodes(); });
  $('m-list').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b || b.classList.contains('locked')) return; UI.mapSel = b.dataset.m; sfx('menuSel'); renderSkills(); show('skill'); });
  on('e-back', () => goTitle());
  $('k-list').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; const k = +b.dataset.k; sfx('menuSel'); if (SKILLS[k].nocheat && !UI.nmConfirm) { UI.nmConfirm = true; $('k-warn').textContent = 'ARE YOU SURE? THIS ONE IS NOT FAIR AT ALL. MAPLE IS HIDING UNDER THE BED. TAP IT AGAIN TO GO.'; return; } UI.nmConfirm = false; $('k-warn').textContent = ''; beginRun(UI.mapSel, k); });
  on('k-back', () => { renderEpisodes(); show('episode'); });
  on('x-go', () => { if ($('x-body').textContent.length < (UI.textFull || '').length) { clearInterval(UI.textTimer); $('x-body').textContent = UI.textFull; return; } const f = UI.textNext; UI.textNext = null; if (f) f(); });
  on('ps-resume', resumeGame); on('ps-restart', () => { G.run.score = G.run.mapStartScore; launchMap(G.def.id, G.run.carry); }); on('ps-settings', () => { UI.setFrom = 'pause'; renderSettings(); show('settings'); }); on('ps-quit', () => goTitle());
  on('ps-board', () => showBoard('pause'));
  $('ps-cheat').addEventListener('submit', e => { e.preventDefault(); const r = cheat($('ps-code').value); $('ps-code').value = ''; if (r === 'unlock') { prog().all = true; saveStore(); $('ps-cheat-out').textContent = 'EVERY EPISODE AND LEVEL UNLOCKED FOR ' + STORE.current.toUpperCase() + '.'; } else $('ps-cheat-out').textContent = r; });
  $('st-cheat').addEventListener('submit', e => { e.preventDefault(); const v = $('st-code').value.toUpperCase().replace(/\s+/g, ''); $('st-code').value = ''; if (v === 'UNLOCKALL' && STORE.current) { prog().all = true; saveStore(); $('st-cheat-out').textContent = 'EVERY EPISODE AND LEVEL UNLOCKED FOR ' + STORE.current.toUpperCase() + '.'; } else $('st-cheat-out').textContent = 'TYPE CHEATS FROM THE PAUSE MENU DURING A LEVEL.'; });
  on('t-go', tallyNext); on('t-board', () => showBoard('tally')); on('t-quit', () => goTitle());
  on('d-retry', retryMap); on('d-quit', () => goTitle());
  $('b-tabs').addEventListener('click', async e => { const b = e.target.closest('[data-tab]'); if (!b) return; UI.boardTab = b.dataset.tab; renderBoard(await boardRows(false)); });
  $('b-mapsel').innerHTML = EPISODES.flatMap(ep => ep.maps).map(m => `<option value="${m.id}">${m.id}: ${esc(m.name)}</option>`).join('');
  $('b-mapsel').addEventListener('change', async e => { UI.boardMap = e.target.value; renderBoard(await boardRows(false)); });
  on('b-refresh', async () => { $('b-status').textContent = 'LOADING...'; renderBoard(await boardRows(true)); });
  on('b-back', () => { const f = UI.boardFrom; if (f === 'pause') show('pause'); else if (f === 'tally') show('tally'); else goTitle(); });
  $('st-body').addEventListener('click', e => { const b = e.target.closest('.seg button'); if (!b) return; const key = b.parentElement.dataset.key, raw = b.dataset.v; SETTINGS[key] = raw === 'true' ? true : raw === 'false' ? false : +raw; applySettings(); renderSettings(); });
  $('st-body').addEventListener('input', e => { const k = e.target.dataset.key; if (!k) return; SETTINGS[k] = +e.target.value; applySettings(); });
  on('st-players', () => { UI.afterPlayer = null; renderPlayers(); show('player'); });
  on('st-reset', () => { if (!UI.resetArm) { UI.resetArm = true; $('st-reset').textContent = 'TAP AGAIN TO ERASE PROGRESS'; return; } UI.resetArm = false; STORE.progress = {}; STORE.runs = {}; saveStore(); $('st-reset').textContent = 'PROGRESS ERASED'; });
  on('st-back', () => { if (UI.setFrom === 'pause') show('pause'); else goTitle(); });
  on('h-back', () => goTitle()); on('a-ok', () => goTitle());
  { const d = document.documentElement, can = (document.fullscreenEnabled || document.webkitFullscreenEnabled) && (d.requestFullscreen || d.webkitRequestFullscreen);
    if (!can || navigator.standalone) $('b-full').style.display = 'none';
    on('b-full', () => { try { const r = (d.requestFullscreen || d.webkitRequestFullscreen).call(d); if (r && r.catch) r.catch(() => {}); } catch (e) {} }); }
}
