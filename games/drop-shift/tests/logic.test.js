const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');
const { P } = L;

const DT = 1 / 120;
const run = (s, secs, inp) => { for (let i = 0; i < secs * 120 && !s.over; i++) L.step(s, DT, typeof inp === 'function' ? inp(s) : inp); };
const HOVER = { down: true, dx: 0, dy: P.NEUTRAL };
// An empty sky: no buildings, lines or ceiling, drone in mid-air.
function sky(seed = 1) {
  const s = L.create(seed);
  Object.assign(s, { buildings: [], lines: [], ceil: 1e9, gustIn: 1e9, birdIn: 1e9 });
  Object.assign(s.drone, { x: 600, y: 900, ground: null, wasGround: false, thrust: P.G });
  return s;
}
// Stick that flies toward a velocity, the way a player's thumb leads the drone.
const toward = (vx, vy) => s => ({ down: true, dx: Math.max(-150, Math.min(150, (vx - s.drone.vx) * 1.5)), dy: P.NEUTRAL + Math.max(-150, Math.min(150, (vy - s.drone.vy) * 1.5)) });
function fly(s, tx, ty, secs = 20) { // simple autopilot: steer to a point, stop on it
  const cap = (v, m) => Math.max(-m, Math.min(m, v));
  for (let i = 0; i < secs * 120 && !s.over && s.drone.alive; i++) {
    const d = s.drone;
    if (Math.hypot(tx - d.x, ty - d.y) < 4 && Math.hypot(d.vx, d.vy) < 15) return true;
    L.step(s, DT, toward(cap((tx - d.x) * 1.6, 220), cap((ty - d.y) * 1.6, 220))(s));
  }
  return false;
}

// ---- flight physics
test('free fall accelerates down, drag caps the speed', () => {
  const s = sky(); s.drone.thrust = 0;
  run(s, 0.3, null);
  const v1 = s.drone.vy;
  run(s, 3, null);
  assert.ok(v1 < -60 && s.drone.vy < v1);
  assert.ok(s.drone.vy > -320, 'terminal speed ' + s.drone.vy);
});

test('thumb at the neutral point hovers; above climbs, below sinks', () => {
  const s = sky();
  run(s, 2, HOVER);
  assert.ok(Math.abs(s.drone.y - 900) < 5 && Math.abs(s.drone.vy) < 3, 'hover drift ' + s.drone.y);
  const up = sky(); run(up, 1, { down: true, dx: 0, dy: 100 });
  const dn = sky(); run(dn, 1, { down: true, dx: 0, dy: -200 });
  assert.ok(up.drone.vy > 120 && dn.drone.vy < -120);
});

test('a sideways thumb tilts the drone (rate-limited) and flies level', () => {
  const s = sky();
  L.step(s, DT, { down: true, dx: 150, dy: P.NEUTRAL });
  assert.ok(s.drone.tilt > 0 && s.drone.tilt <= P.TILT_RATE * DT + 1e-9);
  run(s, 3, { down: true, dx: 150, dy: P.NEUTRAL });
  assert.ok(Math.abs(s.drone.tilt - P.TILT_MAX) < 1e-6);
  assert.ok(s.drone.vx > 220 && s.drone.vx < 300, 'top speed ' + s.drone.vx);
  assert.ok(Math.abs(s.drone.y - 900) < 60, 'altitude held ' + s.drone.y);
});

test('inertia: the drone keeps drifting after the thumb goes neutral, and braking takes distance', () => {
  const s = sky();
  run(s, 1.5, { down: true, dx: 150, dy: P.NEUTRAL });
  const x0 = s.drone.x;
  run(s, 1, HOVER);
  assert.ok(s.drone.x - x0 > 100 && s.drone.vx > 20, 'drift ' + (s.drone.x - x0));
  run(s, 3, s2 => ({ down: true, dx: s2.drone.vx > 2 ? -150 : 0, dy: P.NEUTRAL }));
  assert.ok(Math.abs(s.drone.vx) < 15);
});

