import { core } from './load.mjs';
const { POSES, buildHand, handToLandmarks, classifyHand, STATIC_LETTERS } = core();
const verbose = process.argv.includes('-v');
let fails = 0;
for (const left of [false, true]) {
  for (const L of STATIC_LETTERS) {
    const lm = handToLandmarks(buildHand(POSES[L], { left }));
    const r = classifyHand(lm.world, lm.image, 4 / 3);
    const top = Object.entries(r.scores).filter(([k]) => STATIC_LETTERS.includes(k)).sort((a, b) => b[1] - a[1]).slice(0, 3)
      .map(([k, v]) => k + ':' + v.toFixed(2)).join(' ');
    const ok = r.best === L && r.scores[L] > 0.8 && r.second < r.scores[L] - 0.3;
    if (!ok) fails++;
    if (!ok || verbose) console.log((ok ? 'ok  ' : 'FAIL') + (left ? ' izq ' : ' der ') + L + '  →  ' + top);
  }
}
for (const [L, base] of [['Q', 'GARRA_ABAJO'], ['X', 'GARRA'], ['Z', 'INDICE'], ['J', 'I'], ['K', 'P'], ['Ñ', 'N']]) {
  const lm = handToLandmarks(buildHand(POSES[L]));
  const r = classifyHand(lm.world, lm.image, 4 / 3);
  const ok = r.scores[base] > 0.8; if (!ok) fails++;
  console.log((ok ? 'ok  ' : 'FAIL') + ' base ' + L + ' (' + base + ') = ' + r.scores[base].toFixed(2) + '   mejor estática: ' + r.best + ' ' + r.bestScore.toFixed(2));
}
console.log(fails ? fails + ' fallas' : 'todo bien');
if (fails) process.exitCode = 1;
