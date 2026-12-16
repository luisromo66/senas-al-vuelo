// Visual tour: overlays, practice, phrases, and a phone-sized viewport (keyboard/demo hand).
import { launch, url, shot } from './browser.mjs';
const b = await launch();
const errs = [];
const mk = async (w, h, extra = {}) => { const p = await b.newPage({ viewport: { width: w, height: h }, ...extra }); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); return p; };
const only = process.argv[2];
if (!only || only === 'desk') {
  const p = await mk(1280, 720);
  await p.goto(url + '?demo=auto&t=30'); await p.waitForTimeout(500);
  await p.click('[data-open="ovHow"]'); await p.waitForTimeout(250); await shot(p, '20-how');
  await p.click('#ovHow [data-close]');
  await p.click('[data-open="ovSettings"]'); await p.waitForTimeout(250); await shot(p, '21-settings');
  await p.click('#ovSettings [data-close]');
  await p.click('#segLevel [data-v="frases"]');
  await p.click('#playBtn'); await p.waitForTimeout(3400 + 2600); await shot(p, '22-frases');
  await p.keyboard.press('Escape'); await p.waitForTimeout(250); await shot(p, '23-pause');
  await p.click('#quitBtn'); await p.waitForTimeout(300);
  await p.click('#practiceBtn'); await p.waitForTimeout(900); await shot(p, '24-practice');
  for (const k of ['a', 'b']) { await p.keyboard.press(k); await p.waitForTimeout(1900); }
  await shot(p, '25-practice-c');
  // jump to J (dynamic) and Ñ
  for (let i = 0; i < 7; i++) await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(900); await shot(p, '26-practice-j');
  await p.keyboard.press('j'); await p.waitForTimeout(700); await shot(p, '27-practice-j-move');
  await p.close();
}
if (!only || only === 'phone') {
  const p = await mk(390, 844, { deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await p.goto(url + '?demo=auto&t=12'); await p.waitForTimeout(600); await shot(p, '30-phone-home');
  await p.click('#playBtn'); await p.waitForTimeout(3400 + 3000); await shot(p, '31-phone-play');
  await p.waitForSelector('#app[data-screen="results"]', { timeout: 20000 }); await p.waitForTimeout(1500); await shot(p, '32-phone-results');
  await p.click('#resHomeBtn'); await p.waitForTimeout(300);
  await p.click('[data-go="alphabet"]'); await p.waitForTimeout(600); await shot(p, '33-phone-alphabet');
  await p.close();
  const q = await mk(844, 390, { deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await q.goto(url + '?demo=auto&t=12'); await q.waitForTimeout(600); await shot(q, '34-land-home');
  await q.click('#playBtn'); await q.waitForTimeout(3400 + 3000); await shot(q, '35-land-play');
  await q.close();
}
console.log(errs.length ? errs.join('\n') : 'sin errores');
await b.close();
