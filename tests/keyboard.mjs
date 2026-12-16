// Plays by hand with the keyboard (demo hand): wrong letters, pause, skip, slow play → "letras a repasar", practice.
import { launch, url, shot, reporter, watch } from './browser.mjs';
const b = await launch();
const rep = reporter(), say = rep.say;
const page = await b.newPage({ viewport: { width: 1366, height: 768 } });
const errs = watch(page);
const cur = () => page.evaluate(() => { const f = document.querySelector('#garlandZone .garland:not(.is-out):not(.is-drop) .flag.is-current b'); return f ? f.textContent.normalize('NFD').replace(/[̀-ͯ]/g, '') : null; });
const word = () => page.evaluate(() => [...document.querySelectorAll('#garlandZone .garland:not(.is-out):not(.is-drop) .flag b')].map((x) => x.textContent).join(''));
const done = () => page.evaluate(() => document.querySelectorAll('#garlandZone .garland:not(.is-out):not(.is-drop) .flag.is-done').length);
const num = (id) => page.evaluate((i) => +document.getElementById(i).textContent.replace(/[^\d]/g, ''), id);
const time = () => page.evaluate(() => document.getElementById('timeNum').textContent);

await page.goto(url + '?demo&t=18'); await page.waitForTimeout(400);
await page.click('#segLevel [data-v="facil"]');
await page.click('#playBtn');
await page.waitForSelector('#garlandZone .flag.is-current', { timeout: 8000 });
const tStart = Date.now();
const first = await cur();
const wrong = first === 'B' ? 'l' : 'b';
await page.keyboard.press(wrong); await page.waitForTimeout(1300);
say((await done()) === 0 && (await num('scoreNum')) === 0, `letra equivocada (${wrong.toUpperCase()} con objetivo ${first}) no cuenta`);
await page.keyboard.press(first.toLowerCase());
await page.waitForFunction(() => document.querySelectorAll('#garlandZone .flag.is-done').length >= 1, null, { timeout: 2500 });
say((await num('scoreNum')) >= 100, 'letra correcta cuenta: ' + (await num('scoreNum')) + ' puntos');

// pause stops the clock
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
const tA = await time(); await page.waitForTimeout(1600); const tB = await time();
say(tA === tB && await page.evaluate(() => document.getElementById('ovPause').classList.contains('is-open')), 'la pausa detiene el reloj (' + tA + ')');
await page.keyboard.press('Escape'); await page.waitForTimeout(150);
const pausedMs = 1950;

// skip changes the word
const w1 = await word(); await page.keyboard.press('Tab'); await page.waitForTimeout(700); const w2 = await word();
say(w1 !== w2 && w2.length > 0, `saltar palabra: ${w1} → ${w2}`);

// slow, correct play until time is up
let typed = 0;
while (await page.evaluate(() => document.getElementById('app').dataset.screen) === 'play') {
  const c = await cur();
  if (c) { await page.waitForTimeout(1500); if (await page.evaluate(() => document.getElementById('app').dataset.screen) !== 'play') break; await page.keyboard.press(c.toLowerCase()); typed++; }
  await page.waitForTimeout(450);
  if (Date.now() - tStart > 40000) break;
}
await page.waitForSelector('#app[data-screen="results"]', { timeout: 5000 });
const elapsed = (Date.now() - tStart - pausedMs) / 1000;
say(Math.abs(elapsed - 19.2) < 1.6, `el reloj dura lo que debe: ${elapsed.toFixed(1)} s para una partida de 18 s (+ aviso final)`);
await page.waitForTimeout(1500);
const hard = await page.evaluate(() => ({ shown: !document.getElementById('resHard').hidden, letters: [...document.querySelectorAll('#resHardList b')].map((x) => x.textContent) }));
say(hard.shown && hard.letters.length >= 1, 'resultados sugieren letras a repasar: ' + hard.letters.join(', '));
await shot(page, '40-results-hard');
await page.click('#resPracticeBtn'); await page.waitForTimeout(900);
const pw = await word();
say(hard.letters.includes(pw), 'práctica arranca con esas letras: ' + pw);
await page.keyboard.press(pw.toLowerCase()); await page.waitForTimeout(700);
const st = await page.evaluate(() => document.getElementById('status').textContent);
say(st.startsWith('¡Bien'), 'práctica confirma el acierto: "' + st + '"');
await shot(page, '41-practice-hard');
await page.keyboard.press('Escape'); await page.click('#quitBtn'); await page.waitForTimeout(300);

// settings: hints off hides the card; left hand does not break anything
await page.click('[data-open="ovSettings"]');
await page.click('#segHints [data-v="nunca"]'); await page.click('#segHand [data-v="izquierda"]'); await page.click('#segTol [data-v="estricta"]');
await page.click('#ovSettings [data-close]');
await page.click('#playBtn'); await page.waitForSelector('#garlandZone .flag.is-current', { timeout: 8000 });
say(await page.evaluate(() => document.getElementById('hintCard').classList.contains('is-off')), 'con "Nunca", la carta de ayuda no aparece');
const c2 = await cur(); await page.keyboard.press(c2.toLowerCase());
await page.waitForFunction(() => document.querySelectorAll('#garlandZone .flag.is-done').length >= 1, null, { timeout: 2500 }).then(() => say(true, 'mano izquierda + exigencia estricta: la letra cuenta'), () => say(false, 'mano izquierda + exigencia estricta: la letra NO contó'));
await shot(page, '42-left-strict');
await page.keyboard.press('Escape'); await page.click('#quitBtn'); await page.waitForTimeout(200);
await page.click('[data-go="alphabet"]'); await page.waitForTimeout(600); await shot(page, '43-alphabet-left');
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('senas-al-vuelo:v1')));
say(saved && saved.settings.hand === 'izquierda' && Object.keys(saved.records).length >= 1, 'ajustes y récords se guardan: ' + JSON.stringify(saved.records));
say(errs.length === 0, 'sin errores de consola' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close();
rep.done();
