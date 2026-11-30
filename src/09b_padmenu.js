// ---------------------------------------------------------------- controller in the menus
// Every screen is plain buttons, so one small cursor covers all of them: stick or D pad moves it to the nearest
// control in that direction, A presses it, B goes back, Start resumes from pause. The cursor is our own highlight
// (class "padfocus"), not browser focus, so text boxes never pop the keyboard until A is pressed on them.
const PADM = { prev: [], dir: null, rep: 0, cur: null, screen: null, used: false };
function padSetCur(el) {
  if (PADM.cur && PADM.cur !== el) PADM.cur.classList.remove('padfocus');
  PADM.cur = el; if (el) { el.classList.add('padfocus'); menuCur(el, true); if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
}
function padTargets(scr) {
  return Array.from(scr.querySelectorAll('button, input, select, .epcard, .mapbtn')).filter(e => !e.disabled && !e.hidden && e.offsetParent !== null && e.getClientRects().length);
}
function padMenu(dt) {
  const pads = navigator.getGamepads ? navigator.getGamepads() : []; let p = null; for (const q of pads) if (q && q.connected !== false) { p = q; break; }
  if (!p) return;
  const b = i => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.4));
  const now = p.buttons.map((_, i) => b(i)), prev = PADM.prev, edge = i => now[i] && !prev[i];
  PADM.prev = now; INPUT.gpPrev = now;
  const scr = document.querySelector('.screen.on'); if (!scr || scr.id === 's-play' || scr.id === 's-start') return;
  if (PADM.screen !== scr.id) { PADM.screen = scr.id; padSetCur(null); PADM.dir = 'hold'; }
  const x = p.axes[0] || 0, y = p.axes[1] || 0;
  const dir = now[12] || y < -0.55 ? 'u' : now[13] || y > 0.55 ? 'd' : now[14] || x < -0.55 ? 'l' : now[15] || x > 0.55 ? 'r' : null;
  let go = null;
  if (dir !== PADM.dir) { if (PADM.dir === 'hold' && dir) { /* wait for the stick to come back to centre after a screen change */ } else { PADM.dir = dir; PADM.rep = 0.38; go = dir; } }
  else if (dir) { PADM.rep -= dt; if (PADM.rep <= 0) { PADM.rep = 0.13; go = dir; } }
  if (PADM.dir === 'hold' && !dir) PADM.dir = null;
  const els = padTargets(scr); if (PADM.cur && !els.includes(PADM.cur)) padSetCur(null);
  const first = () => els.find(e => e.classList.contains('primary')) || els.find(e => e.classList.contains('big')) || els[0] || null;
  if (go || edge(0) || edge(1) || edge(9)) PADM.used = true;
  if (PADM.used && !PADM.cur && els.length) { padSetCur(first()); if (go) go = null; }
  const cur = PADM.cur;
  if (go && cur) {
    const tag = cur.tagName, horiz = go === 'l' || go === 'r';
    if (horiz && tag === 'INPUT' && cur.type === 'range') { go === 'r' ? cur.stepUp() : cur.stepDown(); cur.dispatchEvent(new Event('input', { bubbles: true })); cur.dispatchEvent(new Event('change', { bubbles: true })); }
    else if (horiz && tag === 'SELECT') { const n = cur.options.length, i = clamp(cur.selectedIndex + (go === 'r' ? 1 : -1), 0, n - 1); if (i !== cur.selectedIndex) { cur.selectedIndex = i; cur.dispatchEvent(new Event('change', { bubbles: true })); } }
    else {
      const r0 = cur.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2; let best = null, bs = 1e9;
      for (const e of els) {
        if (e === cur) continue; const r = e.getBoundingClientRect(), ex = r.left + r.width / 2, ey = r.top + r.height / 2;
        const main = go === 'u' ? cy - ey : go === 'd' ? ey - cy : go === 'l' ? cx - ex : ex - cx; if (main < 6) continue;
        // sideways distance counts from the nearest edges, so a wide button above a row of small ones is still "straight up"
        const cross = horiz ? Math.max(0, Math.max(r.top - r0.bottom, r0.top - r.bottom)) : Math.max(0, Math.max(r.left - r0.right, r0.left - r.right));
        const sc = main + cross * 3 + Math.abs(horiz ? ey - cy : ex - cx) * 0.05; if (sc < bs) { bs = sc; best = e; }
      }
      if (best) { padSetCur(best); if (!menuCur(best)) sfx('click'); }
    }
  }
  if (edge(0)) {
    if (!cur) { if (!els.length) scr.click(); }
    else if (cur.tagName === 'INPUT' && cur.type !== 'range' && cur.type !== 'checkbox') cur.focus();
    else if (cur.tagName === 'SELECT') cur.focus();
    else cur.click();
  } else if (edge(1) || (edge(9) && scr.id === 's-pause')) {
    if (document.activeElement && document.activeElement.blur && /INPUT|SELECT/.test(document.activeElement.tagName)) document.activeElement.blur();
    else {
      const back = scr.id === 's-pause' ? document.getElementById('ps-resume') : els.find(e => /-back$/.test(e.id)) || els.find(e => /^(BACK|OK|NO|CANCEL|CLOSE)\b/i.test(e.textContent.trim()));
      if (back) back.click();
    }
  }
}
