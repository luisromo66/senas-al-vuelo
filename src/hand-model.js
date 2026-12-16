/* ============================================================================
   MODELO DE MANO
   Mano paramétrica de 21 puntos (mismo orden que MediaPipe Hands). Sirve para:
   dibujar la guía de cada letra, animar el modo demostración y probar el
   reconocedor con poses conocidas.

   Marco local de la palma (mano derecha):
     u → hacia el pulgar · v → hacia los dedos · w → sale de la palma
   Marco de cámara (igual que MediaPipe): x → derecha de la imagen sin espejo,
     y → abajo, z → se aleja de la cámara.
   ========================================================================== */
const DEG = Math.PI / 180;

const v3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};

/* Proporciones en "palmas" (1 = distancia de la muñeca al nudillo del dedo medio). */
const HAND = {
  cmc: [0.30, 0.18, 0.10],
  mcp: [[0.27, 0.95, 0], [0.03, 1.0, 0], [-0.19, 0.94, 0], [-0.38, 0.82, 0]],
  len: [[0.42, 0.25, 0.21], [0.46, 0.29, 0.22], [0.43, 0.27, 0.22], [0.33, 0.19, 0.19]],
  tlen: [0.40, 0.33, 0.27],
  rest: [7, 0, -7, -16],                    // abanico natural de los dedos (grados)
  rad: [[0.108, 0.097, 0.086], [0.111, 0.1, 0.089], [0.106, 0.095, 0.084], [0.094, 0.084, 0.075]],
  trad: [0.14, 0.118, 0.102],
  thumbBend: [-0.78, 0.05, 0.62],           // hacia dónde se dobla el pulgar
  center: [-0.04, 0.58, 0.04],              // centro de giro (centro de la palma)
  palm: [[0.25, 0.0, 0.02], [0.37, 0.28, 0.06], [0.31, 0.93, 0], [0.03, 1.0, 0], [-0.19, 0.95, 0],
         [-0.41, 0.82, 0], [-0.40, 0.22, 0], [-0.25, 0.0, 0.02]],
  arm: [[0, 0.06, 0.02], [0, -0.55, 0.02]],
};

/* Dedo (0 índice … 3 meñique). flex = [nudillo, articulación media, punta] en grados. */
function fingerChain(k, flex, abd) {
  const a = (HAND.rest[k] + (abd || 0)) * DEG;
  const b = [Math.sin(a), Math.cos(a), 0];
  const L = HAND.len[k];
  let p = HAND.mcp[k], th = 0;
  const pts = [p], dors = [];
  for (let j = 0; j < 3; j++) {
    th += flex[j] * DEG;
    const c = Math.cos(th), s = Math.sin(th);
    p = [p[0] + b[0] * c * L[j], p[1] + b[1] * c * L[j], p[2] + s * L[j]];
    pts.push(p);
    dors.push([b[0] * s, b[1] * s, -c]);    // normal del dorso de ese segmento
  }
  return { pts, dors };
}

/* Pulgar: ab = apertura lateral, op = oposición hacia la palma, f1 y f2 = flexiones. */
function thumbChain(ab, op, f1, f2) {
  const A = ab * DEG, O = op * DEG;
  const d1 = [Math.sin(A) * Math.cos(O), Math.cos(A) * Math.cos(O), Math.sin(O)];
  const bd = HAND.thumbBend;
  const q = v3.norm(v3.sub(bd, v3.mul(d1, v3.dot(bd, d1))));
  const dir = (t) => v3.add(v3.mul(d1, Math.cos(t)), v3.mul(q, Math.sin(t)));
  const dorsal = (t) => v3.sub(v3.mul(d1, Math.sin(t)), v3.mul(q, Math.cos(t)));
  const L = HAND.tlen, t1 = f1 * DEG, t2 = (f1 + f2) * DEG;
  const p0 = HAND.cmc;
  const p1 = v3.add(p0, v3.mul(d1, L[0]));
  const p2 = v3.add(p1, v3.mul(dir(t1), L[1]));
  const p3 = v3.add(p2, v3.mul(dir(t2), L[2]));
  return { pts: [p0, p1, p2, p3], dors: [dorsal(0), dorsal(t1), dorsal(t2)] };
}

