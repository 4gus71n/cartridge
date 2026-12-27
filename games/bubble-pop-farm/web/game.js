// Canvas, art, synth voices and feel. Rules live in logic.js, animal art in sprites.js.
(() => {
  const C = Pixel.C;
  const cv = document.getElementById('c');
  let world = null, bg = null;
  const px = Pixel.screen(cv, 100, p => {
    if (world) Logic.resize(world, p.w, p.h); else world = Logic.createWorld(p.w, p.h);
    bg = background(p.w, p.h);
  });
  window.bpfWorld = world; // read by tools/capture.py to stage the poster
  const parts = Pixel.particles();
  // No mute button (a toddler would find it); the device volume is the control. Undo a mute left by another game.
  if (Juice.muted) Juice.setMuted(false);

  // ---- art -------------------------------------------------------------------------------------------
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  // Sprite + 1 px dark outline, prerendered, plus a mirrored copy for walking left.
  function outlined(rows, colors) {
    const h = rows.length, w = rows[0].length, c = canvas(w + 2, h + 2), g = c.getContext('2d');
    const on = (x, y) => y >= 0 && y < h && x >= 0 && x < w && rows[y][x] !== '.';
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
      if (on(x, y)) g.fillStyle = colors[rows[y][x]];
      else if (on(x + 1, y) || on(x - 1, y) || on(x, y + 1) || on(x, y - 1)) g.fillStyle = C.ink;
      else continue;
      g.fillRect(x + 1, y + 1, 1, 1);
    }
    const m = canvas(c.width, c.height), mg = m.getContext('2d');
    mg.translate(c.width, 0); mg.scale(-1, 1); mg.drawImage(c, 0, 0);
    return { r: c, l: m };
  }
  const ART = {};
  for (const n of Sprites.NAMES) ART[n] = Sprites.frames(Sprites.ANIMALS[n]).map(f => outlined(f, Sprites.ANIMALS[n].colors));
  const HEART = outlined(['.rr.rr.', 'rwrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'], { r: C.red, w: C.white }).r;
  const SPARK = outlined(['.y.', 'yyy', '.y.'], { y: C.gold }).r;

  // Bubble colours: [rim, tint] from the palette. The tint is dithered at ~30% so the animal shows through.
  const BUBBLES = [[C.pink, C.rose], [C.sky, C.ice], [C.lime, C.mint], [C.gold, C.cream], [C.lilac, '#d8b8f8'], [C.peach, C.cream]];
  const bubbleArt = {};
  function bubble(r, ci) {
    const key = r + ':' + ci;
    if (bubbleArt[key]) return bubbleArt[key];
    const n = 2 * r + 1, back = canvas(n, n), front = canvas(n, n), bg2 = back.getContext('2d'), fg = front.getContext('2d');
    const [rim, tint] = BUBBLES[ci];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const d = Math.hypot(x - r, y - r);
      if (d > r + 0.3) continue;
      if (d > r - 1.2) { fg.fillStyle = rim; fg.fillRect(x, y, 1, 1); } // rim
      else if (d > r - 2.2 && x + y > 2 * r) { fg.fillStyle = tint; fg.fillRect(x, y, 1, 1); } // lit inner edge, bottom-right
      else if (Pixel.dither(x, y) < -0.25) { bg2.fillStyle = tint; bg2.fillRect(x, y, 1, 1); }
    }
    fg.fillStyle = C.white; // glossy highlight, top-left
    for (let a = 3.5; a < 4.6; a += 0.06) fg.fillRect(Math.round(r + Math.cos(a) * (r - 4)), Math.round(r + Math.sin(a) * (r - 4)), 2, 2);
    fg.fillRect(Math.round(r * 0.55), Math.round(r * 0.75), 2, 2);
    return (bubbleArt[key] = { back, front });
  }

  // Sky, sun, hills, barn, fence and grass, rendered once per screen size.
  function background(w, h) {
    const c = canvas(w, h), g = c.getContext('2d'), gt = world.groundTop;
    for (let y = 0; y < gt; y++) for (let x = 0; x < w; x++) { // sky: blue on top, pale near the hills
      g.fillStyle = y / gt + Pixel.dither(x, y) * 0.35 < 0.55 ? C.sky : C.ice; g.fillRect(x, y, 1, 1);
    }
    // sun with a smile
    const sx = Math.round(w * 0.2), sy = Math.round(h * 0.09), sr = 9;
    g.fillStyle = C.gold;
    for (let a = 0; a < 6.28; a += 0.785) g.fillRect(Math.round(sx + Math.cos(a) * (sr + 4)) - 1, Math.round(sy + Math.sin(a) * (sr + 4)) - 1, 3, 3);
    g.drawImage(Pixel.sphere(sr, Pixel.RAMPS.gold, 0), sx - sr, sy - sr);
    g.fillStyle = C.brown;
    g.fillRect(sx - 4, sy - 2, 2, 2); g.fillRect(sx + 3, sy - 2, 2, 2);
    g.fillRect(sx - 4, sy + 3, 1, 1); g.fillRect(sx + 4, sy + 3, 1, 1); g.fillRect(sx - 3, sy + 4, 7, 1);
    // two rolling hills
    const hill = (cx, top, rw, col) => {
      for (let x = 0; x < w; x++) {
        const k = (x - cx) / rw; if (Math.abs(k) > 1) continue;
        const y0 = Math.round(gt - (gt - top) * Math.sqrt(1 - k * k));
        g.fillStyle = col; g.fillRect(x, y0, 1, gt - y0 + 1);
      }
    };
    hill(w * 0.15, gt - h * 0.12, w * 0.55, C.green);
    hill(w * 0.85, gt - h * 0.09, w * 0.5, C.lime);
    // barn on the right hill
    const bw = 26, bx = Math.round(w * 0.88 - bw / 2), by = gt - 18;
    g.fillStyle = C.ink; g.fillRect(bx - 1, by - 1, bw + 2, 20);
    g.fillStyle = C.red; g.fillRect(bx, by, bw, 18);
    for (let i = 0; i <= bw / 2 + 1; i++) { g.fillStyle = C.ink; g.fillRect(bx + i - 1, by - i / 2 - 1, bw - 2 * i + 2, 1); }
    for (let i = 0; i <= bw / 2; i++) { g.fillStyle = C.maroon; g.fillRect(bx + i, by - i / 2, bw - 2 * i, 1); }
    g.fillStyle = C.white; g.fillRect(bx + 8, by + 6, 10, 12);
    g.fillStyle = C.red; g.fillRect(bx + 9, by + 7, 8, 11);
    g.fillStyle = C.white;
    for (let i = 0; i < 8; i++) { g.fillRect(bx + 9 + i, by + 7 + Math.round(i * 11 / 8), 1, 1); g.fillRect(bx + 16 - i, by + 7 + Math.round(i * 11 / 8), 1, 1); }
    g.fillRect(bx + 11, by - 7, 4, 3);
    // grass with dithered stripes, flowers and a fence along the top edge
    for (let y = gt; y < h; y++) for (let x = 0; x < w; x++) {
      const v = Math.sin(x * 0.35 + y * 0.12) * 0.25 + Pixel.dither(x, y) * 0.5;
      g.fillStyle = v > 0.18 ? C.lime : v < -0.3 ? C.forest : C.green; g.fillRect(x, y, 1, 1);
    }
    g.fillStyle = C.cream;
    g.fillRect(0, gt - 6, w, 2); g.fillRect(0, gt - 2, w, 2);
    for (let x = 2; x < w; x += 9) { g.fillStyle = C.tan; g.fillRect(x, gt - 9, 3, 10); g.fillStyle = C.cream; g.fillRect(x, gt - 9, 2, 9); }
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < w * h / 500; i++) {
      const fx = Math.round(rnd() * (w - 3)), fy = Math.round(gt + 3 + rnd() * (h - gt - 6));
      g.fillStyle = [C.white, C.gold, C.pink, C.rose][i % 4];
      g.fillRect(fx, fy - 1, 1, 1); g.fillRect(fx - 1, fy, 3, 1); g.fillRect(fx, fy + 1, 1, 1);
      g.fillStyle = C.gold; g.fillRect(fx, fy, 1, 1);
    }
    return c;
  }

  const CLOUDS = [[0.1, 0.22, 3], [0.6, 0.15, 2], [0.35, 0.33, 4]];
  function cloud(g, x, y) {
    g.fillStyle = C.white;
    g.fillRect(x, y + 3, 22, 5); g.fillRect(x + 3, y + 1, 9, 4); g.fillRect(x + 10, y - 1, 8, 5);
    g.fillStyle = C.ice; g.fillRect(x + 1, y + 7, 20, 1);
  }

  // ---- animal voices: small synth "performances", original sounds made on the fly --------------------
  let ac = null;
  function audio() {
    if (!ac) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ac = new AC(); }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  // One voice: wave through an optional filter, pitch path [[time, Hz], ...], vibrato [rate, depth] and
  // tremolo [rate] (fast amplitude wobble for the "baa" and the frog's croak).
  function note(at, o) {
    const ctx = audio(); if (!ctx || Juice.muted) return;
    const t0 = ctx.currentTime + 0.01 + at, dur = o.dur, vol = (o.vol || 0.3) * 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + (o.attack || 0.02));
    g.gain.setValueAtTime(vol, t0 + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let out = g;
    if (o.filter) {
      const f = ctx.createBiquadFilter(); f.type = o.filter[0]; f.Q.value = o.filter[2] || 1;
      const path = Array.isArray(o.filter[1]) ? o.filter[1] : [[0, o.filter[1]]];
      path.forEach(([t, hz], i) => i ? f.frequency.linearRampToValueAtTime(hz, t0 + t) : f.frequency.setValueAtTime(hz, t0 + t));
      f.connect(g); out = f;
    }
    let src;
    if (o.wave === 'noise') {
      src = ctx.createBufferSource(); const b = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      src.buffer = b;
    } else {
      src = ctx.createOscillator(); src.type = o.wave;
      o.f.forEach(([t, hz], i) => i ? src.frequency.linearRampToValueAtTime(hz, t0 + t) : src.frequency.setValueAtTime(hz, t0 + t));
      if (o.vib) {
        const lfo = ctx.createOscillator(), lg = ctx.createGain();
        lfo.frequency.value = o.vib[0]; lg.gain.value = o.vib[1]; lfo.connect(lg).connect(src.frequency);
        lfo.start(t0); lfo.stop(t0 + dur + 0.05);
      }
    }
    if (o.trem) {
      const amp = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      amp.gain.value = 0.55; lfo.frequency.value = o.trem; lg.gain.value = 0.45;
      lfo.connect(lg).connect(amp.gain); lfo.start(t0); lfo.stop(t0 + dur + 0.05);
      src.connect(amp).connect(out);
    } else src.connect(out);
    g.connect(ctx.destination);
    src.start(t0); src.stop(t0 + dur + 0.05);
  }
  const VOICES = {
    cow: () => note(0, { wave: 'sawtooth', f: [[0, 160], [0.35, 150], [1.1, 112]], dur: 1.2, vol: 0.45, attack: 0.12,
      filter: ['lowpass', [[0, 250], [0.3, 950], [1.1, 420]], 3], vib: [5, 3] }),
    pig: () => [0, 0.24].forEach((t, i) => {
      note(t, { wave: 'square', f: [[0, 260 - i * 20], [0.16, 170]], dur: 0.18, vol: 0.22, filter: ['lowpass', 900, 4], trem: 60 });
      note(t, { wave: 'noise', dur: 0.16, vol: 0.18, filter: ['bandpass', 700, 3] });
    }),
    sheep: () => note(0, { wave: 'sawtooth', f: [[0, 440], [0.1, 470], [0.8, 400]], dur: 0.85, vol: 0.3, attack: 0.05,
      filter: ['bandpass', [[0, 900], [0.2, 1500], [0.8, 1100]], 1.5], trem: 26 }),
    horse: () => note(0, { wave: 'sawtooth', f: [[0, 900], [0.2, 1350], [0.9, 520], [1.1, 420]], dur: 1.15, vol: 0.26,
      filter: ['bandpass', 1600, 1.2], vib: [17, 110] }),
    duck: () => [0, 0.22, 0.44].forEach(t => note(t, { wave: 'sawtooth', f: [[0, 680], [0.14, 520]], dur: 0.16, vol: 0.3,
      filter: ['bandpass', [[0, 900], [0.06, 1500], [0.14, 1000]], 5] })),
    chicken: () => {
      [0, 0.16].forEach(t => note(t, { wave: 'square', f: [[0, 820], [0.07, 640]], dur: 0.08, vol: 0.16, filter: ['bandpass', 1300, 3] }));
      note(0.36, { wave: 'square', f: [[0, 700], [0.12, 1350], [0.4, 820]], dur: 0.42, vol: 0.18, filter: ['bandpass', 1500, 2], vib: [9, 30] });
    },
    dog: () => [0, 0.26].forEach(t => {
      note(t, { wave: 'sawtooth', f: [[0, 520], [0.05, 600], [0.13, 300]], dur: 0.15, vol: 0.38, filter: ['lowpass', 1400, 2] });
      note(t, { wave: 'noise', dur: 0.08, vol: 0.12, filter: ['bandpass', 1200, 2] });
    }),
    cat: () => note(0, { wave: 'sawtooth', f: [[0, 560], [0.2, 820], [0.7, 520]], dur: 0.75, vol: 0.28, attack: 0.06,
      filter: ['bandpass', [[0, 700], [0.25, 2200], [0.7, 900]], 4], vib: [6, 12] }),
    frog: () => [0, 0.2].forEach(t => note(t, { wave: 'square', f: [[0, 220], [0.15, 180]], dur: 0.17, vol: 0.25,
      filter: ['lowpass', 1000, 5], trem: 45 })),
  };
  const say = name => { try { VOICES[name](); } catch (e) { /* no audio: silent is fine */ } };
  const PENTA = [523, 587, 659, 784, 880, 1047];
  const chime = () => note(0, { wave: 'triangle', f: [[0, PENTA[Math.floor(Math.random() * PENTA.length)]]], dur: 0.35, vol: 0.18 });
  const bubblePop = () => {
    note(0, { wave: 'sine', f: [[0, 380], [0.08, 1100]], dur: 0.11, vol: 0.4 });
    note(0, { wave: 'noise', dur: 0.05, vol: 0.12, filter: ['highpass', 2500, 1] });
  };
  const boing = () => note(0, { wave: 'triangle', f: [[0, 200], [0.1, 420], [0.2, 300]], dur: 0.22, vol: 0.2 });

  // ---- input ----------------------------------------------------------------------------------------
  const hearts = [];
  let rainbowT = 0;
  cv.addEventListener('pointerdown', e => {
    e.preventDefault();
    const r = cv.getBoundingClientRect();
    const x = (e.clientX - r.left) / px.P, y = (e.clientY - r.top) / px.P;
    const b = Logic.hitBubble(world, x, y);
    if (b) {
      const { animal, celebrate } = Logic.pop(world, b);
      bubblePop(); say(animal.name); Juice.haptic('medium');
      const [rim, tint] = BUBBLES[b.color];
      parts.burst(b.x, b.y, [rim, tint, C.white], 26, 70, 30);
      ring.push({ x: b.x, y: b.y, r: b.r, t: 0, c: rim });
      if (celebrate) celebrate_();
      return;
    }
    const a = Logic.hitAnimal(world, x, y);
    if (a) { Logic.cheer(a); say(a.name); hearts.push({ x: a.x, y: a.y - 30, t: 0 }); Juice.haptic('light'); return; }
    chime(); parts.burst(x, y, [C.gold, C.white, C.rose], 10, 40, 10); Juice.haptic('light'); // every tap does something
  }, { passive: false });
  const ring = [];
  function celebrate_() {
    rainbowT = 3.5;
    setTimeout(() => { try { Juice.sfx('win'); } catch (e) { /* no audio */ } }, 350);
    for (let i = 0; i < 6; i++) parts.burst(world.w * (i + 0.5) / 6, world.h * 0.25, [C.red, C.gold, C.lime, C.sky, C.pink, C.white], 14, 60, 50);
    for (const a of world.animals) if (a.state !== 'fall') Logic.cheer(a);
  }

  // ---- loop -----------------------------------------------------------------------------------------
  function drawAnimal(g, a, now) {
    const s = a.scale >= 1.95 ? 2 : a.scale, walking = a.state === 'trot';
    const fr = ART[a.name][walking ? (now / 150 | 0) % 2 : 0][a.dir < 0 ? 'l' : 'r'];
    const w = Math.round(fr.width * s), h = Math.round(fr.height * s);
    if (a.state !== 'fall') { g.fillStyle = 'rgba(0,88,0,.5)'; g.fillRect(Math.round(a.x - w * 0.35), Math.round(a.y), Math.round(w * 0.7), 2); }
    g.drawImage(fr, Math.round(a.x - w / 2), Math.round(a.y - h - (a.hop || 0)), w, h);
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    Logic.step(world, dt); parts.step(dt);
    for (const ev of world.events.splice(0)) {
      if (ev.type === 'land') { boing(); hearts.push({ x: ev.animal.x, y: ev.animal.y - 30, t: 0 }); parts.burst(ev.animal.x, ev.animal.y, [C.lime, C.mint], 8, 30, 60); }
    }
    const g = px.g, { w, h } = world;
    g.drawImage(bg, 0, 0);
    CLOUDS.forEach(([fx, fy, sp], i) => cloud(g, Math.round(((fx * (w + 30) + now / 1000 * sp) % (w + 30)) - 26), Math.round(h * fy * 0.6 + i)));
    if (rainbowT > 0) {
      rainbowT -= dt;
      if (rainbowT > 0.6 || (now / 100 | 0) % 2) {
        [C.red, C.orange, C.gold, C.lime, C.sky, C.purple].forEach((c, i) => {
          g.fillStyle = c;
          const R = w * 0.62 - i * 3;
          for (let a = Math.PI; a <= 2 * Math.PI; a += 0.01) g.fillRect(Math.round(w / 2 + Math.cos(a) * R), Math.round(world.groundTop - 6 + Math.sin(a) * R * 0.9), 3, 3);
        });
      }
    }
    world.animals.slice().sort((a, b) => a.y - b.y).forEach(a => drawAnimal(g, a, now));
    for (const b of world.bubbles) {
      const art = bubble(b.r, b.color), x = Math.round(b.x - b.r), y = Math.round(b.y - b.r);
      g.drawImage(art.back, x, y);
      const fr = ART[b.animal][0].r;
      g.drawImage(fr, Math.round(b.x - fr.width / 2), Math.round(b.y - fr.height / 2 + Math.sin(b.phase * 2)));
      g.drawImage(art.front, x, y);
    }
    for (let i = ring.length - 1; i >= 0; i--) {
      const o = ring[i]; o.t += dt;
      if (o.t > 0.2) { ring.splice(i, 1); continue; }
      g.fillStyle = o.c;
      const rr = o.r * (1 + o.t * 2.5);
      for (let a = 0; a < 6.28; a += 0.5) g.fillRect(Math.round(o.x + Math.cos(a + o.t * 3) * rr), Math.round(o.y + Math.sin(a + o.t * 3) * rr), 2, 2);
    }
    parts.draw(g);
    for (let i = hearts.length - 1; i >= 0; i--) {
      const o = hearts[i]; o.t += dt;
      if (o.t > 1.1) { hearts.splice(i, 1); continue; }
      g.drawImage(o.t < 0.15 ? SPARK : HEART, Math.round(o.x + Math.sin(o.t * 8) * 3 - 4), Math.round(o.y - o.t * 30));
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
