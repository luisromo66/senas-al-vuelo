/* ============================================================================
   SONIDO: sintetizado con Web Audio (sin archivos). Todo aviso sonoro tiene
   también su aviso visual; el juego se puede usar completo en silencio.
   ========================================================================== */
const Sound = (() => {
  let ctx = null, master = null, enabled = true;
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];         // pentatónica mayor
  const freq = (semi) => 392 * Math.pow(2, semi / 12);            // desde sol
  function ensure() {
    if (!enabled) return false;
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    } catch (e) { return false; }
  }
  function tone(f, t0, dur, type, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.03);
  }
  const play = (fn) => { if (ensure()) { try { fn(ctx.currentTime); } catch (e) { /* sin audio */ } } };
  return {
    set enabled(v) { enabled = !!v; },
    get enabled() { return enabled; },
    unlock() { ensure(); },
    letter(step) { play((t) => { const f = freq(SCALE[Math.min(SCALE.length - 1, step)]); tone(f, t, 0.16, 'triangle', 0.32); tone(f * 2, t, 0.09, 'sine', 0.1); }); },
    word() { play((t) => [7, 12, 16, 19].forEach((s, i) => tone(freq(s), t + i * 0.07, 0.26, 'triangle', 0.3))); },
    skip() { play((t) => { tone(196, t, 0.16, 'sine', 0.28); tone(147, t + 0.09, 0.2, 'sine', 0.24); }); },
    count(last) { play((t) => tone(last ? 784 : 392, t, last ? 0.4 : 0.16, 'square', 0.12)); },
    tick(urgent) { play((t) => tone(urgent ? 1175 : 880, t, 0.05, 'square', 0.07)); },
    end() { play((t) => [12, 7, 4, 0].forEach((s, i) => tone(freq(s), t + i * 0.1, 0.3, 'triangle', 0.28))); },
    record() { play((t) => [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => tone(freq(s), t + i * 0.085, 0.34, 'triangle', 0.3))); },
  };
})();
