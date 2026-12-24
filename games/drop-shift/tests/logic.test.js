const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');
const { P } = L;

const DT = 1 / 120;
const run = (s, secs, inp) => { for (let i = 0; i < secs * 120 && !s.over; i++) L.step(s, DT, typeof inp === 'function' ? inp(s) : inp); };
const GO = { down: true, ux: 0, uy: 0 };
const speed = d => Math.hypot(d.vx, d.vz);
// Open sky: no towers, lines or hazards, drone hovering at y = 200.
function sky(seed = 1) {
  const s = L.create(seed);
  Object.assign(s, { buildings: [], lines: [], gustIn: 1e9, birdIn: 1e9, ceil: 1e9 });
  Object.assign(s.drone, { x: 300, y: 200, z: 300, ground: null, wasGround: false });
  return s;
}
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// Autopilot built only from the player's stick: vertical moves straight up/down, then pivot, fly, release to brake.
function climb(s, ty) { // full vertical drag = no forward motion; let go early enough to coast onto the height
  for (let i = 0; i < 3000 && s.drone.alive && Math.abs(s.drone.y - ty) > Math.abs(s.drone.vy) / P.V_K + 1; i++) L.step(s, DT, { down: true, ux: 0, uy: Math.sign(ty - s.drone.y) });
  run(s, 1, null);
}
function goTo(s, tx, tz, tol = 5, vEnd = 5) { // vEnd > 5: corner at speed instead of stopping
  for (let i = 0; i < 6000 && s.drone.alive && !s.over; i++) {
    const d = s.drone, dx = tx - d.x, dzz = tz - d.z, dh = Math.hypot(dx, dzz), v = speed(d);
    if (dh < tol && v < vEnd) return true;
    const err = wrap(Math.atan2(dx, dzz) - d.yaw);
    let inp = null;
    if (dh > Math.max(0, v - vEnd) / P.BRAKE + 1) inp = Math.abs(err) > 0.2 ? { down: true, ux: Math.sign(err), uy: 0 } : { down: true, ux: Math.max(-0.6, Math.min(0.6, err * 2)), uy: 0 };
    L.step(s, DT, inp);
  }
  return false;
}

// ---- flight
test('finger down flies forward along the heading up to top speed; finger up brakes to a hover', () => {
  const s = sky();
  run(s, 3, GO);
  assert.ok(Math.abs(s.drone.vz - P.V_MAX) < 2 && Math.abs(s.drone.vx) < 1, 'top speed north ' + s.drone.vz);
  assert.ok(Math.abs(s.drone.y - 200) < 0.5, 'altitude held');
  run(s, 3, null);
  assert.ok(speed(s.drone) < 1 && Math.abs(s.drone.vy) < 0.5, 'hovering');
  assert.ok(Math.abs(s.drone.y - 200) < 0.5, 'no gravity while powered');
});

test('drag sideways turns (clockwise for right), a hard drag pivots almost on the spot', () => {
  const s = sky();
  run(s, 1, { down: true, ux: 1, uy: 0 });
  assert.ok(s.drone.yaw > 1.5, 'turned right ' + s.drone.yaw);
  assert.ok(speed(s.drone) < 0.15 * P.V_MAX, 'pivot is slow ' + speed(s.drone));
  const l = sky(); run(l, 0.5, { down: true, ux: -0.5, uy: 0 });
  assert.ok(l.drone.yaw < -0.3);
});

test('drag up climbs, down descends; a full vertical drag goes straight up', () => {
  const s = sky();
  run(s, 2, { down: true, ux: 0, uy: 1 });
  assert.ok(s.drone.y > 200 + P.CLIMB, 'climbed ' + s.drone.y);
  assert.ok(speed(s.drone) < 1, 'no forward motion');
  const d = sky(); run(d, 1, { down: true, ux: 0, uy: -0.5 });
  assert.ok(d.drone.y < 180 && speed(d.drone) > 20, 'shallow dive keeps some speed');
});