/* Busca los ángulos del pulgar para que la yema llegue a un punto de la palma. */
function solveThumb(target) {
  const cost = (p) => {
    const tip = thumbChain(p[0], p[1], p[2], p[3]).pts[3];
    const d = v3.dist(tip, target);
    return d * d + 0.000015 * (p[3] - p[2]) * (p[3] - p[2]) + 0.000003 * p[1] * p[1];
  };
  const lo = [-25, -10, 0, 0], hi = [95, 85, 75, 85];
  let best = null, bestC = Infinity;
  for (let ab = lo[0]; ab <= hi[0]; ab += 10) for (let op = lo[1]; op <= hi[1]; op += 9.5)
    for (let f1 = 0; f1 <= hi[2]; f1 += 12.5) for (let f2 = 0; f2 <= hi[3]; f2 += 14) {
      const c = cost([ab, op, f1, f2]);
      if (c < bestC) { bestC = c; best = [ab, op, f1, f2]; }
    }
  for (let step = 6; step > 0.2; step /= 2) {
    let improved = true;
    while (improved) {
      improved = false;
      for (let i = 0; i < 4; i++) for (const s of [-step, step]) {
        const p = best.slice();
        p[i] = Math.min(hi[i], Math.max(lo[i], p[i] + s));
        const c = cost(p);
        if (c < bestC - 1e-9) { bestC = c; best = p; improved = true; }
      }
    }
  }
  return best.map((x) => Math.round(x * 10) / 10);
}

/* ---------------------------------------------------------------------------
   POSES DEL ABECEDARIO LSM
   f: [índice, medio, anular, meñique], cada uno [nudillo, media, punta, abrir?]
   t: pulgar → {a:[ab,op,f1,f2]} ángulos directos · {to:[u,v,w]} punto de la palma
              · {touch:n, gap} tocar el punto n de la mano
   rot: [giro vertical, inclinación, giro en el plano] en grados
   --------------------------------------------------------------------------- */
const FX = {
  ext: [0, 0, 0], fist: [85, 100, 60], bent: [25, 105, 85], curve: [30, 45, 30],
  round: [62, 56, 38], hook: [10, 82, 55], fwd: [56, 5, 4],
};
const fx = (name, abd) => [...FX[name], abd || 0];
const THUMB_OVER = { to: [0.02, 0.8, 0.52] };       // pulgar sobre los dedos cerrados
const THUMB_HOLD = { to: [-0.12, 0.74, 0.42] };     // pulgar sujetando anular y meñique
const THUMB_UNDER = { to: [0.0, 0.66, 0.24] };      // pulgar doblado bajo los dedos

const POSE_DEFS = {
  A: { f: [fx('fist'), fx('fist'), fx('fist'), fx('fist')], t: { a: [42, 8, 6, 4] }, rot: [0, 0, 0] },
  B: { f: [fx('ext', -5), fx('ext'), fx('ext', 5), fx('ext', 12)], t: { to: [-0.04, 0.62, 0.17] }, rot: [0, 0, 0] },
  C: { f: [fx('curve', -4), fx('curve'), fx('curve', 4), fx('curve', 10)], t: { to: [0.34, 0.5, 0.74] }, rot: [-66, 0, 0] },
  D: { f: [fx('ext'), fx('round'), fx('round', 3), fx('round', 9)], t: { touch: 12, gap: 0.13 }, rot: [-20, 0, 0] },
  E: { f: [fx('bent', -3), fx('bent'), fx('bent', 3), fx('bent', 8)], t: THUMB_UNDER, rot: [0, 0, 0] },
  F: { f: [[48, 72, 40, -2], fx('ext'), fx('ext', 5), fx('ext', 12)], t: { touch: 7, gap: 0.15 }, rot: [-35, 0, 0] },
  G: { f: [fx('ext'), fx('fist'), fx('fist'), fx('fist')], t: { a: [58, 6, 4, 0] }, rot: [180, 0, 90] },
  H: { f: [fx('ext', -9), fx('ext', 2), fx('fist'), fx('fist')], t: { a: [58, 6, 4, 0] }, rot: [180, 0, 90] },
  I: { f: [fx('fist'), fx('fist'), fx('fist'), fx('ext', -4)], t: THUMB_OVER, rot: [-40, 0, 0] },
  L: { f: [fx('ext'), fx('fist'), fx('fist'), fx('fist')], t: { a: [72, 4, 0, 0] }, rot: [0, 0, 0] },
  M: { f: [fx('fwd', -8), fx('fwd'), fx('fwd', 8), fx('fist')], t: THUMB_UNDER, rot: [0, 124, 0], arm: [0.1, 0.76, 0.64] },
  N: { f: [fx('fwd', -8), fx('fwd', 2), fx('fist'), fx('fist')], t: THUMB_UNDER, rot: [0, 124, 0], arm: [0.1, 0.76, 0.64] },
  O: { f: [fx('round', -5), fx('round'), fx('round', 5), fx('round', 12)], t: { touch: 8, gap: 0.12 }, rot: [-68, 0, 0] },
  P: { f: [fx('ext'), [80, 8, 5, 0], fx('fist'), fx('fist')], t: { touch: 10, gap: 0.16 }, rot: [-30, 0, 0] },
  Q: { f: [[22, 68, 42, 0], fx('fist'), fx('fist'), fx('fist')], t: { a: [34, 34, 26, 38] }, rot: [-62, 72, 0] },
  R: { f: [[14, 8, 6, -21], [0, 4, 4, 8], fx('fist'), fx('fist')], t: THUMB_HOLD, rot: [0, 0, 0] },
  S: { f: [fx('fist'), fx('fist'), fx('fist'), fx('fist')], t: THUMB_OVER, rot: [0, 0, 0] },
  T: { f: [fx('fist'), fx('fist'), fx('fist'), fx('fist')], t: { to: [0.15, 1.0, 0.5] }, rot: [0, 0, 0] },
  U: { f: [fx('ext', -9), fx('ext', 2), fx('fist'), fx('fist')], t: THUMB_HOLD, rot: [0, 0, 0] },
  V: { f: [fx('ext', 9), fx('ext', -8), fx('fist'), fx('fist')], t: THUMB_HOLD, rot: [0, 0, 0] },
  W: { f: [fx('ext', 9), fx('ext'), fx('ext', -9), fx('fist')], t: { to: [-0.27, 0.68, 0.36] }, rot: [0, 0, 0] },
  X: { f: [fx('hook'), fx('fist'), fx('fist'), fx('fist')], t: { a: [36, 30, 26, 38] }, rot: [-58, 0, 0] },
  Y: { f: [fx('fist'), fx('fist'), fx('fist'), fx('ext', -12)], t: { a: [70, 5, 0, 0] }, rot: [180, 0, 0] },
  Z: { f: [fx('ext'), fx('fist'), fx('fist'), fx('fist')], t: THUMB_OVER, rot: [0, 18, 0] },
  REST: { f: [[12, 14, 8, 0], [14, 16, 9, 0], [16, 18, 10, 0], [18, 20, 10, 0]], t: { a: [48, 14, 8, 6] }, rot: [0, 0, 0] },
};
POSE_DEFS.J = { ...POSE_DEFS.I };
POSE_DEFS.K = { ...POSE_DEFS.P };
POSE_DEFS['Ñ'] = { ...POSE_DEFS.N };

