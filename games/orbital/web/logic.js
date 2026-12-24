// Orbital rules: pure, no DOM. World is W units wide; y grows downward, so the climb goes to negative y.
(function (root) {
  const W = 400, SPEED = 330;
  function rng(seed) { // mulberry32
    return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  // Planets get smaller, catch zones tighter and drift faster as the score climbs.
  // From the 2nd hop on, some get a guard ring just outside the catch zone: circling UFOs or an
  // asteroid belt with one gap. It only hurts a ship in flight, so it must be timed on the way in and out.
  function planet(r, prev, n) {
    const size = Math.max(14, 30 - n * 0.6) + r() * 8;
    const gap = 190 + r() * 80 + Math.min(n, 30) * 2;
    const x = 70 + r() * (W - 140);
    const p = { x, y: prev ? prev.y - gap : 0, r: size, orbit: size + 26, catch: size + Math.max(40, 78 - n * 1.5),
      vx: n > 6 ? (r() < 0.5 ? -1 : 1) * Math.min(90, 20 + n * 3) : 0, hue: Math.floor(r() * 360), look: Math.floor(r() * 3), hazard: null };
    if (n >= 2 && !(prev && prev.hazard) && r() < Math.min(0.6, 0.25 + n * 0.02)) {
      const dir = r() < 0.5 ? -1 : 1, rad = p.catch + 8;
      p.hazard = r() < 0.5
        ? { kind: 'ufo', rad, n: n < 10 ? 1 : 2, speed: dir * (1.1 + r() * 0.6 + Math.min(n, 30) * 0.02), phase: r() * 6.28 }
        : belt(rad, Math.max(0.75, 1.3 - n * 0.02), dir * (0.45 + r() * 0.35), r() * 6.28);
    }
    return p;
  }

  // Rocks every 14 units: closer than a rock's hit reach, so the gap is the only way through.
  function belt(rad, gap, speed, phase) {
    return { kind: 'belt', rad, n: Math.ceil((Math.PI * 2 - gap) * rad / 14) + 1, gap, speed, phase };
  }

  // World positions of a planet's hazards at time t: [{ x, y, size }].
  function hazards(p, t) {
    const h = p.hazard;
    if (!h) return [];
    const a0 = h.phase + h.speed * t, out = [];
    if (h.kind === 'ufo') {
      for (let i = 0; i < h.n; i++) { const a = a0 + i * Math.PI; out.push({ x: p.x + Math.cos(a) * h.rad, y: p.y + Math.sin(a) * h.rad, size: 8 }); }
    } else {
      const span = Math.PI * 2 - h.gap; // rocks spread over the ring minus the gap
      for (let i = 0; i < h.n; i++) { const a = a0 + h.gap / 2 + span * i / (h.n - 1); out.push({ x: p.x + Math.cos(a) * h.rad, y: p.y + Math.sin(a) * h.rad, size: 6 }); }
    }
    return out;
  }

  function create(seed) {
    const r = rng(seed);
    const s = { r, t: 0, planets: [], cur: 0, score: 0, dead: false, perfect: false, events: [],
      ship: { mode: 'orbit', a: Math.PI / 2, dir: 1, rad: 0, x: 0, y: 0, vx: 0, vy: 0 } };
    s.planets.push(planet(r, null, 0));
    s.planets[0].x = W / 2; s.planets[0].vx = 0;
    while (s.planets.length < 4) s.planets.push(planet(r, s.planets[s.planets.length - 1], s.planets.length));
    s.ship.rad = s.planets[0].orbit;
    place(s);
    return s;
  }

  function place(s) {
    const p = s.planets[s.cur], sh = s.ship;
    sh.x = p.x + Math.cos(sh.a) * sh.rad; sh.y = p.y + Math.sin(sh.a) * sh.rad;
  }

  function launch(s) {
    const sh = s.ship;
    if (sh.mode !== 'orbit' || s.dead) return false;
    sh.mode = 'fly';
    sh.vx = -Math.sin(sh.a) * sh.dir * SPEED; sh.vy = Math.cos(sh.a) * sh.dir * SPEED; // tangent
    sh.from = s.cur; sh.flown = 0;
    return true;
  }

  // Advances the world by dt seconds. Pushes 'capture' | 'crash' | 'lost' into s.events.
  function step(s, dt) {
    if (s.dead) return;
    s.t += dt;
    for (const p of s.planets) if (p.vx) { p.x += p.vx * dt; if (p.x < 40 || p.x > W - 40) p.vx *= -1; }
    const sh = s.ship;
    if (sh.mode === 'orbit') {
      const p = s.planets[s.cur];
      sh.rad += (p.orbit - sh.rad) * Math.min(1, dt * 6);
      sh.a += sh.dir * SPEED / sh.rad * dt * 0.75;
      place(s);
      return;
    }
    sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.flown += SPEED * dt;
    for (const p of s.planets) for (const h of hazards(p, s.t)) {
      if (Math.hypot(sh.x - h.x, sh.y - h.y) < h.size + 4) { s.dead = true; s.hitBy = p.hazard.kind; s.events.push('crash'); return; }
    }
    for (let i = 0; i < s.planets.length; i++) {
      if (i === sh.from) continue;
      const p = s.planets[i], dx = sh.x - p.x, dy = sh.y - p.y, d = Math.hypot(dx, dy);
      if (d < p.r) { s.dead = true; s.events.push('crash'); return; }
      if (d < p.catch && i > sh.from) {
        sh.mode = 'orbit'; sh.a = Math.atan2(dy, dx); sh.rad = d;
        sh.dir = dx * sh.vy - dy * sh.vx > 0 ? 1 : -1; // keep turning the way we were already going
        s.perfect = d < p.orbit + 14;
        s.score += (i - s.cur) * (s.perfect ? 2 : 1);
        s.cur = i;
        while (s.planets.length < s.cur + 4) s.planets.push(planet(s.r, s.planets[s.planets.length - 1], s.planets.length));
        s.events.push('capture');
        return;
      }
    }
    if (sh.x < -20 || sh.x > W + 20 || sh.flown > 700) { s.dead = true; s.events.push('lost'); }
  }

  const Logic = { W, SPEED, rng, planet, belt, create, launch, step, hazards };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