test('releasing the thumb cuts thrust and gravity takes over', () => {
  const s = sky();
  run(s, 0.5, null);
  assert.ok(s.drone.thrust < 5 && s.drone.vy < -80);
});

// ---- collisions
test('soft touchdown on a roof lands and rests without damage', () => {
  const s = L.create(3), b = s.buildings[4];
  L.pickup(s, s.depots[0]);
  Object.assign(s.drone, { x: b.x + b.w / 2, y: b.h + 20, vx: 0, vy: -80, ground: null, wasGround: false });
  run(s, 1.5, null);
  assert.strictEqual(s.drone.ground, 'roof4');
  assert.ok(Math.abs(s.drone.y - (b.h + P.R)) < 0.5);
  assert.strictEqual(s.pkg.cond, 1);
  assert.ok(s.events.some(e => e.type === 'land'));
});

test('wall hits: a graze slides, a bump bounces and damages the package, a hard hit crashes', () => {
  const at = vx => {
    const s = L.create(3), b = s.buildings[4];
    L.pickup(s, s.depots[0]);
    Object.assign(s.drone, { x: b.x - P.R - 1, y: b.h / 2, vx, vy: 0, ground: null, wasGround: false });
    L.step(s, DT, HOVER); L.step(s, DT, HOVER);
    return s;
  };
  const graze = at(40), bump = at(150), hard = at(300);
  assert.strictEqual(graze.pkg.cond, 1); assert.ok(!graze.events.some(e => e.type === 'bump'));
  assert.ok(bump.pkg.cond < 1 && bump.drone.vx < 0 && bump.events.some(e => e.type === 'bump'));
  assert.ok(!hard.drone.alive && hard.lives === P.LIVES - 1 && hard.pkg === null);
});

test('a crashed drone respawns on a depot pad with a full battery', () => {
  const s = L.create(3), b = s.buildings[4];
  Object.assign(s.drone, { x: b.x - P.R - 1, y: b.h / 2, vx: 320, vy: 0, ground: null, wasGround: false, bat: 40 });
  run(s, 2, null);
  assert.ok(s.drone.alive && s.drone.bat >= 99 && s.depots.some(d => Math.abs(d.x - s.drone.x) < 1));
});

test('laundry lines bounce the drone back and scuff the package; birds knock it', () => {
  const s = L.create(2), l = s.lines[0];
  assert.ok(l, 'city has laundry lines');
  L.pickup(s, s.depots[0]);
  const mx = (l.x0 + l.x1) / 2, my = L.linePoints(l)[9];
  Object.assign(s.drone, { x: mx, y: my + P.R + 3, vx: 0, vy: -150, ground: null, wasGround: false });
  run(s, 0.1, HOVER);
  assert.ok(s.drone.vy > 0 && s.pkg.cond < 1 && s.events.some(e => e.type === 'line'));

  const b = sky(); L.pickup(b, b.depots[0]);
  b.birds.push({ x: 620, y0: 900, y: 900, vx: -80, ph: -b.t * 3, hit: false });
  run(b, 0.5, HOVER);
  assert.ok(b.events.some(e => e.type === 'bird') && b.pkg.cond < 1 && b.birds[0].hit);
});

// ---- battery
test('battery drains with thrust, not at idle, and recharges on the depot pad', () => {
  const s = sky();
  run(s, 2, HOVER);
  assert.ok(Math.abs(s.drone.bat - (100 - 2 * P.BAT_DRAIN)) < 0.6, 'hover drain ' + s.drone.bat);
  const climb = sky(); run(climb, 2, { down: true, dx: 0, dy: 100 });
  assert.ok(climb.drone.bat < s.drone.bat);

  const p = L.create(4);
  p.drone.bat = 20;
  run(p, 0.2, null);
  assert.ok(p.drone.bat > 20 && p.drone.ground === 'roof' + p.depots[0].b);
  run(p, 3, null);
  assert.strictEqual(p.drone.bat, 100);
});