test('inertia: the drone drifts wide through a turn and coasts when braking', () => {
  const s = sky();
  run(s, 3, GO);
  run(s, 0.65, { down: true, ux: 0.6, uy: 0 });
  const heading = [Math.sin(s.drone.yaw), Math.cos(s.drone.yaw)], vel = [s.drone.vx / speed(s.drone), s.drone.vz / speed(s.drone)];
  assert.ok(heading[0] * vel[0] + heading[1] * vel[1] < 0.97, 'velocity lags the heading');
  const z0 = s.drone.z; run(s, 3, null);
  assert.ok(Math.hypot(s.drone.z - z0, 0) > 15, 'coasts');
});

// ---- collisions
function atWall(vx, seed = 3) {
  const s = L.create(seed), b = s.buildings[5];
  Object.assign(s, { gustIn: 1e9, birdIn: 1e9 });
  L.pickup(s, s.depots[0]);
  Object.assign(s.drone, { x: b.x0 - P.R - 0.5, y: b.h / 2, z: (b.z0 + b.z1) / 2, vx, vy: 0, vz: 0, yaw: Math.PI / 2, ground: null, wasGround: false });
  L.step(s, DT, null); L.step(s, DT, null);
  return s;
}
test('wall hits: a graze slides, a bump bounces and dents the package, a fast hit crashes', () => {
  const graze = atWall(20), bump = atWall(60), hard = atWall(105);
  assert.strictEqual(graze.pkg.cond, 1);
  assert.ok(bump.pkg.cond < 1 && bump.drone.vx < 0 && bump.events.some(e => e.type === 'bump'));
  assert.ok(!hard.drone.alive && hard.lives === P.LIVES - 1 && hard.pkg === null);
});

test('descending onto a roof lands softly; a crashed drone respawns on a depot pad', () => {
  const s = L.create(3), b = s.buildings[6];
  Object.assign(s.drone, { x: (b.x0 + b.x1) / 2, y: b.h + 20, z: (b.z0 + b.z1) / 2, ground: null, wasGround: false });
  run(s, 1.5, { down: true, ux: 0, uy: -1 });
  assert.strictEqual(s.drone.ground, 'roof6');
  assert.ok(Math.abs(s.drone.y - (b.h + P.R)) < 0.5);
  run(s, 0.5, null);
  assert.strictEqual(s.drone.ground, 'roof6', 'still resting after letting go');
  const c = atWall(110);
  run(c, 2, null);
  assert.ok(c.drone.alive && c.drone.bat === 100 && c.depots.some(d => Math.hypot(d.x - c.drone.x, d.z - c.drone.z) < 1));
});

test('laundry lines bounce the drone and scuff the package; birds knock it', () => {
  const s = L.create(2), l = s.lines[0];
  assert.ok(l, 'city has laundry lines');
  Object.assign(s, { gustIn: 1e9, birdIn: 1e9 });
  L.pickup(s, s.depots[0]);
  const p = L.linePoints(l), mx = p[12], my = p[13], mz = p[14];
  Object.assign(s.drone, { x: mx, y: my + P.R + 2, z: mz, vx: 0, vy: -60, vz: 0, ground: null, wasGround: false });
  run(s, 0.1, null);
  assert.ok(s.drone.vy > 0 && s.pkg.cond < 1 && s.events.some(e => e.type === 'line'));

  const b = sky(); L.pickup(b, b.depots[0]);
  b.birds.push({ x: 300, y0: 200, y: 200, z: 315, vx: 0, vz: -40, ph: -b.t * 3, hit: false });
  run(b, 0.6, null);
  assert.ok(b.events.some(e => e.type === 'bird') && b.pkg.cond < 1 && b.birds[0].hit);
});

