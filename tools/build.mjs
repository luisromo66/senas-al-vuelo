// Builds index.html at the repository root: one self-contained file (styles, fonts, icon and scripts
// inlined). GitHub Pages serves the root of the main branch, so that file is the published game.
// If package.json has a "homepage", the page also gets its canonical address and share-card tags.
import fs from 'fs'; import path from 'path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const src = (f) => fs.readFileSync(path.join(root, 'src', f), 'utf8');
const b64 = (f) => fs.readFileSync(path.join(root, 'node_modules', f)).toString('base64');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const fonts = [
  `@font-face{font-family:"Bowlby One";font-style:normal;font-weight:400;font-display:swap;src:url(data:font/woff2;base64,${b64('@fontsource/bowlby-one/files/bowlby-one-latin-400-normal.woff2')}) format("woff2");}`,
  `@font-face{font-family:"Atkinson Hyperlegible Next";font-style:normal;font-weight:200 800;font-display:swap;src:url(data:font/woff2;base64,${b64('@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2')}) format("woff2");}`,
].join('\n');
const fontNote = `/* Tipografías incrustadas bajo la SIL Open Font License 1.1 (texto completo en licenses/ del repositorio y en https://openfontlicense.org):
   Bowlby One — Copyright (c) 2011 by vernon adams.
   Atkinson Hyperlegible Next — Copyright 2020-2024 The Atkinson Hyperlegible Next Project Authors. */\n`;
// The icon goes in byte for byte (base64), so whatever the file carries inside, content credentials
// included, stays intact in the page.
const favicon = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(root, 'src/favicon.svg')).toString('base64');

// Share-card tags need absolute addresses, so they only exist when the site address is known.
const home = pkg.homepage ? pkg.homepage.replace(/\/?$/, '/') : '';
const hasCard = fs.existsSync(path.join(root, 'og.png'));
const siteMeta = !home ? '<meta name="twitter:card" content="summary">' : [
  `<link rel="canonical" href="${home}">`,
  `<meta property="og:url" content="${home}">`,
  ...(hasCard ? [
    `<meta property="og:image" content="${home}og.png">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<meta property="og:image:alt" content="Señas al Vuelo by Luis Romo: una guirnalda de papel picado con la palabra SEÑAS y una mano haciendo la letra S.">',
    '<meta name="twitter:card" content="summary_large_image">',
  ] : ['<meta name="twitter:card" content="summary">']),
].join('\n');

// Icons for the author's links come from Font Awesome Free (CC BY 4.0), copied from the package when the
// page is built: the template only names them, as <!--icon:brands/instagram-->. Nothing is redrawn here.
const FA = path.join(root, 'node_modules/@fortawesome/fontawesome-free');
const faCredit = fs.readFileSync(path.join(FA, 'svgs/solid/globe.svg'), 'utf8').match(/<!--!\s*(Font Awesome Free[^>]*?)\s*-->/)[1];
const icon = (name) => {
  if (!/^(brands|solid|regular)\/[a-z0-9-]+$/.test(name)) throw new Error('bad icon name: ' + name);
  const svg = fs.readFileSync(path.join(FA, 'svgs', name + '.svg'), 'utf8');
  const box = svg.match(/viewBox="([^"]+)"/)[1], d = svg.match(/<path[^>]*\sd="([^"]+)"/)[1];
  return `<svg viewBox="${box}" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;
};

const order = ['hand-model.js', 'classifier.js', 'render-hand.js', 'content.js', 'audio.js', 'stage.js', 'ui.js', 'game.js', 'screens.js'];
const js = order.map(src).join('\n\n');
if (js.includes('</script')) throw new Error('script end tag inside JS');
const html = src('index.template.html')
  .replace('__FAVICON__', () => favicon)
  .replace('<!--__SITE_META__-->', () => siteMeta)
  .replace('<!--__ICON_CREDIT__-->', () => `<!-- Íconos: ${faCredit} -->`)
  .replace(/<!--icon:([^>]+?)-->/g, (m, name) => icon(name))
  .replace('/*__FONTS__*/', () => fontNote + fonts)
  .replace('/*__CSS__*/', () => src('styles.css'))
  .replace('/*__JS__*/', () => js);
if (/__[A-Z_]+__/.test(html.replace(js, ''))) throw new Error('placeholder left in the page');
fs.writeFileSync(path.join(root, 'index.html'), html);
fs.writeFileSync(path.join(root, '.nojekyll'), '\n');   // GitHub Pages: serve the files as they are
console.log('index.html', (html.length / 1024).toFixed(0) + ' KB', html.split('\n').length + ' líneas', home ? '→ ' + home : '(sin dirección pública)', hasCard ? '+ og.png' : '');
