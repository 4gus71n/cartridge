// Rainbow Train renderer: a night-time pixel railway. Tap a paint pot, then a grey wagon.
// Rules (train kinds, matching) live in logic.js. Look: games/DESIGN.md. No words, no fail state.
(() => {
  const { C, RAMPS } = Pixel;
  const cv = document.getElementById('cv');
  const KEY = 'rainbow-train.n'; // every cartridge shares one origin
  let n = +new URLSearchParams(location.search).get('n') || +localStorage.getItem(KEY) || 0; // ?n= for smoke/poster

  const mute = document.getElementById('mute');
  const syncMute = () => { mute.textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  mute.onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };

  const GREY = [C.ink, C.gray, C.silver, C.white];
  const NOTE = { C5: 523, D5: 587, E5: 659, G5: 784, A5: 880, C6: 1047, E6: 1319, G4: 392 };
  const tune = (notes, gap = 110) => notes.forEach((k, i) => k && setTimeout(() => Juice.sfx('beep', { pitch: NOTE[k] / 1250, volume: 0.45 }), i * gap));
  const toot = () => { Juice.sfx('beep', { pitch: 0.42, volume: 0.6 }); setTimeout(() => Juice.sfx('beep', { pitch: 0.5, volume: 0.6 }), 160); };

  // ---------- layout (pixel units) ----------
  let L = {}, bg = null;
  const px = Pixel.screen(cv, 124, p => {
    L = { w: p.w, h: p.h, ground: Math.round(p.h * 0.5) };
    L.potTop = L.ground + 16; L.potBot = p.h - 6;
    bg = null;
  });
  const g = px.g;
  const CAR = 22, ENGINE = 24;

  // ---------- background: stars, moon, hills, rails (baked per size) ----------
  const stars = Array.from({ length: 30 }, (_, i) => [((i * 53) % 101) / 101, (((i * 29) % 67) / 67) * 0.85]);
  function bake() {
    const c = document.createElement('canvas'); c.width = L.w; c.height = L.h;
    const b = c.getContext('2d'), { w, h, ground } = L;
    b.fillStyle = C.black; b.fillRect(0, 0, w, h);
    b.drawImage(Pixel.sphere(6, [C.tan, C.gold, C.cream, C.white], 2, 3), w - 26, 18);
    for (let x = 0; x < w; x++) { // two rows of hills
      const far = Math.round(ground - 14 - Math.sin(x / 13) * 5 - Math.sin(x / 5.3) * 1.5);
      const near = Math.round(ground - 6 - Math.sin(x / 9 + 2) * 4);
      for (let y = far; y < ground; y++) {
        const v = Pixel.dither(x, y) * 0.6 + (y < near ? 0 : 0.5);
        b.fillStyle = y < near ? (v > 0.4 ? C.forest : '#002800') : (v > 0.75 ? C.green : C.forest);
        b.fillRect(x, y, 1, 1);
      }
    }
    // gravel bed, sleepers and rails
    for (let y = ground; y < ground + 5; y++) for (let x = 0; x < w; x++) {
      b.fillStyle = Pixel.dither(x, y) > 0.5 ? C.gray : C.ink; b.fillRect(x, y, 1, 1);
    }
    b.fillStyle = C.brown; for (let x = 1; x < w; x += 5) b.fillRect(x, ground + 1, 3, 3);
    b.fillStyle = C.silver; b.fillRect(0, ground, w, 1);
    // grassy field for the pots
    for (let y = ground + 5; y < h; y++) for (let x = 0; x < w; x++) {
      b.fillStyle = Pixel.dither(x, y) > 0.82 ? C.green : C.forest; b.fillRect(x, y, 1, 1);
    }
    return c;
  }

  // ---------- sprites ----------
  const balloonCache = {};
  const balloon = color => balloonCache[color] || (balloonCache[color] = Pixel.sphere(6, RAMPS[color], 3));
  function rect(x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); }
  function wheel(x, y, now, moving) {
    rect(x - 2, y - 3, 5, 7, C.ink); rect(x - 3, y - 2, 7, 5, C.ink);
    rect(x - 2, y - 2, 5, 5, C.gray); rect(x - 1, y - 1, 3, 3, C.silver);
    const f = moving ? (now / 80 | 0) % 2 : 0;
    rect(f ? x - 1 : x, f ? y : y - 1, f ? 3 : 1, f ? 1 : 3, C.ink);
  }
  function sticker(cx, cy, label, scale) {
    const tw = Pixel.textWidth(label, scale), th = 7 * scale;
    rect(cx - (tw >> 1) - 2, cy - (th >> 1) - 2, tw + 4, th + 4, C.ink);
    rect(cx - (tw >> 1) - 1, cy - (th >> 1) - 1, tw + 2, th + 2, C.white);
    Pixel.text(g, label, Math.round(cx - (tw >> 1)), Math.round(cy - (th >> 1)), scale, C.ink);
  }

  function drawEngine(x, now, moving) {
    const gy = L.ground, b = Math.round(moving ? Math.abs(Math.sin(now / 90)) : 0);
    rect(x + 2, gy - 6, 21, 2, C.ink);                                   // chassis
    rect(x, gy - 7, 3, 4, C.red); rect(x - 1, gy - 5, 2, 2, C.maroon);   // cowcatcher
    rect(x + 2, gy - 17 - b, 13, 11, C.ink);                              // boiler outline
    rect(x + 3, gy - 16 - b, 11, 9, C.navy); rect(x + 3, gy - 16 - b, 11, 2, C.blue); rect(x + 3, gy - 9 - b, 11, 2, '#000058');
    rect(x + 6, gy - 16 - b, 1, 9, C.gold); rect(x + 10, gy - 16 - b, 1, 9, C.gold); // brass bands
    rect(x + 4, gy - 22 - b, 4, 6, C.ink); rect(x + 5, gy - 22 - b, 2, 5, C.gray); rect(x + 3, gy - 23 - b, 6, 2, C.ink); // chimney
    rect(x + 14, gy - 23, 10, 17, C.ink);                                // cab
    rect(x + 15, gy - 22, 8, 15, C.red); rect(x + 15, gy - 22, 8, 2, C.peach); rect(x + 15, gy - 9, 8, 2, C.maroon);
    rect(x + 13, gy - 25, 12, 3, C.ink); rect(x + 14, gy - 24, 10, 1, C.gold); // roof
    rect(x + 17, gy - 19, 4, 4, C.sky); rect(x + 17, gy - 19, 1, 1, C.white); // window
    // face on the boiler front: eyes + smile
    rect(x + 3, gy - 14 - b, 2, 2, C.white); rect(x + 4, gy - 13 - b, 1, 1, C.ink);
    rect(x + 3, gy - 10 - b, 1, 1, C.pink);
    wheel(x + 6, gy - 3, now, moving); wheel(x + 18, gy - 3, now, moving);
  }

  function drawCar(t, car, i, x, now, moving) {
    const gy = L.ground, ramp = car.color ? RAMPS[car.color] : GREY;
    let sx = 0;
    if (shake[i] && now - shake[i] < 350) sx = Math.round(Math.sin((now - shake[i]) / 25) * 2);
    const bob = hintBob(now, i, 'car');
    x += sx;
    const top = gy - 25 - bob;
    rect(x - 1, gy - 5, 2, 1, C.ink);                    // coupler
    if (t.mode === 'balloon') {                          // balloon on a string
      const by = top - 12 + ((now / 400 + i) | 0) % 2;
      rect(x + 10, by + 6, 1, top - by - 6, C.silver);
      g.drawImage(balloon(car.want), Math.round(x + 4), by - 6);
      rect(x + 10, by + 7, 1, 1, RAMPS[car.want][1]);    // knot
    }
    rect(x, top, 21, 21, C.ink);                         // body outline
    rect(x + 1, top + 1, 19, 19, ramp[2]);
    rect(x + 1, top + 1, 19, 2, ramp[3]); rect(x + 1, top + 17, 19, 3, ramp[1]);
    rect(x + 1, top + 3, 1, 14, ramp[3]); rect(x + 19, top + 3, 1, 14, ramp[1]);
    for (let yy = top + 4; yy < top + 17; yy++) for (let xx = x + 3; xx < x + 18; xx++) // dithered side panel
      if (Pixel.dither(xx, yy) > 0.88) rect(xx, yy, 1, 1, ramp[car.color ? 3 : 1]);
    if (car.label) { // outlined glyph straight on the body, so the new paint stays visible
      const tw = Pixel.textWidth(car.label, 2), lx = Math.round(x + 10.5 - tw / 2), ly = top + 4;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) Pixel.text(g, car.label, lx + dx, ly + dy, 2, C.ink);
      Pixel.text(g, car.label, lx, ly, 2, C.white);
    }
    else { // sleepy face until painted, then wide awake and smiling
      if (car.color) {
        rect(x + 6, top + 7, 2, 3, C.ink); rect(x + 13, top + 7, 2, 3, C.ink);
        rect(x + 6, top + 7, 1, 1, C.white); rect(x + 13, top + 7, 1, 1, C.white);
        rect(x + 8, top + 13, 5, 1, C.ink); rect(x + 7, top + 12, 1, 1, C.ink); rect(x + 13, top + 12, 1, 1, C.ink);
        rect(x + 4, top + 11, 2, 1, C.pink); rect(x + 15, top + 11, 2, 1, C.pink);
      } else {
        rect(x + 5, top + 9, 3, 1, C.ink); rect(x + 13, top + 9, 3, 1, C.ink); rect(x + 9, top + 13, 3, 1, C.ink);
        if ((now / 700 | 0) % 3 === 0) Pixel.text(g, 'z', x + 18, top - 7 - ((now / 233 | 0) % 3), 1, C.silver);
      }
    }
    wheel(x + 5, gy - 3, now, moving); wheel(x + 16, gy - 3, now, moving);
  }

  function drawPot(p, i, now) {
    const { x, y } = potPos(i), sel = selected === i;
    const lift = (sel ? 3 : 0) + hintBob(now, i, 'pot');
    const top = y - 12 - lift, ramp = RAMPS[p.color];
    rect(x - 10, y + 11, 21, 2, '#002800');                               // shadow
    rect(x - 10, top, 21, 23, C.ink);                                     // bucket outline
    rect(x - 9, top + 3, 19, 19, C.silver); rect(x - 9, top + 3, 2, 19, C.white); rect(x + 7, top + 3, 3, 19, C.gray);
    rect(x - 9, top + 1, 19, 3, ramp[2]); rect(x - 7, top + 1, 6, 1, ramp[3]);  // paint surface
    rect(x + 3, top + 4, 3, 5, ramp[2]); rect(x + 4, top + 9, 1, 2, ramp[1]);   // drip
    rect(x - 10, top - 4, 1, 4, C.silver); rect(x + 10, top - 4, 1, 4, C.silver); rect(x - 9, top - 5, 19, 1, C.silver); // handle
    if (p.label) sticker(x, top + 13, p.label, 2);
    else { rect(x - 6, top + 7, 13, 12, C.ink); rect(x - 5, top + 8, 11, 10, ramp[2]); rect(x - 5, top + 8, 11, 2, ramp[3]); }
    if (sel && (now / 200 | 0) % 2 === 0) { // blinking corner brackets
      const X0 = x - 13, Y0 = top - 8, X1 = x + 13, Y1 = top + 25;
      for (const [cx, cy, dx, dy] of [[X0, Y0, 1, 1], [X1, Y0, -1, 1], [X0, Y1, 1, -1], [X1, Y1, -1, -1]]) {
        rect(Math.min(cx, cx + dx * 3), cy, 4, 1, C.white); rect(cx, Math.min(cy, cy + dy * 3), 1, 4, C.white);
      }
    }
  }

  // ---------- state ----------
  let t, offset = 0, phase = 'in', phaseAt = 0, selected = null, armed = null, idleSince = 0, flashPot = 0, stars5 = 0;
  const shake = {};
  const fx = Pixel.particles(), puffs = [];
  const trainW = () => ENGINE + t.cars.length * CAR;
  const x0 = () => Math.round((L.w - trainW()) / 2);
  const carX = i => x0() + offset + ENGINE + i * CAR;
  function potPos(i) {
    const k = t.pots.length, rows = k > 3 ? 2 : 1, cols = Math.ceil(k / rows), row = Math.floor(i / cols), col = i % cols;
    const inRow = row === rows - 1 ? k - cols * (rows - 1) : cols, cw = L.w / cols;
    const rh = (L.potBot - L.potTop) / rows;
    return { x: Math.round((L.w - inRow * cw) / 2 + cw * (col + 0.5)), y: Math.round(L.potTop + rh * (row + 0.5)), cw, rh };
  }
  function hintBob(now, i, kind) {
    if (phase !== 'idle') return 0;
    const h = Logic.hint(t);
    if (!h) return 0;
    const idle = now - idleSince > 5000, flash = now - flashPot < 1500;
    if (kind === 'pot' && i === h.pi && (idle || flash) && selected !== i) return Math.round(Math.abs(Math.sin(now / 150)) * 3);
    if (kind === 'car' && i === h.ci && idle && selected === h.pi) return Math.round(Math.abs(Math.sin(now / 150)) * 2);
    return 0;
  }

  function newTrain(now) {
    t = Logic.makeTrain(n);
    selected = null; armed = null; offset = L.w; phase = 'in'; phaseAt = now; idleSince = now;
    chug(1400);
  }
  function chug(ms) { for (let k = 0; k < ms / 180; k++) setTimeout(() => Juice.sfx('tap', { pitch: k & 1 ? 0.45 : 0.55, volume: 0.35 }), k * 180); }

  // ---------- input ----------
  const toPx = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / px.P, (e.clientY - r.top) / px.P]; };
  cv.addEventListener('pointerdown', e => {
    if (phase !== 'idle') return;
    const [x, y] = toPx(e), now = performance.now();
    idleSince = now;
    // engine: toot
    if (x >= x0() && x < x0() + ENGINE && y > L.ground - 30 && y < L.ground + 4) { toot(); for (let k = 0; k < 3; k++) puffs.push({ x: x0() + 6, y: L.ground - 24, t: -k * 0.15 }); return; }
    // wagons (the balloon above counts too)
    if (y > L.ground - 50 && y < L.ground + 6) {
      const i = Math.floor((x - x0() - ENGINE) / CAR);
      if (i >= 0 && i < t.cars.length) return tapCar(i, now);
    }
    // pots: the whole cell is the target
    for (let i = 0; i < t.pots.length; i++) {
      const p = potPos(i);
      if (Math.abs(x - p.x) <= p.cw / 2 && Math.abs(y - p.y) <= p.rh / 2) return tapPot(i, now);
    }
    fx.burst(x, y, [C.white, C.gold], 5, 25, 0); Juice.sfx('tap', { pitch: 1.6, volume: 0.3 });
  });

  function tapPot(i, now) {
    selected = i;
    Juice.sfx('pop', { pitch: 0.9 + i * 0.08 }); Juice.haptic('light');
    const p = potPos(i), ramp = RAMPS[t.pots[i].color];
    fx.burst(p.x, p.y - 12, [ramp[2], ramp[3]], 6, 30, 60);
    if (armed !== null && !t.cars[armed].color) { const c = armed; armed = null; tapCar(c, now); }
  }

  function tapCar(i, now) {
    const car = t.cars[i];
    if (car.color) { Juice.sfx('pop', { pitch: 1.4 }); shake[i] = now; return; } // already painted: a happy wiggle
    if (selected === null) { armed = i; shake[i] = now; flashPot = now; Juice.sfx('tap', { pitch: 0.8 }); return; }
    const r = Logic.paint(t, selected, i);
    if (r === 'wrong') {
      shake[i] = now; flashPot = now;
      Juice.sfx('error', { volume: 0.35, pitch: 1.4 }); Juice.haptic('light');
      return;
    }
    const ramp = RAMPS[car.color], cx = carX(i) + 10, cy = L.ground - 13;
    fx.burst(cx, cy, [ramp[1], ramp[2], ramp[3], C.white], 22, 70, 80);
    Juice.sfx('pop', { pitch: 1.2 }); setTimeout(() => Juice.sfx('coin', { volume: 0.6 }), 90); Juice.haptic('success');
    if (Logic.complete(t)) celebrate(now);
  }

  function celebrate(now) {
    phase = 'party'; phaseAt = now; stars5++; n++;
    localStorage.setItem(KEY, n);
    Juice.sfx('win'); setTimeout(() => tune(['C5', 'E5', 'G5', null, 'E5', 'G5', 'C6']), 300);
    const confetti = [C.red, C.orange, C.gold, C.lime, C.sky, C.lilac, C.white];
    const big = stars5 >= 5;
    for (let k = 0; k < (big ? 7 : 3); k++) setTimeout(() => fx.burst(L.w * (0.15 + Math.random() * 0.7), L.ground - 40 - Math.random() * 40, confetti, 24, 80, 50), k * 220);
    if (big) Juice.haptic('heavy');
  }

  // ---------- loop ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const k = (now - phaseAt) / 1400;
    if (phase === 'in') { offset = Math.round(L.w * (1 - Juice.ease.outQuad(Math.min(1, k)))); if (k >= 1) { phase = 'idle'; offset = 0; toot(); idleSince = now; } }
    else if (phase === 'party' && now - phaseAt > 1600) { phase = 'out'; phaseAt = now; toot(); chug(1400); if (stars5 >= 5) stars5 = 0; }
    else if (phase === 'out') { offset = -Math.round((L.w + trainW()) * Math.min(1, k) ** 2); if (k >= 1) newTrain(now); }
    const moving = phase === 'in' || phase === 'out';
    if (moving && Math.random() < dt * 8) puffs.push({ x: x0() + offset + 6, y: L.ground - 24, t: 0 });
    for (const p of puffs) p.t += dt;
    while (puffs.length && puffs[0].t > 1.2) puffs.shift();
    fx.step(dt);

    if (!bg) bg = bake();
    g.drawImage(bg, 0, 0);
    for (const [sx, sy] of stars) if (sy * L.h < L.ground - 22) { g.fillStyle = ((now / 500 + sx * 40) | 0) % 9 ? C.gray : C.white; g.fillRect(Math.round(sx * L.w), Math.round(sy * L.h), 1, 1); }
    for (const p of puffs) if (p.t > 0) { // smoke
      const r = 1 + Math.round(p.t * 3), c = p.t < 0.5 ? C.white : C.silver;
      rect(p.x + p.t * 10 - r, p.y - p.t * 18 - r, r * 2, r * 2, c);
    }
    drawEngine(x0() + offset, now, moving);
    t.cars.forEach((car, i) => drawCar(t, car, i, carX(i), now, moving));
    if (phase !== 'out' && phase !== 'in') t.pots.forEach((p, i) => drawPot(p, i, now));
    for (let i = 0; i < 5; i++) Pixel.text(g, Pixel.ICON.star, 4 + i * 9, 5, 1, i < stars5 ? C.gold : '#383838');
    fx.draw(g);
    requestAnimationFrame(frame);
  }

  // Hook for tools/bot.py: state + client coordinates of every wagon and pot.
  window.__rt = () => {
    const r = cv.getBoundingClientRect(), P = px.P, c = (x, y) => [r.left + x * P, r.top + y * P];
    return { n, mode: t.mode, phase, selected, hint: Logic.hint(t), done: t.cars.map(c2 => !!c2.color),
      cars: t.cars.map((_, i) => c(carX(i) + 10, L.ground - 12)), pots: t.pots.map((_, i) => c(potPos(i).x, potPos(i).y)) };
  };

  newTrain(performance.now());
  requestAnimationFrame(frame);
})();