test('an empty battery stops the rotors: the drone falls, warnings fire on the way down', () => {
  const s = sky(); s.drone.bat = 26;
  run(s, 1, { down: true, dx: 0, dy: 100 });
  assert.ok(s.events.some(e => e.type === 'lowBattery'));
  s.drone.bat = 0.01;
  run(s, 1.5, { down: true, dx: 0, dy: 100 });
  assert.ok(s.events.some(e => e.type === 'empty'));
  assert.strictEqual(s.drone.thrust, 0);
  assert.ok(s.drone.vy < -50);
});

// ---- docking, delivery, payment
function atWindow(seed = 6) {
  const s = L.create(seed);
  L.pickup(s, s.depots[0]);
  const z = s.pkg.win.zone;
  Object.assign(s.drone, { x: (z.x0 + z.x1) / 2, y: (z.y0 + z.y1) / 2, vx: 0, vy: 0, ground: null, wasGround: false, thrust: P.G });
  Object.assign(s, { gustIn: 1e9, birdIn: 1e9 });
  return s;
}

test('the depot hands out a package after a short settle, with a timer', () => {
  const s = L.create(1);
  run(s, P.PICKUP_T / 2, null);
  assert.strictEqual(s.pkg, null);
  run(s, P.PICKUP_T, null);
  assert.ok(s.pkg && s.pkg.deadline > 5 && s.pkg.left <= s.pkg.deadline && s.pkg.cond === 1);
  assert.ok(s.events.some(e => e.type === 'pickup'));
});

test('hovering still in the dock zone for 0.6 s delivers; moving too fast does not', () => {
  const s = atWindow();
  run(s, 0.45, HOVER);
  assert.ok(s.pkg && s.dock > 0.4);
  run(s, 0.25, HOVER);
  assert.strictEqual(s.pkg, null);
  assert.strictEqual(s.delivered, 1);
  const e = s.events.find(x => x.type === 'deliver');
  assert.ok(e && e.total > 0 && s.score === e.total);

  const fast = atWindow(); fast.drone.vy = 60; fast.drone.thrust = P.G;
  L.step(fast, DT, HOVER);
  assert.strictEqual(fast.dock, 0);
});

test('payment: base grows with distance, speed tip with time left, soft tip with a still hover, damage scales it', () => {
  const pkg = { dist: 800, deadline: 10, left: 10, cond: 1 };
  const best = L.pay(pkg, 0);
  assert.strictEqual(best.base, L.basePay(800));
  assert.ok(L.basePay(1200) > L.basePay(400));
  assert.strictEqual(best.softTip, 40);
  assert.strictEqual(best.total, best.base + best.speedTip + best.softTip);
  assert.ok(L.pay({ ...pkg, left: 2 }, 0).speedTip < best.speedTip);
  assert.strictEqual(L.pay({ ...pkg, left: 0 }, 0).speedTip, 0);
  assert.ok(L.pay(pkg, 30).softTip < best.softTip);
  assert.strictEqual(L.pay(pkg, P.DOCK_V).softTip, 0);
  assert.strictEqual(L.pay({ ...pkg, cond: 0.5 }, 0).total, Math.round(best.total * 0.5));
});

test('a missed deadline costs a life; three lost drones end the shift', () => {
  const s = L.create(8);
  run(s, 0.5, null);
  s.pkg.left = 0.05;
  run(s, 1, null);
  assert.strictEqual(s.lives, P.LIVES, 'the clock is paused on the pad');
  Object.assign(s.drone, { y: s.drone.y + 200, ground: null, wasGround: false });
  run(s, 0.2, null);
  assert.strictEqual(s.lives, P.LIVES - 1);
  assert.ok(s.events.some(e => e.type === 'expire'));
  for (let k = 0; k < 2; k++) { L.pickup(s, s.depots[0]); s.pkg.left = 0.01; run(s, 0.1, null); }
  assert.ok(s.over && s.lives === 0 && s.events.some(e => e.type === 'over'));
});

