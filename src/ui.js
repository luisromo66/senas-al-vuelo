/* ============================================================================
   INTERFAZ: guardado local, guirnalda de banderas y cartas con la mano
   ========================================================================== */
const Store = (() => {
  const KEY = 'senas-al-vuelo:v1';
  const data = {
    settings: { level: 'normal', duration: 60, hints: 'siempre', tolerance: 'normal', hand: 'derecha', sound: true, skeleton: true },
    records: {},          // 'nivel-segundos' → { score, date }
    letters: {},          // letra → { n, ms } acumulado, para sugerir qué repasar
  };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw) { Object.assign(data.settings, raw.settings || {}); data.records = raw.records || {}; data.letters = raw.letters || {}; }
  } catch (e) { /* sin almacenamiento: se juega igual, solo no se guardan récords */ }
  return {
    data,
    save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* idem */ } },
    clear() { data.records = {}; data.letters = {}; this.save(); },
  };
})();

const GARLAND_COLORS = ['#FF2D87', '#FF7A1A', '#1DBE6B', '#12B8D6', '#7C4DFF'];   // el amarillo se reserva para "la letra que sigue"
const fmt = (n) => Math.round(n).toLocaleString('es-MX');
const isLeft = () => Store.data.settings.hand === 'izquierda';

/* --- Guirnalda ------------------------------------------------------------- */
const FLAG_PATH = (() => {
  let d = 'M3 3H97V96';
  for (let i = 0; i < 5; i++) d += 'q-9.4 26-18.8 0';
  d += 'Z';
  const circle = (x, y, r) => 'M' + (x - r) + ' ' + y + 'a' + r + ' ' + r + ' 0 1 0 ' + 2 * r + ' 0a' + r + ' ' + r + ' 0 1 0 ' + -2 * r + ' 0Z';
  const diamond = (x, y, r) => 'M' + x + ' ' + (y - r) + 'l' + r + ' ' + r + 'l' + -r + ' ' + r + 'l' + -r + ' ' + -r + 'Z';
  [12.4, 31.2, 50, 68.8, 87.6].forEach((x) => { d += circle(x, 96.5, 3.3); });
  return d + diamond(13.5, 14.5, 5.5) + diamond(86.5, 14.5, 5.5);
})();

const Garland = {
  /* Crea las banderas de un texto dentro de `container`. Devuelve una ficha por letra. */
  build(container, text, opts) {
    const o = opts || {};
    container.innerHTML = '';
    const words = text.split(' ');
    let rows = [words];
    if (!o.fixed) {
      const availW = container.clientWidth || window.innerWidth * 0.94;
      const vh = window.innerHeight;
      const fit = (ws, maxFw) => Math.min(maxFw, availW / (ws.join('').length * 1.09 + (ws.length - 1) * 0.42 + 0.4));
      const max1 = Math.max(48, Math.min(150, vh * 0.2));
      let fw = fit(words, max1);
      if (words.length > 1 && fw < Math.min(max1, 80)) {
        let cut = 1, diff = Infinity;
        for (let i = 1; i < words.length; i++) {
          const dd = Math.abs(words.slice(0, i).join('').length - words.slice(i).join('').length);
          if (dd < diff) { diff = dd; cut = i; }
        }
        rows = [words.slice(0, cut), words.slice(cut)];
        const max2 = Math.max(38, Math.min(104, vh * 0.125));
        fw = Math.min(fit(rows[0], max2), fit(rows[1], max2));
      }
      container.style.setProperty('--fw', fw.toFixed(1) + 'px');
      container.style.setProperty('--gap', (fw * 0.09).toFixed(1) + 'px');
    }
    const tiles = [];
    rows.forEach((ws) => {
      const row = document.createElement('div');
      row.className = 'garland-row';
      row.innerHTML = '<svg class="string" preserveAspectRatio="none"><path/><path class="hilo"/></svg>';
      ws.forEach((w, wi) => {
        if (wi) { const gap = document.createElement('span'); gap.className = 'flag-gap'; row.appendChild(gap); }
        for (const ch of w) {
          const i = tiles.length, color = GARLAND_COLORS[i % GARLAND_COLORS.length];
          const el = document.createElement('div');
          el.className = 'flag';
          el.style.setProperty('--c', color); el.style.setProperty('--i', i);
          el.innerHTML = '<div class="swing"><svg class="paper" viewBox="0 0 100 116" preserveAspectRatio="none"><path d="' + FLAG_PATH +
            '"/></svg><svg class="color" viewBox="0 0 100 116" preserveAspectRatio="none"><path d="' + FLAG_PATH + '"/></svg><b></b></div>';
          el.querySelector('b').textContent = ch;
          row.appendChild(el);
          tiles.push({ ch, base: baseLetter(ch), el, color });
        }
      });
      container.appendChild(row);
    });
    Garland.hang(container);
    return tiles;
  },

  /* Cuelga las banderas siguiendo la curva del hilo. */
  hang(container) {
    container.querySelectorAll('.garland-row').forEach((row) => {
      const flags = row.querySelectorAll('.flag');
      if (!flags.length || !flags[0].offsetWidth) return;
      const fw = flags[0].offsetWidth;
      const first = flags[0].offsetLeft, last = flags[flags.length - 1].offsetLeft + fw;
      const pad = fw * 0.75, x0 = first - pad, w = last - first + 2 * pad;
      const sag = Math.max(5, Math.min(30, (last - first) * 0.03 + fw * 0.07));
      const svg = row.querySelector('.string');
      svg.style.left = x0 + 'px'; svg.style.width = w + 'px'; svg.style.height = sag + 10 + 'px';
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + (sag + 10));
      const d = 'M0 4Q' + w / 2 + ' ' + (4 + 2 * sag) + ' ' + w + ' 4';
      svg.querySelectorAll('path').forEach((p) => p.setAttribute('d', d));
      flags.forEach((f) => {
        const u = (f.offsetLeft + fw / 2 - x0) / w;
        f.style.setProperty('--drop', (4 * sag * u * (1 - u)).toFixed(1) + 'px');
        f.style.setProperty('--tilt', (Math.atan((4 * sag * (1 - 2 * u)) / w) / DEG).toFixed(2) + 'deg');
      });
    });
  },
};

