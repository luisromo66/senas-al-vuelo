/* ============================================================================
   RECONOCEDOR DE LETRAS
   Entrada: los 21 puntos de la mano que entrega MediaPipe (mundo + imagen).
   Salida: qué tan parecida es la mano a cada letra (0–1).
   Todo se mide dentro de la propia mano (ángulos y distancias relativas), así
   que funciona igual con mano derecha o izquierda y a cualquier distancia.
   ========================================================================== */
const lin = (x, a, b) => { const t = (x - a) / (b - a); return t < 0 ? 0 : t > 1 ? 1 : t; };
const gmean = (...xs) => { let p = 1; for (const x of xs) p *= x; return Math.pow(p, 1 / xs.length); };
const angleDeg = (a, b) => Math.acos(Math.max(-1, Math.min(1, v3.dot(a, b) / ((v3.len(a) * v3.len(b)) || 1)))) / DEG;

const STATIC_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'L', 'M', 'N', 'O', 'P', 'R', 'S', 'T', 'U', 'V', 'W', 'Y'];

/* Letras con movimiento: forma base + qué punto se sigue + qué movimiento se pide. */
const DYNAMIC = {
  J: { base: 'I', track: 20 },
  K: { base: 'P', track: 9 },
  'Ñ': { base: 'N', track: 12 },
  Q: { base: 'GARRA_ABAJO', track: 8 },
  X: { base: 'GARRA', track: 9 },
  Z: { base: 'INDICE', track: 8 },
};

/* Medidas de la mano. world/image: arreglos de 21 {x,y,z}; aspect = ancho/alto del video. */
function handFeatures(world, image, aspect) {
  const src = world || image;
  const k0 = world ? 1 : (aspect || 1);
  const P = src.map((p) => [p.x * k0, p.y, p.z * k0]);
  const S = v3.dist(P[0], P[9]) || 1e-6;
  const yv = v3.norm(v3.sub(P[9], P[0]));
  let xv = v3.sub(P[5], P[17]);
  xv = v3.norm(v3.sub(xv, v3.mul(yv, v3.dot(xv, yv))));
  const nv = v3.cross(xv, yv);
  const loc = (p) => { const d = v3.sub(p, P[0]); return [v3.dot(d, xv) / S, v3.dot(d, yv) / S, v3.dot(d, nv) / S]; };
  const d = (i, j) => v3.dist(P[i], P[j]) / S;

  // Direcciones respecto a la cámara: se toman de la imagen (más estable que la profundidad).
  const ka = aspect || 1;
  const Q = image ? image.map((p) => [p.x * ka, p.y, p.z * ka]) : P;
  const camDir = (i, j) => v3.norm(v3.sub(Q[j], Q[i]));

  const center = v3.mul(v3.add(v3.add(v3.add(P[0], P[5]), v3.add(P[9], P[13])), P[17]), 1 / 5);
  const PROX = [0.42, 0.46, 0.43, 0.33];        // largo típico de la primera falange, en palmas
  const fingers = [];
  let rise = 0;
  for (let k = 0; k < 4; k++) {
    const a = P[5 + 4 * k], b = P[6 + 4 * k], c = P[7 + 4 * k], e = P[8 + 4 * k];
    const ab = v3.sub(b, a), bc = v3.sub(c, b), ce = v3.sub(e, c);
    const total = v3.len(ab) + v3.len(bc) + v3.len(ce) || 1e-6;
    const pip = angleDeg(ab, bc), dip = angleDeg(bc, ce);
    const str = v3.dist(a, e) / total;
    const tipPalm = v3.dist(e, center) / S;
    rise += (loc(b)[1] - loc(a)[1]) / PROX[k] / 4;   // 1 = la falange sube pegada al plano de la palma; 0 = sale al frente
    const pinky = k === 3;
    fingers.push({
      str, tipPalm,
      mcp: Math.asin(Math.min(1, Math.abs(v3.dot(v3.norm(ab), nv)))) / DEG,   // cuánto sale del plano de la palma
      dir: v3.norm(v3.sub(e, a)),
      cam: camDir(5 + 4 * k, 8 + 4 * k),
      straight: pinky ? lin(str, 0.7, 0.87) : lin(str, 0.78, 0.92),
      loose: lin(str, 0.68, 0.86),
      closed: lin(str, 0.8, 0.62) * lin(tipPalm, 0.7, 0.54),      // doblado y pegado a la palma
      notStraight: lin(str, 0.95, 0.86),
      curved: lin(str, 0.965, 0.905) * lin(str, 0.48, 0.6) * lin(tipPalm, 0.5, 0.62),
    });
  }
  const T = loc(P[4]);
  const tLen = v3.dist(P[1], P[2]) + v3.dist(P[2], P[3]) + v3.dist(P[3], P[4]) || 1e-6;
  const thumb = {
    out: T[0] - loc(P[5])[0],                 // qué tanto sobresale hacia su lado
    str: v3.dist(P[1], P[4]) / tLen,
    w: Math.abs(T[2]),
    ang: angleDeg(v3.sub(P[4], P[2]), v3.sub(P[8], P[5])),
  };
  const up = (k) => lin(-fingers[k].cam[1], 0.25, 0.65);
  const side = (k) => lin(Math.abs(fingers[k].cam[0]), 0.55, 0.8);
  const downFwd = (k) => lin(Math.max(fingers[k].cam[1], -fingers[k].cam[2]), 0.35, 0.65);
  const nCam = (() => {                        // normal de la palma vista desde la cámara
    const yq = v3.norm(v3.sub(Q[9], Q[0]));
    let xq = v3.sub(Q[5], Q[17]);
    xq = v3.norm(v3.sub(xq, v3.mul(yq, v3.dot(xq, yq))));
    return v3.cross(xq, yq);
  })();
  return {
    S, fingers, thumb, d, up, side, downFwd,
    crossIM: loc(P[8])[0] - loc(P[12])[0],
    angIM: angleDeg(fingers[0].dir, fingers[1].dir),
    mcpAvg: (fingers[0].mcp + fingers[1].mcp + fingers[2].mcp + fingers[3].mcp) / 4,
    riseAvg: rise,
    palmFlat: Math.abs(nCam[1]),               // 1 = palma mirando al piso (o al techo)
    sVsT: (v3.dist(P[4], v3.mul(v3.add(P[6], P[10]), 0.5)) - v3.dist(P[4], v3.mul(v3.add(P[11], P[15]), 0.5))) / S,
    spread: (d(8, 12) + d(12, 16) + d(16, 20)) / 3,
  };
}

