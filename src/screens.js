/* ============================================================================
   PANTALLAS: inicio, abecedario, resultados, ajustes y diagnóstico
   ========================================================================== */

/* Diagnóstico (F2): muestra qué letras "ve" el reconocedor y guarda muestras de la
   mano para afinar las reglas con datos reales. */
const Debug = (() => {
  const el = $('debug');
  const samples = [];
  let on = false, last = 0, cur = null, built = false;
  function build() {
    built = true;
    el.innerHTML = '<h4>Diagnóstico del reconocedor</h4><div id="dbgBars"></div><pre id="dbgInfo"></pre>' +
      '<button id="dbgSave">Guardar muestra de esta mano</button><button id="dbgDown">Descargar muestras (0)</button>';
    $('dbgSave').addEventListener('click', () => {
      if (!cur) return;
      const pack = (a) => (a ? a.map((p) => [+p.x.toFixed(5), +p.y.toFixed(5), +p.z.toFixed(5)]) : null);
      samples.push({ target: cur.target, best: cur.r.best, score: +cur.r.bestScore.toFixed(3), aspect: +cur.hand.aspect.toFixed(4), world: pack(cur.hand.world), image: pack(cur.hand.image) });
      $('dbgDown').textContent = 'Descargar muestras (' + samples.length + ')';
    });
    $('dbgDown').addEventListener('click', () => {
      if (!samples.length) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(samples)], { type: 'application/json' }));
      a.download = 'muestras-senas.json';
      document.body.appendChild(a); a.click(); a.remove();
    });
  }
  function render() {
    if (!cur) return;
    const s = cur.r.scores;
    const top = Object.keys(s).filter((k) => k.length === 1).sort((a, b) => s[b] - s[a]).slice(0, 6);
    $('dbgBars').innerHTML = top.map((k) => '<div class="bar"><b>' + k + '</b><span><i style="width:' + Math.round(s[k] * 100) + '%"></i></span>' + s[k].toFixed(2) + '</div>').join('');
    const base = cur.target && DYNAMIC[cur.target] ? DYNAMIC[cur.target].base : cur.target;
    $('dbgInfo').textContent = 'objetivo: ' + (cur.target || '—') + (base && s[base] != null ? '  parecido: ' + s[base].toFixed(2) : '') +
      '\navance: ' + (cur.r.progress || 0).toFixed(2) + '   mano: ' + Math.round(cur.hand.size) + ' px';
  }
  return {
    toggle(v) { on = v == null ? !on : !!v; el.hidden = !on; if (on && !built) build(); },
    push(r, hand, target) {
      if (!on) return;
      cur = { r, hand, target };
      const t = performance.now();
      if (t - last > 150) { last = t; render(); }
    },
  };
})();

