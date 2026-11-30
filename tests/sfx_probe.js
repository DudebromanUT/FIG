// Plays each effect on its own and measures how loud it comes out (peak and average), so they can be balanced by numbers.
const { chromium } = require('/opt/npm-tools/node_modules/playwright'); const path = require('path');
const NAMES = (process.env.NAMES || 'blaster,shotgun,gatling,tuna,laser,bfgcharge,bfgboom,boom,swipe,clip,maplegun,buzz,buzzbig,zzz,squeak,squeakbig,hiss,hissbig,roar,dieFly,dieFlyBig,dieMouse,dieMouseBig,dieSpider,dieBoss,splat,angel,figHurt,door,item').split(',');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 844, height: 390 } })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|net::/.test(m.text())) errors.push(m.text()); });
  await page.goto('file://' + path.join(__dirname, '..', 'index.html')); await new Promise(r => setTimeout(r, 500)); await page.mouse.click(400, 200); await new Promise(r => setTimeout(r, 500));
  await page.evaluate(() => { window.__Z.MUSIC.stop(); window.__Z.SFX.musGain.gain.value = 0; });
  for (const name of NAMES) {
    const r = await page.evaluate(async name => { const S = window.__Z.SFX, c = S.ctx, an = c.createAnalyser(); an.fftSize = 2048; S.out.connect(an); const td = new Float32Array(an.fftSize), fd = new Float32Array(an.frequencyBinCount);
      await new Promise(r => setTimeout(r, 350)); S.play(name); let peak = 0, sum = 0, n = 0, last = 0, lo = 0, hi = 0; const t0 = performance.now();
      while (performance.now() - t0 < 3200) { await new Promise(r => setTimeout(r, 20)); an.getFloatTimeDomainData(td); let fp = 0; for (const v of td) { const a = Math.abs(v); if (a > fp) fp = a; sum += v * v; n++; } if (fp > peak) peak = fp; if (fp > 0.02) last = performance.now() - t0; an.getFloatFrequencyData(fd); const hz = c.sampleRate / an.fftSize; for (let i = 1; i < fd.length; i++) { const p = Math.pow(10, fd[i] / 10); if (i * hz < 250) lo += p; else if (i * hz < 8000) hi += p; } }
      S.out.disconnect(an); return { peak, rms: Math.sqrt(sum / n), len: last / 1000, above: hi / (hi + lo + 1e-20) }; }, name);
    console.log(name.padEnd(12), 'peak', r.peak.toFixed(2), 'length', r.len.toFixed(2) + 's', 'above 250 Hz', (r.above * 100).toFixed(0) + '%');
  }
  console.log('errors:', errors.length ? errors : 'none'); await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
