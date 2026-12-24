// Drop Shift renderer + input: glowing vector line art (vector.js) over the rules in logic.js.
(() => {
  const T = {
    en: { title: ['DROP', 'SHIFT'], play: 'Start shift', again: 'New shift', over: 'Shift over',
      howto: ['Hold and drag to fly:', 'the drone leans toward your thumb.', 'Thumb higher = more thrust.', '', 'Hover still at the blinking', 'window to deliver.'],
      depot: 'Depot', toDepot: 'Back to the depot', charging: 'Charging', pkg: 'Pkg', bat: 'Bat', earned: 'Earned', best: 'Best', drops: 'Deliveries',
      got: 'Package!', late: 'Too late!', crash: 'Crashed!', strand: 'Out of power!', bump: 'Bump!', bird: 'Bird!', line: 'Laundry!',
      gust: 'Gust', low: 'Low battery', empty: 'Battery empty!', speed: 'Speed tip', soft: 'Soft tip', drop: 'Drop' },
    es: { title: ['TURNO DE', 'ENTREGA'], play: 'Empezar turno', again: 'Otro turno', over: 'Fin del turno',
      howto: ['Mantén y arrastra para volar:', 'el dron se inclina hacia tu dedo.', 'Dedo más alto = más empuje.', '', 'Quédate quieto en la ventana', 'que parpadea para entregar.'],
      depot: 'Depósito', toDepot: 'Vuelve al depósito', charging: 'Cargando', pkg: 'Paq', bat: 'Bat', earned: 'Ganaste', best: 'Récord', drops: 'Entregas',
      got: '¡Paquete!', late: '¡Tarde!', crash: '¡Choque!', strand: '¡Sin energía!', bump: '¡Golpe!', bird: '¡Pájaro!', line: '¡Ropa!',
      gust: 'Ráfaga', low: 'Batería baja', empty: '¡Sin batería!', speed: 'Propina rápida', soft: 'Propina suave', drop: 'Entrega' },
  };
  const t = T[(navigator.language || 'en').slice(0, 2)] || T.en;
  const $ = id => document.getElementById(id);
  const cv = $('c'), { C } = Vector, P = Logic.P;
  const BEST_KEY = 'drop-shift.best'; // unique per game: every cartridge shares one origin
  const VIEW_W = 380, CAM_Y = 0.45;   // world units across the screen; drone sits a bit above the middle
  const seed = +new URLSearchParams(location.search).get('seed') || 0;

  let s, mode = 'title', best = +localStorage.getItem(BEST_KEY) || 0;
  let W = 0, H = 0, k = 1, top = 0, cam = { x: 0, y: 0 }, last = 0, acc = 0;
  let touch = null, texts = [], stars = [], skyline = [], streaks = [], scoreBump = 0, beepAt = 0;
  const fx = Vector.sparks();

  // ---- coordinates
  const X = x => (x - cam.x) * k + W / 2, Y = y => (cam.y - y) * k + H * CAM_Y;
  const pts = arr => arr.map((v, i) => (i % 2 ? Y(v) : X(v)));

  function onResize(v) {
    W = v.w; H = v.h; k = W / VIEW_W;
    top = $('safe').getBoundingClientRect().height || 0;
    stars = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random() * 0.7 }));
  }

  function start() {
    s = Logic.create(seed || (Math.random() * 1e9) | 0);
    const r = Logic.rng(7);
    skyline = [];
    for (let x = -300; x < s.W * 0.5 + 600; x += 40 + r() * 70) skyline.push({ x, w: 30 + r() * 60, h: 160 + r() * 420, ant: r() < 0.3 });
    cam = { x: s.drone.x, y: s.drone.y + 80 };
    texts = []; streaks = [];
  }
  function play() {
    start(); mode = 'play';
    $('play').hidden = true;
    Juice.sfx('whoosh'); Juice.haptic('light');
  }

  // ---- feel
  const float = (x, y, str, c = C.white, size = 13, delay = 0) => texts.push({ x, y, str, c, size, life: 1.3, delay });
  function onEvent(e) {
    const d = s.drone;
    switch (e.type) {
      case 'pickup':
        Juice.sfx('coin'); Juice.haptic('medium');
        fx.burst(d.x, d.y, [C.yellow, C.white], 18, 160, { gravity: -200 });
        float(d.x, d.y + 90, t.got, C.yellow, 14);
        break;
      case 'dockStart': Juice.sfx('tap', { pitch: 1.6, volume: 0.6 }); break;
      case 'deliver':
        Juice.sfx('win'); Juice.haptic('success');
        fx.burst(e.x, e.y, [C.magenta, C.yellow, C.cyan, C.white], 50, 260, { gravity: -150, life: 0.9 });
        float(e.x, e.y + 80, '+$' + e.total, C.yellow, 22);
        if (e.speedTip) float(e.x, e.y + 56, `${t.speed} +${e.speedTip}`, C.cyan, 10, 0.25);
        if (e.softTip) float(e.x, e.y + 38, `${t.soft} +${e.softTip}`, C.green, 10, 0.5);
        scoreBump = 1;
        break;
      case 'bump':
        Juice.sfx('hit', { volume: Math.min(1, e.imp / 200) }); Juice.haptic('medium'); Juice.shake(cv, 4 + e.imp / 30);
        fx.burst(e.x, e.y, [C.orange, C.white, C.yellow], 14, 180);
        float(d.x, d.y + 26, t.bump, C.orange, 12);
        break;
      case 'line':
        Juice.sfx('pop', { pitch: 0.6 }); Juice.haptic('light');
        fx.burst(e.x, e.y, [C.white, C.pink], 10, 120);
        float(d.x, d.y + 26, t.line, C.pink, 12);
        break;
      case 'bird':
        Juice.sfx('pop', { pitch: 1.9 }); Juice.sfx('hit', { volume: 0.4 }); Juice.haptic('medium'); Juice.shake(cv, 5);
        fx.burst(e.x, e.y, [C.magenta, C.white], 16, 140, { gravity: -60 });
        float(d.x, d.y + 26, t.bird, C.magenta, 12);
        break;
      case 'gust':
        Juice.sfx('whoosh', { volume: 1.6 }); Juice.haptic('light');
        float(d.x - e.dir * 60, d.y + 50, e.dir > 0 ? `${t.gust} >>>` : `<<< ${t.gust}`, C.cyan, 12);
        break;
      case 'crash':
        Juice.sfx('hit'); Juice.sfx('lose'); Juice.haptic('heavy'); Juice.shake(cv, 18, 450);
        fx.burst(e.x, e.y, [C.red, C.orange, C.yellow, C.white, C.cyan], 70, 320, { gravity: -300, life: 1.2 });
        float(e.x, e.y + 30, e.why === 'battery' ? t.strand : t.crash, C.red, 16);
        break;
      case 'expire':
        Juice.sfx('lose'); Juice.haptic('error'); Juice.shake(cv, 6);
        float(d.x, d.y + 30, t.late, C.red, 16);
        break;
      case 'lowBattery': Juice.sfx('error'); Juice.haptic('medium'); float(d.x, d.y + 30, t.low, C.orange, 12); break;
      case 'empty': Juice.sfx('lose'); Juice.haptic('heavy'); float(d.x, d.y + 30, t.empty, C.red, 14); break;
      case 'land': Juice.sfx('tap', { pitch: 0.7, volume: Math.min(1, e.imp / 100) }); Juice.haptic('light'); break;
      case 'over':
        best = Math.max(best, s.score); localStorage.setItem(BEST_KEY, best);
        setTimeout(() => { mode = 'over'; $('play').textContent = t.again; $('play').hidden = false; }, 1100);
        break;
    }
  }

  // ---- rotor hum: one filtered sawtooth that follows thrust (own tiny audio graph, honours mute)
  let hum = null;
  function humInit() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (hum || !AC) return;
    const ac = new AC(), o = ac.createOscillator(), f = ac.createBiquadFilter(), gn = ac.createGain();
    o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 500; gn.gain.value = 0;
    o.connect(f); f.connect(gn); gn.connect(ac.destination); o.start();
    hum = { ac, o, gn };
  }
  function humSet(level) {
    if (!hum) return;
    const now = hum.ac.currentTime;
    hum.gn.gain.setTargetAtTime(Juice.muted || mode !== 'play' ? 0 : 0.035 * Math.min(1.6, level), now, 0.05);
    hum.o.frequency.setTargetAtTime(70 + 45 * level, now, 0.08);
  }

  // ---- input: drag anywhere; the stick is the thumb's offset from the drone on screen
  cv.addEventListener('pointerdown', e => {
    humInit(); if (hum && hum.ac.state === 'suspended') hum.ac.resume();
    if (mode !== 'play' || touch) return;
    touch = { id: e.pointerId, x: e.clientX, y: e.clientY };
    cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', e => { if (touch && e.pointerId === touch.id) { touch.x = e.clientX; touch.y = e.clientY; } });
  const up = e => { if (touch && e.pointerId === touch.id) touch = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const stick = () => touch && s.drone.alive ? { down: true, dx: (touch.x - X(s.drone.x)) / k, dy: (Y(s.drone.y) - touch.y) / k } : null;

  // ---- loop
  function frame(now) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (mode === 'play') {
      acc += dt;
      while (acc >= 1 / 120) { Logic.step(s, 1 / 120, stick()); acc -= 1 / 120; }
      while (s.events.length) onEvent(s.events.shift());
      const d = s.drone;
      if (d.alive && d.bat < 20 && d.bat > 0 && !d.ground && now > beepAt) { Juice.sfx('tap', { pitch: 2.2, volume: 0.5 }); beepAt = now + 1200; }
      humSet(d.alive ? d.thrust / P.G : 0);
    } else humSet(0);
    const d = s.drone;
    const tx = d.x + d.vx * 0.25, ty = d.y + d.vy * 0.2, f = 1 - Math.exp(-5 * dt);
    cam.x += (tx - cam.x) * f; cam.y += (ty - cam.y) * f;
    cam.x = Math.max(VIEW_W / 2, Math.min(s.W - VIEW_W / 2, cam.x));
    cam.y = Math.max(H * (1 - CAM_Y) / k - 30, Math.min(s.ceil + 120, cam.y));
    fx.step(dt);
    texts = texts.filter(tx_ => { if ((tx_.delay -= dt) > 0) return true; tx_.y += 30 * dt; return (tx_.life -= dt) > 0; });
    scoreBump = Math.max(0, scoreBump - dt * 3);
    draw(now);
    requestAnimationFrame(frame);
  }

  // ---- drawing
  const blink = (now, ms = 500) => (now / ms | 0) % 2 === 0;
  function draw(now) {
    Vector.clear(g, W, H, 0.82); // keep a little of the last frame: phosphor trails
    g.globalCompositeOperation = 'lighter';
    const base = Vector.flicker(now);
    g.globalAlpha = base;
    drawSky(now);
    drawCity(now);
    drawHazards(now);
    drawDrone(now);
    fx.draw(g, 1.6, (x, y) => [X(x), Y(y)]);
    for (const tx_ of texts) {
      if (tx_.delay > 0) continue;
      g.globalAlpha = base * Math.min(1, tx_.life * 2);
      Vector.text(g, tx_.str, X(tx_.x), Y(tx_.y), tx_.size, tx_.c, { align: 'center' });
    }
    g.globalAlpha = base;
    if (mode === 'play') { drawGuide(now); drawArrow(now); drawHud(now); }
    else drawScreen(now);
    g.globalAlpha = 1;
  }

  function drawSky(now) {
    g.globalAlpha *= 0.7;
    for (const st of stars) {
      const x = ((st.x * W - cam.x * k * 0.03 * st.z) % W + W) % W, y = ((st.y * H + cam.y * k * 0.03 * st.z) % H + H) % H;
      Vector.line(g, x, y, x + 0.5, y, (now / 700 + st.x * 9 | 0) % 7 ? C.white : C.cyan, 1.2 * st.z);
    }
    g.globalAlpha /= 0.7;
    const p = 0.5, sx = x => (x - cam.x * p) * k + W / 2, gy = (cam.y * p) * k + H * CAM_Y + 40;
    g.beginPath();
    for (const b of skyline) {
      const x0 = sx(b.x), x1 = sx(b.x + b.w);
      if (x1 < -10 || x0 > W + 10) continue;
      const y1 = gy - b.h * k * p;
      g.moveTo(x0, gy); g.lineTo(x0, y1); g.lineTo(x1, y1); g.lineTo(x1, gy);
      if (b.ant) { g.moveTo((x0 + x1) / 2, y1); g.lineTo((x0 + x1) / 2, y1 - 18); }
    }
    Vector.glow(g, Vector.rgba(C.blue, 0.45), 1.2);
    Vector.circle(g, W * 0.78 - cam.x * k * 0.02, Y(s.ceil * 0.8) * 0.5 + 60, 22, Vector.rgba(C.yellow, 0.5), 1.4, -1.9, 1.3);
  }

  function drawCity(now) {
    const vis = b => X(b.x + b.w) > -40 && X(b.x) < W + 40;
    // street
    Vector.line(g, X(0), Y(0), X(s.W), Y(0), C.green, 2);
    g.beginPath();
    for (let x = 0; x < s.W; x += 60) { g.moveTo(X(x), Y(0) + 10 * k); g.lineTo(X(x + 26), Y(0) + 10 * k); }
    Vector.glow(g, Vector.rgba(C.green, 0.4), 1.2);
    // towers: black fill first so the far skyline doesn't show through (hidden-line removal, like the old vector boards)
    const ga = g.globalAlpha;
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.globalAlpha = 1;
    for (const b of s.buildings) if (vis(b)) g.fillRect(X(b.x), Y(b.h), b.w * k, b.h * k + 2);
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = ga;
    g.beginPath();
    for (const b of s.buildings) {
      if (!vis(b)) continue;
      g.moveTo(X(b.x), Y(0)); g.lineTo(X(b.x), Y(b.h)); g.lineTo(X(b.x + b.w), Y(b.h)); g.lineTo(X(b.x + b.w), Y(0));
      const cx = X(b.x + b.w / 2), ry = Y(b.h);
      if (b.i % 3 === 0 && !s.depots.some(d => d.b === b.i)) { g.moveTo(cx + 20 * k, ry); g.lineTo(cx + 20 * k, ry - 40 * k); g.moveTo(cx + 12 * k, ry - 28 * k); g.lineTo(cx + 28 * k, ry - 28 * k); }
      if (b.i % 3 === 1 && !s.depots.some(d => d.b === b.i)) { // water tank
        const x0 = cx - 34 * k, y0 = ry - 16 * k;
        g.moveTo(x0, ry); g.lineTo(x0 + 4 * k, y0); g.moveTo(x0 + 22 * k, ry); g.lineTo(x0 + 18 * k, y0);
        g.rect(x0 - 2 * k, y0 - 22 * k, 26 * k, 22 * k);
      }
    }
    Vector.glow(g, C.green, 2);
    // windows: dim grid, some lit, and balconies on the alley-side columns (the delivery targets)
    const dim = new Path2D(), lit = new Path2D(), ledge = new Path2D(), ww = 12 * k, wh = 18 * k;
    for (const b of s.buildings) {
      if (!vis(b)) continue;
      const cols = Math.max(2, Math.floor((b.w - 16) / 30)), gap = (b.w - 16) / cols;
      for (let y = 90, row = 0; y < b.h - 50; y += 80, row++) {
        if (Y(y) < -30 || Y(y) > H + 30) continue;
        for (let c = 0; c < cols; c++) {
          const wx = X(b.x + 8 + gap * (c + 0.5)) - ww / 2;
          ((b.i * 31 + row * 7 + c * 13) % 5 ? dim : lit).rect(wx, Y(y) - wh / 2, ww, wh);
        }
      }
    }
    for (const w of s.windows) {
      const x = X(w.x), y = Y(w.y - 16), o = w.side * 22 * k;
      if (x < -40 || x > W + 40 || y < -40 || y > H + 40) continue;
      ledge.moveTo(x, y); ledge.lineTo(x + o, y); ledge.lineTo(x + o, y - 10 * k);
    }
    Vector.glow(g, Vector.rgba(C.cyan, 0.4), 1.1, dim);
    Vector.glow(g, C.yellow, 1.3, lit);
    Vector.glow(g, Vector.rgba(C.green, 0.7), 1.2, ledge);
    // depots
    for (const d of s.depots) {
      const x = X(d.x), y = Y(d.y);
      if (x < -80 || x > W + 80) continue;
      Vector.poly(g, [x - 35 * k, y, x - 30 * k, y - 6 * k, x + 30 * k, y - 6 * k, x + 35 * k, y], C.yellow, 2);
      Vector.poly(g, [x - 24 * k, y - 6 * k, x - 24 * k, y - 22 * k], C.yellow, 1.4);
      Vector.rect(g, x - 33 * k, y - 38 * k, 18 * k, 16 * k, C.yellow, 1.4);
      Vector.text(g, 'H', x - 24 * k, y - 34 * k, 8 * k, C.yellow, { align: 'center' });
      Vector.text(g, t.depot, x, y - 60 * k, 11, C.yellow, { align: 'center' });
      const lamp = blink(now, 400) ? C.yellow : C.orange;
      Vector.circle(g, x - 32 * k, y - 10 * k, 2, lamp, 1.5); Vector.circle(g, x + 32 * k, y - 10 * k, 2, lamp, 1.5);
      if (!s.pkg && s.drone.alive) { // beacon when it's time to come back
        const ph = (now / 1400) % 1;
        g.globalAlpha *= 1 - ph;
        Vector.circle(g, x, y - 20 * k, (14 + ph * 70) * k, C.yellow, 1.5, Math.PI, Math.PI * 2);
        g.globalAlpha /= 1 - ph || 1;
      }
    }
    // the target window
    if (s.pkg) {
      const w = s.pkg.win, z = w.zone, on = blink(now, 260);
      const bx = s.buildings[w.b], gap = (bx.w - 16) / Math.max(2, Math.floor((bx.w - 16) / 30));
      const cx = X(w.side < 0 ? bx.x + 8 + gap / 2 : bx.x + bx.w - 8 - gap / 2);
      const wy = Y(w.y), e = (on ? 9 : 6) * k, bw = ww / 2 + e, bh = wh / 2 + e, c = 6 * k;
      Vector.rect(g, cx - ww / 2, wy - wh / 2, ww, wh, C.magenta, on ? 2.6 : 1.8);
      g.beginPath(); // corner brackets that breathe in and out
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        g.moveTo(cx + sx * bw, wy + sy * (bh - c)); g.lineTo(cx + sx * bw, wy + sy * bh); g.lineTo(cx + sx * (bw - c), wy + sy * bh);
      }
      Vector.glow(g, C.magenta, 1.6);
      const pulse = 0.55 + 0.45 * Math.sin(now / 150);
      g.globalAlpha *= pulse;
      g.setLineDash([6, 5]);
      Vector.rect(g, X(z.x0), Y(z.y1), (z.x1 - z.x0) * k, (z.y1 - z.y0) * k, C.yellow, 1.5);
      g.setLineDash([]);
      g.globalAlpha /= pulse;
      Vector.text(g, t.drop, X((z.x0 + z.x1) / 2), Y(z.y1) - 14, 9, C.yellow, { align: 'center' });
    }
  }

  function drawHazards(now) {
    // laundry lines with swaying clothes
    for (const l of s.lines) {
      if (X(l.x1) < -20 || X(l.x0) > W + 20) continue;
      Vector.poly(g, pts(Logic.linePoints(l)), Vector.rgba(C.white, 0.75), 1.3);
      const p = Logic.linePoints(l);
      for (let i = 2; i < p.length - 2; i += 2) {
        const x = X(p[i]), y = Y(p[i + 1]), sw = Math.sin(now / 300 + i) * 3 * k, col = [C.pink, C.cyan, C.yellow, C.lime][(i / 2) % 4];
        if (i % 4 === 2) Vector.poly(g, [x - 7 * k, y, x - 9 * k + sw, y + 7 * k, x - 5 * k + sw, y + 7 * k, x - 5 * k + sw, y + 16 * k, x + 5 * k + sw, y + 16 * k, x + 5 * k + sw, y + 7 * k, x + 9 * k + sw, y + 7 * k, x + 7 * k, y], col, 1.3, true);
        else Vector.poly(g, [x - 2 * k, y, x - 2 * k + sw, y + 12 * k, x + 4 * k + sw, y + 13 * k], col, 1.3);
      }
    }
    // wind: streaks inside the gust band
    const gst = s.gust;
    if (gst) {
      const env = Math.sin(Math.PI * gst.t / gst.dur);
      if (streaks.length < 26 && Math.random() < 0.6) streaks.push({ x: cam.x - gst.dir * (VIEW_W * 0.6) + (Math.random() - 0.5) * VIEW_W, y: gst.y0 + Math.random() * (gst.y1 - gst.y0), len: 30 + Math.random() * 50, life: 1 });
      g.globalAlpha *= 0.3 + env * 0.7;
      for (const st of streaks) { st.x += gst.dir * (280 + env * 300) / 60; st.life -= 1 / 70; Vector.line(g, X(st.x), Y(st.y), X(st.x - gst.dir * st.len), Y(st.y), C.cyan, 1.2); }
      g.globalAlpha /= 0.3 + env * 0.7;
    }
    streaks = streaks.filter(st => st.life > 0 && gst);
    // birds: a flapping V
    for (const b of s.birds) {
      const x = X(b.x), y = Y(b.y);
      if (x < -30 || x > W + 30) continue;
      const fl = Math.sin(now / 80 + b.ph) * 6 * k, dir = Math.sign(b.vx);
      Vector.poly(g, [x - 12 * k, y - fl, x - 4 * k, y + 1 * k, x, y + 3 * k, x + 4 * k, y + 1 * k, x + 12 * k, y - fl], b.hit ? C.white : C.magenta, 1.8);
      Vector.line(g, x, y + 3 * k, x + dir * 6 * k, y + 2 * k, C.magenta, 1.6);
    }
  }

  const BODY = [[-9, -1, 9, -1, 6, 5, -6, 5, -9, -1], [-14, -4, 14, -4], [-14, -4, -14, -1], [14, -4, 14, -1], [-5, 5, -7, 9], [5, 5, 7, 9], [-10, 9, -4, 9], [4, 9, 10, 9]];
  function drawDrone(now) {
    const d = s.drone;
    if (!d.alive) return;
    const x = X(d.x), y = Y(d.y), a = d.tilt, sc = k * 1.15;
    if (s.pkg) { // package swinging under the drone
      const sw = -d.vx * 0.04, px = x + sw * k, py = y + 23 * k;
      Vector.poly(g, [x, y + 9 * k, px, py - 5 * k], Vector.rgba(C.white, 0.6), 1);
      const cond = s.pkg.cond, col = cond > 0.75 ? C.yellow : cond > 0.5 ? C.orange : C.red;
      Vector.rect(g, px - 6 * k, py - 5 * k, 12 * k, 10 * k, col, 1.6);
      Vector.poly(g, [px - 6 * k, py - 5 * k, px + 6 * k, py + 5 * k], col, 1);
    }
    Vector.shape(g, BODY, x, y, a, sc, C.white, 1.8);
    // rotors spin: blade lengths alternate each frame
    const spin = d.thrust > 5 ? (now / 30 | 0) % 2 : 0, bl = spin ? 7 : 4;
    Vector.shape(g, [[-14 - bl, -6, -14 + bl, -6], [14 - bl, -6, 14 + bl, -6]], x, y, a, sc, d.bat > 0 ? C.cyan : C.red, 1.8);
    if (d.thrust > 5) { // downwash lines
      const len = 4 + 10 * d.thrust / P.G;
      g.globalAlpha *= 0.6;
      Vector.shape(g, [[-14, 0, -14, len], [14, 0, 14, len]], x, y, a, sc, C.cyan, 1.2);
      g.globalAlpha /= 0.6;
    }
    // status light + dock ring
    Vector.circle(g, x, y + 2 * k, 1.2, d.bat < 20 && blink(now, 200) ? C.red : C.green, 1.6);
    if (s.dock > 0) {
      const f = Math.min(1, s.dock / P.DOCK_T);
      Vector.circle(g, x, y, 26 * k, Vector.rgba(C.yellow, 0.3), 1.2);
      Vector.circle(g, x, y, 26 * k, C.yellow, 2.6, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2);
    }
  }

  function drawGuide(now) {
    if (!touch || !s.drone.alive) return;
    const x = X(s.drone.x), y = Y(s.drone.y);
    g.globalAlpha *= 0.35;
    g.setLineDash([3, 6]);
    Vector.line(g, x, y, touch.x, touch.y, C.cyan, 1);
    g.setLineDash([]);
    g.globalAlpha /= 0.35;
    Vector.circle(g, touch.x, touch.y, 18 + Math.sin(now / 120) * 2, Vector.rgba(C.cyan, 0.5), 1.4);
  }

  // Off-screen pointer to the target window (or the depot when empty-handed).
  function drawArrow(now) {
    if (!s.drone.alive) return;
    const goal = s.pkg ? { x: (s.pkg.win.zone.x0 + s.pkg.win.zone.x1) / 2, y: s.pkg.win.y } : s.depots.reduce((a, b) => Math.abs(b.x - s.drone.x) < Math.abs(a.x - s.drone.x) ? b : a);
    const gx = X(goal.x), gy = Y(goal.y), m = 34;
    if (gx > m && gx < W - m && gy > top + 110 && gy < H - m) return;
    const cx = W / 2, cy = H * CAM_Y, dx = gx - cx, dy = gy - cy;
    const sc = Math.min((W / 2 - m) / Math.abs(dx || 1e-6), (H * (dy < 0 ? CAM_Y : 1 - CAM_Y) - (dy < 0 ? top + 110 : m)) / Math.abs(dy || 1e-6));
    const ax = cx + dx * sc, ay = cy + dy * sc, ang = Math.atan2(dy, dx), col = s.pkg ? C.magenta : C.yellow;
    const pulse = 1 + 0.15 * Math.sin(now / 120);
    Vector.shape(g, [14, 0, -8, -9, -4, 0, -8, 9], ax, ay, ang, pulse, col, 2.2, true);
    const dist = Math.round(Math.hypot(goal.x - s.drone.x, goal.y - s.drone.y) / 10);
    Vector.text(g, dist + 'M', ax - Math.cos(ang) * 26, ay - Math.sin(ang) * 26 - 4, 9, col, { align: 'center' });
  }

  function drawHud(now) {
    const y0 = top + 16, d = s.drone;
    const sz = 22 * (1 + scoreBump * 0.25);
    Vector.text(g, '$' + s.score, 16, y0 + (22 - sz) / 2, sz, C.yellow);
    Vector.text(g, `${t.best} $${best}`, 16, y0 + 32, 9, Vector.rgba(C.yellow, 0.7));
    for (let i = 0; i < P.LIVES; i++) Vector.shape(g, BODY.slice(0, 2), 26 + i * 28, y0 + 60, 0, 0.8, i < s.lives ? C.white : Vector.rgba(C.white, 0.2), 1.4);
    // timer / status, centre
    if (s.pkg) {
      const left = Math.max(0, s.pkg.left), red = left < 5;
      if (!red || blink(now, 250)) Vector.text(g, left.toFixed(1), W / 2, y0, 24, red ? C.red : C.cyan, { align: 'center' });
      Vector.text(g, `${t.pkg} ${Math.round(s.pkg.cond * 100)}%`, W / 2, y0 + 32, 9, s.pkg.cond < 0.75 ? C.orange : Vector.rgba(C.cyan, 0.8), { align: 'center' });
    } else if (d.alive && blink(now, 600)) Vector.text(g, t.toDepot, W / 2, y0 + 6, 11, C.yellow, { align: 'center' });
    // battery, right, under the mute button
    const bw = 56, bh = 18, bx = W - 16 - bw, by = y0 + 52, col = d.bat < 20 ? C.red : d.bat < 45 ? C.orange : C.green;
    Vector.rect(g, bx, by, bw, bh, col, 1.6);
    Vector.line(g, bx + bw + 3, by + 5, bx + bw + 3, by + bh - 5, col, 2);
    const bars = Math.ceil(d.bat / 20);
    g.beginPath();
    for (let i = 0; i < bars; i++) { const x = bx + 5 + i * 10; g.moveTo(x + 1, by + 4); g.lineTo(x + 1, by + bh - 4); g.moveTo(x + 5, by + 4); g.lineTo(x + 5, by + bh - 4); }
    if (bars && (d.bat >= 20 || blink(now, 250))) Vector.glow(g, col, 1.4);
    const charging = d.ground && s.depots.some(p => d.ground === 'roof' + p.b) && d.bat < 100;
    Vector.text(g, charging ? t.charging : t.bat, bx + bw, by + bh + 8, 9, charging && blink(now, 300) ? C.green : Vector.rgba(col, 0.8), { align: 'right' });
  }

  const fit = (str, max) => Math.min(max, (W - 32) * 6 / (Vector.norm(str).length * 6 - 2));
  function drawScreen(now) {
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = mode === 'title' ? 'rgba(0,0,0,0.8)' : 'rgba(0,0,0,0.65)'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    const cx = W / 2;
    if (mode === 'title') {
      const size = Math.min(...t.title.map(l => fit(l, 52)));
      t.title.forEach((line, i) => Vector.text(g, line, cx, H * 0.16 + i * size * 1.4, size, i ? C.magenta : C.cyan, { align: 'center', width: 3 }));
      const hs = Math.min(...t.howto.filter(Boolean).map(l => fit(l, 11)));
      t.howto.forEach((line, i) => Vector.text(g, line, cx, H * 0.42 + i * hs * 2, hs, i < 3 ? C.white : C.yellow, { align: 'center' }));
      if (best) Vector.text(g, `${t.best} $${best}`, cx, H * 0.66, 12, C.yellow, { align: 'center' });
    } else {
      Vector.text(g, t.over, cx, H * 0.2, fit(t.over, 28), C.magenta, { align: 'center', width: 2.6 });
      Vector.text(g, `${t.earned} $${s.score}`, cx, H * 0.34, fit(`${t.earned} $${s.score}`, 18), C.yellow, { align: 'center' });
      Vector.text(g, `${t.drops} ${s.delivered}`, cx, H * 0.42, 13, C.cyan, { align: 'center' });
      Vector.text(g, `${t.best} $${best}`, cx, H * 0.48, 13, s.score >= best && s.score ? (blink(now, 300) ? C.yellow : C.white) : C.white, { align: 'center' });
    }
  }

  // ---- boot
  $('play').textContent = t.play;
  $('play').onclick = () => { humInit(); Juice.sfx('tap'); play(); };
  const syncMute = () => $('mute').classList.toggle('muted', Juice.muted);
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };
  const { g } = Vector.screen(cv, onResize);
  if (seed) window.DS = { get s() { return s; }, get cam() { return cam; } }; // ?seed=N: debug/poster hook
  start(); requestAnimationFrame(frame);
})();
