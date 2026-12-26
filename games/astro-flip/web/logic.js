// Astro Flip rules + physics. Pure (no DOM), so tests/logic.test.js runs it in node.
// World units = art pixels: the table is W×H, y grows downwards.
(function (root) {
  const W = 120, H = 212, CX = 56;
  const G = 150;              // gravity along the table, units/s²
  const R = 2.5;              // ball radius
  const SUB = 8;              // physics substeps per 1/60 s
  const MAXV = 420;
  const BALLS = 3, SAVE_S = 8, MAX_MULT = 5;
  const FL = { len: 16, r: 2, rest: 0.5, up: -0.5, upW: 24, downW: 14 };
  const PTS = { bumper: 100, sling: 10, lane: 500, target: 250, bank: 5000, orbit: 1000, lanes: 2000 };

  // ---- table geometry -------------------------------------------------------
  const walls = []; // capsules {a:[x,y], b:[x,y], r, e (bounce), kick, oneWay:[nx,ny], tag}
  const seg = (a, b, o = {}) => walls.push({ a, b, r: 1, e: 0.45, kick: 0, ...o });
  const chain = (pts, o) => { for (let i = 1; i < pts.length; i++) seg(pts[i - 1], pts[i], o); };
  const mx = p => [2 * CX - p[0], p[1]]; // mirror across the table centre

  // Top arc: one dome over the playfield and the plunger lane.
  const ARC = { x: 60.5, y: 60, r: 55.5 };
  const arc = [];
  for (let i = 0; i <= 28; i++) {
    const a = Math.PI + Math.PI * i / 28;
    arc.push([ARC.x + Math.cos(a) * ARC.r, ARC.y + Math.sin(a) * ARC.r]);
  }
  chain(arc);
  seg([5, 60], [5, H + 10]);            // left outer wall (outlane drains below)
  seg([116, 60], [116, 206]);           // right outer wall of the plunger lane
  seg([107, 64], [107, H + 10]);        // plunger lane inner wall
  const arcY = x => ARC.y - Math.sqrt(ARC.r * ARC.r - (x - ARC.x) ** 2);
  // One-way gate at the lane mouth: a ball coming round the dome can't fall back into the lane.
  seg([107, arcY(107) + 1], [107, 64], { oneWay: [-1, 0] });
  // Top rollover lane dividers.
  const LANES = [42, 56, 70];
  for (const x of [35, 49, 63, 77]) seg([x, 30], [x, 40], { r: 1.2 });
  // Left orbit lane wall: shots up the left side loop over the dome.
  // It ends above a deflector that drops returning balls into the left inlane, not the outlane.
  seg([17, 64], [17, 100], { r: 1.2 });
  seg([5, 112], [14, 121], { e: 0.1 });
  // Inlane guides.
  const guideL = [[11, 127], [11, 160], [33, 177]];
  chain(guideL); chain(guideL.map(mx));
  // Slingshots: the inner edge kicks.
  const slingL = [[20, 140], [20, 156], [30, 166]];
  for (const s of [slingL, slingL.map(mx)]) {
    seg(s[0], s[1]); seg(s[1], s[2]);
    seg(s[0], s[2], { e: 0.6, kick: 90, tag: 'sling' });
  }
  // Pop bumpers (circles = zero-length capsules).
  const BUMPERS = [[40, 62], [72, 62], [56, 80]].map(([x, y]) => ({ a: [x, y], b: [x, y], r: 6, e: 0.5, kick: 150, tag: 'bumper' }));
  // Drop target bank "COMET": hit all five for multiball.
  const TARGETS = [40, 48, 56, 64, 72].map(x => ({ a: [x - 3, 112], b: [x + 3, 112], r: 1.5, e: 0.3, kick: 30, tag: 'target' }));
  const PIVOTS = [[35, 178], mx([35, 178])];
  const PLUNGER = { x: 111.5, y: 202 };

  // ---- vector helpers -------------------------------------------------------
  function closest(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / L)) : 0;
    return [a[0] + dx * t, a[1] + dy * t];
  }
  // Resolve ball vs capsule. sv = surface velocity at the contact (moving flippers). Returns true on impact.
  function collide(ball, w, sv) {
    if (w.off) return false;
    const q = closest(ball, w.a, w.b);
    let nx = ball.x - q[0], ny = ball.y - q[1];
    const d = Math.hypot(nx, ny), min = R + w.r;
    if (d >= min || d === 0) return false;
    nx /= d; ny /= d;
    if (w.oneWay && nx * w.oneWay[0] + ny * w.oneWay[1] <= 0) return false;
    ball.x = q[0] + nx * min; ball.y = q[1] + ny * min;
    const svx = sv ? sv[0] : 0, svy = sv ? sv[1] : 0;
    const rx = ball.vx - svx, ry = ball.vy - svy, vn = rx * nx + ry * ny;
    if (vn >= 0) return false;
    ball.vx = rx - (1 + w.e) * vn * nx + svx + nx * w.kick;
    ball.vy = ry - (1 + w.e) * vn * ny + svy + ny * w.kick;
    return -vn > 25 || w.kick > 0; // ignore resting contact for scoring/sfx
  }

  // ---- state ----------------------------------------------------------------
  function create() {
    const s = {
      score: 0, ball: 1, mult: 1, over: false, time: 0, saveUntil: 0,
      balls: [], left: false, right: false, plunging: false, charge: 0,
      flippers: PIVOTS.map((p, i) => ({ p, side: i, ang: 0, w: 0 })),
      lanes: [false, false, false], targets: TARGETS.map(() => false),
      multiball: false, tilted: false, nudges: [], orbitArmed: false, events: [],
    };
    for (const f of s.flippers) f.ang = restAngle(f);
    serve(s);
    return s;
  }
  const restAngle = f => (f.side ? Math.PI - FL.rest : FL.rest);
  const upAngle = f => (f.side ? Math.PI - FL.up : FL.up);
  const tip = f => [f.p[0] + Math.cos(f.ang) * FL.len, f.p[1] + Math.sin(f.ang) * FL.len];

  function serve(s) {
    s.balls.push({ x: PLUNGER.x, y: PLUNGER.y - R, vx: 0, vy: 0 });
  }
  const inLane = b => b.x > 107 && b.y > 150;

  function award(s, kind, x, y, base = PTS[kind]) {
    const pts = base * s.mult * (s.multiball ? 2 : 1);
    s.score += pts;
    const ev = { type: kind, x, y, pts };
    s.events.push(ev);
    return ev;
  }

  // ---- input ----------------------------------------------------------------
  function flip(s, side, down) {
    if (s.tilted && down) return;
    const was = side ? s.right : s.left;
    if (side) s.right = down; else s.left = down;
    if (down && !was) {
      s.events.push({ type: 'flip', side });
      // Lane change: each flip rotates the lit rollover lanes (classic aiming trick).
      const l = s.lanes;
      s.lanes = side ? [l[2], l[0], l[1]] : [l[1], l[2], l[0]];
    }
  }
  function plunge(s, down) {
    if (down) { s.plunging = true; return; }
    if (!s.plunging) return;
    s.plunging = false;
    let launched = false;
    for (const b of s.balls) if (inLane(b) && b.y > PLUNGER.y - 10) {
      b.vy = -(240 + 170 * s.charge); launched = true;
    }
    if (launched) {
      s.events.push({ type: 'launch', power: s.charge });
      if (s.saveUntil <= s.time) s.saveUntil = s.time + SAVE_S;
    }
    s.charge = 0;
  }
  // Shake the phone (or call with a direction) to bump the table. Three bumps in 5 s = TILT.
  function nudge(s, dir) {
    if (s.over || s.tilted) return;
    for (const b of s.balls) if (!inLane(b)) { b.vx += dir * 40; b.vy -= 30; }
    s.nudges = s.nudges.filter(t => s.time - t < 5).concat(s.time);
    s.events.push({ type: 'nudge', dir, warn: s.nudges.length });
    if (s.nudges.length >= 3) {
      s.tilted = true; s.left = s.right = false;
      s.events.push({ type: 'tilt' });
    }
  }

  // ---- simulation -----------------------------------------------------------
  function step(s, dt) {
    if (s.over) return;
    dt = Math.min(dt, 1 / 30);
    const n = Math.max(1, Math.ceil(dt * 60 * SUB)), h = dt / n;
    for (let i = 0; i < n; i++) substep(s, h);
  }

  function substep(s, h) {
    s.time += h;
    if (s.plunging) s.charge = Math.min(1, s.charge + h);
    for (const f of s.flippers) {
      const pressed = f.side ? s.right : s.left, goal = pressed ? upAngle(f) : restAngle(f);
      const speed = pressed ? FL.upW : FL.downW, d = goal - f.ang;
      const prev = f.ang;
      f.ang = Math.abs(d) <= speed * h ? goal : f.ang + Math.sign(d) * speed * h;
      f.w = (f.ang - prev) / h;
    }
    for (const b of s.balls) {
      const py = b.y;
      b.vy += G * h;
      const v = Math.hypot(b.vx, b.vy);
      if (v > MAXV) { b.vx *= MAXV / v; b.vy *= MAXV / v; }
      b.x += b.vx * h; b.y += b.vy * h;
      if (inLane(b) && b.y > PLUNGER.y - R) { b.y = PLUNGER.y - R; b.vy = 0; b.vx = 0; b.x = PLUNGER.x; }
      for (const w of walls) if (collide(b, w) && w.tag === 'sling') award(s, 'sling', b.x, b.y);
      BUMPERS.forEach((w, i) => { if (collide(b, w)) award(s, 'bumper', w.a[0], w.a[1]).i = i; });
      TARGETS.forEach((w, i) => {
        if (s.targets[i]) return;
        if (collide(b, w)) hitTarget(s, i);
      });
      for (const f of s.flippers) {
        const t = tip(f);
        const cap = { a: f.p, b: t, r: FL.r, e: 0.25, kick: 0 };
        const q = closest(b, f.p, t), rx = q[0] - f.p[0], ry = q[1] - f.p[1];
        collide(b, cap, [-f.w * ry, f.w * rx]);
      }
      sensors(s, b, py);
    }
    drains(s);
  }

  function hitTarget(s, i) {
    s.targets[i] = true;
    const w = TARGETS[i];
    award(s, 'target', w.a[0] + 3, w.a[1]);
    if (s.targets.every(Boolean)) {
      award(s, 'bank', CX, 112);
      s.targets = s.targets.map(() => false);
      startMultiball(s);
    }
  }

  function startMultiball(s) {
    s.multiball = true;
    s.events.push({ type: 'multiball' });
    const b = { x: PLUNGER.x, y: PLUNGER.y - R, vx: 0, vy: -330 }; // auto-launched
    s.balls.push(b);
    s.saveUntil = Math.max(s.saveUntil, s.time + 4);
  }

  function sensors(s, b, py) {
    // Rollover lanes: crossing y = 36 downwards inside a lane lights it.
    if (py < 36 && b.y >= 36) LANES.forEach((x, i) => {
      if (Math.abs(b.x - x) < 6 && !s.lanes[i]) {
        s.lanes[i] = true;
        award(s, 'lane', x, 36);
        if (s.lanes.every(Boolean)) {
          s.lanes = [false, false, false];
          if (s.mult < MAX_MULT) s.mult++;
          award(s, 'lanes', CX, 36);
          s.events.push({ type: 'mult', mult: s.mult });
        }
      }
    });
    // Orbit: going up the left lane past y = 90 arms it; reaching the dome's right side pays it.
    if (b.x < 17 && py > 90 && b.y <= 90 && b.vy < 0) s.orbitArmed = true;
    if (s.orbitArmed && b.x > 95 && b.y < 50) { s.orbitArmed = false; award(s, 'orbit', 96, 40); }
  }

  function drains(s) {
    const before = s.balls.length;
    s.balls = s.balls.filter(b => b.y < H + 6);
    if (s.balls.length === before) return;
    if (s.balls.length > 0) {
      if (s.balls.length === 1 && s.multiball) { s.multiball = false; s.events.push({ type: 'multiballEnd' }); }
      return;
    }
    s.multiball = false;
    if (s.time < s.saveUntil && !s.tilted) {
      s.events.push({ type: 'save' });
      s.saveUntil = 0;
      serve(s);
      return;
    }
    s.events.push({ type: 'drain' });
    s.tilted = false; s.nudges = []; s.lanes = [false, false, false];
    if (s.ball >= BALLS) { s.over = true; s.events.push({ type: 'over', score: s.score }); return; }
    s.ball++;
    serve(s);
  }

  const Logic = {
    W, H, CX, R, G, BALLS, PTS, FL, walls, BUMPERS, TARGETS, LANES, PIVOTS, PLUNGER, ARC, slingL, guideL,
    create, step, flip, plunge, nudge, tip, inLane, startMultiball,
    // Phone shake detector: returns -1/1 when the sideways jolt is big enough (m/s², gravity removed).
    shakeDir(ax, threshold = 7) { return Math.abs(ax) >= threshold ? -Math.sign(ax) : 0; },
  };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