/* Resuelve cada definición a ángulos explícitos (una sola vez). */
function resolvePose(def) {
  const fingers = def.f.map((x) => x.slice());
  let thumb;
  if (def.t.a) thumb = def.t.a.slice();
  else {
    let target = def.t.to;
    if (def.t.touch != null) {
      const n = def.t.touch, k = Math.floor((n - 5) / 4), j = (n - 5) % 4;
      const p = fingerChain(k, fingers[k], fingers[k][3]).pts[j];
      target = v3.add(p, v3.mul(v3.norm(v3.sub(HAND.cmc, p)), def.t.gap || 0.13));
    }
    thumb = solveThumb(target);
  }
  return { fingers, thumb, rot: def.rot.slice(), armDir: def.arm ? v3.norm(def.arm) : null };
}
const POSES = {};
for (const key of Object.keys(POSE_DEFS)) POSES[key] = resolvePose(POSE_DEFS[key]);

/* Mezcla dos poses resueltas (0 = a, 1 = b). */
function mixPose(a, b, t) {
  const mixAngle = (x, y) => { let d = ((y - x + 540) % 360) - 180; return x + d * t; };
  return {
    fingers: a.fingers.map((fa, k) => fa.map((x, j) => x + (b.fingers[k][j] - x) * t)),
    thumb: a.thumb.map((x, j) => x + (b.thumb[j] - x) * t),
    rot: a.rot.map((x, j) => mixAngle(x, b.rot[j])),
    armDir: t < 0.5 ? a.armDir : b.armDir,
  };
}

function rotMatrix(rot) {
  const y = rot[0] * DEG, p = rot[1] * DEG, r = rot[2] * DEG;
  const cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p), cr = Math.cos(r), sr = Math.sin(r);
  // R = Rz(giro) · Ry(vertical) · Rx(inclinación)
  const a = [[1, 0, 0], [0, cp, -sp], [0, sp, cp]];
  const b = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]];
  const c = [[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]];
  const mm = (m, n) => m.map((row) => [0, 1, 2].map((j) => row[0] * n[0][j] + row[1] * n[1][j] + row[2] * n[2][j]));
  return mm(c, mm(b, a));
}

/* Construye la mano en espacio de cámara (unidades = palmas, centrada en la palma).
   opts: { left: mano izquierda, extraRot: [v,i,g] giro adicional (animación) } */
