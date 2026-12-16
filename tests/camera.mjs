// Camera pipeline in headless Chrome with a fake webcam.
//  (1) real MediaPipe bundle served locally, model download blocked → must show the "detector" error (no hang)
//  (2) stub detector returning model-generated landmarks → full game through the camera code path
import fs from 'fs'; import path from 'path';
import { launch, root, url, shot, reporter } from './browser.mjs';
import { stub, cors, FAKE_CAMERA } from './stub-detector.mjs';
const mp = path.join(root, 'node_modules/@mediapipe/tasks-vision');
const b = await launch(FAKE_CAMERA);
const rep = reporter(), say = rep.say;

// ---------- (1) real bundle, model blocked ----------
{
  const page = await b.newPage({ viewport: { width: 1280, height: 760 } });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  const seen = [];
  await page.route('https://cdn.jsdelivr.net/**', (route) => {
    const u = new URL(route.request().url()); seen.push(u.pathname);
    const rel = u.pathname.replace(/^\/npm\/@mediapipe\/tasks-vision@[^/]+\//, '');
    const file = path.join(mp, rel);
    if (!fs.existsSync(file)) return route.fulfill({ status: 404, headers: cors, body: 'nf' });
    route.fulfill({ status: 200, headers: cors, contentType: file.endsWith('.wasm') ? 'application/wasm' : 'text/javascript', body: fs.readFileSync(file) });
  });
  await page.route('https://storage.googleapis.com/**', (route) => { seen.push('MODEL ' + route.request().url()); route.abort(); });
  await page.goto(url + '?t=10'); await page.waitForTimeout(400);
  await page.click('#playBtn');
  await page.waitForSelector('#ovError.is-open', { timeout: 60000 });
  const title = await page.textContent('#errTitle');
  say(title.includes('detector'), 'bundle real + modelo bloqueado → error claro: "' + title + '"');
  say(seen.some(s => s.endsWith('vision_bundle.mjs')) && seen.some(s => s.includes('vision_wasm')) && seen.some(s => s.startsWith('MODEL')), 'pidió bundle, wasm y modelo: ' + seen.map(s => s.split('/').pop()).join(', '));
  await shot(page, '10-error-model');
  await page.click('#errDemo'); await page.waitForTimeout(3600);
  say(await page.evaluate(() => document.getElementById('app').dataset.screen === 'play' && document.getElementById('stage').dataset.mode === 'demo'), 'desde el error se puede seguir con el teclado');
  say(errs.length === 0, 'sin excepciones' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await page.close();
}
// ---------- (2) stub detector, full game through the camera path ----------
{
  const page = await b.newPage({ viewport: { width: 1280, height: 760 } });
  const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.route('https://cdn.jsdelivr.net/**/vision_bundle.mjs', (route) => route.fulfill({ status: 200, headers: cors, contentType: 'text/javascript', body: stub }));
  await page.goto(url + '?t=12'); await page.waitForTimeout(400);
  await page.click('#segLevel [data-v="facil"]');
  await page.click('#playBtn');
  await page.waitForFunction(() => document.getElementById('stage').dataset.mode === 'camera', null, { timeout: 15000 });
  await page.waitForTimeout(700);
  const st1 = await page.evaluate(() => ({ status: document.getElementById('status').textContent, off: document.getElementById('status').classList.contains('is-off'), opts: window.__mpOpts, calls: window.__mpCalls, vw: document.getElementById('cam').videoWidth, vh: document.getElementById('cam').videoHeight }));
  say(!st1.off && st1.status.includes('Muestra tu mano'), 'espera a ver una mano: "' + st1.status + '"');
  say(st1.opts && st1.opts.runningMode === 'VIDEO' && st1.opts.numHands === 1 && /hand_landmarker\.task$/.test(st1.opts.baseOptions.modelAssetPath), 'opciones del detector correctas');
  say(st1.calls > 5 && st1.vw > 0, `detección corriendo sobre el video (${st1.calls} cuadros, ${st1.vw}×${st1.vh})`);
  await shot(page, '11-cam-wait');
  await page.evaluate(() => { window.__stubLetter = 'B'; });
  await page.waitForSelector('#ovCount.is-open', { timeout: 5000 });
  await page.waitForSelector('#garlandZone .flag.is-current', { timeout: 8000 });
  let shots = 0, noHandSeen = false;
  const t0 = Date.now();
  while (Date.now() - t0 < 25000) {
    const s = await page.evaluate(() => { const f = document.querySelector('#garlandZone .garland:not(.is-out):not(.is-drop) .flag.is-current b'); return { screen: document.getElementById('app').dataset.screen, ch: f ? f.textContent : null }; });
    if (s.screen === 'results') break;
    if (s.ch) await page.evaluate((ch) => { window.__stubLetter = ch.normalize('NFD').replace(/[̀-ͯ]/g, ''); }, s.ch);
    await page.waitForTimeout(120);
    if (shots === 0 && Date.now() - t0 > 2500) { await shot(page, '12-cam-play'); shots++; }
    if (!noHandSeen && Date.now() - t0 > 5000) {       // hide the hand for a moment → "no veo tu mano"
      await page.evaluate(() => { window.__stubLetter = null; }); await page.waitForTimeout(1700);
      noHandSeen = (await page.textContent('#status')).includes('No veo tu mano'); await shot(page, '13-cam-nohand');
    }
  }
  await page.waitForSelector('#app[data-screen="results"]', { timeout: 20000 });
  await page.waitForTimeout(1500);
  const res = await page.evaluate(() => ({ score: document.getElementById('resScore').textContent, words: +document.getElementById('resWords').textContent, letters: +document.getElementById('resLetters').textContent }));
  say(res.letters >= 8 && res.words >= 2, 'partida completa por la ruta de cámara: ' + JSON.stringify(res));
  say(noHandSeen, 'avisa cuando deja de ver la mano');
  await shot(page, '14-cam-results');
  say(errs.length === 0, 'sin errores de consola' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await page.close();
}
await b.close();
rep.done();
