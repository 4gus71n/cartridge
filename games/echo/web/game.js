// Echo renderer + flow: pixel canvas (games/DESIGN.md). Rules in logic.js.
(() => {
  const T = {
    en: { title: 'Echo', howto: 'Watch the pads light up, then repeat the pattern. One more step every round.',
      best: 'Best', over: 'Game over', again: 'Again', modes: 'Modes', newBest: 'New best!', score: 'Score',
      watch: 'Watch', turn: 'Your turn', backwards: 'Backwards', shuffle: 'Shuffle!', itWas: 'It was:', streak: 'Streak',
      colors: ['Red', 'Yellow', 'Green', 'Blue'],
      mode: { classic: ['Classic', 'Repeat the pattern'], reverse: ['Reverse', 'Play it backwards'],
        chaos: ['Chaos', 'Pads swap places'], daily: ['Daily', 'Same for everyone'] } },
    es: { title: 'Eco', howto: 'Mira cómo se encienden los botones y repite el patrón. Un paso más cada ronda.',
      best: 'Récord', over: 'Fin', again: 'Otra vez', modes: 'Modos', newBest: '¡Nuevo récord!', score: 'Puntos',
      watch: 'Mira', turn: 'Tu turno', backwards: 'Al revés', shuffle: '¡Mezcla!', itWas: 'Era el:', streak: 'Racha',
      colors: ['Rojo', 'Amarillo', 'Verde', 'Azul'],
      mode: { classic: ['Clásico', 'Repite el patrón'], reverse: ['Reverso', 'Repítelo al revés'],
        chaos: ['Caos', 'Cambian de lugar'], daily: ['Diario', 'Igual para todos'] } },
  };
  const t = T[(navigator.language || 'en').slice(0, 2)] || T.en;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });
  document.title = t.title;

  const { C, RAMPS } = Pixel;
  const $ = id => document.getElementById(id);
  const cv = $('c'), fx = Pixel.particles();
  const RAMP = [RAMPS.red, RAMPS.gold, RAMPS.green, RAMPS.blue];
  const HZ = [392, 523.25, 659.25, 783.99];                         // G4 C5 E5 G5: a C-major chord, always consonant
  const BUZZ = [[14], [8, 40, 8], [26], [6, 24, 6, 24, 6]];       // one haptic pattern per pad
  // Shape per pad on an 11×11 grid (x, y in -1..1), so colour isn't the only cue.
  const SHAPE = [
    (x, y) => y <= 0.9 && Math.abs(x) <= (y + 0.95) * 0.55,         // triangle
    (x, y) => x * x + y * y <= 0.95,                                // circle
    (x, y) => Math.abs(x) <= 0.78 && Math.abs(y) <= 0.78,           // square
    (x, y) => (Math.abs(x) <= 0.28 && Math.abs(y) <= 0.95) || (Math.abs(y) <= 0.28 && Math.abs(x) <= 0.95), // plus
  ];

  // ---- persistence (localStorage is mirrored to the app bridge by the host)
  const BEST_KEY = 'echo.bests', MODE_KEY = 'echo.mode';
  let bests = {};
  try { bests = JSON.parse(localStorage.getItem(BEST_KEY)) || {}; } catch (_) { bests = {}; }
  let mode = Logic.MODES.includes(localStorage.getItem(MODE_KEY)) ? localStorage.getItem(MODE_KEY) : 'classic';

  // ---- tones: own tiny synth (Juice.sfx has no per-pad notes); respects Juice.muted
  let ac = null;
  function tone(pad, ms) {
    if (Juice.muted) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = ac || new AC();
    if (ac.state === 'suspended') ac.resume();
    const t0 = ac.currentTime + 0.005, d = Math.max(0.12, ms / 1000);
    for (const [type, mult, vol] of [['triangle', 1, 0.3], ['square', 2, 0.04]]) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.value = HZ[pad] * mult;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
      g.gain.setValueAtTime(vol, t0 + d * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.12);
      o.connect(g); g.connect(ac.destination);
      o.start(t0); o.stop(t0 + d + 0.15);
    }
  }
  function buzz(pad) {
    if (Juice.muted || !navigator.vibrate) return;
    try { navigator.vibrate(BUZZ[pad]); } catch (_) { /* before first gesture */ }
  }

  // ---- state
  let run = 0, seq = [], round = 1, idx = 0, score = 0, phase = 'menu', today = Logic.dateKey();
  let layout = Logic.IDENTITY, swap = null, chaosRand = Math.random;
  const lit = [0, 0, 0, 0], pressed = [0, 0, 0, 0], shakeUntil = [0, 0, 0, 0];
  let reveal = -1, banner = null, slots = [], S = 40, promptY = 0, progY = 0;
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  function hud() {
    $('modeName').textContent = t.mode[mode][0];
    $('score').textContent = score;
    $('best').textContent = Logic.bestFor(bests, mode, today);
  }

  function light(pad, ms, big) {
    const now = performance.now();
    lit[pad] = now + ms;
    tone(pad, ms); buzz(pad);
    const r = padRect(pad, now), cx = r.x + S / 2, cy = r.y + S / 2;
    fx.burst(cx, cy, [RAMP[pad][3], RAMP[pad][2], C.white], big ? 18 : 8, big ? 70 : 40, 30);
  }

  async function start(m) {
    mode = m; localStorage.setItem(MODE_KEY, m);
    today = Logic.dateKey();
    const seed = m === 'daily' ? Logic.dailySeed(today) : (Math.random() * 2 ** 32) >>> 0;
    seq = Logic.sequence(seed, 999);
    chaosRand = Logic.rng(seed ^ 0x9e3779b9);
    layout = Logic.IDENTITY; swap = null; reveal = -1; banner = null;
    round = 1; score = 0;
    $('menu').hidden = true; $('over').hidden = true;
    hud();
    Juice.sfx('whoosh');
    const token = ++run;
    await sleep(350);
    playRound(token);
  }

  async function playRound(token) {
    phase = 'watch';
    if (Logic.swapsBefore(mode, round)) {
      phase = 'shuffle';
      const to = Logic.shuffleLayout(layout, chaosRand);
      swap = { from: layout, to, t0: performance.now(), ms: 650 };
      Juice.sfx('whoosh'); Juice.haptic('medium');
      await sleep(700);
      if (token !== run) return;
      layout = to; swap = null;
      phase = 'watch';
    }
    await sleep(420);
    const { on, gap } = Logic.timing(round);
    for (let i = 0; i < round; i++) {
      if (token !== run) return;
      light(seq[i], on, false);
      await sleep(on + gap);
    }
    if (token !== run) return;
    idx = 0; phase = 'input';
  }

  async function tap(slot) {
    const pad = Logic.padAt(layout, slot), now = performance.now();
    pressed[pad] = now + 140;
    light(pad, 220, true);
    const res = Logic.check(seq, round, mode, idx, pad);
    if (res === 'wrong') return fail(pad);
    idx++;
    if (res === 'ok') return;
    const token = run;
    phase = 'cleared';
    score = round; round++;
    hud(); Juice.punch($('score'));
    if (Logic.isMilestone(score)) {
      banner = { n: score, until: now + 1300 };
      Juice.sfx('win'); Juice.haptic('success'); Juice.shake(cv, 6);
      for (let p = 0; p < 4; p++) { const q = padRect(p, now); fx.burst(q.x + S / 2, q.y + S / 2, RAMP[p].slice(1), 22, 90, 40); }
      await sleep(1500);
    } else {
      Juice.sfx('coin', { pitch: 1 + Math.min(score, 20) * 0.02 });
      await sleep(650);
    }
    if (token === run) playRound(token);
  }

  async function fail(wrongPad) {
    const token = ++run, now = performance.now();
    phase = 'reveal';
    reveal = Logic.expected(seq, round, mode, idx);
    shakeUntil[wrongPad] = now + 400;
    Juice.sfx('error'); Juice.haptic('error'); Juice.shake(document.body, 10);
    const { bests: b, isNew } = Logic.recordBest(bests, mode, score, today);
    bests = b; localStorage.setItem(BEST_KEY, JSON.stringify(bests));
    // Blink the pad it should have been, with its tone, so the miss is obvious with or without sound.
    for (let k = 0; k < 3; k++) {
      await sleep(330);
      if (token !== run) return;
      lit[reveal] = performance.now() + 260; tone(reveal, 220);
    }
    await sleep(700);
    if (token !== run) return;
    hud();
    $('overText').textContent = `${t.score} ${score} · ${t.best} ${Logic.bestFor(bests, mode, today)}`;
    $('newBest').hidden = !(isNew && score > 0);
    $('over').hidden = false;
    phase = 'over';
    Juice.sfx(isNew && score > 0 ? 'win' : 'lose');
  }

  function menu() {
    run++; phase = 'menu'; reveal = -1; banner = null;
    today = Logic.dateKey();
    const box = $('modes');
    box.textContent = '';
    for (const m of Logic.MODES) {
      const b = document.createElement('button');
      b.className = 'btn mode';
      b.innerHTML = '<span class="row"><span></span><span></span></span><small></small>';
      b.querySelector('.row span').textContent = t.mode[m][0];
      b.querySelector('.row span:last-child').textContent = Pixel.ICON.star + ' ' + Logic.bestFor(bests, m, today);
      b.querySelector('small').textContent = t.mode[m][1];
      b.onclick = () => { Juice.sfx('tap'); start(m); };
      box.appendChild(b);
    }
    $('over').hidden = true; $('menu').hidden = false;
    hud();
  }

  // ---- layout: 2×2 slots under a prompt line, sized to the canvas (≥ 120 CSS px per pad on phones)
  const px = Pixel.screen(cv, 104, p => {
    const G = 6, PT = 28, PB = 18; // prompt band above, progress band below; the whole group is centred
    S = Math.max(16, Math.min(Math.floor((p.w - 12 - G) / 2), Math.floor((p.h - PT - PB - G - 3 - 8) / 2)));
    const gy = Math.floor((p.h - (PT + 2 * S + G + 3 + PB)) / 2);
    const x0 = Math.floor((p.w - 2 * S - G) / 2), y0 = gy + PT;
    promptY = gy; progY = y0 + 2 * S + G + 3 + 8;
    slots = [0, 1, 2, 3].map(s => ({ x: x0 + (s % 2) * (S + G), y: y0 + (s >> 1) * (S + G) }));
  });

  function padRect(pad, now) {
    if (swap) {
      const a = slots[swap.from.indexOf(pad)], b = slots[swap.to.indexOf(pad)];
      const k = Juice.ease.inOutQuad(Math.min(1, (now - swap.t0) / swap.ms));
      const lift = Math.round(Math.sin(k * Math.PI) * 6);
      return { x: Math.round(a.x + (b.x - a.x) * k), y: Math.round(a.y + (b.y - a.y) * k) - lift };
    }
    return slots[layout.indexOf(pad)];
  }

  function drawPad(g, pad, now) {
    const r = padRect(pad, now), on = lit[pad] > now;
    const ramp = reveal >= 0 && pad !== reveal ? [C.black, RAMP[pad][0], RAMP[pad][0], RAMP[pad][1]] : RAMP[pad]; // dim the rest on a miss
    const down = on || pressed[pad] > now ? 2 : 0;
    const dx = shakeUntil[pad] > now ? Math.round(Math.sin(now / 18) * 2) : 0;
    const x = r.x + down + dx, y = r.y + down;
    g.fillStyle = ramp[0]; g.fillRect(r.x + 3 + dx, r.y + 3, S, S);       // hard shadow
    if (on) { g.fillStyle = C.white; g.fillRect(x - 1, y - 1, S + 2, S + 2); } // flash frame
    g.fillStyle = on ? ramp[2] : ramp[1]; g.fillRect(x, y, S, S);
    g.fillStyle = on ? ramp[3] : ramp[2]; g.fillRect(x, y, S, 2); g.fillRect(x, y, 2, S); // light edge top-left
    g.fillStyle = on ? ramp[1] : ramp[0]; g.fillRect(x, y + S - 2, S, 2); g.fillRect(x + S - 2, y, 2, S); // dark edge
    if (on) { // dithered glow on the face
      g.fillStyle = ramp[3];
      for (let j = 3; j < S - 3; j += 2) for (let i = 3 + (j & 2) / 2; i < S - 3; i += 4) if (Pixel.dither(i, j) > 0.2) g.fillRect(x + i, y + j, 1, 1);
    }
    const k = Math.max(1, Math.round(S / 21)), N = 11, ix = x + ((S - N * k) >> 1), iy = y + ((S - N * k) >> 1);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      if (!SHAPE[pad]((i - 5) / 5, (j - 5) / 5)) continue;
      g.fillStyle = on ? ramp[1] : ramp[0]; g.fillRect(ix + i * k + 1, iy + j * k + 1, k, k); // icon drop shadow
    }
    g.fillStyle = on ? C.white : ramp[3];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (SHAPE[pad]((i - 5) / 5, (j - 5) / 5)) g.fillRect(ix + i * k, iy + j * k, k, k);
    if (pad === reveal && (now / 120 | 0) % 2) { // marching frame around the right answer
      g.fillStyle = C.white;
      g.fillRect(r.x - 3, r.y - 3, S + 6, 1); g.fillRect(r.x - 3, r.y + S + 2, S + 6, 1);
      g.fillRect(r.x - 3, r.y - 3, 1, S + 6); g.fillRect(r.x + S + 2, r.y - 3, 1, S + 6);
    }
  }

  const centred = (g, s, y, size, col) => Pixel.text(g, s, Math.round((px.w - Pixel.textWidth(s, size)) / 2), y, size, col);

  function drawPrompt(g, now) {
    if (phase === 'reveal' || phase === 'over') {
      if (reveal < 0) return;
      centred(g, t.itWas, promptY, 1, C.white);
      centred(g, t.colors[reveal], promptY + 11, 1, RAMP[reveal][2]);
    } else if (phase === 'shuffle') {
      if ((now / 150 | 0) % 2) centred(g, t.shuffle, promptY + 6, 1, C.gold);
    } else if (phase === 'watch') {
      centred(g, t.watch, promptY + 6, 1, C.silver);
    } else if (phase === 'input') {
      centred(g, t.turn, promptY + ((now / 300 | 0) % 2), 1, '#00e8d8');
      if (mode === 'reverse') centred(g, Pixel.ICON.left + ' ' + t.backwards, promptY + 11, 1, C.gold);
    }
    if (phase === 'input' || phase === 'reveal') centred(g, `${idx} / ${round}`, progY, 1, C.gray);
  }

  function drawBanner(g, now) {
    if (!banner || banner.until < now) return;
    const n = String(banner.n), w = Math.max(Pixel.textWidth(t.streak, 1), Pixel.textWidth(n, 3)) + 12;
    const x = Math.round((px.w - w) / 2), y = Math.round(px.h / 2 - 20);
    g.fillStyle = '#00e8d8'; g.fillRect(x + 3, y + 3, w, 38);
    g.fillStyle = C.black; g.fillRect(x, y, w, 38);
    g.fillStyle = C.white; g.fillRect(x, y, w, 1); g.fillRect(x, y + 37, w, 1); g.fillRect(x, y, 1, 38); g.fillRect(x + w - 1, y, 1, 38);
    centred(g, t.streak, y + 5, 1, C.silver);
    centred(g, n, y + 15 + ((now / 160 | 0) % 2), 3, C.gold);
  }

  let last = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    const g = px.g;
    g.fillStyle = C.black; g.fillRect(0, 0, px.w, px.h);
    for (let p = 0; p < 4; p++) drawPad(g, p, now);
    fx.step(dt); fx.draw(g);
    drawPrompt(g, now);
    drawBanner(g, now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  cv.addEventListener('pointerdown', e => {
    if (phase !== 'input') return;
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / px.P, y = (e.clientY - r.top) / px.P;
    const slot = slots.findIndex(s => x >= s.x - 2 && x < s.x + S + 4 && y >= s.y - 2 && y < s.y + S + 4);
    if (slot >= 0) tap(slot);
  });

  const syncMute = () => { $('mute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };
  $('home').onclick = () => {
    if (phase !== 'menu' && phase !== 'over' && score > 0) {
      bests = Logic.recordBest(bests, mode, score, today).bests; localStorage.setItem(BEST_KEY, JSON.stringify(bests));
    }
    Juice.sfx('tap'); menu();
  };
  $('again').onclick = () => { Juice.sfx('tap'); start(mode); };
  $('toMenu').onclick = () => { Juice.sfx('tap'); menu(); };

  // Test hook for tools/bot.py: where the next correct tap is, in viewport px.
  window.__echo = () => {
    const r = cv.getBoundingClientRect(), pad = phase === 'input' ? Logic.expected(seq, round, mode, idx) : -1;
    const s = pad >= 0 ? slots[layout.indexOf(pad)] : null;
    return { phase, round, score, mode, lit: lit.some(v => v > performance.now()), next: s && [r.left + (s.x + S / 2) * px.P, r.top + (s.y + S / 2) * px.P] };
  };
  menu();
})();