// ---- battery
test('battery drains faster flying than hovering, not when parked, and recharges on the pad', () => {
  const fly = sky(); run(fly, 2, GO);
  const hov = sky(); run(hov, 2, null);
  assert.ok(Math.abs(fly.drone.bat - (100 - 2 * P.BAT_FLY)) < 0.1 && Math.abs(hov.drone.bat - (100 - 2 * P.BAT_HOVER)) < 0.1);
  const p = L.create(4);
  p.drone.bat = 20;
  run(p, 0.2, null);
  assert.ok(p.drone.bat > 20 && p.drone.ground === 'roof' + p.depots[0].b);
  run(p, 3, null);
  assert.strictEqual(p.drone.bat, 100);
});

test('an empty battery stops the rotors: warnings fire and the drone drops', () => {
  const s = sky(); s.drone.bat = 25.5;
  run(s, 1, GO);
  assert.ok(s.events.some(e => e.type === 'lowBattery'));
  s.drone.bat = 0.01;
  run(s, 0.6, GO);
  assert.ok(s.events.some(e => e.type === 'empty') && s.drone.vy < -40);
});

// ---- docking, delivery, payment
function atWindow(seed = 6) {
  const s = L.create(seed);
  Object.assign(s, { gustIn: 1e9, birdIn: 1e9 });
  L.pickup(s, s.depots[0]);
  const z = s.pkg.win.zone;
  Object.assign(s.drone, { x: (z.x0 + z.x1) / 2, y: (z.y0 + z.y1) / 2, z: (z.z0 + z.z1) / 2, vx: 0, vy: 0, vz: 0, ground: null, wasGround: false });
  return s;
}
test('the depot hands out a package after a short settle, with a timer that waits on the pad', () => {
  const s = L.create(1);
  run(s, P.PICKUP_T / 2, null);
  assert.strictEqual(s.pkg, null);
  run(s, P.PICKUP_T, null);
  assert.ok(s.pkg && s.pkg.deadline > 5 && s.pkg.cond === 1 && s.events.some(e => e.type === 'pickup'));
  run(s, 2, null);
  assert.strictEqual(s.pkg.left, s.pkg.deadline);
});

test('hovering still in the dock zone for 0.6 s delivers; drifting through does not', () => {
  const s = atWindow();
  run(s, 0.45, null);
  assert.ok(s.pkg && s.dock > 0.4);
  run(s, 0.25, null);
  assert.strictEqual(s.pkg, null);
  assert.strictEqual(s.delivered, 1);
  const e = s.events.find(x => x.type === 'deliver');
  assert.ok(e && e.total > 0 && s.score === e.total && e.softTip === 40);
  const fast = atWindow(); fast.drone.vy = 30;
  L.step(fast, DT, { down: true, ux: 0, uy: 0.5 });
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
  assert.ok(L.pay(pkg, 8).softTip < best.softTip);
  assert.strictEqual(L.pay(pkg, P.DOCK_V).softTip, 0);
  assert.strictEqual(L.pay({ ...pkg, cond: 0.5 }, 0).total, Math.round(best.total * 0.5));
});

test('a missed deadline costs a life; three lost drones end the shift', () => {
  const s = L.create(8);
  Object.assign(s, { gustIn: 1e9, birdIn: 1e9 });
  run(s, 0.5, null);
  s.pkg.left = 0.05;
  run(s, 0.5, { down: true, ux: 0, uy: 1 }); // lift off the pad: the clock runs again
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
  assert.ok(L.deadline(800, 10) < L.deadline(800, 0));
  assert.ok(L.level(100).reqSpeed <= 85 && L.level(100).maxBirds <= 6);
  const early = L.create(9), late = L.create(9);
  late.delivered = 12;
  L.pickup(early, early.depots[0]); L.pickup(late, late.depots[0]);
  assert.ok(late.pkg.dist > early.pkg.dist);
});

