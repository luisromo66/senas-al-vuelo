// Checks the word lists and letter data against the rules of each level.
import { load } from './load.mjs';
const C = load(['hand-model.js', 'classifier.js', 'content.js'], ['ALPHABET', 'LETTER_INFO', 'WORDS_EASY', 'WORDS_NORMAL', 'PHRASES', 'baseLetter', 'POSES', 'DYNAMIC', 'STATIC_LETTERS', 'createWordBag']);
let fails = 0; const bad = (m) => { fails++; console.log('FAIL ' + m); };
const bases = (w) => [...w.replace(/ /g, '')].map(C.baseLetter);
for (const L of C.ALPHABET) {
  if (!C.LETTER_INFO[L]) bad('sin descripción: ' + L);
  if (!C.POSES[L]) bad('sin pose: ' + L);
  if (!C.DYNAMIC[L] && !C.STATIC_LETTERS.includes(L)) bad('letra sin reconocedor: ' + L);
  if (!!C.DYNAMIC[L] !== !!C.LETTER_INFO[L].move) bad('movimiento inconsistente: ' + L);
}
const all = [['fácil', C.WORDS_EASY], ['normal', C.WORDS_NORMAL], ['frases', C.PHRASES]];
for (const [name, list] of all) {
  if (new Set(list).size !== list.length) bad(name + ': hay palabras duplicadas → ' + list.filter((w, i) => list.indexOf(w) !== i).join(', '));
  for (const w of list) {
    const bs = bases(w);
    for (const b of bs) if (!C.ALPHABET.includes(b)) bad(name + ': letra no soportada en "' + w + '": ' + b);
    if (w !== w.toUpperCase() || /\s{2,}|^\s|\s$/.test(w)) bad(name + ': formato de "' + w + '"');
  }
}
for (const w of C.WORDS_EASY) {
  const bs = bases(w);
  if (bs.some((b) => C.DYNAMIC[b])) bad('fácil: "' + w + '" tiene letra con movimiento');
  if (bs.some((b, i) => i && b === bs[i - 1])) bad('fácil: "' + w + '" tiene letra repetida seguida');
  if (w.length < 2 || w.length > 5) bad('fácil: largo de "' + w + '"');
}
for (const w of C.WORDS_NORMAL) if (w.length < 3 || w.length > 8) bad('normal: largo de "' + w + '"');
const bag = C.createWordBag('normal'); const first = [bag.next(), bag.next(), bag.next()];
if (first.some((w) => w.length > 5)) bad('normal: las primeras tres palabras deben ser cortas → ' + first);
const seen = new Set(); const bag2 = C.createWordBag('facil'); for (let i = 0; i < C.WORDS_EASY.length; i++) seen.add(bag2.next());
if (seen.size !== C.WORDS_EASY.length) bad('la bolsa repite palabras antes de agotarse');
const used = new Set(all.flatMap(([, l]) => l.flatMap(bases)));
const missing = C.ALPHABET.filter((L) => !used.has(L));
console.log(`palabras: ${C.WORDS_EASY.length} fáciles, ${C.WORDS_NORMAL.length} normales, ${C.PHRASES.length} frases; letras sin usar: ${missing.join(' ') || 'ninguna'}`);
console.log(fails ? fails + ' fallas' : 'todo bien');
if (fails) process.exitCode = 1;