/* --- Cartas con la mano ----------------------------------------------------- */
const cardCache = new Map();

/* Encuadre de una letra: caja que contiene la mano (y su movimiento, si lo tiene). */
function letterFrame(letter, left, moving) {
  const key = letter + (left ? 'L' : 'R') + (moving || '');
  if (cardCache.has(key)) return cardCache.get(key);
  const pose = POSES[letter] || POSES.REST;
  const motion = moving ? MOTIONS[moving] : null;
  const k = left ? -1 : 1;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const trail = [];
  const track = moving && DYNAMIC[letter] ? DYNAMIC[letter].track : 9;
  const steps = motion ? 24 : 0;
  for (let i = 0; i <= steps; i++) {
    const mo = motion ? motion(i / steps) : NO_MOTION;
    const h = buildHand(pose, { left, extraRot: mo.rot });
    const pts = h.cam.concat(h.palm, [v3.lerp(h.arm[0], h.arm[1], 0.55)]);
    for (const p of pts) {
      const x = -(p[0] * mo.zoom + k * mo.dx), y = p[1] * mo.zoom + mo.dy;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (motion) { const q = h.cam[track]; trail.push([-(q[0] * mo.zoom + k * mo.dx), q[1] * mo.zoom + mo.dy]); }
  }
  const frame = { x0: x0 - 0.3, x1: x1 + 0.3, y0: y0 - 0.3, y1: y1 + 0.26, trail };
  cardCache.set(key, frame);
  return frame;
}

/* Dibuja la mano de una letra en un lienzo.
   o: { left, t (ms; anima el movimiento), rock (balanceo para ver el volumen), repeat, zoom, dy } */
function drawLetterCard(canvas, letter, o) {
  o = o || {};
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  const c = canvas.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  const left = !!o.left, k = left ? -1 : 1;
  const moving = o.repeat ? 'SLIDE' : DYNAMIC[letter] ? letter : null;
  const fr = letterFrame(letter, left, moving);
  const scale = Math.min(w / (fr.x1 - fr.x0), h / (fr.y1 - fr.y0)) * (o.zoom || 1);
  const cx = w / 2 - ((fr.x0 + fr.x1) / 2) * scale, cy = h / 2 - ((fr.y0 + fr.y1) / 2) * scale + (o.dy || 0) * h;

  let mo = NO_MOTION, extra = null;
  if (moving && o.t != null) {
    const u = (o.t % 2300) / 2300;
    mo = MOTIONS[moving](u < 0.12 ? 0 : u > 0.78 ? 1 : (u - 0.12) / 0.66);
    extra = mo.rot;
  } else if (moving) {
    mo = MOTIONS[moving](0); extra = mo.rot;
  } else if (o.rock && o.t != null) {
    extra = [Math.sin(o.t / 850) * 17, 0, 0];
  }

  if (moving && fr.trail.length > 1) {                 // recorrido del movimiento
    const tr = fr.trail.map((p) => [cx + p[0] * scale, cy + p[1] * scale]);
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const pass of [[INK, 9], ['#FFC81A', 4.5]]) {
      c.strokeStyle = pass[0]; c.lineWidth = pass[1];
      c.beginPath(); tr.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke();
    }
    const a = tr[tr.length - 1], b = tr[Math.max(0, tr.length - 4)];
    const ang = Math.atan2(a[1] - b[1], a[0] - b[0]), s = 11;
    c.beginPath(); c.moveTo(a[0] + Math.cos(ang) * s, a[1] + Math.sin(ang) * s);
    c.lineTo(a[0] + Math.cos(ang + 2.4) * s, a[1] + Math.sin(ang + 2.4) * s);
    c.lineTo(a[0] + Math.cos(ang - 2.4) * s, a[1] + Math.sin(ang - 2.4) * s); c.closePath();
    c.fillStyle = '#FFC81A'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
  }
  const hand = buildHand(POSES[letter] || POSES.REST, { left, extraRot: extra });
  drawGlove(c, hand, { cx: cx - k * mo.dx * scale, cy: cy + mo.dy * scale, scale: scale * mo.zoom, mirror: true });
}
