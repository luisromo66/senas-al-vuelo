// Simulates camera frames (30 fps) to test the judge: static holds, dynamic letters, repeats, negatives.
import { load } from './load.mjs';
const A = load(['hand-model.js', 'classifier.js'], ['POSES', 'buildHand', 'handToLandmarks', 'mixPose', 'createJudge', 'STATIC_LETTERS', 'DYNAMIC', 'MOTIONS', 'NO_MOTION']);
const { POSES, buildHand, handToLandmarks, mixPose, createJudge, STATIC_LETTERS, DYNAMIC, MOTIONS, NO_MOTION } = A;
let seed = 99; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const FPS = 30, JIT = 0.018;
function frame(pose, mo, left) {
  const hand = buildHand(pose, { left, extraRot: mo.rot });
  const lm = handToLandmarks(hand, { dx: (left ? -1 : 1) * mo.dx, dy: mo.dy, zoom: mo.zoom });
  lm.world.forEach(q => { q.x += gauss() * JIT * 0.09; q.y += gauss() * JIT * 0.09; q.z += gauss() * JIT * 2 * 0.09; });
  lm.image.forEach(q => { q.x += gauss() * 0.0012; q.y += gauss() * 0.0012; });
  return lm;
}
// script: list of {pose, dur(ms), motion?} segments; returns ms at which target accepted (or null)
function run(judge, target, repeat, segs, left, t0 = 0) {
  judge.setTarget(target, repeat, t0);
  let t = t0, prev = segs[0].from || POSES.REST;
  for (const sg of segs) {
    const frames = Math.round(sg.dur / 1000 * FPS);
    for (let k = 0; k < frames; k++) {
      t += 1000 / FPS;
      const u = (k + 1) / frames;
      const pose = sg.blend ? mixPose(prev, sg.pose, Math.min(1, u / sg.blend)) : sg.pose;
      const mo = sg.motion ? sg.motion(u) : NO_MOTION;
      const lm = frame(pose, mo, left);
      const r = judge.update(t, lm.world, lm.image, 4 / 3);
      if (r.accepted) return t - t0;
    }
    prev = sg.pose;
  }
  return null;
}
let fails = 0; const say = (ok, msg) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + msg); };
for (const tolName of ['normal', 'estricta', 'relajada']) {
  const judge = createJudge(tolName);
  const times = [];
  for (const left of [false, true]) for (const L of STATIC_LETTERS) {
    const ms = run(judge, L, false, [{ pose: POSES[L], dur: 1500, blend: 0.15 }], left);
    times.push(ms); if (ms == null || ms > 900) say(false, `${tolName} estática ${L} ${left ? 'izq' : 'der'} → ${ms}`);
  }
  const ok = times.every(x => x != null && x <= 900);
  say(ok, `${tolName}: 21 letras estáticas × 2 manos aceptadas; tiempo medio ${Math.round(times.reduce((a, b) => a + (b || 0), 0) / times.length)} ms, máx ${Math.max(...times)} ms`);
  // dynamic letters with their motion
  for (const L of Object.keys(DYNAMIC)) for (const left of [false, true]) {
    const ms = run(judge, L, false, [{ pose: POSES[L], dur: 300, blend: 0.6 }, { pose: POSES[L], dur: 1500, motion: MOTIONS[L] }, { pose: POSES[L], dur: 400 }], left);
    say(ms != null, `${tolName} dinámica ${L} ${left ? 'izq' : 'der'} con movimiento → ${ms == null ? 'no aceptada' : Math.round(ms) + ' ms'}`);
  }
  // dynamic letters held still must NOT pass
  for (const L of Object.keys(DYNAMIC)) {
    const ms = run(judge, L, false, [{ pose: POSES[L], dur: 2500, blend: 0.1 }], false);
    say(ms == null, `${tolName} dinámica ${L} sin movimiento → ${ms == null ? 'rechazada' : 'ACEPTADA a ' + Math.round(ms) + ' ms'}`);
  }
  // repeated letter: holding still must not pass; slide passes; release + redo passes
  for (const L of ['L', 'R', 'C', 'E', 'O']) {
    const still = run(judge, L, true, [{ pose: POSES[L], from: POSES[L], dur: 2000 }], false);
    const slide = run(judge, L, true, [{ pose: POSES[L], from: POSES[L], dur: 200 }, { pose: POSES[L], dur: 500, motion: MOTIONS.SLIDE }, { pose: POSES[L], dur: 300 }], false);
    const redo = run(judge, L, true, [{ pose: POSES[L], from: POSES[L], dur: 150 }, { pose: POSES.REST, dur: 300, blend: 0.5 }, { pose: POSES[L], dur: 900, blend: 0.3 }], false);
    say(still == null && slide != null && redo != null, `${tolName} repetida ${L}${L}: quieta=${still == null ? 'rechazada' : 'ACEPTADA'}, deslizando=${slide == null ? 'NO' : Math.round(slide) + ' ms'}, soltar y repetir=${redo == null ? 'NO' : Math.round(redo) + ' ms'}`);
  }
}
// negatives: show letter X while the target is Y (normal tolerance) — count how many pairs are wrongly accepted
{
  const judge = createJudge('normal'); const bad = [];
  for (const X of STATIC_LETTERS) for (const Y of STATIC_LETTERS) if (X !== Y) {
    const ms = run(judge, Y, false, [{ pose: POSES[X], dur: 1200, blend: 0.15 }], false);
    if (ms != null) bad.push(X + '→' + Y);
  }
  say(bad.length <= 2, `normal: pares "muestro X, objetivo Y" aceptados por error: ${bad.length} de 420 ${bad.join(' ')}`);
}
console.log(fails ? fails + ' fallas' : 'todo bien');
if (fails) process.exitCode = 1;
