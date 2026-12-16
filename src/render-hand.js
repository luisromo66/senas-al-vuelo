/* ============================================================================
   DIBUJO DE LA MANO
   drawGlove: guante de papel con contorno de tinta (guía de letras y modo demo).
   drawSkeleton: trazo ligero sobre la mano real que detecta la cámara.
   ========================================================================== */
const INK = '#14122B';
const PAPER = '#FFFBF0';
const FLAG_COLORS = ['#FF2D87', '#FF7A1A', '#FFC81A', '#1DBE6B', '#12B8D6', '#7C4DFF'];
const TIP_COLORS = ['#FF2D87', '#FFC81A', '#12B8D6', '#FF7A1A', '#7C4DFF'];   // pulgar … meñique

const GLOVE_SEGS = (() => {
  const s = [[1, 2, HAND.trad[0]], [2, 3, HAND.trad[1]], [3, 4, HAND.trad[2]]];
  for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) s.push([5 + k * 4 + j, 6 + k * 4 + j, HAND.rad[k][j]]);
  return s;
})();

function mixHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (sh) => Math.round(((pa >> sh) & 255) + (((pb >> sh) & 255) - ((pa >> sh) & 255)) * t);
  return 'rgb(' + ch(16) + ',' + ch(8) + ',' + ch(0) + ')';
}

/* o: { cx, cy, scale (px por palma), mirror, sleeve, alpha, persp } */
function drawGlove(ctx, hand, o) {
  const sc = o.scale, sx = o.mirror ? -1 : 1;
  const persp = o.persp == null ? 0.1 : o.persp;
  const pr = (p) => { const f = 1 - p[2] * persp; return [o.cx + sx * p[0] * sc * f, o.cy + p[1] * sc * f, p[2], f]; };
  const P = hand.cam.map(pr), palm = hand.palm.map(pr), arm = hand.arm.map(pr);
  const ol = o.outline != null ? o.outline : Math.max(1.6, sc * 0.03);
  let zMin = Infinity, zMax = -Infinity;
  for (const p of P) { if (p[2] < zMin) zMin = p[2]; if (p[2] > zMax) zMax = p[2]; }
  const shade = (z) => mixHex(PAPER, '#D4CDEA', Math.max(0, Math.min(1, (z - zMin) / Math.max(0.6, zMax - zMin))) * 0.6);
  const items = [];

  const capsule = (a, b, r, fill) => {
    const w = 2 * r * sc * ((a[3] + b[3]) / 2);
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    ctx.strokeStyle = INK; ctx.lineWidth = w + 2 * ol; ctx.stroke();
    ctx.strokeStyle = fill; ctx.lineWidth = w; ctx.stroke();
  };

  // Manga
  items.push({ z: (arm[0][2] + arm[1][2]) / 2 + 0.25, draw: () => capsule(arm[0], arm[1], 0.27, o.sleeve || FLAG_COLORS[0]) });

  // Palma
  const palmZ = palm.reduce((s, p) => s + p[2], 0) / palm.length;
  const palmFacing = -hand.normal[2];
  items.push({
    z: palmZ + 0.02,
    draw: () => {
      const path = () => { ctx.beginPath(); palm.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); };
      const w = 0.2 * sc;
      ctx.lineJoin = 'round';
      path(); ctx.strokeStyle = INK; ctx.lineWidth = w + 2 * ol; ctx.stroke();
      const fill = palmFacing > 0.15 ? mixHex(PAPER, '#FFC9DD', 0.55) : shade(palmZ);
      path(); ctx.strokeStyle = fill; ctx.lineWidth = w; ctx.stroke(); ctx.fillStyle = fill; ctx.fill();
    },
  });

  // Dedos
  GLOVE_SEGS.forEach((s, idx) => {
    const a = P[s[0]], b = P[s[1]];
    const z = (a[2] + b[2]) / 2;
    const isTip = s[1] === 4 || s[1] === 8 || s[1] === 12 || s[1] === 16 || s[1] === 20;
    items.push({
      z,
      draw: () => {
        capsule(a, b, s[2], shade(z));
        if (!isTip) return;
        const f = (s[1] / 4) - 1;                       // 0 pulgar … 4 meñique
        const d = hand.dors[f];
        const facing = -d[2];
        if (facing < 0.25) return;
        const r = s[2] * sc * ((a[3] + b[3]) / 2);
        const ax = b[0] - a[0], ay = b[1] - a[1], L = Math.hypot(ax, ay) || 1;
        if (L < r * 0.5) return;
        const cx = a[0] + ax * 0.62 + sx * d[0] * r * 0.45, cy = a[1] + ay * 0.62 + d[1] * r * 0.45;
        ctx.save();
        ctx.translate(cx, cy); ctx.rotate(Math.atan2(ay, ax));
        ctx.beginPath();
        ctx.ellipse(0, 0, Math.min(L * 0.36, r * 0.95), r * 0.6 * Math.min(1, facing + 0.15), 0, 0, Math.PI * 2);
        ctx.fillStyle = TIP_COLORS[f]; ctx.fill();
        ctx.lineWidth = Math.max(1, ol * 0.6); ctx.strokeStyle = INK; ctx.stroke();
        ctx.restore();
      },
    });
  });

  ctx.save();
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  items.sort((p, q) => q.z - p.z).forEach((it) => it.draw());
  ctx.restore();
}

const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];

/* pts: 21 puntos [x, y] ya en pixeles de pantalla. o: { size (px de la palma), glow } */
function drawSkeleton(ctx, pts, o) {
  const w = Math.max(3, o.size * 0.075);
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const stroke = (color, width) => {
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath();
    for (const [a, b] of BONES) { ctx.moveTo(pts[a][0], pts[a][1]); ctx.lineTo(pts[b][0], pts[b][1]); }
    ctx.stroke();
  };
  stroke(INK, w + 5);
  stroke(o.color || PAPER, w);
  for (let f = 0; f < 5; f++) {
    const p = pts[4 + f * 4];
    ctx.beginPath(); ctx.arc(p[0], p[1], w * 0.95, 0, Math.PI * 2);
    ctx.fillStyle = TIP_COLORS[f]; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  }
  ctx.restore();
}
