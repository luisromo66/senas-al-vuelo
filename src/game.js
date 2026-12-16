/* ============================================================================
   JUEGO: reloj, palabras, puntos y rachas.
   Puntos: 100 por letra (+50 si sale en menos de 1.2 s), por el multiplicador de
   la racha. Cada 4 letras seguidas sin atorarte (menos de 3.5 s por letra) el
   multiplicador sube medio punto, hasta ×3. Completar la palabra da 50 por letra.
   ========================================================================== */
const Game = (() => {
  const st = {
    phase: 'idle',                 // idle | loading | waitHand | countdown | playing | ended
    practice: false, level: 'normal', duration: 60, input: 'off', paused: false, opts: null,
    timeLeft: 0, score: 0, streak: 0, bestStreak: 0, mult: 1, words: 0, letters: 0,
    tiles: [], idx: -1, word: '', lastBase: null, repeat: false, letterT0: 0,
    times: {}, bag: null, list: [], listIdx: 0,
    handSince: 0, lastHandT: 0, lastSecond: -1, pausedAt: 0, comboText: '',
  };
  const judge = createJudge(Store.data.settings.tolerance);
  const hint = { letter: null, repeat: false, visible: false, dirty: false };
  const auto = { on: false, next: 0 };
  let garlandEl = null, timers = [], lastResult = null;

  const later = (fn, ms) => { const id = setTimeout(() => { timers = timers.filter((x) => x !== id); fn(); }, ms); timers.push(id); return id; };
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  const popTag = (el) => { el.classList.remove('is-pop'); void el.offsetWidth; el.classList.add('is-pop'); };
  const currentTile = () => st.tiles[st.idx] || null;

  function setStatus(text) {
    const el = $('status');
    if (!text) { el.classList.add('is-off'); return; }
    if (el.textContent !== text) el.textContent = text;
    el.classList.remove('is-off');
  }

  /* --- Marcadores ---------------------------------------------------------- */
  function updateTime() {
    const s = Math.max(0, Math.ceil(st.timeLeft));
    if (s !== st.lastSecond) {
      st.lastSecond = s;
      $('timeNum').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      const urgent = s <= 10 && st.phase === 'playing';
      $('timeTag').classList.toggle('is-urgent', urgent);
      $('timebar').classList.toggle('is-urgent', urgent);
      if (urgent && s > 0) { popTag($('timeTag')); Sound.tick(s <= 3); }
    }
    $('timeFill').style.transform = 'scaleX(' + Math.max(0, Math.min(1, st.timeLeft / st.duration)) + ')';
  }

  function updateScore(pop) {
    $('scoreNum').textContent = fmt(st.practice ? st.letters : st.score);
    if (pop) popTag($('scoreTag'));
    const show = !st.practice && st.mult > 1;
    $('comboTag').hidden = !show;
    if (show) {
      const text = '×' + st.mult;
      if (text !== st.comboText) { $('comboNum').textContent = text; popTag($('comboTag')); }
      st.comboText = text;
      $('comboLabel').textContent = 'racha de ' + st.streak;
    } else st.comboText = '';
  }

  function resetHud() {
    $('timebar').hidden = st.practice; $('timeTag').hidden = st.practice;
    $('scoreLabel').textContent = st.practice ? 'letras' : 'puntos';
    $('skipBtn').hidden = st.practice; $('practiceNav').hidden = !st.practice || st.list.length < 2;
    $('garlandZone').innerHTML = ''; garlandEl = null;
    $('hintCard').classList.add('is-off');
    st.lastSecond = -1; st.comboText = '';
    st.timeLeft = st.duration; updateTime(); updateScore(false);
    setStatus('');
  }

  function updateModeNote() {
    const el = $('modeNote');
    const text = st.input === 'demo' ? 'Modo teclado: escribe la letra que sigue' : st.practice && st.list.length < 2 ? 'Práctica sin reloj' : '';
    el.hidden = !text; el.textContent = text;
  }

  /* --- Carta de ayuda ------------------------------------------------------ */
  function showHint(letter, repeat) {
    const mode = st.practice ? 'siempre' : Store.data.settings.hints;
    hint.letter = letter; hint.repeat = repeat; hint.dirty = true; hint.visible = mode === 'siempre';
    $('hintLetter').textContent = letter;
    $('hintText').textContent = repeat ? REPEAT_TIP : LETTER_INFO[letter].how;
    const mv = repeat ? 'Desliza a un lado' : LETTER_INFO[letter].move;
    $('hintMove').hidden = !mv; $('hintMove').textContent = mv || '';
    $('hintCard').classList.toggle('is-off', !hint.visible);
  }
  function hideHint() { hint.letter = null; hint.visible = false; $('hintCard').classList.add('is-off'); }
  function drawHint(t) {
    if (!hint.letter || !hint.visible) return;
    const animated = hint.repeat || !!DYNAMIC[hint.letter];
    if (!animated && !hint.dirty) return;
    hint.dirty = false;
    drawLetterCard($('hintHand'), hint.letter, { left: isLeft(), t: animated ? t : null, repeat: hint.repeat });
  }

  /* --- Palabras y letras ---------------------------------------------------- */
  function nextWord(how) {
    const zone = $('garlandZone');
    const old = garlandEl;
    if (old) {
      old.style.top = old.offsetTop + 'px'; old.style.left = old.offsetLeft + 'px'; old.style.width = old.offsetWidth + 'px';
      old.style.position = 'absolute';
      old.classList.remove('is-in'); void old.offsetWidth;
      old.classList.add(how === 'skip' ? 'is-drop' : 'is-out');
      setTimeout(() => old.remove(), 560);
    }
    const text = st.practice ? st.list[st.listIdx] : st.bag.next();
    garlandEl = document.createElement('div');
    garlandEl.className = 'garland is-in';
    zone.appendChild(garlandEl);
    st.word = text; st.tiles = Garland.build(garlandEl, text); st.idx = -1;
    $('live').textContent = (text.length > 1 ? 'Palabra: ' : 'Letra: ') + text;
    advance(performance.now());
  }

  function advance(t) {
    st.idx++;
    if (st.idx >= st.tiles.length) { wordDone(); return; }
    const tile = st.tiles[st.idx];
    const same = tile.base === st.lastBase && !DYNAMIC[tile.base];
    const again = st.practice && st.list.length < 2;       // práctica de una sola letra: basta soltar y repetir
    st.repeat = same && !again;
    judge.setTarget(tile.base, same, t);
    st.letterT0 = t;
    st.tiles.forEach((x, i) => x.el.classList.toggle('is-current', i === st.idx));
    showHint(tile.base, st.repeat);
    auto.next = Math.max(auto.next, t + 380);
  }

  function fly(tile, hand) {
    const r = tile.el.getBoundingClientRect();
    const x1 = r.left + r.width / 2, y1 = r.top + r.height * 0.42;
    const land = () => {
      tile.el.style.setProperty('--p', 1);
      tile.el.classList.add('is-done', 'is-hit');
      Stage.burst(x1, y1 + r.height * 0.25, 9, { color: tile.color, power: 310 });
    };
    if (REDUCED_MOTION || !hand || !tile.el.animate) { land(); return; }
    const el = document.createElement('div');
    el.className = 'fly-letter'; el.textContent = tile.ch; el.style.color = tile.color;
    $('flyLayer').appendChild(el);
    const k = (r.width * 0.6) / 96;
    const anim = el.animate([
      { transform: 'translate(' + hand.center[0] + 'px,' + hand.center[1] + 'px) translate(-50%,-50%) scale(' + Math.max(1.1, k * 1.6) + ') rotate(-16deg)', opacity: 0.3 },
      { opacity: 1, offset: 0.25 },
      { transform: 'translate(' + x1 + 'px,' + y1 + 'px) translate(-50%,-50%) scale(' + k + ') rotate(0deg)', opacity: 1 },
    ], { duration: 280, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards' });
    const finish = () => { el.remove(); land(); };
    anim.onfinish = finish; anim.oncancel = finish;
  }

  function hit(hand, t) {
    const tile = currentTile();
    if (!tile) return;
    const dt = t - st.letterT0;
    st.streak = dt <= 3500 ? st.streak + 1 : 1;
    st.bestStreak = Math.max(st.bestStreak, st.streak);
    st.mult = 1 + Math.min(4, Math.floor(st.streak / 4)) * 0.5;
    if (!st.practice) st.score += Math.round((100 + (dt < 1200 ? 50 : 0)) * st.mult);
    st.letters++;
    (st.times[tile.base] || (st.times[tile.base] = [])).push(dt);
    st.lastBase = tile.base;
    tile.el.classList.remove('is-current');
    Stage.reticle.progress = 0;
    fly(tile, hand);
    Sound.letter(st.idx);
    updateScore(true);
    advance(t);
  }

  function wordDone() {
    judge.setTarget(null);
    st.words++;
    const tiles = st.tiles;
    if (!st.practice) { st.score += Math.round(50 * tiles.length * st.mult); updateScore(true); }
    Sound.word();
    later(() => {
      if (st.phase !== 'playing') return;
      tiles.forEach((x) => x.el.classList.add('is-wave'));
      const a = tiles[0].el.getBoundingClientRect(), b = tiles[tiles.length - 1].el.getBoundingClientRect();
      for (let i = 0; i < 5; i++) Stage.burst(a.left + ((b.right - a.left) * (i + 0.5)) / 5, a.bottom, 7, { power: 480 });
    }, 250);
    if (st.practice) {
      setStatus(st.list.length > 1 ? '¡Bien! Va la que sigue.' : '¡Bien! Suelta la mano y repítela.');
      later(() => { if (st.list.length > 1) st.listIdx = (st.listIdx + 1) % st.list.length; setStatus(''); nextWord(); }, 1150);
    } else later(() => nextWord(), 540);
  }

  function skip() {
    if (st.phase !== 'playing' || st.paused || st.practice || !judge.target) return;
    st.streak = 0; st.mult = 1; updateScore(false);
    Sound.skip();
    judge.setTarget(null);
    nextWord('skip');
  }

  function jump(delta) {
    if (!st.practice || st.phase !== 'playing') return;
    clearTimers(); setStatus('');
    st.listIdx = (st.listIdx + delta + st.list.length) % st.list.length;
    st.lastBase = null;
    nextWord();
  }

  /* --- Arranque, cuenta regresiva y final ------------------------------------ */
  function onStatus(step) {
    $('loadTitle').textContent = step === 'camera' ? 'Encendiendo la cámara' : 'Cargando el detector de manos';
    $('loadText').textContent = step === 'camera' ? 'Acepta el permiso cuando tu navegador lo pida.' : 'La primera vez tarda unos segundos; después queda guardado.';
  }

  async function start(opts) {
    cleanup();
    const s = Store.data.settings;
    Object.assign(st, {
      opts, practice: !!opts.practice, level: opts.level || s.level, duration: opts.duration || s.duration,
      list: opts.letters && opts.letters.length ? opts.letters.slice() : ALPHABET.slice(), listIdx: 0,
      score: 0, streak: 0, bestStreak: 0, mult: 1, words: 0, letters: 0, times: {}, lastBase: null, paused: false, tiles: [], idx: -1,
    });
    st.bag = createWordBag(st.level);
    Sound.enabled = s.sound; Sound.unlock();
    judge.setTolerance(s.tolerance); judge.setTarget(null);
    Stage.showSkeleton = s.skeleton;
    Demo.left = isLeft();
    Screens.show('play');
    Stage.active = true;
    resetHud();
    if (opts.demo && Stage.mode !== 'demo') { Stage.stop(); Stage.startDemo(); }
    if (Stage.mode === 'off') {
      st.phase = 'loading';
      Screens.open('ovLoad');
      try { await Stage.startCamera(onStatus); }
      catch (e) { Screens.close('ovLoad'); st.phase = 'idle'; Screens.cameraError(e, opts); return; }
      Screens.close('ovLoad');
      if (st.phase !== 'loading') return;
    }
    st.input = Stage.mode;
    auto.on = !!opts.auto && st.input === 'demo';
    Stage.reticle.show = true; Stage.reticle.progress = 0; Stage.reticle.letter = '';
    updateModeNote();
    if (st.practice) { st.phase = 'playing'; nextWord(); return; }
    st.phase = 'waitHand'; st.handSince = 0;
    if (st.input === 'demo') countdown();
    else setStatus('Muestra tu mano a la cámara para empezar');
  }

  function countdown() {
    st.phase = 'countdown';
    setStatus('');
    const el = $('countNum'), seq = ['3', '2', '1', '¡Ya!'];
    let i = 0;
    Screens.open('ovCount');
    const tick = () => {
      if (st.phase !== 'countdown') return;
      if (i >= seq.length) { Screens.close('ovCount'); go(); return; }
      el.textContent = seq[i];
      el.className = 'count' + (i === 3 ? ' is-word' : '');
      void el.offsetWidth; el.classList.add('is-tick');
      Sound.count(i === 3);
      i++;
      later(tick, i === 4 ? 560 : 720);
    };
    tick();
  }

  function go() {
    st.phase = 'playing';
    st.timeLeft = st.duration; st.lastSecond = -1;
    updateTime();
    nextWord();
  }

  function end() {
    st.phase = 'ended';
    clearTimers();
    st.timeLeft = 0; updateTime();
    judge.setTarget(null);
    Stage.reticle.show = false;
    hideHint(); setStatus('');
    st.tiles.forEach((x) => x.el.classList.remove('is-current'));
    const el = $('countNum');
    el.textContent = '¡Tiempo!'; el.className = 'count is-long';
    void el.offsetWidth; el.classList.add('is-stay');
    Screens.open('ovCount');
    Sound.end();
    later(() => { Screens.close('ovCount'); finish(); }, 1150);
  }

  function finish() {
    const key = st.level + '-' + st.duration;
    const prev = Store.data.records[key];
    const isRecord = st.score > 0 && (!prev || st.score > prev.score);
    if (isRecord) Store.data.records[key] = { score: st.score, date: new Date().toISOString().slice(0, 10) };
    const hard = [];
    for (const L in st.times) {
      const a = st.times[L], avg = a.reduce((x, y) => x + y, 0) / a.length;
      const acc = Store.data.letters[L] || (Store.data.letters[L] = { n: 0, ms: 0 });
      acc.n += a.length; acc.ms += a.reduce((x, y) => x + y, 0);
      hard.push({ L, avg });
    }
    Store.save();
    Stage.active = false;
    hard.sort((a, b) => b.avg - a.avg);
    lastResult = {
      score: st.score, words: st.words, letters: st.letters, bestStreak: st.bestStreak,
      lpm: Math.round((st.letters / st.duration) * 60), level: st.level, duration: st.duration,
      isRecord, best: isRecord ? st.score : prev ? prev.score : 0,
      hard: hard.filter((h) => h.avg > 1400).slice(0, 3).map((h) => h.L),
    };
    Screens.results(lastResult);
  }

  function cleanup() {
    clearTimers();
    st.phase = 'idle'; st.paused = false; auto.on = false;
    Stage.active = false;
    judge.setTarget(null);
    Stage.reticle.show = false; Stage.reticle.progress = 0; Stage.reticle.letter = ''; Stage.reticle.matching = false;
    hideHint();
    ['ovCount', 'ovPause', 'ovLoad'].forEach((id) => Screens.close(id));
    $('flyLayer').innerHTML = '';
  }

  function pause() {
    if (st.paused || (st.phase !== 'playing' && st.phase !== 'waitHand')) return;
    st.paused = true; st.pausedAt = performance.now();
    $('pauseText').textContent = st.practice ? 'Tómate tu tiempo.' : 'El reloj está detenido.';
    Screens.open('ovPause');
  }
  function resume() {
    if (!st.paused) return;
    st.paused = false;
    if (st.letterT0 < st.pausedAt) st.letterT0 += performance.now() - st.pausedAt;
    Screens.close('ovPause');
  }
  function quit() { cleanup(); Stage.stop(); Screens.show('home'); }

  /* --- Cuadro a cuadro -------------------------------------------------------- */
  Stage.onHand = (hand, t) => {
    st.lastHandT = t;
    if (st.paused || Screens.current !== 'play') return;
    if (st.phase === 'playing' && judge.target) {
      const r = judge.update(t, hand.world, hand.image, hand.aspect);
      Stage.reticle.progress = r.progress; Stage.reticle.matching = r.matching;
      Stage.reticle.letter = r.bestScore >= 0.5 ? r.best : '';
      const tile = currentTile();
      if (tile) tile.el.style.setProperty('--p', r.needsMove ? r.progress.toFixed(3) : (r.progress * r.progress).toFixed(3));
      Debug.push(r, hand, judge.target);
      if (r.accepted) hit(hand, t);
      return;
    }
    const c = classifyHand(hand.world, hand.image, hand.aspect);
    Stage.reticle.progress = 0; Stage.reticle.matching = false;
    Stage.reticle.letter = c.bestScore >= 0.5 ? c.best : '';
    Debug.push({ best: c.best, bestScore: c.bestScore, scores: c.scores, targetScore: 0, progress: 0 }, hand, null);
    if (st.phase === 'waitHand') {
      if (!st.handSince) st.handSince = t;
      if (t - st.handSince > 550) countdown();
    }
  };
  Stage.onNoHand = (t) => {
    st.handSince = 0;
    judge.lost(t);
    Stage.reticle.progress = 0;
    const tile = currentTile();
    if (tile && st.phase === 'playing') tile.el.style.setProperty('--p', 0);
  };
  Stage.onTick = (t, dt) => {
    Screens.tick(t);
    if (Screens.current !== 'play' || st.paused) return;
    if (st.phase === 'playing') {
      if (!st.practice) {
        st.timeLeft -= dt;
        updateTime();
        if (st.timeLeft <= 0) { end(); return; }
      }
      if (!hint.visible && hint.letter && Store.data.settings.hints === 'atorado' && t - st.letterT0 > 2500) {
        hint.visible = true; hint.dirty = true; $('hintCard').classList.remove('is-off');
      }
      if (judge.target) {
        if (st.input === 'camera' && t - st.lastHandT > 1300) setStatus('No veo tu mano. Súbela frente a la cámara.');
        else if (st.repeat && !st.practice) setStatus(REPEAT_TIP);
        else if (!st.practice || !$('status').textContent.startsWith('¡Bien')) setStatus('');
      }
      if (auto.on && judge.target && t >= auto.next) {
        const L = judge.target;
        Demo.press(L, t);
        auto.next = t + (DYNAMIC[L] || st.repeat ? 1500 : 430 + Math.random() * 260);
      }
    }
    drawHint(t);
  };

  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('resize', () => { if (garlandEl && st.word) { const done = st.tiles.map((x) => x.el.classList.contains('is-done')); st.tiles = Garland.build(garlandEl, st.word); st.tiles.forEach((x, i) => { if (done[i]) { x.el.classList.add('is-done'); x.el.style.setProperty('--p', 1); } x.el.classList.toggle('is-current', i === st.idx); }); } hint.dirty = true; });

  return {
    start, skip, pause, resume, quit, jump, cleanup,
    restart() { if (st.opts) start(st.opts); },
    get state() { return st; },
    get lastResult() { return lastResult; },
    get target() { return judge.target; },
    setTolerance(name) { judge.setTolerance(name); },
    key(letter) { if (Stage.mode === 'demo' && !st.paused && (st.phase === 'playing' || st.phase === 'countdown')) { Demo.press(letter, performance.now()); return true; } return false; },
  };
})();
