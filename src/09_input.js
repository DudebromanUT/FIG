// ===================== input.js : twin thumb touch controls, keyboard, game controller =====================
const INPUT = { keys: {}, move: null, look: null, lookDX: 0, fire: new Set(), edges: {}, gpPrev: [], joyEl: null, knobEl: null, enabled: false };
function initInput() {
  const layer = document.getElementById('touch');
  INPUT.joyEl = document.getElementById('joy'); INPUT.knobEl = document.getElementById('knob');
  const split = () => window.innerWidth * (SETTINGS.lefty ? 0.58 : 0.42);
  layer.addEventListener('pointerdown', e => {
    if (!INPUT.enabled) return; e.preventDefault();
    if (typeof SFX !== 'undefined') SFX.init();
    const leftSide = SETTINGS.lefty ? e.clientX > split() : e.clientX < split();
    try { layer.setPointerCapture(e.pointerId); } catch (_) {}
    if (leftSide && !INPUT.move) { INPUT.move = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY }; showJoy(true); }
    else if (!INPUT.look) INPUT.look = { id: e.pointerId, x: e.clientX };
  }, { passive: false });
  layer.addEventListener('pointermove', e => {
    if (INPUT.move && e.pointerId === INPUT.move.id) { INPUT.move.x = e.clientX; INPUT.move.y = e.clientY; showJoy(true); }
    else if (INPUT.look && e.pointerId === INPUT.look.id) { INPUT.lookDX += e.clientX - INPUT.look.x; INPUT.look.x = e.clientX; }
  }, { passive: false });
  const up = e => { if (INPUT.move && e.pointerId === INPUT.move.id) { INPUT.move = null; showJoy(false); } if (INPUT.look && e.pointerId === INPUT.look.id) INPUT.look = null; };
  layer.addEventListener('pointerup', up); layer.addEventListener('pointercancel', up); layer.addEventListener('lostpointercapture', up);
  // buttons
  const btn = (id, down, up2, drag) => {
    const el = document.getElementById(id); if (!el) return;
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (typeof SFX !== 'undefined') SFX.init(); try { el.setPointerCapture(e.pointerId); } catch (_) {} el.classList.add('down'); el._x = e.clientX; down(e); }, { passive: false });
    if (drag) el.addEventListener('pointermove', e => { if (el._x !== undefined && el.classList.contains('down')) { INPUT.lookDX += e.clientX - el._x; el._x = e.clientX; } });
    const u = e => { el.classList.remove('down'); el._x = undefined; if (up2) up2(e); };
    el.addEventListener('pointerup', u); el.addEventListener('pointercancel', u); el.addEventListener('lostpointercapture', u);
  };
  btn('b-fire', e => INPUT.fire.add(e.pointerId), e => INPUT.fire.delete(e.pointerId), true);
  btn('b-maple', () => { INPUT.edges.maple = true; });
  btn('b-map', () => { INPUT.edges.map = true; });
  btn('b-pause', () => { INPUT.edges.pause = true; });
  document.getElementById('wrail').addEventListener('pointerdown', e => { const b = e.target.closest('[data-w]'); if (!b) return; e.preventDefault(); e.stopPropagation(); INPUT.edges.weapon = b.dataset.w; }, { passive: false });
  window.addEventListener('keydown', e => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (typeof SFX !== 'undefined') SFX.init();
    INPUT.keys[e.code] = true;
    if (!INPUT.enabled) return;
    const k = e.code;
    if (/^Digit[1-7]$/.test(k)) INPUT.edges.slot = +k.slice(5);
    if (k === 'Tab' || k === 'KeyM') { INPUT.edges.map = true; e.preventDefault(); }
    if (k === 'KeyZ' || k === 'KeyX' || k === 'KeyF') INPUT.edges.maple = true;
    if (k === 'Escape' || k === 'KeyP') INPUT.edges.pause = true;
    if (k === 'KeyQ') INPUT.edges.prev = true; if (k === 'KeyE') INPUT.edges.next = true;
    if (k === 'Space' || k.startsWith('Arrow')) e.preventDefault();
  });
  window.addEventListener('keyup', e => { INPUT.keys[e.code] = false; });
  window.addEventListener('blur', () => { INPUT.keys = {}; INPUT.fire.clear(); INPUT.move = null; INPUT.look = null; showJoy(false); });
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('dblclick', e => e.preventDefault());
}
function showJoy(on) {
  const j = INPUT.joyEl, k = INPUT.knobEl; if (!j) return;
  if (!on || !INPUT.move) { j.classList.remove('on'); return; }
  const m = INPUT.move, R = 56, dx = m.x - m.ox, dy = m.y - m.oy, d = Math.hypot(dx, dy), s = d > R ? R / d : 1;
  j.classList.add('on'); j.style.transform = `translate(${m.ox - 60}px, ${m.oy - 60}px)`; k.style.transform = `translate(${dx * s}px, ${dy * s}px)`;
}
function pollInput(dt) {
  const K = INPUT.keys, out = { fwd: 0, strafe: 0, turn: 0, fire: false };
  if (INPUT.move) { const m = INPUT.move, R = 56; let dx = (m.x - m.ox) / R, dy = (m.y - m.oy) / R; const d = Math.hypot(dx, dy); if (d > 1) { dx /= d; dy /= d; } if (d < 0.14) { dx = dy = 0; } out.fwd = -dy; out.strafe = dx; }
  if (K.KeyW || K.ArrowUp) out.fwd += 1; if (K.KeyS || K.ArrowDown) out.fwd -= 1;
  if (K.KeyA) out.strafe -= 1; if (K.KeyD) out.strafe += 1;
  let turn = 0; if (K.ArrowLeft) turn -= 2.6 * dt; if (K.ArrowRight) turn += 2.6 * dt;
  const w = Math.max(320, window.innerWidth);
  turn += INPUT.lookDX / w * Math.PI * 1.15 * SETTINGS.sens; INPUT.lookDX = 0;
  out.fire = INPUT.fire.size > 0 || !!(K.Space || K.ControlLeft || K.ControlRight || K.KeyJ);
  // game controller
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) {
    if (!p) continue; const ax = p.axes, b = i => p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.4), prev = INPUT.gpPrev;
    const dz = v => Math.abs(v) < 0.18 ? 0 : v;
    out.strafe += dz(ax[0] || 0); out.fwd -= dz(ax[1] || 0); turn += dz(ax[2] || 0) * 3.0 * SETTINGS.sens * dt;
    if (b(12)) out.fwd += 1; if (b(13)) out.fwd -= 1; if (b(14)) out.strafe -= 1; if (b(15)) out.strafe += 1;
    if (b(7) || b(5)) out.fire = true;
    const edge = i => b(i) && !prev[i];
    if (edge(0) || edge(2)) INPUT.edges.maple = true; if (edge(3)) INPUT.edges.next = true;
    if (edge(4)) INPUT.edges.prev = true; if (edge(1)) INPUT.edges.next = true; if (edge(8)) INPUT.edges.map = true; if (edge(9)) INPUT.edges.pause = true;
    INPUT.gpPrev = p.buttons.map((_, i) => b(i)); PADM.prev = INPUT.gpPrev;
    break;
  }
  out.fwd = clamp(out.fwd, -1, 1); out.strafe = clamp(out.strafe, -1, 1); out.turn = turn;
  return out;
}
function takeEdges() { const e = INPUT.edges; INPUT.edges = {}; return e; }