test('hazards spawn only once the shift heats up; gusts push the drone', () => {
  const s = sky(); Object.assign(s, { gustIn: 0, birdIn: 0 });
  run(s, 3, null);
  assert.ok(!s.gust && s.birds.length === 0);
  s.delivered = 6;
  run(s, 1.5, null);
  assert.ok(s.gust && s.birds.length > 0 && s.events.some(e => e.type === 'gust'));
  assert.ok(speed(s.drone) > 2, 'blown off the hover');
});

// ---- city
test('city: deterministic grid; dock zones sit in the streets, clear of every tower; depots on roofs', () => {
  const a = L.create(11), b = L.create(11);
  assert.deepStrictEqual(a.windows.map(w => w.zone), b.windows.map(w => w.zone));
  assert.ok(a.windows.length > 500);
  for (const w of a.windows) {
    const z = w.zone;
    for (const bd of a.buildings) {
      const hit = z.x1 > bd.x0 - P.R && z.x0 < bd.x1 + P.R && z.z1 > bd.z0 - P.R && z.z0 < bd.z1 + P.R && z.y0 < bd.h;
      assert.ok(!hit, `zone of a window on ${w.b} overlaps tower ${bd.i}`);
    }
  }
  for (const d of a.depots) assert.strictEqual(d.y, a.buildings[d.b].h);
});

test('a careful pilot can make the first deliveries on time (timers are fair)', () => {
  // Streets run along x = i·CELL and z = j·CELL. Leave the depot into a street, drop to the window's height,
  // fly the street grid to the window, hover. Return trips go over the roofs (no clock).
  const lineX = v => Math.min(P.NX * P.CELL - 9, Math.max(9, Math.round(v / P.CELL) * P.CELL)); // outer streets: hug the edge
  const lineZ = v => Math.min(P.NZ * P.CELL - 9, Math.max(9, Math.round(v / P.CELL) * P.CELL));
  for (const seed of [1, 2, 3]) {
    const s = L.create(seed);
    Object.assign(s, { gustIn: 1e9, birdIn: 1e9, lines: [] });
    const top = Math.max(...s.buildings.map(b => b.h)) + 20;
    for (let n = 0; n < 3; n++) {
      run(s, 0.5, null);
      assert.ok(s.pkg, 'picked up');
      const t0 = s.t, dl = s.pkg.deadline, dist = s.pkg.dist;
      const w = s.pkg.win, z = w.zone, tx = (z.x0 + z.x1) / 2, ty = (z.y0 + z.y1) / 2, tz = (z.z0 + z.z1) / 2;
      const xd = lineX(Math.floor(s.drone.x / P.CELL) * P.CELL);
      climb(s, s.drone.y + 8); goTo(s, xd, s.drone.z); climb(s, ty);
      if (w.nx) { const zl = lineZ(tz), xs = lineX(tx); goTo(s, xd, zl, 12, 30); goTo(s, xs, zl, 12, 30); goTo(s, xs, tz, 10, 25); }
      else { const zs = lineZ(tz); goTo(s, xd, zs, 12, 30); goTo(s, tx, zs, 10, 25); }
      goTo(s, tx, tz, 3); climb(s, ty);
      if (process.env.DS_LOG) console.log(seed, n, w.nx, w.nz, 'at', [s.drone.x, s.drone.y, s.drone.z].map(Math.round), 'zone', [tx, ty, tz].map(Math.round), 'took', (s.t - t0).toFixed(1), 'of', dl, 'dist', dist);
      run(s, 1, null);
      assert.strictEqual(s.delivered, n + 1, `seed ${seed} delivery ${n}: ${s.events.map(e => e.type)} left ${s.pkg && s.pkg.left}`);
      const dep = s.depots[0];
      climb(s, top); goTo(s, dep.x, dep.z); climb(s, dep.y + P.R);
      run(s, 0.3, { down: true, ux: 0, uy: -1 });
      while (s.drone.bat < 99 && !s.over) run(s, 0.1, null);
    }
    assert.strictEqual(s.lives, P.LIVES);
  }
});
