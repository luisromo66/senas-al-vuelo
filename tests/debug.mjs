// Prints the measured hand features for noisy samples of one letter that the recognizer rejected.
// Usage: node tests/debug.mjs H
import { core } from './load.mjs';
const { POSES, buildHand, handToLandmarks, classifyHand, STATIC_LETTERS } = core();
let seed = 777; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const sAng = 9, sRot = 14, sLm = 0.035, sZ = 0.07;
const L = process.argv[2] || 'H';
const f2 = x => x.toFixed(2);
let shown = 0;
for (let n = 0; n < 400 && shown < 8; n++) {
  const p = POSES[L];
  const pose = { fingers: p.fingers.map(f => [Math.max(-5, f[0] + gauss() * sAng), Math.max(0, f[1] + gauss() * sAng), Math.max(0, f[2] + gauss() * sAng * 0.8), f[3] + gauss() * 3]),
    thumb: p.thumb.map((x, i) => x + gauss() * sAng * (i < 2 ? 0.7 : 0.9)), rot: p.rot };
  const er = [gauss() * sRot, gauss() * sRot, gauss() * sRot * 0.8];
  const lm = handToLandmarks(buildHand(pose, { left: n % 2 === 1, extraRot: er }));
  lm.world.forEach(q => { q.x += gauss() * sLm * 0.09; q.y += gauss() * sLm * 0.09; q.z += gauss() * sZ * 0.09; });
  const r = classifyHand(lm.world, lm.image, 4 / 3);
  if (r.scores[L] >= 0.52) continue;
  shown++;
  const F = r.features;
  console.log(`#${n} ${L}=${f2(r.scores[L])} best=${r.best}:${f2(r.bestScore)} rot=${er.map(x => x.toFixed(0))}`);
  console.log('   str', F.fingers.map(x => f2(x.str)).join(' '), ' mcp', F.fingers.map(x => x.mcp.toFixed(0)).join(' '), ' tipPalm', F.fingers.map(x => f2(x.tipPalm)).join(' '), ' rise', f2(F.riseAvg));
  console.log('   cam', F.fingers.map(x => x.cam.map(f2).join(',')).join(' | '));
  console.log('   thumb out', f2(F.thumb.out), 'str', f2(F.thumb.str), 'ang', F.thumb.ang.toFixed(0), 'w', f2(F.thumb.w), ' cross', f2(F.crossIM), 'angIM', F.angIM.toFixed(0), 'sep', f2(F.d(8, 12)), 'spread', f2(F.spread), 'mcpAvg', F.mcpAvg.toFixed(0), 'sVsT', f2(F.sVsT), 'dT', [8, 12, 10, 11].map(i => f2(F.d(4, i))).join(' '));
}
