// Drop Shift rules: pure, no DOM. World units ≈ CSS px at a 380-unit-wide view. y grows UP, the street is y = 0.
(function (root) {
  // Flight tuning (see README "Physics"). The thumb offset from the drone (world units) is the stick:
  // sideways = tilt, up/down = thrust around a hover point a little below the drone (so the finger doesn't hide it).
  const P = {
    G: 340,             // gravity, u/s²
    REACH: 150,         // thumb offset for full tilt / full extra thrust
    NEUTRAL: -50,       // thumb this far below the drone = hover
    TILT_MAX: 0.75,     // rad (~43°)
    TILT_RATE: 6,       // rad/s the frame can rotate
    SPOOL: 10,          // 1/s rotor response
    LIFT: 0.85,         // full-up thumb = +85 % thrust, full-down = −85 %
    T_MAX: 2.1,         // thrust cap, × G
    DRAG_LIN: 0.35, DRAG_QUAD: 0.003,  // light at low speed (drift), firm at top speed (~270 u/s)
    R: 11,              // drone hit radius
    LAND_V: 120,        // touchdown slower than this = landed, no damage
    BUMP_V: 60,         // wall hits slower than this just slide
    CRASH_V: 250,       // any hit at or above this destroys the drone
    BOUNCE: 0.4,
    DOCK_V: 40, DOCK_T: 0.6,
    BAT_DRAIN: 1.8,     // %/s at hover thrust
    BAT_CHARGE: 30,     // %/s on a depot pad
    PICKUP_T: 0.35,
    LIVES: 3,
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function rng(seed) { // mulberry32
    return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  // Difficulty after `d` deliveries: farther targets, tighter timers, gusts from the 2nd package, birds from the 3rd.
  function level(d) {
    const lo = Math.min(1900, 320 + 90 * d);
    return { lo, hi: lo + 700, reqSpeed: Math.min(200, 70 + 8 * d),
      gustEvery: d >= 1 ? Math.max(4, 11 - 0.6 * d) : Infinity, gustStr: Math.min(280, 90 + 16 * d),
      maxBirds: Math.min(6, Math.floor(d / 2)), birdEvery: Math.max(1.5, 5 - 0.25 * d), birdSpeed: 70 + 4 * d };
  }
  const deadline = (dist, d) => Math.round((Math.max(4, 8 - d * 0.4) + dist / level(d).reqSpeed) * 10) / 10;
  const basePay = dist => 50 + Math.round(dist / 10);
  // Speed tip: up to 60 % of base for an instant delivery. Soft tip: up to 40 for a dead-still hover.
  function pay(pkg, avgSpeed) {
    const base = basePay(pkg.dist);
    const speedTip = Math.round(base * 0.6 * clamp(pkg.left / pkg.deadline, 0, 1));
    const softTip = Math.round(40 * clamp(1 - avgSpeed / P.DOCK_V, 0, 1));
    return { base, speedTip, softTip, total: Math.round((base + speedTip + softTip) * pkg.cond) };
  }

  // A street of towers with alleys between them. Edge windows open onto the alleys and have a balcony:
  // those are the delivery targets. Laundry lines hang across some alleys.
  function city(r) {
    const buildings = [];
    let x = 160;
    for (let i = 0; i < 11; i++) {
      const w = Math.round(130 + r() * 90), h = Math.round((420 + r() * 900) / 10) * 10;
      buildings.push({ x, w, h, i });
      x += w + Math.round(85 + r() * 80);
    }
    const W = x + 80;
    const depots = [1, 7].map(i => { const b = buildings[i]; b.h = 380 + Math.round(r() * 8) * 10; return { b: i, x: b.x + b.w / 2, y: b.h, w: 70 }; });
    const lines = [];
    for (let i = 0; i + 1 < buildings.length; i++) {
      const a = buildings[i], b = buildings[i + 1], top = Math.min(a.h, b.h) - 140;
      if (top > 180 && r() < 0.55) lines.push({ x0: a.x + a.w, x1: b.x, y: Math.round(140 + r() * (top - 140)), sag: 16 + r() * 14 });
    }
    const windows = [];
    for (const b of buildings) {
      for (const side of [-1, 1]) {
        const wall = side < 0 ? b.x : b.x + b.w;
        for (let y = 90; y < b.h - 50; y += 80) {
          // Nothing at or below a laundry line: you can't get under one (it spans the alley).
          if (lines.some(l => (l.x0 === wall || l.x1 === wall) && y < l.y + 60)) continue;
          const z = side < 0 ? [wall - 46, wall - P.R] : [wall + P.R, wall + 46];
          windows.push({ b: b.i, side, x: wall, y, zone: { x0: z[0], x1: z[1], y0: y - 18, y1: y + 18 } });
        }
      }
    }
    const maxH = Math.max(...buildings.map(b => b.h));
    return { W, buildings, depots, lines, windows, ceil: maxH + 320 };
  }

  function create(seed) {
    const r = rng(seed);
    const s = Object.assign(city(r), { r, t: 0, lives: P.LIVES, score: 0, delivered: 0, over: false, events: [],
      pkg: null, dock: 0, dockT: 0, dockV: 0, pad: 0, strand: 0, respawn: 0, birds: [], gust: null, gustIn: 6, birdIn: 4 });
    spawn(s, s.depots[0]);
    return s;
  }
  function spawn(s, dep) {
    s.drone = { x: dep.x, y: dep.y + P.R, vx: 0, vy: 0, tilt: 0, thrust: 0, bat: 100, alive: true, ground: 'roof' + dep.b, wasGround: true };
    s.strand = 0; s.pad = 0;
  }
  const ev = (s, type, extra) => s.events.push(Object.assign({ type }, extra));

  function loseLife(s, type, extra) {
    s.pkg = null; s.dock = 0;
    s.lives--;
    ev(s, type, extra);
    if (s.lives <= 0) { s.over = true; ev(s, 'over'); }
  }
  function crash(s, why) {
    const d = s.drone;
    d.alive = false; d.thrust = 0;
    s.respawn = 1.4;
    loseLife(s, 'crash', { why, x: d.x, y: d.y });
  }
  function damage(s, amount) {
    if (s.pkg) s.pkg.cond = Math.max(0.3, s.pkg.cond - amount);
  }

  function wind(s, y) {
    const g = s.gust;
    return g && y > g.y0 && y < g.y1 ? g.dir * g.str * Math.sin(Math.PI * g.t / g.dur) : 0;
  }

  function hazards(s, dt) {
    const L = level(s.delivered), dr = s.drone;
    if (s.gust) { if ((s.gust.t += dt) > s.gust.dur) s.gust = null; }
    else if ((s.gustIn -= dt) <= 0 && L.gustEvery < Infinity) {
      s.gustIn = L.gustEvery + s.r() * 4;
      const y = dr.y + (s.r() - 0.5) * 200;
      s.gust = { y0: y - 150, y1: y + 150, dir: s.r() < 0.5 ? -1 : 1, str: L.gustStr, t: 0, dur: 2.8 };
      ev(s, 'gust', { dir: s.gust.dir });
    }
    for (const b of s.birds) { b.x += b.vx * dt; b.y = b.y0 + Math.sin(s.t * 3 + b.ph) * 12; }
    s.birds = s.birds.filter(b => Math.abs(b.x - dr.x) < 800);
    if (s.birds.length < L.maxBirds && (s.birdIn -= dt) <= 0) {
      s.birdIn = L.birdEvery + s.r() * 2;
      const side = s.r() < 0.5 ? -1 : 1, y0 = Math.max(70, dr.y + (s.r() - 0.5) * 260);
      s.birds.push({ x: dr.x + side * 440, y0, y: y0, vx: -side * (L.birdSpeed + s.r() * 40), ph: s.r() * 6, hit: false });
    }
  }

  // Flight distance: climb over every tower in between, cross, drop down to the window.
  function route(s, from, to) {
    const lo = Math.min(from.x, to.x), hi = Math.max(from.x, to.x);
    const top = Math.max(from.y, ...s.buildings.filter(b => b.x < hi && b.x + b.w > lo).map(b => b.h)) + 40;
    return Math.round((top - from.y) + (hi - lo) + (top - to.y));
  }
  function pickTarget(s, from) {
    const L = level(s.delivered);
    const all = s.windows.map(w => ({ w, dist: route(s, from, w) }));
    let pool = all.filter(o => o.dist >= L.lo && o.dist <= L.hi);
    if (!pool.length) pool = all.sort((a, b) => Math.abs(a.dist - L.lo) - Math.abs(b.dist - L.lo)).slice(0, 4);
    return pool[Math.floor(s.r() * pool.length)];
  }
  function pickup(s, dep) {
    const { w, dist } = pickTarget(s, dep);
    const dl = deadline(dist, s.delivered);
    s.pkg = { win: w, dist, deadline: dl, left: dl, cond: 1 };
    s.dock = 0; s.dockT = 0; s.dockV = 0;
    ev(s, 'pickup', { dist });
  }

  // One collision response. n = unit normal pointing out of the surface.
  function contact(s, nx, ny, surf) {
    const d = s.drone, vn = d.vx * nx + d.vy * ny;
    if (vn >= 0) return;
    const imp = -vn;
    if (ny > 0.7 && imp < P.LAND_V) { // touchdown or resting
      d.vx -= vn * nx; d.vy -= vn * ny; d.ground = surf;
      if (!d.wasGround && imp > 30) ev(s, 'land', { imp });
      return;
    }
    if (imp >= P.CRASH_V) return crash(s, 'wall');
    if (imp < P.BUMP_V) { d.vx -= vn * nx; d.vy -= vn * ny; return; }
    d.vx -= (1 + P.BOUNCE) * vn * nx; d.vy -= (1 + P.BOUNCE) * vn * ny;
    damage(s, (imp - P.BUMP_V) / 400);
    ev(s, 'bump', { imp, x: d.x - nx * P.R, y: d.y - ny * P.R });
  }
  function box(s, x0, y0, x1, y1, surf) {
    const d = s.drone, cx = clamp(d.x, x0, x1), cy = clamp(d.y, y0, y1);
    let nx = d.x - cx, ny = d.y - cy;
    const dist = Math.hypot(nx, ny);
    if (dist >= P.R) return;
    if (dist === 0) { nx = 0; ny = 1; d.y = y1 + P.R; } // centre inside (shouldn't happen at these speeds): pop to the roof
    else { nx /= dist; ny /= dist; d.x = cx + nx * P.R; d.y = cy + ny * P.R; }
    contact(s, nx, ny, surf);
  }
  // Sagging line sampled into short segments; springy, light damage, never a crash.
  function linePoints(l) {
    const out = [];
    for (let i = 0; i <= 8; i++) { const k = i / 8; out.push(l.x0 + (l.x1 - l.x0) * k, l.y - l.sag * 4 * k * (1 - k)); }
    return out;
  }
  function hitLine(s, l) {
    const d = s.drone, p = linePoints(l);
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], ay = p[i + 1], bx = p[i + 2], by = p[i + 3], ex = bx - ax, ey = by - ay;
      const k = clamp(((d.x - ax) * ex + (d.y - ay) * ey) / (ex * ex + ey * ey), 0, 1);
      const qx = ax + ex * k, qy = ay + ey * k, dist = Math.hypot(d.x - qx, d.y - qy);
      if (dist >= P.R || dist === 0) continue;
      const nx = (d.x - qx) / dist, ny = (d.y - qy) / dist, vn = d.vx * nx + d.vy * ny;
      d.x = qx + nx * P.R; d.y = qy + ny * P.R;
      if (vn < 0) {
        d.vx -= 1.7 * vn * nx; d.vy -= 1.7 * vn * ny;
        if (-vn > 50) { damage(s, 0.08); ev(s, 'line', { x: qx, y: qy }); }
      }
      return;
    }
  }

  function collide(s) {
    const d = s.drone;
    d.ground = null;
    if (d.x < P.R) { d.x = P.R; d.vx = Math.abs(d.vx) * 0.3; }
    if (d.x > s.W - P.R) { d.x = s.W - P.R; d.vx = -Math.abs(d.vx) * 0.3; }
    if (d.y < P.R) { d.y = P.R; contact(s, 0, 1, 'street'); }
    for (const b of s.buildings) { if (!d.alive) return; box(s, b.x, -1e4, b.x + b.w, b.h, 'roof' + b.i); }
    for (const l of s.lines) hitLine(s, l);
    for (const b of s.birds) {
      if (b.hit || !d.alive) continue;
      const dx = d.x - b.x, dy = d.y - b.y, dist = Math.hypot(dx, dy);
      if (dist < P.R + 9) {
        b.hit = true; b.vx *= -1.8; b.y0 += 50;
        d.vx += dx / (dist || 1) * 130; d.vy += dy / (dist || 1) * 130;
        damage(s, 0.12);
        ev(s, 'bird', { x: b.x, y: b.y });
      }
    }
  }

  // inp = { down, dx, dy }: thumb offset from the drone in world units (y up). Call at ~120 Hz.
  function step(s, dt, inp) {
    if (s.over) return;
    s.t += dt;
    hazards(s, dt);
    const d = s.drone;
    if (!d.alive) {
      if ((s.respawn -= dt) <= 0) spawn(s, s.depots.reduce((a, b) => Math.abs(b.x - d.x) < Math.abs(a.x - d.x) ? b : a));
      return;
    }
    const power = d.bat > 0;
    let tiltT = 0, thrustT = 0;
    if (inp && inp.down && power) {
      const ux = clamp(inp.dx / P.REACH, -1, 1), uy = clamp((inp.dy - P.NEUTRAL) / P.REACH, -1, 1);
      tiltT = ux * P.TILT_MAX;
      thrustT = Math.min(P.T_MAX, (1 + P.LIFT * uy) / Math.cos(d.tilt)) * P.G; // tilt-compensated: level thumb = level flight
    }
    d.tilt += clamp(tiltT - d.tilt, -P.TILT_RATE * dt, P.TILT_RATE * dt);
    d.thrust = power ? d.thrust + (thrustT - d.thrust) * Math.min(1, P.SPOOL * dt) : 0;

    if (d.thrust > 1) {
      const before = d.bat;
      d.bat = Math.max(0, d.bat - P.BAT_DRAIN * d.thrust / P.G * dt);
      if (before >= 25 && d.bat < 25) ev(s, 'lowBattery');
      if (before > 0 && d.bat === 0) ev(s, 'empty');
    }

    let ax = d.thrust * Math.sin(d.tilt), ay = d.thrust * Math.cos(d.tilt) - P.G;
    if (!d.wasGround) ax += wind(s, d.y);
    const k = P.DRAG_LIN + P.DRAG_QUAD * Math.hypot(d.vx, d.vy);
    ax -= d.vx * k; ay -= d.vy * k;
    if (d.y > s.ceil) ay -= (d.y - s.ceil) * 8;
    d.vx += ax * dt; d.vy += ay * dt;
    d.x += d.vx * dt; d.y += d.vy * dt;
    collide(s);
    if (!d.alive) return;
    if (d.ground) d.vx *= 1 - Math.min(1, 8 * dt); // skids to a stop on a roof
    d.wasGround = !!d.ground;

    // Depot pad: charge, and pick up a package after a short settle.
    const dep = s.depots.find(p => d.ground === 'roof' + p.b && Math.abs(d.x - p.x) < p.w / 2);
    if (dep) {
      d.bat = Math.min(100, d.bat + P.BAT_CHARGE * dt);
      if (!s.pkg && (s.pad += dt) >= P.PICKUP_T) pickup(s, dep);
    } else s.pad = 0;
    // Dead battery and resting somewhere that isn't a pad: stranded, the drone is lost.
    if (d.bat === 0 && d.ground && !dep) { if ((s.strand += dt) > 1) crash(s, 'battery'); }
    else s.strand = 0;

    const pk = s.pkg;
    if (!pk || !d.alive) return;
    if (!dep && (pk.left -= dt) <= 0) return loseLife(s, 'expire'); // the clock waits while you charge on the pad
    const z = pk.win.zone, sp = Math.hypot(d.vx, d.vy);
    if (d.x >= z.x0 && d.x <= z.x1 && d.y >= z.y0 && d.y <= z.y1 && sp < P.DOCK_V) {
      if (s.dock === 0) ev(s, 'dockStart');
      s.dock += dt; s.dockT += dt; s.dockV += sp * dt;
      if (s.dock >= P.DOCK_T) {
        const p = pay(pk, s.dockV / s.dockT);
        s.score += p.total; s.delivered++;
        s.pkg = null; s.dock = 0;
        ev(s, 'deliver', Object.assign(p, { x: d.x, y: d.y, cond: pk.cond }));
      }
    } else if (s.dock > 0) {
      s.dock = Math.max(0, s.dock - 2 * dt);
      if (s.dock === 0) { s.dockT = 0; s.dockV = 0; }
    }
  }

  const Logic = { P, rng, route, level, deadline, basePay, pay, city, create, spawn, step, wind, linePoints, pickup };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
