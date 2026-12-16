// Shared helpers for the browser tests. Uses Playwright's Chromium, or the browser at CHROME_PATH if set.
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
export const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
export const url = 'file://' + path.join(root, 'index.html');
fs.mkdirSync(path.join(root, 'shots'), { recursive: true });
export const launch = (args = []) => chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--disable-background-networking', '--disable-component-update', '--no-first-run', ...args] });
export const shot = (page, name) => page.screenshot({ path: path.join(root, 'shots', name + '.png') });
export function reporter() {
  let fails = 0;
  return { say(ok, msg) { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + msg); }, done() { console.log(fails ? fails + ' fallas' : 'todo bien'); if (fails) process.exitCode = 1; } };
}
export function watch(page) {
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  return errs;
}
