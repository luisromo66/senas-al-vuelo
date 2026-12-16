// Author credit and links: "Señas al Vuelo by Luis Romo" on the title, the game bar and the results poster;
// right under the title, a discreet "Redes sociales" row with one icon per link (no text, no chips), all
// visible without scrolling; nothing overflowing on phones; tab icon present.
import { launch, url, shot, reporter, watch } from './browser.mjs';
import { useStub, FAKE_CAMERA } from './stub-detector.mjs';
const LINKS = [
  ['Instagram de Luis Romo', 'https://www.instagram.com/luis.romo6'],
  ['TikTok de Luis Romo', 'https://www.tiktok.com/@luisromo666'],
  ['X de Luis Romo', 'https://x.com/LuisRomo666'],
  ['LinkedIn de Luis Romo', 'https://www.linkedin.com/in/luisromodev'],
  ['Página web de Luis Romo', 'https://romo.consulting/'],
  ['Escribirle a Luis Romo por correo', 'mailto:contact@luisromodev.com'],
];
const CREDIT = 'Señas al Vuelo by Luis Romo';
const b = await launch(FAKE_CAMERA);
const rep = reporter(), say = rep.say;
const box = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return r.width && r.height ? { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height } : null; }, sel);
const apart = (a, c) => !a || !c || a.r <= c.x || c.r <= a.x || a.b <= c.y || c.b <= a.y;
// Where the "Redes sociales" row sits and what it is made of.
const redes = (page) => page.evaluate(() => {
  const r = (e) => e.getBoundingClientRect();
  const nav = document.querySelector('.redes'), links = [...nav.querySelectorAll('a')];
  return { top: Math.round(r(nav).top), bottom: Math.round(r(nav).bottom), title: Math.round(r(document.querySelector('.wordmark')).bottom), lede: Math.round(r(document.querySelector('.lede')).top),
    rows: new Set(links.map((a) => Math.round(r(a).top))).size, label: document.getElementById('redesLabel').textContent.trim(),
    text: links.map((a) => a.textContent.trim()).join(''), icons: links.map((a) => { const p = a.querySelector('svg path'); const b = a.querySelector('svg') ? r(a.querySelector('svg')) : null; return p && b ? [p.getAttribute('d').length, Math.round(b.width), Math.round(b.height)] : null; }),
    hit: Math.round(Math.min(...links.map((a) => Math.min(r(a).width, r(a).height)))) };
});