function buildHand(pose, opts) {
  const o = opts || {};
  const local = new Array(21), dorsLocal = [];
  local[0] = [0, 0, 0];
  const th = thumbChain(pose.thumb[0], pose.thumb[1], pose.thumb[2], pose.thumb[3]);
  for (let j = 0; j < 4; j++) local[1 + j] = th.pts[j];
  dorsLocal.push(th.dors[2]);
  for (let k = 0; k < 4; k++) {
    const fc = fingerChain(k, pose.fingers[k], pose.fingers[k][3]);
    for (let j = 0; j < 4; j++) local[5 + k * 4 + j] = fc.pts[j];
    dorsLocal.push(fc.dors[2]);
  }
  let R = rotMatrix(pose.rot);
  if (o.extraRot) {
    const E = rotMatrix(o.extraRot);
    R = E.map((row) => [0, 1, 2].map((j) => row[0] * R[0][j] + row[1] * R[1][j] + row[2] * R[2][j]));
  }
  const sx = o.left ? -1 : 1;
  const C = HAND.center;
  const toCam = (p, isDir) => {
    const q = isDir ? p : v3.sub(p, C);
    const b = [q[0], -q[1], -q[2]];                       // palma al frente, dedos arriba
    return [sx * (R[0][0] * b[0] + R[0][1] * b[1] + R[0][2] * b[2]),
            R[1][0] * b[0] + R[1][1] * b[1] + R[1][2] * b[2],
            R[2][0] * b[0] + R[2][1] * b[1] + R[2][2] * b[2]];
  };
  const arm = HAND.arm.map((p) => toCam(p));
  if (pose.armDir) arm[1] = v3.add(arm[0], [sx * pose.armDir[0] * 0.6, pose.armDir[1] * 0.6, pose.armDir[2] * 0.6]);   // antebrazo con la muñeca doblada
  return {
    cam: local.map((p) => toCam(p)),
    dors: dorsLocal.map((d) => toCam(d, true)),
    palm: HAND.palm.map((p) => toCam(p)),
    arm,
    normal: toCam([0, 0, 1], true),
    left: !!o.left,
  };
}

/* Convierte la mano a puntos con el formato de MediaPipe.
   place: { cx, cy (0–1), size (palma como fracción del alto), aspect (ancho/alto) } */
function handToLandmarks(hand, place) {
  const pl = Object.assign({ cx: 0.5, cy: 0.55, size: 0.2, aspect: 4 / 3, dx: 0, dy: 0, zoom: 1 }, place || {});
  const s = pl.size * pl.zoom;
  const w0 = hand.cam[0];
  const image = hand.cam.map((p) => ({
    x: pl.cx + ((p[0] + pl.dx) * s) / pl.aspect,
    y: pl.cy + (p[1] + pl.dy) * s,
    z: ((p[2] - w0[2]) * s) / pl.aspect,
  }));
  const world = hand.cam.map((p) => ({ x: p[0] * 0.09, y: p[1] * 0.09, z: p[2] * 0.09 }));
  return { image, world };
}

/* ---------------------------------------------------------------------------
   MOVIMIENTOS de las letras dinámicas (en palmas, espacio de cámara sin espejo).
   Cada función recibe t de 0 a 1 y devuelve { dx, dy, rot:[v,i,g], zoom }.
   --------------------------------------------------------------------------- */
function pathAt(keys, t) {
  const n = keys.length - 1;
  const x = Math.min(0.9999, Math.max(0, t)) * n, i = Math.floor(x);
  let f = x - i; f = f * f * (3 - 2 * f);
  return keys[i].map((v, j) => v + (keys[i + 1][j] - v) * f);
}
const MOTIONS = {
  J: (t) => { const k = pathAt([[0, -0.3, 0], [0.02, 0.3, 8], [0.3, 0.52, 34], [0.6, 0.3, 58]], t); return { dx: k[0], dy: k[1], rot: [0, 0, k[2]], zoom: 1 }; },
  Z: (t) => { const k = pathAt([[0.42, -0.32], [-0.42, -0.32], [0.42, 0.32], [-0.42, 0.32]], t); return { dx: k[0], dy: k[1], rot: [0, 0, 0], zoom: 1 }; },
  'Ñ': (t) => { const a = Math.sin(t * Math.PI * 3); return { dx: 0.3 * a, dy: 0, rot: [0, 0, -10 * a], zoom: 1 }; },
  K: (t) => { const a = Math.sin(t * Math.PI); return { dx: 0, dy: -0.42 * a, rot: [0, -14 * a, 0], zoom: 1 }; },
  Q: (t) => { const a = Math.sin(t * Math.PI * 3); return { dx: 0.3 * a, dy: 0, rot: [10 * a, 0, 0], zoom: 1 }; },
  X: (t) => { const a = Math.sin(t * Math.PI); return { dx: 0.12 * a, dy: 0.22 * a, rot: [0, 0, 0], zoom: 1 + 0.2 * a }; },
  SLIDE: (t) => { const a = t * t * (3 - 2 * t); return { dx: -0.55 * a, dy: 0, rot: [0, 0, 0], zoom: 1 }; },
};
const NO_MOTION = { dx: 0, dy: 0, rot: [0, 0, 0], zoom: 1 };
