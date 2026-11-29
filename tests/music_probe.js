// Measures what actually comes out of the music bus and the effects bus (level and how much of it sits above 200 Hz,
// which is roughly where phone and tablet speakers start to work).
const { chromium } = require('/opt/npm-tools/node_modules/playwright'); const path = require('path');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('file://' + path.join(__dirname, '..', 'index.html')); await sleep(500);
  await page.mouse.click(400, 200); await sleep(500);
  const probe = async (label, bus) => {
    const r = await page.evaluate(async bus => { const Z = window.__Z, S = Z.SFX, c = S.ctx; const an = c.createAnalyser(); an.fftSize = 4096; S[bus].connect(an);
      const td = new Float32Array(an.fftSize), fd = new Float32Array(an.frequencyBinCount); let sum = 0, n = 0, lo = 0, hi = 0, peak = 0;
      for (let k = 0; k < 40; k++) { await new Promise(r => setTimeout(r, 60)); an.getFloatTimeDomainData(td); for (const v of td) { sum += v * v; n++; if (Math.abs(v) > peak) peak = Math.abs(v); } an.getFloatFrequencyData(fd); const hz = c.sampleRate / an.fftSize; for (let i = 1; i < fd.length; i++) { const p = Math.pow(10, fd[i] / 10); if (i * hz < 200) lo += p; else if (i * hz < 8000) hi += p; } }
      S[bus].disconnect(an); return { state: c.state, cur: Z.MUSIC ? Z.MUSIC.cur : '?', rms: Math.sqrt(sum / n), peak, above200: hi / (hi + lo + 1e-20) }; }, bus);
    console.log(label.padEnd(22), 'ctx', r.state, 'song', r.cur, 'rms', r.rms.toFixed(4), 'peak', r.peak.toFixed(3), 'share above 200 Hz', (r.above200 * 100).toFixed(0) + '%');
  };
  await probe('title music', 'musGain');
  await page.evaluate(() => { const Z = window.__Z; Z.STORE.seenHint = true; Z.STORE.current = 'Maddy'; Z.G.skill = 2; Z.G.run = { ep: 0, skill: 2, score: 0, mapStartScore: 0, cheated: false, deaths: 0, carry: null }; Z.launchMap('E1M1', null); });
  await sleep(400); await probe('level music', 'musGain');
  await page.evaluate(() => { window.__Z.cheat('IDKFA'); window.__Z.INPUT.edges.slot = 5; window.__Z.INPUT.keys.Space = true; });
  await sleep(300); await probe('effects while firing', 'sfxGain');
  console.log('errors:', errors.length ? errors : 'none'); await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
