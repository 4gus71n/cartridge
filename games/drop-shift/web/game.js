// Drop Shift renderer + input: 3D wireframe vector graphics (vector.js) over the rules in logic.js.
(() => {
  const T = {
    en: { title: ['DROP', 'SHIFT'], play: 'Start shift', again: 'New shift', over: 'Shift over',
      howto: ['Hold to fly forward.', 'Drag sideways to turn,', 'up or down to climb or dive.', 'Let go to brake and hover.', '', 'Hover still at the blinking', 'window to deliver.'],
      depot: 'Depot', toDepot: 'Back to the depot', charging: 'Charging', pkg: 'Pkg', bat: 'Bat', earned: 'Earned', best: 'Best', drops: 'Deliveries',
      got: 'Package!', late: 'Too late!', crash: 'Crashed!', strand: 'Out of power!', bump: 'Bump!', bird: 'Bird!', line: 'Laundry!',
      gust: 'Gust!', low: 'Low battery', empty: 'Battery empty!', speed: 'Speed tip', soft: 'Soft tip', drop: 'Drop' },
    es: { title: ['TURNO DE', 'ENTREGA'], play: 'Empezar turno', again: 'Otro turno', over: 'Fin del turno',
      howto: ['Mantén para avanzar.', 'Arrastra a los lados para girar,', 'arriba o abajo para subir o bajar.', 'Suelta para frenar y flotar.', '', 'Quédate quieto en la ventana', 'que parpadea para entregar.'],
      depot: 'Depósito', toDepot: 'Vuelve al depósito', charging: 'Cargando', pkg: 'Paq', bat: 'Bat', earned: 'Ganaste', best: 'Récord', drops: 'Entregas',
      got: '¡Paquete!', late: '¡Tarde!', crash: '¡Choque!', strand: '¡Sin energía!', bump: '¡Golpe!', bird: '¡Pájaro!', line: '¡Ropa!',
      gust: '¡Ráfaga!', low: 'Batería baja', empty: '¡Sin batería!', speed: 'Propina rápida', soft: 'Propina suave', drop: 'Entrega' },
  };
  const t = T[(navigator.language || 'en').slice(0, 2)] || T.en;
  const $ = id => document.getElementById(id);
  const cv = $('c'), { C } = Vector, P = Logic.P;
  const BEST_KEY = 'drop-shift.best'; // unique per game: every cartridge shares one origin
  const CAM_BACK = 90, CAM_UP = 30, PITCH = -0.22, STICK_PX = 70;
  const seed = +new URLSearchParams(location.search).get('seed') || 0;

  let s, mode = 'title', best = +localStorage.getItem(BEST_KEY) || 0;
  let W = 0, H = 0, top = 0, cam = null, camYaw = 0, last = 0, acc = 0;
  let touch = null, texts = [], stars = [], streaks = [], scoreBump = 0, beepAt = 0, slow = 0, view = null;
  const fx = Vector.sparks();

  function onResize(v) {
    W = v.w; H = v.h;
    top = $('safe').getBoundingClientRect().height || 0;
  }
  const rnd = Logic.rng(5);
  stars = Array.from({ length: 140 }, () => ({ az: rnd() * Math.PI * 2, el: 0.04 + Math.pow(rnd(), 1.5) * 1.1, tw: rnd() }));
  const skyline = Array.from({ length: 90 }, (_, i) => ({ az: i / 90 * Math.PI * 2, h: 0.015 + rnd() * 0.05 }));

  function start() {
    s = Logic.create(seed || (Math.random() * 1e9) | 0);
    camYaw = s.drone.yaw; texts = []; streaks = [];
  }
  function play() {
    start(); mode = 'play';
    $('play').hidden = true;
    Juice.sfx('whoosh'); Juice.haptic('light');
  }

  // ---- feel. Floating labels live in world space and are projected each frame.
  const float = (p, str, c = C.white, size = 13, delay = 0) => texts.push({ x: p.x, y: p.y, z: p.z, str, c, size, life: 1.3, delay });
  const above = (p, dy = 12) => ({ x: p.x, y: p.y + dy, z: p.z });
  function burst(p, colors, n, speed, opts) { const q = cam && cam.project(p.x, p.y, p.z); if (q) fx.burst(q[0], q[1], colors, n, speed, opts); }
  function onEvent(e) {
    const d = s.drone;
    switch (e.type) {
      case 'pickup':
        Juice.sfx('coin'); Juice.haptic('medium');
        burst(d, [C.yellow, C.white], 20, 220, { gravity: -150 });
        float(above(d, 18), t.got, C.yellow, 14);
        break;
      case 'dockStart': Juice.sfx('tap', { pitch: 1.6, volume: 0.6 }); break;
      case 'deliver':
        Juice.sfx('win'); Juice.haptic('success');
        burst(e, [C.magenta, C.yellow, C.cyan, C.white], 60, 340, { gravity: -100, life: 0.9 });
        float(above(e, 22), '+$' + e.total, C.yellow, 22);
        if (e.speedTip) float(above(e, 14), `${t.speed} +${e.speedTip}`, C.cyan, 10, 0.25);
        if (e.softTip) float(above(e, 8), `${t.soft} +${e.softTip}`, C.green, 10, 0.5);
        scoreBump = 1;
        break;
      case 'bump':
        Juice.sfx('hit', { volume: Math.min(1, e.imp / 80) }); Juice.haptic('medium'); Juice.shake(cv, 4 + e.imp / 10);
        burst(e, [C.orange, C.white, C.yellow], 16, 220);
        float(above(d), t.bump, C.orange, 12);
        break;
      case 'line':
        Juice.sfx('pop', { pitch: 0.6 }); Juice.haptic('light');
        burst(e, [C.white, C.pink], 12, 160);
        float(above(d), t.line, C.pink, 12);
        break;
      case 'bird':
        Juice.sfx('pop', { pitch: 1.9 }); Juice.sfx('hit', { volume: 0.4 }); Juice.haptic('medium'); Juice.shake(cv, 5);
        burst(e, [C.magenta, C.white], 18, 180, { gravity: 60 });
        float(above(d), t.bird, C.magenta, 12);
        break;
      case 'gust':
        Juice.sfx('whoosh', { volume: 1.6 }); Juice.haptic('light');
        float(above(d, 16), t.gust, C.cyan, 12);
        break;
      case 'crash':
        Juice.sfx('hit'); Juice.sfx('lose'); Juice.haptic('heavy'); Juice.shake(cv, 18, 450);
        burst(e, [C.red, C.orange, C.yellow, C.white, C.cyan], 80, 420, { gravity: 300, life: 1.2 });
        float(above(e, 14), e.why === 'battery' ? t.strand : t.crash, C.red, 16);
        break;
      case 'expire':
        Juice.sfx('lose'); Juice.haptic('error'); Juice.shake(cv, 6);
        float(above(d, 14), t.late, C.red, 16);
        break;
      case 'lowBattery': Juice.sfx('error'); Juice.haptic('medium'); float(above(d, 14), t.low, C.orange, 12); break;
      case 'empty': Juice.sfx('lose'); Juice.haptic('heavy'); float(above(d, 14), t.empty, C.red, 14); break;
      case 'land': Juice.sfx('tap', { pitch: 0.7, volume: Math.min(1, e.imp / 40) }); Juice.haptic('light'); break;
      case 'over':
        best = Math.max(best, s.score); localStorage.setItem(BEST_KEY, best);
        setTimeout(() => { mode = 'over'; $('play').textContent = t.again; $('play').hidden = false; }, 1100);
        break;
    }
  }

  // ---- rotor hum: one filtered sawtooth that follows the motors (own tiny audio graph, honours mute)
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
    const n = hum.ac.currentTime;
    hum.gn.gain.setTargetAtTime(Juice.muted || mode !== 'play' ? 0 : 0.03 * level, n, 0.05);
    hum.o.frequency.setTargetAtTime(70 + 45 * level, n, 0.08);
  }

  // ---- input: a floating stick anchored where the finger lands
  cv.addEventListener('pointerdown', e => {
    humInit(); if (hum && hum.ac.state === 'suspended') hum.ac.resume();
    if (mode !== 'play' || touch) return;
    touch = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY };
    cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', e => { if (touch && e.pointerId === touch.id) { touch.x = e.clientX; touch.y = e.clientY; } });
  const up = e => { if (touch && e.pointerId === touch.id) touch = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const clamp1 = v => Math.max(-1, Math.min(1, v));
  const stick = () => touch ? { down: true, ux: clamp1((touch.x - touch.ox) / STICK_PX), uy: clamp1((touch.oy - touch.y) / STICK_PX) } : null;

  // ---- loop
  function frame(now) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    const d = s.drone;
    if (mode === 'play') {
      acc += dt;
      while (acc >= 1 / 120) { Logic.step(s, 1 / 120, stick()); acc -= 1 / 120; }
      while (s.events.length) onEvent(s.events.shift());
      if (d.alive && d.bat < 20 && d.bat > 0 && !d.ground && now > beepAt) { Juice.sfx('tap', { pitch: 2.2, volume: 0.5 }); beepAt = now + 1200; }
      humSet(d.alive && d.bat > 0 ? (touch ? 1.3 : 0.8) : 0);
      camYaw += Math.atan2(Math.sin(d.yaw - camYaw), Math.cos(d.yaw - camYaw)) * (1 - Math.exp(-4 * dt));
    } else {
      humSet(0);
      if (mode === 'title') camYaw += dt * 0.25; // slow orbit on the title screen
    }
    placeCamera();
    fx.step(dt);
    texts = texts.filter(x => { if ((x.delay -= dt) > 0) return true; x.y += 8 * dt; return (x.life -= dt) > 0; });
    scoreBump = Math.max(0, scoreBump - dt * 3);
    // Slow device: drop canvas resolution a step at a time (2.5 → 1.25 device px per CSS px), never below 1.25.
    slow = slow * 0.97 + (dt > 1 / 40 ? 0.03 : 0);
    if (slow > 0.6 && view.dpr > 1.3 && !seed) { view.maxDpr = Math.max(1.25, view.dpr * 0.75); view.fit(); slow = 0; }
    draw(now);
    requestAnimationFrame(frame);
  }

  // Chase camera behind the drone; pulled in if a tower is in the way.
  function placeCamera() {
    const d = s.drone, back = mode === 'title' ? 90 : CAM_BACK, upk = mode === 'title' ? 40 : CAM_UP;
    let k = 1, ex, ey, ez;
    const inside = (x, y, z) => s.buildings.some(b => x > b.x0 - 3 && x < b.x1 + 3 && z > b.z0 - 3 && z < b.z1 + 3 && y < b.h + 3);
    do {
      ex = d.x - Math.sin(camYaw) * back * k; ez = d.z - Math.cos(camYaw) * back * k; ey = Math.max(4, d.y + upk * k);
      k -= 0.1;
    } while (k > 0.15 && inside(ex, ey, ez));
    cam = Vector.cam3({ x: ex, y: ey, z: ez, yaw: camYaw, pitch: mode === 'title' ? -0.3 : PITCH, focal: W * 0.85, cx: W / 2, cy: H * 0.46, near: 2 });
  }

  // ---- drawing
  const blink = (now, ms = 500) => (now / ms | 0) % 2 === 0;
  const fade = dist => Math.max(0.15, Math.min(1, 1.25 - dist / 700));
  const distTo = (x, y, z) => Math.hypot(x - cam.x, y - cam.y, z - cam.z);
  function draw(now) {
    Vector.clear(g, W, H, 0.85);
    g.globalCompositeOperation = 'lighter';
    const base = Vector.flicker(now);
    g.globalAlpha = base;
    drawSky(now);
    drawGround();
    drawCity(now, base);
    drawTarget(now);
    drawWind();
    drawDrone(now);
    fx.draw(g, 1.6);
    for (const x of texts) {
      if (x.delay > 0) continue;
      const q = cam.project(x.x, x.y, x.z);
      if (!q) continue;
      g.globalAlpha = base * Math.min(1, x.life * 2);
      Vector.text(g, x.str, q[0], q[1], x.size, x.c, { align: 'center' });
    }
    g.globalAlpha = base;
    if (mode === 'play') { drawStick(); drawArrow(now); drawHud(now); } else drawScreen(now);
    g.globalAlpha = 1;
  }

  // Directions at infinity: azimuth/elevation → screen.
  function dirToScreen(az, el) {
    const v = cam.view(cam.x + Math.sin(az) * Math.cos(el), cam.y + Math.sin(el), cam.z + Math.cos(az) * Math.cos(el));
    return v[2] > 0.05 ? cam.toScreen(v) : null;
  }
  function drawSky(now) {
    g.beginPath();
    for (const st of stars) {
      const p = dirToScreen(st.az, st.el);
      if (!p || (st.tw < 0.15 && (now / 400 + st.tw * 50 | 0) % 5 === 0)) continue;
      g.moveTo(p[0], p[1]); g.lineTo(p[0] + 0.6, p[1]);
    }
    Vector.glow(g, Vector.rgba(C.white, 0.8), 1.3, undefined, false);
    g.beginPath(); // far skyline ring on the horizon
    let first = true;
    for (let i = 0; i <= skyline.length; i++) {
      const b = skyline[i % skyline.length], b2 = skyline[(i + 1) % skyline.length];
      const p0 = dirToScreen(b.az, 0), p1 = dirToScreen(b.az, b.h), p2 = dirToScreen(b2.az, b.h);
      if (!p0 || !p1 || !p2) { first = true; continue; }
      if (first) { g.moveTo(p0[0], p0[1]); first = false; }
      g.lineTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]);
    }
    Vector.glow(g, Vector.rgba(C.blue, 0.5), 1.2, undefined, false);
  }

  // Street grid, in short pieces so the far ones can fade.
  function drawGround() {
    const step = P.CELL / 2, buckets = [[], [], []], R = 520;
    const x0 = Math.max(0, Math.floor((cam.x - R) / step) * step), x1 = Math.min(s.WX, cam.x + R);
    const z0 = Math.max(0, Math.floor((cam.z - R) / step) * step), z1 = Math.min(s.WZ, cam.z + R);
    const add = (ax, az, bx, bz) => { const dd = Math.hypot((ax + bx) / 2 - cam.x, (az + bz) / 2 - cam.z); buckets[dd < 220 ? 0 : dd < 430 ? 1 : 2].push(ax, 0, az, bx, 0, bz); };
    for (let x = x0; x <= x1; x += step) for (let z = z0; z < z1; z += step) add(x, z, x, Math.min(z + step, s.WZ));
    for (let z = z0; z <= z1; z += step) for (let x = x0; x < x1; x += step) add(x, z, Math.min(x + step, s.WX), z);
    [0.55, 0.3, 0.13].forEach((a, i) => Vector.lines3(g, cam, buckets[i], Vector.rgba(C.green, a), 1, false));
  }

  // Painter's order: towers, laundry lines and birds sorted far to near. Each tower fills its visible faces
  // black first, so nearer towers hide what's behind them (hidden-line removal).
  function drawCity(now, base) {
    const items = [];
    for (const b of s.buildings) {
      const cx = Math.max(b.x0, Math.min(cam.x, b.x1)), cz = Math.max(b.z0, Math.min(cam.z, b.z1));
      items.push({ d: Math.hypot(cx - cam.x, cz - cam.z) + 0.01 * Math.hypot((b.x0 + b.x1) / 2 - cam.x, (b.z0 + b.z1) / 2 - cam.z), f: () => drawTower(b, now, base) });
    }
    for (const l of s.lines) items.push({ d: distTo(l.a[0], l.a[1], l.a[2]) * 0.5 + distTo(l.b[0], l.b[1], l.b[2]) * 0.5 - 10, f: () => drawLine(l, now) });
    for (const b of s.birds) items.push({ d: distTo(b.x, b.y, b.z), f: () => drawBird(b, now) });
    items.sort((a, b) => b.d - a.d).forEach(it => { if (it.d < 900) it.f(); });
    g.globalAlpha = base;
  }

  // Off-screen if every corner is behind the camera or past the same screen edge.
  function culled(b) {
    let behind = 0, left = 0, right = 0;
    for (const x of [b.x0, b.x1]) for (const z of [b.z0, b.z1]) for (const y of [0, b.h]) {
      const v = cam.view(x, y, z);
      if (v[2] < cam.near) { behind++; continue; }
      const sx = cam.cx + v[0] * cam.focal / v[2];
      if (sx < 0) left++; else if (sx > W) right++;
    }
    return behind === 8 || left + behind === 8 && left > 0 || right + behind === 8 && right > 0;
  }
  function drawTower(b, now, base) {
    if (culled(b)) return;
    const ex = cam.x, ez = cam.z, ey = cam.y, h = b.h;
    const faces = [];
    if (ex > b.x1) faces.push([b.x1, 0, b.z0, b.x1, 0, b.z1, b.x1, h, b.z1, b.x1, h, b.z0, 1, 0]);
    if (ex < b.x0) faces.push([b.x0, 0, b.z1, b.x0, 0, b.z0, b.x0, h, b.z0, b.x0, h, b.z1, -1, 0]);
    if (ez > b.z1) faces.push([b.x1, 0, b.z1, b.x0, 0, b.z1, b.x0, h, b.z1, b.x1, h, b.z1, 0, 1]);
    if (ez < b.z0) faces.push([b.x0, 0, b.z0, b.x1, 0, b.z0, b.x1, h, b.z0, b.x0, h, b.z0, 0, -1]);
    const roof = ey > h ? [b.x0, h, b.z0, b.x1, h, b.z0, b.x1, h, b.z1, b.x0, h, b.z1] : null;
    const dist = Math.hypot(Math.max(b.x0, Math.min(ex, b.x1)) - ex, Math.max(b.z0, Math.min(ez, b.z1)) - ez);
    // black fill
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#000';
    g.beginPath();
    for (const f of faces) Vector.face3(g, cam, f.slice(0, 12));
    if (roof) Vector.face3(g, cam, roof);
    g.fill();
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = base * fade(dist);
    // outline
    g.beginPath();
    for (const f of faces) Vector.face3(g, cam, f.slice(0, 12));
    if (roof) Vector.face3(g, cam, roof);
    const dep = s.depots.find(p => p.b === b.i);
    if (!dep && b.i % 3 === 0) { const ax = b.x0 + 18, az = b.z0 + 18; Vector.seg3(g, cam, ax, h, az, ax, h + 30, az); Vector.seg3(g, cam, ax - 6, h + 22, az, ax + 6, h + 22, az); }
    Vector.glow(g, C.green, 1.8, undefined, dist < 450);
    // windows on the visible walls (only when close enough to read)
    if (dist < 280) {
      const dim = [], lit = [];
      for (const f of faces) {
        const nx = f[12], nz = f[13], len = nx ? b.z1 - b.z0 : b.x1 - b.x0;
        for (let u = 14, c = 0; u < len - 10; u += 22, c++) {
          for (let y = 22, r = 0; y < h - 14; y += 28, r++) {
            const x = nx > 0 ? b.x1 : nx < 0 ? b.x0 : b.x0 + u, z = nz > 0 ? b.z1 : nz < 0 ? b.z0 : b.z0 + u;
            const ox = nz ? 4.5 : 0, oz = nx ? 4.5 : 0;
            ((b.i * 31 + r * 7 + c * 13 + (nx + 2) * 3 + nz) % 6 ? dim : lit).push(
              x - ox, y - 6, z - oz, x + ox, y - 6, z + oz, x + ox, y - 6, z + oz, x + ox, y + 6, z + oz,
              x + ox, y + 6, z + oz, x - ox, y + 6, z - oz, x - ox, y + 6, z - oz, x - ox, y - 6, z - oz);
          }
        }
      }
      Vector.lines3(g, cam, dim, Vector.rgba(C.cyan, 0.5), 1, false);
      Vector.lines3(g, cam, lit, C.yellow, 1.2, dist < 200);
    }
    if (dep && roof) { // landing pad: ring + H
      const segs = [], R = dep.r, y = h + 0.3;
      for (let i = 0; i < 16; i++) { const a0 = i / 16 * Math.PI * 2, a1 = (i + 1) / 16 * Math.PI * 2; segs.push(dep.x + Math.sin(a0) * R, y, dep.z + Math.cos(a0) * R, dep.x + Math.sin(a1) * R, y, dep.z + Math.cos(a1) * R); }
      segs.push(dep.x - 8, y, dep.z - 10, dep.x - 8, y, dep.z + 10, dep.x + 8, y, dep.z - 10, dep.x + 8, y, dep.z + 10, dep.x - 8, y, dep.z, dep.x + 8, y, dep.z);
      Vector.lines3(g, cam, segs, blink(now, 400) || s.pkg ? C.yellow : C.orange, 1.8);
    }
    if (dep) {
      const q = cam.project(dep.x, h + 34, dep.z);
      if (q) Vector.text(g, t.depot, q[0], q[1], 11, C.yellow, { align: 'center' });
      if (!s.pkg && s.drone.alive) { // beacon rings rising when it's time to come back
        const ph = (now / 1400) % 1, segs = [], R = 10 + ph * 30, y = h + 4 + ph * 60;
        for (let i = 0; i < 12; i++) { const a0 = i / 12 * Math.PI * 2, a1 = (i + 1) / 12 * Math.PI * 2; segs.push(dep.x + Math.sin(a0) * R, y, dep.z + Math.cos(a0) * R, dep.x + Math.sin(a1) * R, y, dep.z + Math.cos(a1) * R); }
        g.globalAlpha *= 1 - ph; Vector.lines3(g, cam, segs, C.yellow, 1.5); g.globalAlpha = base * fade(dist);
      }
    }
  }

  function drawLine(l, now) {
    const p = Logic.linePoints(l), segs = [];
    for (let i = 0; i + 5 < p.length; i += 3) segs.push(p[i], p[i + 1], p[i + 2], p[i + 3], p[i + 4], p[i + 5]);
    Vector.lines3(g, cam, segs, Vector.rgba(C.white, 0.8), 1.2);
    const ax = l.b[0] - l.a[0], az = l.b[2] - l.a[2], al = Math.hypot(ax, az), ux = ax / al, uz = az / al;
    const cols = [C.pink, C.cyan, C.yellow, C.lime];
    for (let i = 3; i < p.length - 3; i += 3) { // clothes hanging in the line's plane, swaying
      const x = p[i], y = p[i + 1], z = p[i + 2], sw = Math.sin(now / 300 + i) * 1.5, k = i / 3;
      const P2 = (u, v) => [x + ux * u + sw * uz * 0.2, y - v, z + uz * u];
      const shirt = k % 2 ? [[-4, 0], [-5, 4], [-3, 4], [-3, 10], [3, 10], [3, 4], [5, 4], [4, 0], [-4, 0]] : [[-1, 0], [-1, 8], [2, 9]];
      const sg = [];
      for (let j = 0; j + 1 < shirt.length; j++) { const a = P2(shirt[j][0] + sw, shirt[j][1]), b = P2(shirt[j + 1][0] + sw, shirt[j + 1][1]); sg.push(...a, ...b); }
      Vector.lines3(g, cam, sg, cols[k % 4], 1.2);
    }
  }

  function drawBird(b, now) {
    const sp = Math.hypot(b.vx, b.vz) || 1, fx_ = b.vx / sp, fz = b.vz / sp, rx = fz, rz = -fx_, fl = Math.sin(now / 80 + b.ph) * 3;
    const segs = [b.x - rx * 7, b.y + fl, b.z - rz * 7, b.x, b.y, b.z, b.x, b.y, b.z, b.x + rx * 7, b.y + fl, b.z + rz * 7, b.x, b.y, b.z, b.x + fx_ * 3, b.y, b.z + fz * 3];
    Vector.lines3(g, cam, segs, b.hit ? C.white : C.magenta, 1.6);
  }

  // Target window: brackets on the wall, dashed dock box, and a beam up into the sky (drawn over everything).
  function drawTarget(now) {
    if (!s.pkg) return;
    const w = s.pkg.win, z = w.zone, on = blink(now, 260), ox = w.nz ? 4.5 : 0, oz = w.nx ? 4.5 : 0;
    const win = [w.x - ox, w.y - 6, w.z - oz, w.x + ox, w.y - 6, w.z + oz, w.x + ox, w.y - 6, w.z + oz, w.x + ox, w.y + 6, w.z + oz,
      w.x + ox, w.y + 6, w.z + oz, w.x - ox, w.y + 6, w.z - oz, w.x - ox, w.y + 6, w.z - oz, w.x - ox, w.y - 6, w.z - oz];
    Vector.lines3(g, cam, win, C.magenta, on ? 2.8 : 1.8);
    g.setLineDash([8, 10]);
    Vector.lines3(g, cam, [w.x + w.nx * 2, w.y + 8, w.z + w.nz * 2, w.x + w.nx * 2, s.ceil + 120, w.z + w.nz * 2], Vector.rgba(C.magenta, 0.7), 1.6);
    const pulse = 0.55 + 0.45 * Math.sin(now / 150);
    g.globalAlpha *= pulse;
    g.setLineDash([5, 5]);
    Vector.lines3(g, cam, Vector.box3([], z.x0, z.y0, z.z0, z.x1, z.y1, z.z1), C.yellow, 1.4);
    g.setLineDash([]);
    g.globalAlpha /= pulse;
    const q = cam.project((z.x0 + z.x1) / 2, z.y1 + 6, (z.z0 + z.z1) / 2);
    if (q) Vector.text(g, t.drop, q[0], q[1], 9, C.yellow, { align: 'center' });
  }

  function drawWind() {
    const gst = s.gust, d = s.drone;
    if (gst) {
      const e = Math.sin(Math.PI * gst.t / gst.dur), str = Math.hypot(gst.wx, gst.wz), ux = gst.wx / str, uz = gst.wz / str;
      if (streaks.length < 40 && Math.random() < 0.7) streaks.push({ x: d.x - ux * 120 + (Math.random() - 0.5) * 200, y: d.y + (Math.random() - 0.5) * 70, z: d.z - uz * 120 + (Math.random() - 0.5) * 200, life: 1 });
      const segs = [];
      for (const st of streaks) { st.x += ux * 4 * (1 + e); st.z += uz * 4 * (1 + e); st.life -= 1 / 80; segs.push(st.x, st.y, st.z, st.x - ux * 22, st.y, st.z - uz * 22); }
      g.globalAlpha *= 0.3 + 0.7 * e; Vector.lines3(g, cam, segs, C.cyan, 1.2, false); g.globalAlpha /= 0.3 + 0.7 * e;
    }
    streaks = streaks.filter(st => st.life > 0 && gst);
  }

  // Drone mesh in local space (x right, y up, z forward), banked into turns, pitched by speed.
  const MESH = (() => {
    const m = Vector.box3([], -4, -1.5, -5, 4, 1.5, 5);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) m.push(sx * 3, 0, sz * 3, sx * 9, 0.8, sz * 9);
    m.push(-1.5, 1.5, 5, 0, 1.5, 7, 0, 1.5, 7, 1.5, 1.5, 5); // nose arrow
    return m;
  })();
  function drawDrone(now) {
    const d = s.drone;
    if (!d.alive) return;
    const fwdV = d.vx * Math.sin(d.yaw) + d.vz * Math.cos(d.yaw), bank = -d.yawRate * 0.18, pitch = -fwdV / P.V_MAX * 0.25;
    const cy = Math.cos(d.yaw), sy = Math.sin(d.yaw), cb = Math.cos(bank), sb = Math.sin(bank), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const W3 = (x, y, z) => { // local → world: pitch (x axis), bank (z axis), yaw
      const y1 = y * cp - z * sp, z1 = y * sp + z * cp, x2 = x * cb - y1 * sb, y2 = x * sb + y1 * cb;
      return [d.x + x2 * cy + z1 * sy, d.y + y2, d.z - x2 * sy + z1 * cy];
    };
    const tr = m => { const o = []; for (let i = 0; i < m.length; i += 3) o.push(...W3(m[i], m[i + 1], m[i + 2])); return o; };
    // drop line + shadow on whatever is below: tells you your height
    const under = s.buildings.find(b => d.x > b.x0 && d.x < b.x1 && d.z > b.z0 && d.z < b.z1), gy = under ? under.h : 0;
    g.setLineDash([2, 4]);
    Vector.lines3(g, cam, [d.x, d.y - 2, d.z, d.x, gy + 0.5, d.z], Vector.rgba(C.cyan, 0.5), 1);
    g.setLineDash([]);
    Vector.lines3(g, cam, [d.x - 5, gy + 0.5, d.z, d.x + 5, gy + 0.5, d.z, d.x, gy + 0.5, d.z - 5, d.x, gy + 0.5, d.z + 5], Vector.rgba(C.cyan, 0.6), 1.2);
    Vector.lines3(g, cam, tr(MESH), C.white, 1.6);
    const spin = now / 25, rotors = [];
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      for (let i = 0; i < 8; i++) { const a0 = i / 8 * Math.PI * 2, a1 = (i + 1) / 8 * Math.PI * 2; rotors.push(sx * 9 + Math.sin(a0) * 4, 1, sz * 9 + Math.cos(a0) * 4, sx * 9 + Math.sin(a1) * 4, 1, sz * 9 + Math.cos(a1) * 4); }
      if (d.bat > 0) { const a = spin * sx; rotors.push(sx * 9 - Math.sin(a) * 4, 1.2, sz * 9 - Math.cos(a) * 4, sx * 9 + Math.sin(a) * 4, 1.2, sz * 9 + Math.cos(a) * 4); }
    }
    Vector.lines3(g, cam, tr(rotors), d.bat > 0 ? C.cyan : C.red, 1.4);
    if (s.pkg) { // package on a short tether
      const cond = s.pkg.cond, col = cond > 0.75 ? C.yellow : cond > 0.5 ? C.orange : C.red;
      const pk = Vector.box3([], -2.5, -10, -2.5, 2.5, -5, 2.5);
      pk.push(0, -1.5, 0, 0, -5, 0, -2.5, -10, -2.5, 2.5, -5, 2.5);
      Vector.lines3(g, cam, tr(pk), col, 1.4);
    }
    const lamp = d.bat < 20 && blink(now, 200) ? C.red : C.green;
    Vector.lines3(g, cam, tr([-0.8, 1.6, -5, 0.8, 1.6, -5]), lamp, 2);
    if (s.dock > 0) { // dock progress ring, screen space
      const q = cam.project(d.x, d.y, d.z);
      if (q) {
        const f = Math.min(1, s.dock / P.DOCK_T), r = Math.max(22, 900 / q[2]);
        Vector.circle(g, q[0], q[1], r, Vector.rgba(C.yellow, 0.3), 1.2);
        Vector.circle(g, q[0], q[1], r, C.yellow, 2.6, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2);
      }
    }
  }

  function drawStick() {
    if (!touch) return;
    const dx = touch.x - touch.ox, dy = touch.y - touch.oy, m = Math.hypot(dx, dy), k = m > STICK_PX ? STICK_PX / m : 1;
    g.globalAlpha *= 0.6;
    Vector.circle(g, touch.ox, touch.oy, STICK_PX, Vector.rgba(C.cyan, 0.5), 1.2);
    Vector.circle(g, touch.ox + dx * k, touch.oy + dy * k, 16, C.cyan, 1.6);
    g.globalAlpha /= 0.6;
  }

  // Pointer to the target window (or the nearest depot) when it isn't on screen.
  function drawArrow(now) {
    if (!s.drone.alive) return;
    const d = s.drone;
    const goal = s.pkg ? { x: (s.pkg.win.zone.x0 + s.pkg.win.zone.x1) / 2, y: s.pkg.win.y, z: (s.pkg.win.zone.z0 + s.pkg.win.zone.z1) / 2 }
      : s.depots.reduce((a, b) => Math.hypot(b.x - d.x, b.z - d.z) < Math.hypot(a.x - d.x, a.z - d.z) ? b : a);
    const col = s.pkg ? C.magenta : C.yellow, v = cam.view(goal.x, goal.y, goal.z), m = 36, yTop = top + 120;
    let q = v[2] > 1 ? cam.toScreen(v) : null;
    const dist = Math.round(Math.hypot(goal.x - d.x, goal.y - d.y, goal.z - d.z) / 4);
    const dy = Math.round((goal.y - d.y) / 4);
    if (!q || q[0] < m || q[0] > W - m || q[1] < yTop || q[1] > H - m) {
      let dx = v[0], dyy = -v[1];
      if (v[2] <= 1) { dx = v[0] || 1e-3; dyy = Math.abs(dyy) < 1 ? 0 : dyy; if (Math.abs(dx) < 1) dx = 1; }
      const cx = W / 2, cy = H * 0.5, sc = Math.min((W / 2 - m) / Math.abs(dx || 1e-6), (dyy < 0 ? cy - yTop : H - m - cy) / Math.abs(dyy || 1e-6));
      const ax = cx + dx * sc, ay = cy + dyy * sc, ang = Math.atan2(dyy, dx), pulse = 1 + 0.15 * Math.sin(now / 120);
      Vector.shape(g, [14, 0, -8, -9, -4, 0, -8, 9], ax, ay, ang, pulse, col, 2.2, true);
      Vector.text(g, dist + 'M', ax - Math.cos(ang) * 28, ay - Math.sin(ang) * 28 - 4, 9, col, { align: 'center' });
    } else if (s.pkg && Math.abs(dy) > 2) { // on screen: show how far up/down the window is
      Vector.shape(g, [0, -6, 5, 2, -5, 2], q[0] + 22, q[1], dy > 0 ? 0 : Math.PI, 1, col, 1.6, true);
      Vector.text(g, Math.abs(dy) + 'M', q[0] + 30, q[1] - 4, 9, col);
    }
  }

  const BODY_ICON = [[-9, -1, 9, -1, 6, 5, -6, 5, -9, -1], [-14, -4, 14, -4]];
  function drawHud(now) {
    const y0 = top + 16, d = s.drone;
    const sz = 22 * (1 + scoreBump * 0.25);
    Vector.text(g, '$' + s.score, 16, y0 + (22 - sz) / 2, sz, C.yellow);
    Vector.text(g, `${t.best} $${best}`, 16, y0 + 32, 9, Vector.rgba(C.yellow, 0.7));
    for (let i = 0; i < P.LIVES; i++) Vector.shape(g, BODY_ICON, 26 + i * 28, y0 + 60, 0, 0.8, i < s.lives ? C.white : Vector.rgba(C.white, 0.2), 1.4);
    if (s.pkg) {
      const left = Math.max(0, s.pkg.left), red = left < 5;
      if (!red || blink(now, 250)) Vector.text(g, left.toFixed(1), W / 2, y0, 24, red ? C.red : C.cyan, { align: 'center' });
      Vector.text(g, `${t.pkg} ${Math.round(s.pkg.cond * 100)}%`, W / 2, y0 + 32, 9, s.pkg.cond < 0.75 ? C.orange : Vector.rgba(C.cyan, 0.8), { align: 'center' });
    } else if (d.alive && blink(now, 600)) Vector.text(g, t.toDepot, W / 2, y0 + 96, 11, C.yellow, { align: 'center' });
    const bw = 56, bh = 18, bx = W - 16 - bw, by = y0 + 52, col = d.bat < 20 ? C.red : d.bat < 45 ? C.orange : C.green;
    Vector.rect(g, bx, by, bw, bh, col, 1.6);
    Vector.line(g, bx + bw + 3, by + 5, bx + bw + 3, by + bh - 5, col, 2);
    const bars = Math.ceil(d.bat / 20);
    g.beginPath();
    for (let i = 0; i < bars; i++) { const x = bx + 5 + i * 10; g.moveTo(x + 1, by + 4); g.lineTo(x + 1, by + bh - 4); g.moveTo(x + 5, by + 4); g.lineTo(x + 5, by + bh - 4); }
    if (bars && (d.bat >= 20 || blink(now, 250))) Vector.glow(g, col, 1.4);
    const charging = d.ground && s.depots.some(p => d.ground === 'roof' + p.b) && d.bat < 100;
    Vector.text(g, charging ? t.charging : t.bat, bx + bw, by + bh + 8, 9, charging && blink(now, 300) ? C.green : Vector.rgba(col, 0.8), { align: 'right' });
    Vector.text(g, `ALT ${Math.round(d.y / 4)}M`, bx + bw, by + bh + 22, 9, Vector.rgba(C.cyan, 0.7), { align: 'right' });
  }

  const fit = (str, max) => Math.min(max, (W - 32) * 6 / (Vector.norm(str).length * 6 - 2));
  function drawScreen(now) {
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = mode === 'title' ? 'rgba(0,0,0,0.72)' : 'rgba(0,0,0,0.65)'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    const cx = W / 2;
    if (mode === 'title') {
      const size = Math.min(...t.title.map(l => fit(l, 52))) * 0.88; // leave room for the glow
      t.title.forEach((line, i) => Vector.text(g, line, cx, H * 0.14 + i * size * 1.4, size, i ? C.magenta : C.cyan, { align: 'center', width: 3 }));
      const hs = Math.min(...t.howto.filter(Boolean).map(l => fit(l, 11)));
      t.howto.forEach((line, i) => Vector.text(g, line, cx, H * 0.4 + i * hs * 2, hs, i < 4 ? C.white : C.yellow, { align: 'center' }));
      if (best) Vector.text(g, `${t.best} $${best}`, cx, H * 0.67, 12, C.yellow, { align: 'center' });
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
  view = Vector.screen(cv, onResize);
  const { g } = view;
  if (seed) window.DS = { get s() { return s; }, get cam() { return cam; }, set camYaw(v) { camYaw = v; } }; // ?seed=N: debug/poster hook
  start(); requestAnimationFrame(frame);
})();
