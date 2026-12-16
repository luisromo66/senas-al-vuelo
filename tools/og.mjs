// Renders og.png (1200×630), the picture social networks show when the game's link is shared.
// It is the real home screen, trimmed to the title, the author's mark and the hand card.
// Needs a browser: Playwright's Chromium, or CHROME_PATH=/path/to/chrome.
import path from 'path';
import { chromium } from 'playwright';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update', '--no-first-run'] });
const page = await b.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto('file://' + path.join(root, 'index.html') + '?demo');
await page.addStyleTag({ content: `
  .topbar, .redes, .pickers, .cta-row, .record-line, .fineprint { display: none !important; }
  #home { overflow: hidden; }
  .hero { padding: 0 64px !important; gap: 40px !important; grid-template-columns: minmax(0, 1.42fr) minmax(0, 0.58fr) !important; max-width: none !important; }
  .wordmark { --wm: 124px !important; }
  .wordmark .garland { --fw: 118px !important; --gap: 10px !important; }
  .wordmark-line { margin-top: 42px !important; }
  .lede { font-size: 27px !important; max-width: 25em !important; margin-top: 30px !important; }
  .hero-card { max-width: 330px !important; }
` });
await page.evaluate(() => { window.dispatchEvent(new Event('resize')); return document.fonts.ready; });
await page.waitForTimeout(700);
await page.screenshot({ path: path.join(root, 'og.png') });
await b.close();
console.log('og.png 1200×630');