const Screens = (() => {
  const app = $('app');
  const hero = { word: ['S', 'E', 'Ñ', 'A', 'S'], i: -1, next: 0, tiles: [] };
  const alpha = { letter: 'A', built: false };
  let current = 'home', lastOpts = null, errOpts = null, countAnim = 0;

  const open = (id) => $(id).classList.add('is-open');
  const close = (id) => $(id).classList.remove('is-open');
  const openModal = () => document.querySelector('.overlay.scrim.is-open');

  function seg(id, get, set) {
    const el = $(id);
    const sync = () => el.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(get()))));
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      set(b.dataset.v); Store.save(); sync();
    });
    sync();
    return sync;
  }

  /* --- Inicio --------------------------------------------------------------- */
  function refreshHome() {
    const s = Store.data.settings;
    $('levelHint').textContent = LEVELS[s.level].hint;
    const rec = Store.data.records[s.level + '-' + s.duration];
    $('recordLine').innerHTML = rec
      ? 'Tu récord en ' + LEVELS[s.level].name + ' de ' + s.duration + ' s:<strong>' + fmt(rec.score) + '</strong>'
      : 'Todavía no tienes récord en ' + LEVELS[s.level].name + ' de ' + s.duration + ' s.';
  }
  function heroStep(t) {
    if (t >= hero.next) {
      hero.i = (hero.i + 1) % hero.word.length;
      hero.next = t + (DYNAMIC[hero.word[hero.i]] ? 2600 : 1900);
      const L = hero.word[hero.i];
      $('heroLetter').textContent = L;
      $('heroText').textContent = LETTER_INFO[L].how;
      const tile = hero.tiles[hero.i];
      if (tile) { tile.el.classList.remove('is-hit'); void tile.el.offsetWidth; tile.el.classList.add('is-hit'); }
    }
    drawLetterCard($('heroHand'), hero.word[hero.i], { left: isLeft(), t, rock: true, zoom: 0.9, dy: 0.03 });
  }

  /* --- Abecedario ----------------------------------------------------------- */
  function buildAlphabet() {
    const grid = $('alphaGrid');
    if (!alpha.built) {
      alpha.built = true;
      grid.innerHTML = ALPHABET.map((L) => '<button class="alpha-item" data-l="' + L + '" aria-pressed="false" aria-label="Letra ' + L + '"><canvas></canvas><b>' + L + '</b>' + (DYNAMIC[L] ? '<i></i>' : '') + '</button>').join('');
      grid.addEventListener('click', (e) => { const b = e.target.closest('.alpha-item'); if (b) selectLetter(b.dataset.l); });
    }
    requestAnimationFrame(() => grid.querySelectorAll('.alpha-item').forEach((b) => drawLetterCard(b.querySelector('canvas'), b.dataset.l, { left: isLeft(), zoom: 0.92, dy: 0.05 })));
  }
  function selectLetter(L) {
    alpha.letter = L;
    $('alphaGrid').querySelectorAll('.alpha-item').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.l === L)));
    const info = LETTER_INFO[L];
    $('alphaLetter').textContent = L;
    $('alphaText').textContent = info.how;
    $('alphaMeta').innerHTML = (info.palm ? '<span class="chip">' + info.palm + '</span>' : '') + (info.move ? '<span class="chip is-move">Movimiento: ' + info.move.toLowerCase() + '</span>' : '');
  }

  /* --- Resultados ------------------------------------------------------------ */
  function results(r) {
    show('results');
    $('resMode').textContent = 'Nivel ' + LEVELS[r.level].name + ', ' + r.duration + ' segundos';
    $('resBest').textContent = r.isRecord ? '' : r.best ? 'Tu récord: ' + fmt(r.best) : '';
    $('resWords').textContent = r.words; $('resLetters').textContent = r.letters;
    $('resLpm').textContent = r.lpm; $('resStreak').textContent = r.bestStreak;
    const stamp = $('resStamp');
    stamp.hidden = !r.isRecord;
    if (r.isRecord) { stamp.style.animation = 'none'; void stamp.offsetWidth; stamp.style.animation = ''; }
    $('resHard').hidden = !r.hard.length;
    $('resPracticeBtn').hidden = !r.hard.length;
    $('resHardList').innerHTML = r.hard.map((L) => '<div class="hard-item"><canvas data-l="' + L + '"></canvas><b>' + L + '</b></div>').join('');
    requestAnimationFrame(() => $('resHardList').querySelectorAll('canvas').forEach((c) => drawLetterCard(c, c.dataset.l, { left: isLeft(), zoom: 0.92, dy: 0.05 })));
    const el = $('resScore'), t0 = performance.now(), dur = REDUCED_MOTION ? 1 : 900;
    cancelAnimationFrame(countAnim);
    const stepUp = (t) => {
      const u = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - u, 3);
      el.textContent = fmt(r.score * e);
      if (u < 1) countAnim = requestAnimationFrame(stepUp);
      else if (r.isRecord) { Sound.record(); Stage.rain(150); }
    };
    countAnim = requestAnimationFrame(stepUp);
  }

  /* --- Errores de cámara ------------------------------------------------------ */
  function cameraError(e, opts) {
    errOpts = opts;
    const code = (e && e.code) || 'camera';
    const framed = (() => { try { return window.self !== window.top; } catch (x) { return true; } })();
    const T = {
      denied: ['Falta el permiso de la cámara', 'El navegador bloqueó la cámara. Permítela desde el candado de la barra de direcciones y vuelve a intentar.'],
      nocamera: ['No encontré una cámara', 'Conecta una cámara o abre el juego en un dispositivo que tenga una.'],
      busy: ['La cámara está ocupada', 'Otra aplicación la está usando. Ciérrala y vuelve a intentar.'],
      unsupported: ['Aquí no hay acceso a la cámara', 'Abre el archivo en Chrome o Edge, o súbelo a un sitio con https para usarlo también en Safari y en el celular.'],
      model: ['No pude descargar el detector de manos', 'La primera vez hace falta internet para bajarlo (unos 20 MB). Revisa tu conexión y vuelve a intentar.'],
      camera: ['No pude encender la cámara', 'Revisa que esté conectada y que el navegador tenga permiso para usarla.'],
    }[code] || ['No pude encender la cámara', ''];
    $('errTitle').textContent = T[0];
    $('errText').textContent = T[1];
    $('errNote').textContent = framed && code !== 'model'
      ? 'Estás viendo el juego dentro de una vista previa, y ahí la cámara está bloqueada. Descarga el archivo y ábrelo directamente en tu navegador.'
      : 'Mientras tanto puedes probar el juego con el teclado: escribes la letra y una mano de ejemplo hace la seña.';
    open('ovError');
  }

  /* --- Navegación ------------------------------------------------------------- */
  function show(name) {
    current = name;
    app.dataset.screen = name;
    if (name === 'home') { refreshHome(); requestAnimationFrame(() => Garland.hang($('titleGarland'))); }
    if (name === 'alphabet') { buildAlphabet(); selectLetter(alpha.letter); }
    window.scrollTo(0, 0);
  }
  function play(opts) { lastOpts = opts; Game.start(opts); }

  function init() {
    const s = Store.data.settings;
    const q = new URLSearchParams(location.search);
    const demo = q.has('demo');

    hero.tiles = Garland.build($('titleGarland'), 'SEÑAS', { fixed: true });
    hero.tiles.forEach((x) => { x.el.classList.add('is-done'); x.el.style.setProperty('--p', 1); });

    seg('segLevel', () => s.level, (v) => { s.level = v; refreshHome(); });
    seg('segTime', () => s.duration, (v) => { s.duration = +v; refreshHome(); });
    seg('segHints', () => s.hints, (v) => { s.hints = v; });
    seg('segTol', () => s.tolerance, (v) => { s.tolerance = v; Game.setTolerance(v); });
    seg('segHand', () => s.hand, (v) => { s.hand = v; Demo.left = isLeft(); if (alpha.built) buildAlphabet(); });
    seg('segSound', () => (s.sound ? 'si' : 'no'), (v) => { s.sound = v === 'si'; Sound.enabled = s.sound; });
    seg('segSkel', () => (s.skeleton ? 'si' : 'no'), (v) => { s.skeleton = v === 'si'; Stage.showSkeleton = s.skeleton; });

    $('playBtn').addEventListener('click', () => play({ level: s.level, duration: +(q.get('t') || s.duration), demo, auto: q.get('demo') === 'auto' }));
    $('practiceBtn').addEventListener('click', () => play({ practice: true, demo }));
    $('alphaPracticeBtn').addEventListener('click', () => play({ practice: true, letters: [alpha.letter], demo }));
    $('againBtn').addEventListener('click', () => play(lastOpts));
    $('resPracticeBtn').addEventListener('click', () => { const r = Game.lastResult; play({ practice: true, letters: r && r.hard.length ? r.hard : null, demo: Stage.mode === 'demo' }); });
    $('resHomeBtn').addEventListener('click', () => Game.quit());
    $('skipBtn').addEventListener('click', () => Game.skip());
    $('pauseBtn').addEventListener('click', () => Game.pause());
    $('resumeBtn').addEventListener('click', () => Game.resume());
    $('restartBtn').addEventListener('click', () => Game.restart());
    $('quitBtn').addEventListener('click', () => Game.quit());
    $('prevLetter').addEventListener('click', () => Game.jump(-1));
    $('nextLetter').addEventListener('click', () => Game.jump(1));
    $('errRetry').addEventListener('click', () => { close('ovError'); play(errOpts); });
    $('errDemo').addEventListener('click', () => { close('ovError'); play(Object.assign({}, errOpts, { demo: true })); });
    $('errHome').addEventListener('click', () => { close('ovError'); Game.quit(); });
    $('debugBtn').addEventListener('click', () => { Debug.toggle(true); close('ovSettings'); });
    $('clearBtn').addEventListener('click', (e) => { Store.clear(); refreshHome(); e.currentTarget.textContent = 'Récords borrados'; });

    document.addEventListener('click', (e) => {
      const go = e.target.closest('[data-go]'), op = e.target.closest('[data-open]'), cl = e.target.closest('[data-close]');
      if (go) { if (go.dataset.go === 'home') Game.quit(); else show(go.dataset.go); }
      if (op) { open(op.dataset.open); const b = $(op.dataset.open).querySelector('[data-close]'); if (b) b.focus(); }
      if (cl) { const ov = cl.closest('.overlay'); if (ov) ov.classList.remove('is-open'); $('clearBtn').textContent = 'Borrar mis récords'; }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'F2') { e.preventDefault(); Debug.toggle(); return; }
      const modal = openModal();
      if (modal) {
        if (e.key === 'Escape') { if (modal.id === 'ovPause') Game.resume(); else if (modal.id !== 'ovLoad' && modal.id !== 'ovError') modal.classList.remove('is-open'); }
        return;
      }
      if (current !== 'play' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') { Game.pause(); return; }
      if (e.key === 'Tab') { e.preventDefault(); Game.skip(); return; }
      if (e.key === 'ArrowRight') { Game.jump(1); return; }
      if (e.key === 'ArrowLeft') { Game.jump(-1); return; }
      const L = e.key.length === 1 ? e.key.toUpperCase() : '';
      if (L && LETTER_INFO[L] && Game.key(L)) e.preventDefault();
    });
    window.addEventListener('resize', () => { Garland.hang($('titleGarland')); if (current === 'alphabet') buildAlphabet(); });

    Sound.enabled = s.sound;
    show('home');
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => Garland.hang($('titleGarland')));
  }

  return {
    init, show, open, close, results, cameraError,
    get current() { return current; },
    tick(t) {
      if (current === 'home') heroStep(t);
      else if (current === 'alphabet') drawLetterCard($('alphaHand'), alpha.letter, { left: isLeft(), t, rock: true, zoom: 0.88, dy: 0.04 });
    },
  };
})();

Screens.init();
