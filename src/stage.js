/* ============================================================================
   ESCENARIO: cámara, detector de manos, mano de demostración y efectos.
   El detector es MediaPipe Hand Landmarker; corre en el navegador (WebAssembly)
   y se descarga de un CDN la primera vez que se enciende la cámara.
   ========================================================================== */
const $ = (id) => document.getElementById(id);
const MP_VERSION = '1.2.3';
const MP_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + MP_VERSION;
const MP_MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const REDUCED_MOTION = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

/* Mano de demostración: hace las señas que se le piden con el teclado. */
const Demo = (() => {
  const MDUR = { J: 1050, Z: 1150, 'Ñ': 950, K: 800, Q: 950, X: 800, SLIDE: 430 };
  const ease = (x) => x * x * (3 - 2 * x);
  let from = POSES.REST, to = POSES.REST, t0 = -1e9, dur = 170;
  let letter = null, motion = null, mT0 = 0, mDur = 1, left = false;
  const current = (now) => { const u = Math.min(1, Math.max(0, (now - t0) / dur)); return u >= 1 ? to : mixPose(from, to, ease(u)); };
  return {
    set left(v) { left = !!v; },
    get left() { return left; },
    get letter() { return letter; },
    press(L, now) {
      const pose = POSES[L];
      if (!pose || L === 'REST') return;
      const same = letter === L && now - t0 > dur;
      from = current(now); to = pose; t0 = now; letter = L;
      const key = DYNAMIC[L] ? L : same ? 'SLIDE' : null;
      motion = key ? MOTIONS[key] : null; mDur = key ? MDUR[key] : 1; mT0 = now + (same ? 0 : dur + 40);
    },
    rest(now) { from = current(now); to = POSES.REST; t0 = now; letter = null; motion = null; },
    sample(now) {
      let mo = NO_MOTION;
      if (motion) {
        const u = (now - mT0) / mDur;
        if (u >= 0 && u <= 1) mo = motion(u);
        else if (u > 1 && u < 1.35) {
          const k = 1 - ease((u - 1) / 0.35), e = motion(1);
          mo = { dx: e.dx * k, dy: e.dy * k, rot: e.rot.map((r) => r * k), zoom: 1 + (e.zoom - 1) * k };
        }
      }
      return { pose: current(now), mo, left };
    },
  };
})();

