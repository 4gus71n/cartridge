/* Cartridge juice kit: game feel for plain HTML/JS cartridges. No deps, works offline.
 * Copied into each game's export by its tools/build.sh, never edit the copy.
 *
 *   Juice.sfx('pop')                 procedural sound: tap pop coin hit error whoosh win lose key beep meow modem
 *   Juice.haptic('light')            light | medium | heavy | success | error (Android only)
 *   Juice.burst(x, y, {color})       particle burst in viewport px (overlay canvas)
 *   Juice.floatText(x, y, '+10')     rising, fading label
 *   Juice.shake(el, 8)               screen shake (px)
 *   Juice.punch(el)                  quick scale bounce
 *   await Juice.tween(ms, t => ..., Juice.ease.outBack)   for canvas games
 *   Juice.muted / Juice.setMuted(b)  persisted in localStorage (mirrored to the app bridge)
 *
 * Audio unlocks on the first pointerdown (WebView autoplay rules).
 */
(function (root) {
  'use strict';
  const hasDOM = typeof document !== 'undefined';
  const store = typeof localStorage !== 'undefined' ? localStorage : null;
  const MUTE_KEY = 'juice.muted';

  const ease = {
    linear: t => t,
    outQuad: t => 1 - (1 - t) * (1 - t),
    outCubic: t => 1 - Math.pow(1 - t, 3),
    inOutQuad: t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
    outBack: t => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2),
    outElastic: t => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI / 3)) + 1),
  };

  // ---- sound: tiny synth. Each preset is a list of notes [wave, startHz, endHz, startS, durS, vol].
  // 'noise' as wave = white noise burst (freqs ignored).
  const SFX = {
    tap: [['triangle', 660, 520, 0, 0.05, 0.25]],
    pop: [['sine', 420, 900, 0, 0.09, 0.35]],
    coin: [['square', 988, 988, 0, 0.06, 0.12], ['square', 1319, 1319, 0.06, 0.14, 0.12]],
    hit: [['noise', 0, 0, 0, 0.12, 0.35], ['sine', 180, 60, 0, 0.15, 0.4]],
    error: [['sawtooth', 220, 140, 0, 0.18, 0.15]],
    whoosh: [['noise', 0, 0, 0, 0.25, 0.12]],
    win: [523, 659, 784, 1047].map((f, i) => ['triangle', f, f, i * 0.09, 0.22, 0.25]),
    lose: [392, 330, 262].map((f, i) => ['triangle', f, f * 0.97, i * 0.14, 0.26, 0.25]),
    key: [['square', 1800, 1500, 0, 0.018, 0.05], ['noise', 0, 0, 0, 0.012, 0.05]],
    beep: [['square', 1250, 1250, 0, 0.09, 0.12]],
    meow: [['triangle', 520, 880, 0, 0.14, 0.3], ['triangle', 880, 440, 0.12, 0.3, 0.3], ['sine', 1040, 700, 0.04, 0.3, 0.08]],
    modem: [['sine', 1200, 1200, 0, 0.22, 0.12], ['sine', 2100, 2100, 0.22, 0.14, 0.1], ['noise', 0, 0, 0.36, 0.3, 0.06],
      ['square', 980, 1650, 0.66, 0.18, 0.06], ['sine', 1650, 1650, 0.84, 0.2, 0.08]],
  };

  let ctx = null;
  let noiseBuf = null;
  let muted = store ? store.getItem(MUTE_KEY) === '1' : false;

  function audio() {
    if (ctx) return ctx;
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    ctx = new AC();
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function sfx(name, { volume = 1, pitch = 1 } = {}) {
    const notes = SFX[name];
    if (!notes) throw new Error('unknown sfx: ' + name);
    if (muted) return;
    const ac = audio();
    if (!ac) return;
    if (ac.state === 'suspended') ac.resume();
    const t0 = ac.currentTime + 0.005;
    for (const [wave, f0, f1, at, dur, vol] of notes) {
      const g = ac.createGain();
      const start = t0 + at;
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(vol * volume, start + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      g.connect(ac.destination);
      let src;
      if (wave === 'noise') {
        src = ac.createBufferSource();
        src.buffer = noiseBuf;
      } else {
        src = ac.createOscillator();
        src.type = wave;
        src.frequency.setValueAtTime(f0 * pitch, start);
        src.frequency.exponentialRampToValueAtTime(Math.max(1, f1 * pitch), start + dur);
      }
      src.connect(g);
      src.start(start);
      src.stop(start + dur + 0.02);
    }
  }

  function setMuted(b) {
    muted = !!b;
    if (store) store.setItem(MUTE_KEY, muted ? '1' : '0');
  }

  // ---- haptics: Vibration API (Android WebView). iOS WKWebView has none, so it's a no-op there.
  const HAPTIC = { light: 10, medium: 20, heavy: 40, success: [15, 60, 25], error: [40, 50, 40] };
  function haptic(kind = 'light') {
    if (muted || typeof navigator === 'undefined' || !navigator.vibrate) return;
    try { navigator.vibrate(HAPTIC[kind] || HAPTIC.light); } catch (_) { /* blocked before first gesture */ }
  }

  // ---- tween: rAF driven, resolves when done.
  function tween(ms, onUpdate, easing = ease.outCubic) {
    return new Promise(resolve => {
      const start = performance.now();
      function step(now) {
        const t = Math.min(1, (now - start) / ms);
        onUpdate(easing(t), t);
        if (t < 1) requestAnimationFrame(step); else resolve();
      }
      requestAnimationFrame(step);
    });
  }

  // ---- particles on one fixed overlay canvas; the loop only runs while particles live.
  let fx = null, fxCtx = null, parts = [], running = false;
  function overlay() {
    if (fx) return;
    fx = document.createElement('canvas');
    // Inline reset so a game's own `canvas {}` CSS can't paint over the page.
    fx.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999;background:none;border:0;border-radius:0;margin:0;padding:0;transform:none';
    document.body.appendChild(fx);
    fxCtx = fx.getContext('2d');
  }
  function loop(now) {
    const dpr = window.devicePixelRatio || 1;
    const w = innerWidth * dpr, h = innerHeight * dpr;
    if (fx.width !== w || fx.height !== h) { fx.width = w; fx.height = h; }
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fxCtx.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter(p => now - p.born < p.life);
    for (const p of parts) {
      const dt = 1 / 60;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      const k = 1 - (now - p.born) / p.life;
      fxCtx.globalAlpha = k;
      fxCtx.fillStyle = p.color;
      fxCtx.beginPath();
      fxCtx.arc(p.x, p.y, p.size * (0.4 + 0.6 * k), 0, Math.PI * 2);
      fxCtx.fill();
    }
    fxCtx.globalAlpha = 1;
    if (parts.length) requestAnimationFrame(loop); else running = false;
  }
  function burst(x, y, { color = '#ffd166', count = 18, speed = 320, size = 5, life = 600, gravity = 600 } = {}) {
    if (!hasDOM) return;
    overlay();
    const now = performance.now();
    const colors = Array.isArray(color) ? color : [color];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.6);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3, gravity,
        size: size * (0.6 + Math.random() * 0.8), life: life * (0.7 + Math.random() * 0.6),
        born: now, color: colors[i % colors.length] });
    }
    if (!running) { running = true; requestAnimationFrame(loop); }
  }

  // ---- DOM effects via the Web Animations API.
  function floatText(x, y, text, { color = '#fff', size = 32 } = {}) {
    if (!hasDOM) return;
    const el = document.createElement('div');
    el.textContent = text;
    el.style.cssText = `position:fixed;left:${x}px;top:${y}px;transform:translate(-50%,-50%);pointer-events:none;z-index:10000;
      font:800 ${size}px system-ui,sans-serif;color:${color};text-shadow:0 2px 8px rgba(0,0,0,.5)`;
    document.body.appendChild(el);
    el.animate([{ transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 },
      { transform: 'translate(-50%,-90%) scale(1.15)', opacity: 1, offset: 0.25 },
      { transform: 'translate(-50%,-250%) scale(1)', opacity: 0 }],
    { duration: 800, easing: 'ease-out' }).onfinish = () => el.remove();
  }
  function shake(el = hasDOM && document.body, amount = 8, ms = 300) {
    if (!el || !el.animate) return;
    const f = [];
    for (let i = 0; i < 6; i++) {
      const k = amount * (1 - i / 6);
      f.push({ transform: `translate(${(Math.random() * 2 - 1) * k}px,${(Math.random() * 2 - 1) * k}px)` });
    }
    f.push({ transform: 'translate(0,0)' });
    el.animate(f, { duration: ms });
  }
  function punch(el, scale = 1.2, ms = 220) {
    if (!el || !el.animate) return;
    el.animate([{ transform: 'scale(1)' }, { transform: `scale(${scale})` }, { transform: 'scale(1)' }],
      { duration: ms, easing: 'cubic-bezier(.3,1.6,.5,1)' });
  }

  if (hasDOM) addEventListener('pointerdown', () => { const ac = audio(); if (ac && ac.state === 'suspended') ac.resume(); }, { once: true, capture: true });

  const Juice = { sfx, haptic, tween, burst, floatText, shake, punch, ease, setMuted, SFX: Object.keys(SFX),
    get muted() { return muted; } };
  root.Juice = Juice;
  if (typeof module !== 'undefined') module.exports = Juice;
})(typeof window !== 'undefined' ? window : globalThis);