/* Puntaje de cada letra estática (y de las formas base de las letras con movimiento). */
function letterScores(f) {
  const [i, m, r, p] = f.fingers;
  const t = f.thumb, d = f.d;
  const thumbOut = lin(t.out, 0.12, 0.34) * lin(t.str, 0.6, 0.8);
  const thumbIn = lin(t.out, 0.14, -0.06);
  const fist4 = Math.min(i.closed, m.closed, r.closed, p.closed);
  // Puño (nudillos al frente) contra dedos doblados con los nudillos estirados (E). Se combinan
  // dos medidas porque la profundidad que estima la cámara es la menos confiable.
  const fistMcp = Math.max(lin(f.mcpAvg, 36, 56), lin(f.riseAvg, 0.62, 0.34));
  const bentMcp = Math.min(lin(f.mcpAvg, 66, 46), lin(f.riseAvg, 0.35, 0.62));
  const rp = Math.min(r.closed, p.closed);
  const mrp = Math.min(m.closed, r.closed, p.closed);
  const imr = Math.min(i.closed, m.closed, r.closed);
  const two = Math.min(i.straight, m.straight) * rp;
  const parallel = lin(f.angIM, 52, 34);
  const upIM = Math.min(f.up(0), f.up(1));
  const s = {};

  s.A = fist4 * thumbOut;
  s.S = fist4 * fistMcp * thumbIn * lin(f.sVsT, -0.1, 0.04);
  s.T = fist4 * fistMcp * thumbIn * lin(f.sVsT, 0.0, -0.14);
  s.E = fist4 * bentMcp * lin(t.out, 0.2, 0.0);
  s.B = Math.min(i.straight, m.straight, r.straight, p.straight) * lin(t.out, 0.28, 0.06) * lin(t.w, 0.62, 0.4) * lin(f.spread, 0.56, 0.42);
  s.C = Math.min(i.curved, m.curved, gmean(r.curved, p.curved)) * lin(Math.min(d(4, 8), d(4, 12)), 0.36, 0.55) * lin(t.w, 0.2, 0.4);
  s.O = Math.min(i.curved, m.curved, lin(r.str, 0.965, 0.9), lin(p.str, 0.965, 0.9)) * lin(d(4, 8), 0.5, 0.3);
  s.D = i.straight * Math.min(m.notStraight, r.notStraight, p.notStraight) * lin(d(4, 12), 0.58, 0.32) * lin(t.out, 0.4, 0.15)
      * (0.6 + 0.4 * gmean(lin(m.tipPalm, 0.45, 0.62), lin(r.tipPalm, 0.45, 0.62)));
  s.F = i.notStraight * Math.min(m.straight, r.straight, p.straight) * lin(Math.min(d(4, 8), d(4, 7), d(4, 6)), 0.52, 0.32);
  s.G = i.straight * mrp * f.side(0) * (0.55 + 0.45 * thumbOut);
  s.L = i.straight * mrp * f.up(0) * thumbOut * lin(t.ang, 28, 46);
  s.H = two * Math.min(f.side(0), f.side(1)) * parallel;
  s.U = two * upIM * parallel * lin(f.crossIM, 0.03, 0.11) * lin(f.crossIM, 0.44, 0.34);
  s.V = two * upIM * lin(f.angIM, 62, 44) * lin(f.crossIM, 0.34, 0.46);
  s.R = Math.min(i.loose, m.loose) * rp * upIM * parallel * lin(f.crossIM, 0.09, 0.01);
  s.W = Math.min(i.straight, m.straight, r.straight) * p.closed * f.up(1);
  s.M = Math.min(i.straight, m.straight, r.straight) * p.closed * f.downFwd(1);
  s.N = two * Math.min(f.downFwd(0), f.downFwd(1)) * parallel;
  s.P = i.straight * f.up(0) * m.loose * lin(f.angIM, 34, 54) * rp * lin(Math.min(d(4, 10), d(4, 11), d(4, 12)), 0.66, 0.46);
  s.I = p.straight * imr * lin(t.out, 0.34, 0.14);
  s.Y = p.straight * imr * lin(t.out, 0.16, 0.38) * lin(t.str, 0.6, 0.8);

  // Formas base para letras con movimiento
  const hook = mrp * lin(i.str, 0.94, 0.84) * lin(i.tipPalm, 0.5, 0.64);
  s.GARRA = hook * (0.55 + 0.45 * lin(f.palmFlat, 0.8, 0.5));
  s.GARRA_ABAJO = hook * (0.55 + 0.45 * lin(f.palmFlat, 0.35, 0.65));
  s.INDICE = i.straight * mrp * lin(t.out, 0.5, 0.2);
  return s;
}

