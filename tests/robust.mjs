// Robustness of the static classifier under joint noise, hand rotation and landmark jitter.
import { core } from './load.mjs';
const { POSES, buildHand, handToLandmarks, classifyHand, STATIC_LETTERS, TOLERANCE } = core();
let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const N = +(args.n || 300), sAng = +(args.ang || 9), sRot = +(args.rot || 14), sLm = +(args.lm || 0.035), sZ = +(args.z || 0.07);
const zScale = +(args.zscale || 1);   // <1 simulates a camera that underestimates depth
const tol = TOLERANCE[args.tol || 'normal'];
function sample(L, left) {
  const p = POSES[L];
  const pose = {
    fingers: p.fingers.map(f => [Math.max(-5, f[0] + gauss() * sAng), Math.max(0, f[1] + gauss() * sAng), Math.max(0, f[2] + gauss() * sAng * 0.8), f[3] + gauss() * 3]),
    thumb: p.thumb.map((x, i) => x + gauss() * sAng * (i < 2 ? 0.7 : 0.9)),
    rot: p.rot,
  };
  const hand = buildHand(pose, { left, extraRot: [gauss() * sRot, gauss() * sRot, gauss() * sRot * 0.8] });
  const lm = handToLandmarks(hand, { cx: 0.3 + rnd() * 0.4, cy: 0.35 + rnd() * 0.3, size: 0.12 + rnd() * 0.16 });
  const k = 0.09;
  lm.world.forEach(q => { q.z *= zScale; q.x += gauss() * sLm * k; q.y += gauss() * sLm * k; q.z += gauss() * sZ * k; });
  lm.image.forEach(q => { q.z *= zScale; });
  return lm;
}
const conf = {}, acc = {}, accept = {}, falseAcc = {};
for (const L of STATIC_LETTERS) {
  conf[L] = {}; acc[L] = 0; accept[L] = 0; falseAcc[L] = {};
  for (let n = 0; n < N; n++) {
    const lm = sample(L, n % 2 === 1);
    const r = classifyHand(lm.world, lm.image, 4 / 3);
    const b = r.bestScore > 0.3 ? r.best : '·';
    conf[L][b] = (conf[L][b] || 0) + 1;
    if (r.best === L) acc[L]++;
    for (const T of STATIC_LETTERS) {
      let other = 0; for (const X of STATIC_LETTERS) if (X !== T && r.scores[X] > other) other = r.scores[X];
      const ok = r.scores[T] >= tol.min && r.scores[T] >= other - tol.margin;
      if (T === L) { if (ok) accept[L]++; } else if (ok) falseAcc[L][T] = (falseAcc[L][T] || 0) + 1;
    }
  }
}
let totA = 0, totOk = 0;
console.log(`n=${N}  ángulos σ=${sAng}°  giro σ=${sRot}°  ruido σ=${sLm}/${sZ}  profundidad×${zScale}  tolerancia=${args.tol || 'normal'}`);
console.log('letra  mejor%  acepta%  confusiones (mejor≠letra)            falsos aceptados (se mostró la letra, objetivo otra)');
for (const L of STATIC_LETTERS) {
  totA += acc[L]; totOk += accept[L];
  const cf = Object.entries(conf[L]).filter(([k]) => k !== L).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => k + ' ' + Math.round(100 * v / N) + '%').join(', ');
  const fa = Object.entries(falseAcc[L]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => k + ' ' + Math.round(100 * v / N) + '%').join(', ');
  console.log(`  ${L}    ${String(Math.round(100 * acc[L] / N)).padStart(3)}     ${String(Math.round(100 * accept[L] / N)).padStart(3)}     ${cf.padEnd(34)} ${fa}`);
}
const avgOk = 100 * totOk / (N * STATIC_LETTERS.length);
console.log(`promedio: mejor ${(100 * totA / (N * STATIC_LETTERS.length)).toFixed(1)}%   acepta ${avgOk.toFixed(1)}%`);
if (args.min && avgOk < +args.min) { console.log('FAIL: aceptación por debajo de ' + args.min + '%'); process.exitCode = 1; }
