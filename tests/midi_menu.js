// Serves the repo over local HTTP (so the music files load like they do on GitHub Pages), then checks that the Freedoom
// tracks load and play, measures their level, and takes screenshots of the Doom style menus.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const sleep = ms => new Promise(r => setTimeout(r, ms)), ROOT = path.join(__dirname, '..');
const srv = http.createServer((req, res) => { const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html'); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : f.endsWith('.mid') ? 'audio/midi' : 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const [size, vw, vh] of [['phone', 844, 390], ['tablet', 1180, 820]]) {
    const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
    const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_|net::|favicon/.test(m.text())) errors.push('CONSOLE ' + m.text()); });
    await page.goto(url); await sleep(600); await page.mouse.click(vw / 2, vh / 2); await sleep(1200);
    const probe = async label => { const r = await page.evaluate(async () => { const Z = window.__Z, S = Z.SFX, c = S.ctx, an = c.createAnalyser(); an.fftSize = 4096; (S.musOut || S.musGain).connect(an); const td = new Float32Array(an.fftSize), fd = new Float32Array(an.frequencyBinCount); let sum = 0, n = 0, lo = 0, hi = 0, peak = 0;
        for (let k = 0; k < 50; k++) { await new Promise(r => setTimeout(r, 60)); an.getFloatTimeDomainData(td); for (const v of td) { sum += v * v; n++; if (Math.abs(v) > peak) peak = Math.abs(v); } an.getFloatFrequencyData(fd); const hz = c.sampleRate / an.fftSize; for (let i = 1; i < fd.length; i++) { const p = Math.pow(10, fd[i] / 10); if (i * hz < 200) lo += p; else if (i * hz < 8000) hi += p; } }
        (S.musOut || S.musGain).disconnect(an); return { file: Z.MIDIP.file, loaded: !!Z.MIDIP.song, notes: Z.MIDIP.song ? Z.MIDIP.song.notes.length : 0, idx: Z.MIDIP.idx, rms: Math.sqrt(sum / n), peak, above: hi / (hi + lo + 1e-20) }; });
      console.log(size, label.padEnd(8), r.file, 'loaded', r.loaded, 'notes', r.notes, 'played', r.idx, 'rms', r.rms.toFixed(3), 'peak', r.peak.toFixed(2), 'above 200 Hz', (r.above * 100).toFixed(0) + '%'); };
    await page.screenshot({ path: path.join(ROOT, 'shots', `menu_${size}_title.png`) });
    await probe('title');
    await page.evaluate(() => { const Z = window.__Z; if (!Z.STORE.players.length) Z.STORE.players.push('Maddy'); Z.STORE.current = 'Maddy'; Z.STORE.seenHint = true; });
    await page.click('#b-new'); await sleep(500);
    if (await page.evaluate(() => document.querySelector('.screen.on').id) === 's-player') { await page.click('#p-list button'); await sleep(400); }
    await page.screenshot({ path: path.join(ROOT, 'shots', `menu_${size}_episode.png`) });
    console.log(size, 'screen after NEW GAME:', await page.evaluate(() => document.querySelector('.screen.on').id));
    await page.click('#m-list [data-m]'); await sleep(400);
    await page.screenshot({ path: path.join(ROOT, 'shots', `menu_${size}_skill.png`) });
    await page.click('#k-list [data-k="2"]'); await sleep(500);
    for (let i = 0; i < 3 && await page.evaluate(() => document.querySelector('.screen.on').id) === 's-text'; i++) { await page.click('#x-go'); await sleep(400); }
    await sleep(1500); await probe('level');
    await page.evaluate(() => { window.__Z.MIDIP.base -= 45; }); await sleep(1200); await probe('level+45s');
    await sleep(1200);
    console.log(size, 'credit', await page.evaluate(() => (window.__Z.G.msgs || []).map(m => m.text).join(' | ')), '| errors:', errors.length ? errors : 'none');
    await page.close();
  }
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