// ---------- escritorio
const page = await b.newPage({ viewport: { width: 1440, height: 860 } });
const errs = watch(page);
await page.goto(url + '?demo=auto&t=8'); await page.waitForTimeout(900);
say(await page.title() === CREDIT, 'título de la pestaña: "' + await page.title() + '"');
say(await page.getAttribute('h1.wordmark', 'aria-label') === CREDIT, 'el encabezado se anuncia como "' + CREDIT + '"');
say((await page.textContent('.byline')).trim() === 'by Luis Romo' && !!(await box(page, '.byline')), 'la firma "by Luis Romo" se ve junto al título');
const stamp = await page.$eval('.byline', (a) => [a.tagName, a.getAttribute('href'), a.target, a.rel, getComputedStyle(a).cursor]);
say(stamp[0] === 'A' && stamp[1] === 'https://romo.consulting/' && stamp[2] === '_blank' && /noopener/.test(stamp[3]) && stamp[4] === 'pointer', 'el sello "by Luis Romo" es un enlace a romo.consulting que abre en otra pestaña');
await page.context().route('https://romo.consulting/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>romo.consulting</title>' }));   // the test must not depend on the network
const [popup] = await Promise.all([page.context().waitForEvent('page', { timeout: 5000 }).catch(() => null), page.click('.byline')]);
if (popup) await popup.waitForLoadState('domcontentloaded').catch(() => {});
say(!!popup && popup.url() === 'https://romo.consulting/', 'al hacer clic en el sello se abre romo.consulting' + (popup ? ' (' + popup.url() + ')' : ' (no se abrió ninguna pestaña)'));
if (popup) await popup.close();
await page.bringToFront(); await page.mouse.move(4, 4);
say(await page.evaluate(() => document.getElementById('app').dataset.screen) === 'home', 'y el juego se queda en el inicio');
const found = await page.$$eval('.redes a', (as) => as.map((a) => [a.getAttribute('aria-label'), a.getAttribute('href'), a.target, a.rel]));
say(JSON.stringify(found.map((x) => x.slice(0, 2))) === JSON.stringify(LINKS), 'los seis enlaces, en orden, cada uno con su nombre para lectores de pantalla y su dirección exacta');
const rd = await redes(page);
say(rd.label === 'Redes sociales' && rd.top >= rd.title && rd.bottom <= rd.lede && rd.top - rd.title <= 30, 'la fila "Redes sociales" va justo debajo del título, antes del texto');
say(rd.text === '' && rd.icons.every((x) => x && x[0] > 100 && x[1] === x[2] && x[1] >= 18 && x[1] <= 24), 'son solo íconos: seis, del mismo tamaño discreto (' + (rd.icons[0] ? rd.icons[0][1] : '?') + ' px), sin texto');
say(rd.rows === 1, 'en escritorio los seis íconos van en un renglón');
say(found.every((x) => x[1].startsWith('mailto:') ? !x[2] : x[2] === '_blank' && /noopener/.test(x[3])), 'los enlaces web abren en otra pestaña sin dar acceso a esta');
say(await page.$eval('meta[name="author"]', (m) => m.content) === 'Luis Romo' && await page.$eval('meta[property="og:title"]', (m) => m.content) === CREDIT, 'metadatos de autor y de tarjeta para compartir');
const icon = await page.evaluate(() => new Promise((res) => { const l = document.querySelector('link[rel="icon"]'); if (!l) return res(0); const i = new Image(); i.onload = () => res(i.naturalWidth); i.onerror = () => res(-1); i.src = l.href; }));
say(icon > 0, 'ícono de pestaña incrustado y válido');
await shot(page, '60-credits-home');
for (const [w, h] of [[1440, 780], [1280, 720], [1366, 650]]) {
  await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(250);
  const play = await box(page, '#playBtn');
  say(play && play.b <= h, 'en ' + w + '×' + h + ' el botón Jugar queda a la vista sin desplazar (termina en ' + Math.round(play.b) + ')');
  const r2 = await redes(page);
  say(r2.rows === 1 && r2.bottom <= h * 0.6, 'en ' + w + '×' + h + ' las redes siguen bajo el título, a la vista (terminan en ' + r2.bottom + ' px)');
  if (w === 1280) await shot(page, '61-credits-home-1280');
}
await page.setViewportSize({ width: 1440, height: 860 }); await page.waitForTimeout(200);

await page.click('#playBtn');
await page.waitForSelector('#garlandZone .flag.is-current', { timeout: 9000 }); await page.waitForTimeout(600);
const wm = await box(page, '.watermark');
say(!!wm && (await page.textContent('.watermark')).trim() === CREDIT, 'la firma aparece en la barra del juego');
const others = { '#skipBtn': await box(page, '#skipBtn'), '#pauseBtn': await box(page, '#pauseBtn'), '#modeNote': await box(page, '#modeNote'), '#hintCard': await box(page, '#hintCard'), '#status': await box(page, '#status') };
say(Object.values(others).every((o) => apart(wm, o)), 'la firma del juego no tapa botones, carta ni avisos');
await shot(page, '62-credits-play');
await page.waitForSelector('#app[data-screen="results"]', { timeout: 20000 }); await page.waitForTimeout(1400);
say((await page.textContent('.poster-credit span')).trim() === CREDIT && await page.getAttribute('.poster-credit a', 'href') === 'https://romo.consulting/', 'el cartel de resultados lleva la firma y el sitio');
const pc = await box(page, '.poster-credit'), po = await box(page, '.poster');
say(pc && po && pc.b <= po.b && pc.x >= po.x && pc.r <= po.r, 'la firma queda dentro del cartel');
await shot(page, '63-credits-results');
say(errs.length === 0, 'sin errores en escritorio' + (errs.length ? ': ' + errs.join(' | ') : ''));
await page.close();

