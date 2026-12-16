// The game inside a sandboxed iframe (no camera, no storage), like a file preview pane:
// it must boot, explain why the camera is unavailable, and still be playable with the keyboard.
import fs from 'fs'; import path from 'path';
import { launch, root, shot, reporter } from './browser.mjs';
const html = fs.readFileSync(path.join(root, 'index.html'));
const b = await launch();
const rep = reporter(), say = rep.say;
const page = await b.newPage({ viewport: { width: 1100, height: 700 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
await page.route('http://preview.test/**', (route) => {
  const u = new URL(route.request().url());
  if (u.pathname === '/game.html') return route.fulfill({ status: 200, contentType: 'text/html', body: html });
  route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><body style="margin:0"><iframe sandbox="allow-scripts" src="/game.html" style="border:0;width:100vw;height:100vh"></iframe>' });
});
await page.goto('http://preview.test/'); await page.waitForTimeout(900);
const f = page.frames().find((x) => x.url().endsWith('/game.html'));
say(!!f && await f.evaluate(() => document.getElementById('app').dataset.screen === 'home' && document.querySelectorAll('#titleGarland .flag').length === 5), 'arranca dentro de un marco aislado (sin almacenamiento)');
await f.click('#playBtn');
await f.waitForSelector('#ovError.is-open', { timeout: 8000 });
const note = await f.textContent('#errNote'), title = await f.textContent('#errTitle');
say(/vista previa/.test(note), 'explica que la vista previa no tiene cámara: "' + title + '"');
await shot(page, '50-sandbox-error');
await f.click('#errDemo');
await f.waitForSelector('#garlandZone .flag.is-current', { timeout: 8000 });
const ch = await f.evaluate(() => document.querySelector('#garlandZone .flag.is-current b').textContent.normalize('NFD').replace(/[̀-ͯ]/g, ''));
await f.focus('body').catch(() => {}); await page.mouse.click(550, 350);
await page.keyboard.press(ch.toLowerCase());
await f.waitForFunction(() => document.querySelectorAll('#garlandZone .flag.is-done').length >= 1, null, { timeout: 3000 }).then(() => say(true, 'se puede jugar con el teclado dentro del marco'), () => say(false, 'no aceptó la letra con teclado dentro del marco'));
say(errs.length === 0, 'sin errores' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close();
rep.done();
