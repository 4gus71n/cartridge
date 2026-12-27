// Pure game rules for Salvador's Bubbles: no DOM, so tests/logic.test.js can run them in node.
// World units are canvas pixels. A bubble has a kind 1..6 (a number, or a colour index in colour levels).
(function (root) {
  const R = 9;        // bubble radius
  const BALL_R = 8;   // dice/brush ball radius
  const SPEED = 210;  // ball speed, px per second

  // Gentle ramp: numbers 1-3 with few bubbles first, colour levels every third level.
  const SPECS = [
    { mode: 'num', kinds: 3, count: 3 },
    { mode: 'num', kinds: 3, count: 4 },
    { mode: 'color', kinds: 3, count: 4 },
    { mode: 'num', kinds: 4, count: 5 },
    { mode: 'num', kinds: 5, count: 6 },
    { mode: 'color', kinds: 4, count: 6 },
    { mode: 'num', kinds: 6, count: 7 },
    { mode: 'num', kinds: 6, count: 8 },
    { mode: 'color', kinds: 6, count: 8 },
  ];
  function levelSpec(level) {
    const n = Math.max(1, level | 0);
    if (n <= SPECS.length) return SPECS[n - 1];
    return { mode: n % 3 === 0 ? 'color' : 'num', kinds: 6, count: 9 };
  }

  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Bubble slots: 4 rows alternating 4 and 3 columns (honeycomb), inside [0,w] x [top,bottom].
  function slots(w, top, bottom) {
    const out = [], rh = (bottom - top) / 4, cw = w / 4;
    for (let r = 0; r < 4; r++) {
      const cols = r % 2 ? 3 : 4;
      for (let c = 0; c < cols; c++) out.push([Math.round((c + 0.5 + (r % 2) * 0.5) * cw), Math.round(top + (r + 0.5) * rh)]);
    }
    return out;
  }

  // A level: every kind 1..k appears at least once, the rest random; random free slots.
  function makeLevel(level, seed, w, top, bottom) {
    const spec = levelSpec(level), rand = rng(seed);
    const kinds = [];
    for (let k = 1; k <= spec.kinds; k++) kinds.push(k);
    while (kinds.length < spec.count) kinds.push(1 + Math.floor(rand() * spec.kinds));
    const free = slots(w, top, bottom);
    const bubbles = kinds.map(k => {
      const [x, y] = free.splice(Math.floor(rand() * free.length), 1)[0];
      return { x, y, k, phase: rand() * 6.283 };
    });
    return { level, mode: spec.mode, bubbles };
  }

  // The loaded ball always matches a bubble still on screen (0 when none are left).
  function pickBall(bubbles, rand = Math.random) {
    if (!bubbles.length) return 0;
    return bubbles[Math.floor(rand() * bubbles.length)].k;
  }

  // Firing angle from the barrel to a point (0 = straight up, + = right), never lower than ~10° above flat.
  const MAX_ANGLE = 1.25;
  function aimAngle(from, to) {
    const a = Math.atan2(to[0] - from[0], from[1] - to[1]);
    return Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, a));
  }

  // Where a tap aims: a bubble under (or near) the finger, else a matching bubble when the tap is down by the
  // machine (pulling the lever), else the tapped point. Returns { x, y, target } (target = bubble index or -1).
  function aimFor(bubbles, ball, x, y, areaBottom) {
    let best = -1, bd = R + 7;
    bubbles.forEach((b, i) => { const d = Math.hypot(b.x - x, b.y - y); if (d < bd) { bd = d; best = i; } });
    if (best < 0 && y > areaBottom + R) best = bubbles.findIndex(b => b.k === ball);
    if (best >= 0) return { x: bubbles[best].x, y: bubbles[best].y, target: best };
    return { x, y, target: -1 };
  }

  function launch(from, angle, kind) {
    return { x: from[0], y: from[1], vx: Math.sin(angle) * SPEED, vy: -Math.cos(angle) * SPEED, k: kind, through: [] };
  }

  // Move the ball dt seconds (bouncing off the side walls) and test it against the bubbles in small steps.
  // Returns { popped: index | -1, through: [indices newly passed through], gone: bool }.
  // A non-matching bubble never pops: the ball passes through it (reported once).
  function step(ball, bubbles, dt, w) {
    const res = { popped: -1, through: [], gone: false };
    const n = Math.max(1, Math.ceil(SPEED * dt / 2));
    for (let s = 0; s < n; s++) {
      ball.x += ball.vx * dt / n; ball.y += ball.vy * dt / n;
      if (ball.x < BALL_R && ball.vx < 0) { ball.x = BALL_R; ball.vx = -ball.vx; }
      if (ball.x > w - BALL_R && ball.vx > 0) { ball.x = w - BALL_R; ball.vx = -ball.vx; }
      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        if (Math.hypot(b.x - ball.x, b.y - ball.y) > R + BALL_R - 3) continue;
        if (b.k === ball.k) { res.popped = i; return res; }
        if (!ball.through.includes(b)) { ball.through.push(b); res.through.push(i); }
      }
      if (ball.y < -BALL_R) { res.gone = true; return res; }
    }
    return res;
  }

  const Logic = { R, BALL_R, SPEED, SPECS, levelSpec, rng, slots, makeLevel, pickBall, aimAngle, aimFor, launch, step };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