// ---------- celular (vertical, chico y horizontal)
for (const [w, h, name] of [[390, 844, '64-credits-phone'], [360, 640, '65-credits-phone-small'], [844, 390, '66-credits-land']]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const e2 = watch(p);
  await p.goto(url + '?demo=auto&t=8'); await p.waitForTimeout(700);
  const over = await p.evaluate(() => { const hm = document.getElementById('home'); return [hm.scrollWidth - hm.clientWidth, ...[...document.querySelectorAll('.redes a, .redes-label, .byline, .fineprint')].map((e) => Math.round(e.getBoundingClientRect().right - window.innerWidth))]; });
  say(over.every((v) => v <= 0), w + '×' + h + ': ni las redes ni la firma se salen de la pantalla');
  const r3 = await redes(p);
  say(r3.hit >= 32, w + '×' + h + ': los íconos son cómodos de tocar (zona de ' + r3.hit + ' px)');
  say(r3.rows === 1 && r3.top >= r3.title && r3.bottom <= h, w + '×' + h + ': las redes se ven al abrir, bajo el título y en un renglón (terminan en ' + r3.bottom + ' px)');
  await shot(p, name);
  await p.click('#playBtn');
  await p.waitForSelector('#garlandZone .flag.is-current', { timeout: 9000 }); await p.waitForTimeout(500);
  const bar = await p.evaluate(() => { const r = document.querySelector('.hud-bottom').getBoundingClientRect(); return [Math.round(r.height), Math.round(r.right - window.innerWidth)]; });
  say(bar[1] <= 0 && bar[0] <= (h < 500 ? 70 : 110), w + '×' + h + ': la barra inferior del juego sigue compacta (' + bar[0] + ' px de alto)');
  await shot(p, name + '-play');
  say(e2.length === 0, w + '×' + h + ': sin errores' + (e2.length ? ': ' + e2.join(' | ') : ''));
  await p.close();
}

// ---------- partida con cámara en celular: ahí la firma ocupa su propio renglón sobre los botones
{
  const [w, h] = [390, 844];
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const e3 = watch(p);
  await useStub(p);
  await p.goto(url + '?t=20'); await p.waitForTimeout(500);
  await p.click('#segLevel [data-v="facil"]');
  await p.click('#playBtn');
  await p.waitForFunction(() => document.getElementById('stage').dataset.mode === 'camera', null, { timeout: 15000 });
  await p.evaluate(() => { window.__stubLetter = 'B'; });
  await p.waitForSelector('#garlandZone .flag.is-current', { timeout: 12000 }); await p.waitForTimeout(900);
  const wm2 = await box(p, '.watermark');
  const parts = { '#skipBtn': await box(p, '#skipBtn'), '#pauseBtn': await box(p, '#pauseBtn'), '#hintCard': await box(p, '#hintCard'), '#status': await box(p, '#status') };
  say(!!wm2 && wm2.x >= 0 && wm2.r <= w && wm2.b <= h, 'con cámara en celular la firma se ve completa');
  say(Object.entries(parts).every(([k, o]) => apart(wm2, o)), 'y no tapa botones, carta ni avisos');
  await shot(p, '67-credits-phone-camera');
  say(e3.length === 0, 'sin errores con cámara en celular' + (e3.length ? ': ' + e3.join(' | ') : ''));
  await p.close();
}
await b.close();
rep.done();