// ---- difficulty
test('difficulty ramps: farther targets, tighter timers, more gusts and birds', () => {
  const a = L.level(0), b = L.level(10);
  assert.ok(b.lo > a.lo && b.reqSpeed > a.reqSpeed && b.gustStr > a.gustStr && b.maxBirds > a.maxBirds && b.gustEvery < a.gustEvery);
  assert.strictEqual(a.maxBirds, 0); assert.strictEqual(a.gustEvery, Infinity);
  assert.ok(L.deadline(1000, 10) < L.deadline(1000, 0));
  assert.ok(L.level(100).reqSpeed <= 200 && L.level(100).maxBirds <= 6);
  const early = L.create(9), late = L.create(9);
  late.delivered = 12;
  L.pickup(early, early.depots[0]); L.pickup(late, late.depots[0]);
  assert.ok(late.pkg.dist > early.pkg.dist);
});

test('hazards spawn only once the shift heats up', () => {
  const s = sky(); Object.assign(s, { gustIn: 0, birdIn: 0 });
  run(s, 3, HOVER);
  assert.ok(!s.gust && s.birds.length === 0);
  s.delivered = 6;
  run(s, 1, HOVER);
  assert.ok(s.gust && s.birds.length > 0 && s.events.some(e => e.type === 'gust'));
  const y = s.drone.y;
  assert.ok(L.wind(s, (s.gust.y0 + s.gust.y1) / 2) !== 0 && L.wind(s, s.gust.y1 + 10) === 0, y);
});

// ---- city
test('city: deterministic, windows open onto alleys with dock zones clear of walls, depots on roofs', () => {
  const a = L.create(11), b = L.create(11);
  assert.deepStrictEqual(a.windows.map(w => w.zone), b.windows.map(w => w.zone));
  assert.ok(a.windows.length > 40);
  for (const w of a.windows) {
    for (const bd of a.buildings) {
      const z = w.zone, inside = z.x1 > bd.x - P.R && z.x0 < bd.x + bd.w + P.R && z.y0 < bd.h;
      assert.ok(!inside, `zone overlaps building ${bd.i}`);
    }
  }
  for (const d of a.depots) assert.strictEqual(d.y, a.buildings[d.b].h);
  assert.ok(a.buildings.some(bd => bd.h > 900), 'some towers are taller than the screen');
});

test('a careful pilot can make the first deliveries on time (timers are fair)', () => {
  for (const seed of [1, 2, 3]) {
    const s = L.create(seed);
    Object.assign(s, { gustIn: 1e9, birdIn: 1e9 });
    for (let n = 0; n < 3; n++) {
      const t0 = s.t;
      run(s, 0.5, null);
      assert.ok(s.pkg, 'picked up');
      const z = s.pkg.win.zone, d = s.drone, tx = (z.x0 + z.x1) / 2, ty = (z.y0 + z.y1) / 2;
      const lo = Math.min(d.x, tx), hi = Math.max(d.x, tx);
      const cruise = Math.max(d.y, ...s.buildings.filter(b => b.x + b.w > lo - 30 && b.x < hi + 30).map(b => b.h)) + 50;
      fly(s, d.x, cruise); fly(s, tx, cruise); fly(s, tx, ty);
      run(s, 1, HOVER);
      assert.strictEqual(s.delivered, n + 1, `seed ${seed} delivery ${n}: ${s.events.map(e => e.type)}`);
      if (process.env.DS_LOG) console.log(seed, n, 'dist', s.events.find(e => e.type === 'pickup' && e.t === undefined && (e.t = 1)).dist, 'time', (s.t - t0).toFixed(1), 'bat', s.drone.bat.toFixed(0));
      const dep = s.depots[0], top = Math.max(...s.buildings.map(b => b.h)) + 50;
      fly(s, s.drone.x, top); fly(s, dep.x, top); fly(s, dep.x, dep.y + P.R + 2);
      run(s, 0.1, null); while (s.drone.bat < 99 && !s.over) run(s, 0.1, null); // charge up before taking off
    }
    assert.strictEqual(s.lives, P.LIVES);
  }
});