const Stage = (() => {
  const root = $('stage'), video = $('cam'), canvas = $('fx'), ctx = canvas.getContext('2d');
  let W = 1, H = 1, dpr = 1, mode = 'off';
  let detector = null, loading = null, stream = null, lastVideoTime = -1, lastFrame = 0;
  let hand = null, glove = null;
  const parts = [];
  const api = {
    onHand: null, onNoHand: null, onTick: null,
    reticle: { show: false, progress: 0, matching: false, letter: '' },
    showSkeleton: true,
    active: false,               // dibuja mano y aro solo durante el juego
    get mode() { return mode; },
    get hand() { return hand; },
    get width() { return W; },
    get height() { return H; },
  };

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = root.clientWidth || window.innerWidth; H = root.clientHeight || window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  const fail = (code, cause) => Object.assign(new Error(code), { code, cause });

  async function loadDetector() {
    const vision = await import(MP_BASE + '/vision_bundle.mjs');
    const files = await vision.FilesetResolver.forVisionTasks(MP_BASE + '/wasm');
    const make = (delegate) => vision.HandLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: MP_MODEL, delegate },
      runningMode: 'VIDEO', numHands: 1,
      minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5,
    });
    try { return await make('GPU'); } catch (e) { return await make('CPU'); }
  }

  /* Enciende la cámara y carga el detector. onStatus('camera' | 'model') avisa en qué va. */
  async function startCamera(onStatus) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw fail('unsupported');
    if (!stream) {
      if (onStatus) onStatus('camera');
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      } catch (e) {
        const n = (e && e.name) || '';
        throw fail(n === 'NotAllowedError' || n === 'SecurityError' ? 'denied' : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'nocamera' : n === 'NotReadableError' ? 'busy' : 'camera', e);
      }
      video.srcObject = stream;
      try { await video.play(); } catch (e) { /* el navegador lo reintenta al tener datos */ }
    }
    if (!detector) {
      if (onStatus) onStatus('model');
      const slow = new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 45000));
      try { detector = await Promise.race([loading || (loading = loadDetector()), slow]); } catch (e) { loading = null; throw fail('model', e); }
    }
    setMode('camera');
  }

  function setMode(m) { mode = m; root.dataset.mode = m; hand = null; glove = null; lastVideoTime = -1; }

  function stop() {
    if (stream) { stream.getTracks().forEach((tr) => tr.stop()); stream = null; video.srcObject = null; }
    setMode('off');
  }

  function setHand(image, world, t, aspect, toScreen) {
    const screen = image.map(toScreen);
    let cx = 0, cy = 0;
    for (const i of [0, 5, 9, 13, 17]) { cx += screen[i][0]; cy += screen[i][1]; }
    const d = (a, b) => Math.hypot(screen[a][0] - screen[b][0], screen[a][1] - screen[b][1]);
    hand = { image, world, screen, center: [cx / 5, cy / 5], size: Math.max(d(0, 9), d(5, 17) * 1.35, d(0, 5) * 0.95), t, aspect };
    if (api.onHand) api.onHand(hand, t);
  }
  function clearHand(t) { if (hand) hand = null; if (api.onNoHand) api.onNoHand(t); }

  function demoPlace() { const px = Math.max(48, Math.min(H * 0.15, W * 0.2)); return { cx: 0.5, cy: 0.67, size: px / H, aspect: W / H, px }; }

  function step(t) {
    if (mode === 'camera' && detector && video.readyState >= 2 && video.videoWidth && video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime;
      let res = null;
      try { res = detector.detectForVideo(video, t); } catch (e) { res = null; }
      if (res && res.landmarks && res.landmarks.length) {
        const vw = video.videoWidth, vh = video.videoHeight;
        const sc = Math.max(W / vw, H / vh), ox = (W - vw * sc) / 2, oy = (H - vh * sc) / 2;
        setHand(res.landmarks[0], res.worldLandmarks && res.worldLandmarks[0], t, vw / vh,
          (p) => [W - (ox + p.x * vw * sc), oy + p.y * vh * sc]);
      } else clearHand(t);
    } else if (mode === 'demo') {
      const s = Demo.sample(t), pl = demoPlace();
      const k = s.left ? -1 : 1;
      glove = { hand: buildHand(s.pose, { left: s.left, extraRot: s.mo.rot }), mo: s.mo, k, pl };
      const lm = handToLandmarks(glove.hand, { cx: pl.cx, cy: pl.cy, size: pl.size, aspect: pl.aspect, dx: k * s.mo.dx, dy: s.mo.dy, zoom: s.mo.zoom });
      setHand(lm.image, lm.world, t, pl.aspect, (p) => [W - p.x * W, p.y * H]);
    }
  }

  function drawReticle() {
    const r = api.reticle;
    if (!r.show || !hand) return;
    const x = hand.center[0], y = hand.center[1], R = Math.max(56, Math.min(hand.size * 1.32, Math.min(W, H) * 0.3));
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.strokeStyle = INK; ctx.lineWidth = 13; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.strokeStyle = r.matching ? '#FFC81A' : PAPER; ctx.lineWidth = 6.5; ctx.stroke();
    if (r.progress > 0.01) {
      ctx.beginPath(); ctx.arc(x, y, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, r.progress));
      ctx.strokeStyle = '#FF2D87'; ctx.lineWidth = 7.5; ctx.stroke();
    }
    if (r.letter) {
      const bx = x + R * 0.72, by = y - R * 0.72, br = 25;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fillStyle = r.matching ? '#FFC81A' : PAPER; ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = INK; ctx.font = '400 27px "Bowlby One", "Arial Black", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(r.letter, bx, by + 2);
    }
  }

  function drawParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += dt;
      if (p.life >= p.max || p.y > H + 60) { parts.splice(i, 1); continue; }
      p.vy += p.g * dt; p.vx *= 1 - 1.2 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      const fade = Math.min(1, (p.max - p.life) / (p.max * 0.3));
      ctx.save();
      ctx.globalAlpha = fade; ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.cos(p.life * 9 + p.rot));
      ctx.beginPath();
      if (p.tri) { ctx.moveTo(-p.s / 2, -p.s / 2); ctx.lineTo(p.s / 2, -p.s / 2); ctx.lineTo(0, p.s / 2); ctx.closePath(); }
      else ctx.rect(-p.s / 2, -p.s / 2, p.s, p.s);
      ctx.fillStyle = p.c; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
      ctx.restore();
    }
  }

  function frame() {
    requestAnimationFrame(frame);
    const t = performance.now();
    const dt = Math.min(0.05, (t - (lastFrame || t)) / 1000);
    lastFrame = t;
    step(t);
    if (api.onTick) api.onTick(t, dt);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!api.active) { drawParts(dt); return; }
    if (mode === 'demo' && glove) {
      const px = glove.pl.px * glove.mo.zoom;
      drawGlove(ctx, glove.hand, { cx: W * (1 - glove.pl.cx) - glove.k * glove.mo.dx * px, cy: H * glove.pl.cy + glove.mo.dy * px, scale: px, mirror: true });
    } else if (mode === 'camera' && hand && api.showSkeleton) {
      drawSkeleton(ctx, hand.screen, { size: hand.size });
    }
    drawReticle();
    drawParts(dt);
  }
  requestAnimationFrame(frame);

  api.startCamera = startCamera;
  api.startDemo = () => { Demo.rest(performance.now()); setMode('demo'); };
  api.stop = stop;
  api.burst = (x, y, n, o) => {
    o = o || {};
    if (REDUCED_MOTION) n = Math.ceil(n * 0.25);
    for (let i = 0; i < n && parts.length < 420; i++) {
      const a = (o.dir != null ? o.dir : -Math.PI / 2) + (Math.random() - 0.5) * (o.spread != null ? o.spread : Math.PI * 1.7);
      const v = (o.power || 430) * (0.4 + Math.random() * 0.8);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 1150, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 14,
        s: 7 + Math.random() * 9, c: o.color && Math.random() < 0.6 ? o.color : FLAG_COLORS[(Math.random() * 6) | 0], life: 0, max: 0.7 + Math.random() * 0.6, tri: Math.random() < 0.35 });
    }
  };
  api.rain = (n) => {
    if (REDUCED_MOTION) n = Math.ceil(n * 0.25);
    for (let i = 0; i < n && parts.length < 420; i++) {
      parts.push({ x: Math.random() * W, y: -20 - Math.random() * H * 0.7, vx: (Math.random() - 0.5) * 90, vy: 150 + Math.random() * 240, g: 130,
        rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 10, s: 9 + Math.random() * 11, c: FLAG_COLORS[(Math.random() * 6) | 0], life: 0, max: 3.4 + Math.random(), tri: Math.random() < 0.35 });
    }
  };
  return api;
})();
