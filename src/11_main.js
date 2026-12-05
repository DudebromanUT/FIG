// ===================== main.js : boot and the frame loop =====================
let lastT = 0, acc = 0;
function measureInsets() {
  const p = $('probe'); if (!p) return; const cs = getComputedStyle(p), k = R.H / Math.max(1, window.innerHeight), kx = R.W / Math.max(1, window.innerWidth);
  R.inset = { t: (parseFloat(cs.paddingTop) || 0) * k, b: (parseFloat(cs.paddingBottom) || 0) * k, l: (parseFloat(cs.paddingLeft) || 0) * kx, r: (parseFloat(cs.paddingRight) || 0) * kx };
  R.topPad = 56 * k;
}
function onResize() {
  resizeRender(window.innerWidth, window.innerHeight); measureInsets();
  const portrait = window.innerHeight > window.innerWidth * 1.05 && Math.min(window.innerWidth, window.innerHeight) < 900;
  document.body.classList.toggle('portrait', portrait);
  if (portrait && UI.screen === 'play') pauseGame();
}
function handleEdges(e) {
  if (e.pause) { pauseGame(); return; }
  if (e.map) G.automap = !G.automap;
  if (e.maple) { if (G.mapleEvt) sicEm(); else if (!summonMaple(false)) { msg('MAPLE IS STILL SNORING. (HER METER FILLS WHEN FIG GETS HURT.)'); sfx('click'); } }
  if (e.weapon) selectWeapon(e.weapon);
  if (e.slot) selectSlot(e.slot);
  if (e.next) cycleWeapon(1); if (e.prev) cycleWeapon(-1);
}
function processEvents() {
  const ev = G.events; G.events = [];
  for (const e of ev) {
    if (e.type === 'maple') $('hint').classList.remove('on');
    if (e.type === 'tally') setTimeout(showTally, 400);
    else if (e.type === 'dead') showDead();
  }
}
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - (lastT || now)) / 1000)); lastT = now;
  try {
    if (UI.screen !== 'play') padMenu(dt);
    updateMelt(dt);
    if (UI.screen === 'play' && G.mode === 'play' && !UI.paused) {
      const inp = pollInput(dt); handleEdges(takeEdges());
      acc += dt; const STEP = 1 / 60; let n = 0;
      while (acc >= STEP && n < 5) { stepGame(STEP, n === 0 ? inp : Object.assign({}, inp, { turn: 0 })); acc -= STEP; n++; }
      if (n === 0 && inp.turn) G.P.a += inp.turn;
      if (UI.screen === 'play') renderGame();
      const bs = G.bigShake || 0; R.canvas.style.transform = bs > 0.02 ? `translate(${((rnd() - 0.5) * 14 * bs).toFixed(1)}px, ${((rnd() - 0.5) * 10 * bs).toFixed(1)}px)` : '';
      processEvents(); updateControls();
    } else if (G.mode === 'title' || UI.screen === 'start' || UI.screen === 'title' || UI.screen === 'player' || UI.screen === 'episode' || UI.screen === 'skill' || UI.screen === 'help' || (UI.screen === 'board' && G.mode !== 'play' && G.mode !== 'tally') || (UI.screen === 'settings' && UI.setFrom !== 'pause')) {
      renderAttract(dt);
    }
  } catch (err) { console.error(err); }
  requestAnimationFrame(frame);
}
function boot() {
  loadStore();
  setupRender($('screen'));
  buildArt();
  initInput();
  buildStaticUI();
  wireUI();
  clockStart();
  applySettings();
  onResize();
  window.addEventListener('resize', onResize); window.addEventListener('orientationchange', () => setTimeout(onResize, 200));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pauseGame(); if (SFX.ctx) SFX.ctx.suspend().catch(() => {}); } else if (SFX.ctx) SFX.ctx.resume().catch(() => {}); });
  window.addEventListener('online', () => SB.flush());
  SB.flush();
  show('start');
  window.__Z = { SFX, MUSIC, MIDIP, G, R, STORE, SETTINGS, startMap, stepGame, renderGame, genMap, mapDef, EPISODES, cheat, show, launchMap, beginRun, showTally, UI, INPUT, ART, pollInput, CLOCK, clockTick, clockLook };
  requestAnimationFrame(frame);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