function classifyHand(world, image, aspect) {
  const f = handFeatures(world, image, aspect);
  const scores = letterScores(f);
  let best = null, bestScore = 0, second = 0;
  for (const L of STATIC_LETTERS) {
    const v = scores[L];
    if (v > bestScore) { second = bestScore; bestScore = v; best = L; }
    else if (v > second) second = v;
  }
  return { scores, best, bestScore, second, features: f };
}

/* ---------------------------------------------------------------------------
   JUEZ: decide cuándo una letra objetivo ya se hizo.
   - Letras estáticas: sostener la forma un instante.
   - Letras con movimiento (J, K, Ñ, Q, X, Z): forma base + movimiento.
   - Letra repetida (LL, RR, CC…): deslizar la mano a un lado o soltar y repetir.
   --------------------------------------------------------------------------- */
const TOLERANCE = {
  relajada: { min: 0.42, margin: 0.3, hold: 170, move: 0.8 },
  normal: { min: 0.52, margin: 0.2, hold: 240, move: 1.0 },
  estricta: { min: 0.66, margin: 0.06, hold: 320, move: 1.2 },
};

function createJudge(toleranceName) {
  let tol = TOLERANCE[toleranceName] || TOLERANCE.normal;
  let target = null, repeat = false, startT = 0;
  let holdT = 0, lastOkT = -1, lastT = 0;
  let released = false, missT = 0;
  let track = [];            // {t, x, y, h, ang, ok}
  let smooth = {};

  const reset = (t) => { holdT = 0; lastOkT = -1; released = false; missT = 0; track = []; startT = t; lastT = t; };

  function targetScore(scores) {
    const dyn = DYNAMIC[target];
    const key = dyn ? dyn.base : target;
    const mine = scores[key] || 0;
    let other = 0;
    if (!dyn) for (const L of STATIC_LETTERS) if (L !== key && scores[L] > other) other = scores[L];
    const ok = mine >= (dyn ? tol.min * 0.8 : tol.min) && mine >= other - tol.margin;
    return { mine, other, ok };
  }

  function motion(dyn) {
    const pts = track.filter((s) => s.ok);
    const n = pts.length;
    const out = { n, rangeX: 0, rangeY: 0, revX: 0, diag: 0, turn: 0, zoom: 1, frac: track.length ? n / track.length : 0 };
    if (n < 3) return out;
    const hs = pts.map((s) => s.h).sort((a, b) => a - b);
    const h = hs[n >> 1] || 1e-6;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minA = Infinity, maxA = -Infinity;
    let ext = pts[0].x, dirX = 0, rev = 0;
    const HYST = 0.16;
    for (const s of pts) {
      const x = s.x / h, y = s.y / h;
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (s.ang < minA) minA = s.ang; if (s.ang > maxA) maxA = s.ang;
      const e = ext / h;
      if (dirX === 0) { if (Math.abs(x - e) > HYST) { dirX = Math.sign(x - e); ext = s.x; } }
      else if ((x - e) * dirX > 0) ext = s.x;
      else if ((e - x) * dirX > HYST) { rev++; dirX = -dirX; ext = s.x; }
    }
    out.rangeX = maxX - minX; out.rangeY = maxY - minY; out.revX = rev;
    out.diag = Math.hypot(out.rangeX, out.rangeY);
    out.turn = maxA - minA;
    out.zoom = hs[n - 1] / (hs[0] || 1e-6);
    return out;
  }

  /* Devuelve qué tanto se ha completado el movimiento pedido (1 = listo). */
  function motionProgress(letter, mo) {
    const k = tol.move;
    switch (letter) {
      case 'J': return Math.min(1, lin(mo.rangeY, 0.08, 0.2 * k)) * Math.max(mo.diag / (0.6 * k), mo.turn / (38 * k));
      case 'Z': return Math.max(mo.revX / 2, mo.revX >= 1 ? Math.min(mo.rangeX / (0.55 * k), mo.rangeY / (0.35 * k)) : Math.min(0.45, mo.rangeX / (0.9 * k)))
                       * (mo.rangeY >= 0.18 * k ? 1 : 0.6 + 0.4 * mo.rangeY / (0.18 * k));
      case 'Ñ': return mo.revX >= 1 ? mo.rangeX / (0.3 * k) : Math.min(0.6, mo.rangeX / (0.5 * k));
      case 'K': return Math.max(mo.rangeY / (0.3 * k), mo.turn / (30 * k));
      case 'Q': return mo.rangeX / (0.32 * k);
      case 'X': return Math.max(mo.diag / (0.36 * k), (mo.zoom - 1) / (0.13 * k));
      default: return mo.rangeX / (0.34 * k);      // letra repetida: deslizar
    }
  }

  return {
    setTolerance(name) { tol = TOLERANCE[name] || TOLERANCE.normal; },
    setTarget(letter, isRepeat, t) { target = letter; repeat = !!isRepeat; smooth = {}; reset(t || 0); },
    get target() { return target; },

    /* Llamar en cada cuadro con mano detectada. Devuelve el estado del intento. */
    update(t, world, image, aspect) {
      const res = classifyHand(world, image, aspect);
      for (const key in res.scores) smooth[key] = smooth[key] == null ? res.scores[key] : smooth[key] * 0.45 + res.scores[key] * 0.55;
      const ts = target ? targetScore(smooth) : { mine: 0, other: 0, ok: false };
      const dt = Math.min(120, Math.max(0, t - lastT)); lastT = t;
      const dyn = DYNAMIC[target];
      const out = { best: res.best, bestScore: res.bestScore, scores: smooth, targetScore: ts.mine, matching: ts.ok, progress: 0, accepted: false, needsMove: !!(dyn || repeat) };
      if (!target) return out;

      const ka = aspect || 1;
      const px = (n) => [image[n].x * ka, image[n].y];
      const w = px(0), m9 = px(9), a5 = px(5), a17 = px(17);
      const h = Math.max(Math.hypot(m9[0] - w[0], m9[1] - w[1]), Math.hypot(a5[0] - a17[0], a5[1] - a17[1]) * 1.35,
        Math.hypot(a5[0] - w[0], a5[1] - w[1]) * 0.95);
      const ref = px(dyn ? dyn.track : 9);
      track.push({ t, x: ref[0], y: ref[1], h, ang: Math.atan2(m9[0] - w[0], -(m9[1] - w[1])) / DEG, ok: ts.ok });
      while (track.length && t - track[0].t > 2600) track.shift();

      if (ts.ok) { lastOkT = t; missT = 0; } else { missT += dt; if (missT > 140) { holdT = 0; if (t - startT > 200) released = true; } }

      if (dyn || (repeat && !released)) {
        const mo = motion(dyn);
        const pr = mo.frac >= 0.45 ? motionProgress(dyn ? target : '', mo) : 0;
        out.progress = Math.max(0, Math.min(1, pr));
        out.accepted = pr >= 1 && (ts.ok || t - lastOkT < 250);
        if (repeat && !dyn && released) out.progress = 0;
        return out;
      }
      if (ts.ok || t - lastOkT < 90) holdT += dt;
      out.progress = Math.min(1, holdT / tol.hold);
      out.accepted = holdT >= tol.hold;
      return out;
    },

    /* Llamar cuando no hay mano en cuadro. */
    lost(t) {
      const dt = Math.min(120, Math.max(0, t - lastT)); lastT = t;
      missT += dt;
      if (missT > 140) { holdT = 0; if (t - startT > 200) released = true; }
      if (missT > 600) track = [];
    },
  };
}
