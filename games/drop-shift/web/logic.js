// Drop Shift rules: pure, no DOM. 3D world: x east, z north, y up; the street is y = 0.
// A grid of towers separated by streets. Heading yaw: 0 = +z (north), growing clockwise seen from above.
(function (root) {
  // Flight tuning (see README "Physics"). Input is a virtual stick: ux (−1 left … 1 right), uy (−1 down … 1 up).
  const P = {
    V_MAX: 110,         // forward speed with the finger down, u/s
    ACC: 1.6,           // 1/s: how fast velocity swings onto the heading (low = drift through turns)
    BRAKE: 2.2,         // 1/s: finger up = brake to a hover
    CLIMB: 70,          // max climb/descent, u/s
    V_K: 3,             // 1/s vertical response
    YAW_RATE: 2.4,      // rad/s at full sideways drag
    YAW_K: 8,           // 1/s yaw response
    DEAD: 0.12,         // stick deadzone
    G: 160,             // gravity, only when the battery is dead
    R: 5,               // drone hit radius
    LAND_V: 50,         // touchdown slower than this = landed
    BUMP_V: 28,         // wall hits slower than this just slide
    CRASH_V: 95,        // any hit at or above this destroys the drone
    BOUNCE: 0.4,
    DOCK_V: 14, DOCK_T: 0.6,
    BAT_FLY: 1.6,       // %/s with the finger down
    BAT_HOVER: 0.7,     // %/s hovering
    BAT_CHARGE: 30,     // %/s on a depot pad
    PICKUP_T: 0.35,
    LIVES: 3,
    CELL: 170, NX: 4, NZ: 6,
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dz = v => Math.abs(v) < P.DEAD ? 0 : clamp((v - Math.sign(v) * P.DEAD) / (1 - P.DEAD), -1, 1);

  function rng(seed) { // mulberry32
    return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  // Difficulty after `d` deliveries: farther targets, tighter timers, gusts from the 2nd package, birds from the 3rd.
  function level(d) {
    const lo = Math.min(1100, 220 + 60 * d);
    return { lo, hi: lo + 500, reqSpeed: Math.min(85, 34 + 4 * d),
      gustEvery: d >= 1 ? Math.max(5, 12 - 0.6 * d) : Infinity, gustStr: Math.min(45, 14 + 3 * d),
      maxBirds: Math.min(6, Math.floor(d / 2)), birdEvery: Math.max(1.5, 5 - 0.25 * d), birdSpeed: 40 + 3 * d };
  }
  const deadline = (dist, d) => Math.round((Math.max(4, 8 - d * 0.4) + dist / level(d).reqSpeed) * 10) / 10;
  const basePay = dist => 50 + Math.round(dist / 8);
  // Speed tip: up to 60 % of base for an instant delivery. Soft tip: up to 40 for a dead-still hover.
  function pay(pkg, avgSpeed) {
    const base = basePay(pkg.dist);
    const speedTip = Math.round(base * 0.6 * clamp(pkg.left / pkg.deadline, 0, 1));
    const softTip = Math.round(40 * clamp(1 - avgSpeed / P.DOCK_V, 0, 1));
    return { base, speedTip, softTip, total: Math.round((base + speedTip + softTip) * pkg.cond) };
  }
  const route = (a, b) => Math.round(Math.abs(a.x - b.x) + Math.abs(a.z - b.z) + Math.abs(a.y - b.y));

  // A grid of box towers. Every face has a window grid; the dock zone is a box in the street in front of a window.
  const FACES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function city(r) {
    const buildings = [];
    for (let j = 0; j < P.NZ; j++) for (let i = 0; i < P.NX; i++) {
      const w = 90 + r() * 30, d = 90 + r() * 30, cx = (i + 0.5) * P.CELL + (r() - 0.5) * 14, cz = (j + 0.5) * P.CELL + (r() - 0.5) * 14;
      const h = Math.round((100 + r() * 300) / 10) * 10;
      buildings.push({ i: buildings.length, gx: i, gz: j, x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2, h });
    }
    const depots = [[1, 1], [2, 4]].map(([i, j]) => {
      const b = buildings[j * P.NX + i];
      b.h = 90 + Math.round(r() * 4) * 10;
      return { b: b.i, x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2, y: b.h, r: 24 };
    });
    // Laundry lines across the streets between facing towers.
    const lines = [];
    for (const a of buildings) {
      for (const [di, dj] of [[1, 0], [0, 1]]) {
        const b = buildings.find(o => o.gx === a.gx + di && o.gz === a.gz + dj);
        if (!b || r() > 0.4) continue;
        const top = Math.min(a.h, b.h) - 30;
        if (top < 60) continue;
        const y = Math.round(30 + r() * (top - 30));
        if (di) { const lo = Math.max(a.z0, b.z0) + 10, hi = Math.min(a.z1, b.z1) - 10, z = lo + r() * (hi - lo); lines.push({ a: [a.x1, y, z], b: [b.x0, y, z], sag: 6 + r() * 5 }); }
        else { const lo = Math.max(a.x0, b.x0) + 10, hi = Math.min(a.x1, b.x1) - 10, x = lo + r() * (hi - lo); lines.push({ a: [x, y, a.z1], b: [x, y, b.z0], sag: 6 + r() * 5 }); }
      }
    }
    const windows = [];
    for (const b of buildings) {
      for (const [nx, nz] of FACES) {
        const len = nx ? b.z1 - b.z0 : b.x1 - b.x0;
        for (let u = 14; u < len - 10; u += 22) {
          for (let y = 22; y < b.h - 14; y += 28) {
            const x = nx > 0 ? b.x1 : nx < 0 ? b.x0 : b.x0 + u, z = nz > 0 ? b.z1 : nz < 0 ? b.z0 : b.z0 + u;
            const cx = x + nx * 16, cz = z + nz * 16;
            if (lines.some(l => near(l, cx, y, cz) < 18)) continue;
            const hx = nx ? 10 : 9, hz = nz ? 10 : 9;
            windows.push({ b: b.i, nx, nz, x, y, z, zone: { x0: cx - hx, x1: cx + hx, y0: y - 9, y1: y + 9, z0: cz - hz, z1: cz + hz } });
          }
        }
      }
    }
    const maxH = Math.max(...buildings.map(b => b.h));
    return { WX: P.NX * P.CELL, WZ: P.NZ * P.CELL, buildings, depots, lines, windows, ceil: maxH + 90 };
  }

  // Sagging laundry line sampled into 8 segments: flat [x, y, z, ...].
  function linePoints(l) {
    const out = [];
    for (let i = 0; i <= 8; i++) {
      const k = i / 8;
      out.push(l.a[0] + (l.b[0] - l.a[0]) * k, l.a[1] - l.sag * 4 * k * (1 - k), l.a[2] + (l.b[2] - l.a[2]) * k);
    }
    return out;
  }
  // Distance from (x, y, z) to a line; the closest point is left in near.q.
  function near(l, x, y, z) {
    const p = linePoints(l);
    let best = Infinity;
    for (let i = 0; i + 5 < p.length; i += 3) {
      const ax = p[i], ay = p[i + 1], az = p[i + 2], ex = p[i + 3] - ax, ey = p[i + 4] - ay, ez = p[i + 5] - az;
      const k = clamp(((x - ax) * ex + (y - ay) * ey + (z - az) * ez) / (ex * ex + ey * ey + ez * ez), 0, 1);
      const qx = ax + ex * k, qy = ay + ey * k, qz = az + ez * k, dd = Math.hypot(x - qx, y - qy, z - qz);
      if (dd < best) { best = dd; near.q = [qx, qy, qz]; }
    }
    return best;
  }

  function create(seed) {
    const r = rng(seed);
    const s = Object.assign(city(r), { r, t: 0, lives: P.LIVES, score: 0, delivered: 0, over: false, events: [],
      pkg: null, dock: 0, dockT: 0, dockV: 0, pad: 0, strand: 0, respawn: 0, birds: [], gust: null, gustIn: 6, birdIn: 4 });
    spawn(s, s.depots[0]);
    return s;
  }
  function spawn(s, dep) {
    s.drone = { x: dep.x, y: dep.y + P.R, z: dep.z, vx: 0, vy: 0, vz: 0, yaw: 0, yawRate: 0, bat: 100, alive: true, ground: 'roof' + dep.b, wasGround: true };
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
    d.alive = false;
    s.respawn = 1.4;
    loseLife(s, 'crash', { why, x: d.x, y: d.y, z: d.z });
  }
  function damage(s, amount) { if (s.pkg) s.pkg.cond = Math.max(0.3, s.pkg.cond - amount); }

  function wind(s) {
    const g = s.gust;
    if (!g) return [0, 0];
    const e = Math.sin(Math.PI * g.t / g.dur);
    return [g.wx * e, g.wz * e];
  }

  function hazards(s, dt) {
    const L = level(s.delivered), dr = s.drone;
    if (s.gust) { if ((s.gust.t += dt) > s.gust.dur) s.gust = null; }
    else if ((s.gustIn -= dt) <= 0 && L.gustEvery < Infinity) {
      s.gustIn = L.gustEvery + s.r() * 4;
      const a = s.r() * Math.PI * 2;
      s.gust = { wx: Math.sin(a) * L.gustStr, wz: Math.cos(a) * L.gustStr, t: 0, dur: 3 };
      ev(s, 'gust', { a });
    }
    for (const b of s.birds) { b.x += b.vx * dt; b.z += b.vz * dt; b.y = b.y0 + Math.sin(s.t * 3 + b.ph) * 4; }
    s.birds = s.birds.filter(b => Math.hypot(b.x - dr.x, b.z - dr.z) < 650);
    if (s.birds.length < L.maxBirds && (s.birdIn -= dt) <= 0) {
      s.birdIn = L.birdEvery + s.r() * 2;
      const a = s.r() * Math.PI * 2, x = dr.x + Math.sin(a) * 380, z = dr.z + Math.cos(a) * 380;
      const back = Math.atan2(dr.x - x, dr.z - z) + (s.r() - 0.5) * 0.6, v = L.birdSpeed + s.r() * 20, y0 = Math.max(20, dr.y + (s.r() - 0.5) * 40);
      s.birds.push({ x, z, y0, y: y0, vx: Math.sin(back) * v, vz: Math.cos(back) * v, ph: s.r() * 6, hit: false });
    }
  }

  function pickTarget(s, from) {
    const L = level(s.delivered);
    const all = s.windows.map(w => ({ w, dist: route(from, w) }));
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
  function contact(s, nx, ny, nz, surf) {
    const d = s.drone, vn = d.vx * nx + d.vy * ny + d.vz * nz;
    if (ny > 0.7) d.ground = surf;
    if (vn >= 0) return;
    const imp = -vn;
    if (ny > 0.7 && imp < P.LAND_V) {
      d.vx -= vn * nx; d.vy -= vn * ny; d.vz -= vn * nz;
      if (!d.wasGround && imp > 12) ev(s, 'land', { imp });
      return;
    }
    d.ground = null;
    if (imp >= P.CRASH_V) return crash(s, 'wall');
    if (imp < P.BUMP_V) { d.vx -= vn * nx; d.vy -= vn * ny; d.vz -= vn * nz; return; }
    const k = 1 + P.BOUNCE;
    d.vx -= k * vn * nx; d.vy -= k * vn * ny; d.vz -= k * vn * nz;
    damage(s, (imp - P.BUMP_V) / 160);
    ev(s, 'bump', { imp, x: d.x - nx * P.R, y: d.y - ny * P.R, z: d.z - nz * P.R });
  }
  function box(s, b) {
    const d = s.drone;
    const cx = clamp(d.x, b.x0, b.x1), cy = clamp(d.y, -1e4, b.h), cz = clamp(d.z, b.z0, b.z1);
    let nx = d.x - cx, ny = d.y - cy, nz = d.z - cz;
    const dist = Math.hypot(nx, ny, nz);
    if (dist >= P.R + 0.6) return;
    if (dist === 0) { d.y = b.h + P.R; return contact(s, 0, 1, 0, 'roof' + b.i); } // centre inside: pop to the roof
    nx /= dist; ny /= dist; nz /= dist;
    if (dist < P.R) { d.x = cx + nx * P.R; d.y = cy + ny * P.R; d.z = cz + nz * P.R; contact(s, nx, ny, nz, 'roof' + b.i); }
    else if (ny > 0.7) d.ground = 'roof' + b.i; // resting just on top
  }

  function collide(s) {
    const d = s.drone;
    d.ground = null;
    if (d.x < P.R) { d.x = P.R; d.vx = Math.abs(d.vx) * 0.3; }
    if (d.x > s.WX - P.R) { d.x = s.WX - P.R; d.vx = -Math.abs(d.vx) * 0.3; }
    if (d.z < P.R) { d.z = P.R; d.vz = Math.abs(d.vz) * 0.3; }
    if (d.z > s.WZ - P.R) { d.z = s.WZ - P.R; d.vz = -Math.abs(d.vz) * 0.3; }
    if (d.y > s.ceil) { d.y = s.ceil; d.vy = Math.min(0, d.vy); }
    if (d.y <= P.R + 0.6) { if (d.y < P.R) d.y = P.R; contact(s, 0, 1, 0, 'street'); }
    for (const b of s.buildings) { if (!d.alive) return; box(s, b); }
    for (const l of s.lines) {
      const dist = near(l, d.x, d.y, d.z);
      if (dist >= P.R || dist === 0) continue;
      const [qx, qy, qz] = near.q, nx = (d.x - qx) / dist, ny = (d.y - qy) / dist, nz = (d.z - qz) / dist;
      const vn = d.vx * nx + d.vy * ny + d.vz * nz;
      d.x = qx + nx * P.R; d.y = qy + ny * P.R; d.z = qz + nz * P.R;
      if (vn < 0) {
        d.vx -= 1.7 * vn * nx; d.vy -= 1.7 * vn * ny; d.vz -= 1.7 * vn * nz;
        if (-vn > 20) { damage(s, 0.08); ev(s, 'line', { x: qx, y: qy, z: qz }); }
      }
    }
    for (const b of s.birds) {
      if (b.hit || !d.alive) continue;
      const dx = d.x - b.x, dy = d.y - b.y, dzz = d.z - b.z, dist = Math.hypot(dx, dy, dzz) || 1;
      if (dist < P.R + 5) {
        b.hit = true; b.vx *= -1.5; b.vz *= -1.5; b.y0 += 25;
        d.vx += dx / dist * 50; d.vy += dy / dist * 50; d.vz += dzz / dist * 50;
        damage(s, 0.12);
        ev(s, 'bird', { x: b.x, y: b.y, z: b.z });
      }
    }
  }

  // inp = { down, ux, uy } (stick, −1…1). Call at ~120 Hz.
  function step(s, dt, inp) {
    if (s.over) return;
    s.t += dt;
    hazards(s, dt);
    const d = s.drone;
    if (!d.alive) {
      if ((s.respawn -= dt) <= 0) spawn(s, s.depots.reduce((a, b) => Math.hypot(b.x - d.x, b.z - d.z) < Math.hypot(a.x - d.x, a.z - d.z) ? b : a));
      return;
    }
    const power = d.bat > 0, down = !!(inp && inp.down && power);
    const ux = down ? dz(inp.ux) : 0, uy = down ? dz(inp.uy) : 0;
    d.yawRate += (ux * P.YAW_RATE - d.yawRate) * Math.min(1, P.YAW_K * dt);
    d.yaw += d.yawRate * dt;
    if (power) {
      // Forward while the finger is down; a steep vertical drag or a hard turn slows it (straight up/down, pivot).
      const fwd = down ? P.V_MAX * clamp(1 - Math.abs(uy) / 0.85, 0, 1) * (1 - Math.abs(ux)) : 0;
      const kh = Math.min(1, (down ? P.ACC : P.BRAKE) * dt);
      d.vx += (Math.sin(d.yaw) * fwd - d.vx) * kh;
      d.vz += (Math.cos(d.yaw) * fwd - d.vz) * kh;
      d.vy += (uy * P.CLIMB - d.vy) * Math.min(1, P.V_K * dt);
      const before = d.bat;
      if (!d.wasGround) d.bat = Math.max(0, d.bat - (down ? P.BAT_FLY : P.BAT_HOVER) * dt);
      if (before >= 25 && d.bat < 25) ev(s, 'lowBattery');
      if (before > 0 && d.bat === 0) ev(s, 'empty');
    } else { // dead rotors: it drops
      d.vy -= P.G * dt;
      d.vx *= 1 - 0.5 * dt; d.vz *= 1 - 0.5 * dt;
    }
    if (!d.wasGround) { const [wx, wz] = wind(s); d.vx += wx * dt; d.vz += wz * dt; }
    d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
    collide(s);
    if (!d.alive) return;
    if (d.ground && !down) { d.vx *= 1 - Math.min(1, 8 * dt); d.vz *= 1 - Math.min(1, 8 * dt); }
    d.wasGround = !!d.ground;

    const dep = s.depots.find(p => d.ground === 'roof' + p.b && Math.hypot(d.x - p.x, d.z - p.z) < p.r);
    if (dep) {
      d.bat = Math.min(100, d.bat + P.BAT_CHARGE * dt);
      if (!s.pkg && (s.pad += dt) >= P.PICKUP_T) pickup(s, dep);
    } else s.pad = 0;
    if (d.bat === 0 && d.ground && !dep) { if ((s.strand += dt) > 1) crash(s, 'battery'); }
    else s.strand = 0;

    const pk = s.pkg;
    if (!pk || !d.alive) return;
    if (!dep && (pk.left -= dt) <= 0) return loseLife(s, 'expire'); // the clock waits while you charge on the pad
    const z = pk.win.zone, sp = Math.hypot(d.vx, d.vy, d.vz);
    if (d.x >= z.x0 && d.x <= z.x1 && d.y >= z.y0 && d.y <= z.y1 && d.z >= z.z0 && d.z <= z.z1 && sp < P.DOCK_V) {
      if (s.dock === 0) ev(s, 'dockStart');
      s.dock += dt; s.dockT += dt; s.dockV += sp * dt;
      if (s.dock >= P.DOCK_T) {
        const p = pay(pk, s.dockV / s.dockT);
        s.score += p.total; s.delivered++;
        s.pkg = null; s.dock = 0;
        ev(s, 'deliver', Object.assign(p, { x: d.x, y: d.y, z: d.z, cond: pk.cond }));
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
