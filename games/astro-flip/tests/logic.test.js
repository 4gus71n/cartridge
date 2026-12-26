const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');

const run = (s, secs, each) => { for (let i = 0; i < secs * 60; i++) { L.step(s, 1 / 60); if (each && each(s)) return true; } return false; };
const types = s => s.events.map(e => e.type);
const launch = (s, hold) => { L.plunge(s, true); run(s, hold); L.plunge(s, false); };

test('new game: ball 1 waits on the plunger', () => {
  const s = L.create();
  assert.equal(s.balls.length, 1);
  assert.ok(L.inLane(s.balls[0]));
  run(s, 2);
  assert.ok(L.inLane(s.balls[0]), 'ball stays put until launched');
  assert.equal(s.score, 0);
});

test('plunger: any charge clears the lane and reaches the top of the table', () => {
  for (const hold of [0, 0.5, 1]) {
    const s = L.create();
    launch(s, hold);
    assert.ok(types(s).includes('launch'));
    let top = 999;
    run(s, 3, s => { if (s.balls[0]) top = Math.min(top, s.balls[0].y); });
    assert.ok(top < 40, `hold ${hold}: reached y=${top}`);
  }
});

test('ball never tunnels out of the table (random flipping, 60 s)', () => {
  const s = L.create();
  launch(s, 0.3);
  let t = 0;
  run(s, 60, s => {
    t++;
    if (t % 23 === 0) L.flip(s, 0, true); if (t % 23 === 6) L.flip(s, 0, false);
    if (t % 31 === 0) L.flip(s, 1, true); if (t % 31 === 7) L.flip(s, 1, false);
    if (s.balls.some(L.inLane)) { L.plunge(s, true); L.plunge(s, false); }
    for (const b of s.balls) {
      assert.ok(b.x > 3 && b.x < 118 && b.y > -1, `escaped at ${b.x},${b.y}`);
      assert.ok(Number.isFinite(b.vx + b.vy));
    }
    return s.over;
  });
});

test('flipper shot from the tip sends the ball up the table', () => {
  const s = L.create(), f = s.flippers[0], b = s.balls[0];
  b.x = f.p[0] + Math.cos(f.ang) * 12; b.y = f.p[1] + Math.sin(f.ang) * 12 - 5; b.vx = b.vy = 0;
  run(s, 0.4);
  L.flip(s, 0, true);
  let top = 999;
  run(s, 1.5, s => { if (s.balls[0]) top = Math.min(top, s.balls[0].y); });
  assert.ok(top < 80, `top ${top}`);
});

test('flipping rotates the lit rollover lanes', () => {
  const s = L.create();
  s.lanes = [true, false, false];
  L.flip(s, 1, true); assert.deepEqual(s.lanes, [false, true, false]);
  L.flip(s, 1, true); assert.deepEqual(s.lanes, [false, true, false], 'holding is not a new flip');
  L.flip(s, 1, false); L.flip(s, 0, true); assert.deepEqual(s.lanes, [true, false, false]);
});

test('bumper hit scores and kicks', () => {
  const s = L.create(), b = s.balls[0], [bx, by] = L.BUMPERS[2].a;
  b.x = bx; b.y = by - 12; b.vx = 0; b.vy = 60;
  run(s, 0.3);
  assert.ok(types(s).includes('bumper'));
  assert.ok(s.score >= L.PTS.bumper);
});

test('rollover lanes: all three lit raises the multiplier', () => {
  const s = L.create();
  for (const x of L.LANES) {
    const b = s.balls[0]; b.x = x; b.y = 33; b.vx = 0; b.vy = 40;
    run(s, 0.1);
  }
  assert.equal(s.mult, 2);
  assert.deepEqual(s.lanes, [false, false, false]);
  assert.ok(types(s).includes('mult'));
});

test('C-O-M-E-T bank: five targets start multiball and reset the bank', () => {
  const s = L.create();
  L.TARGETS.forEach(tg => {
    const b = s.balls[0]; b.x = tg.a[0] + 3; b.y = tg.a[1] + 8; b.vx = 0; b.vy = -120;
    run(s, 0.1);
  });
  assert.ok(types(s).includes('bank'));
  assert.ok(s.multiball);
  assert.equal(s.balls.length, 2);
  assert.deepEqual(s.targets, [false, false, false, false, false]);
});

test('multiball doubles scores; losing one ball ends it without costing a ball', () => {
  const s = L.create();
  s.balls[0].x = 40; s.balls[0].y = 150; // in play
  L.startMultiball(s);
  const before = s.score;
  s.events = [];
  const b = s.balls[1]; b.x = 56; b.y = 68; b.vx = 0; b.vy = 60;
  run(s, 0.2);
  const hit = s.events.find(e => e.type === 'bumper');
  assert.equal(hit.pts, L.PTS.bumper * 2);
  assert.ok(s.score > before);
  s.saveUntil = 0;
  s.balls[0].x = 56; s.balls[0].y = 220;
  run(s, 0.05);
  assert.equal(s.multiball, false);
  assert.equal(s.ball, 1);
});

test('drain: ball save returns the ball, then drains cost balls until game over', () => {
  const s = L.create();
  launch(s, 0);
  s.balls[0].x = 56; s.balls[0].y = 214; s.balls[0].vx = 0; s.balls[0].vy = 50;
  run(s, 0.1);
  assert.ok(types(s).includes('save'));
  assert.equal(s.ball, 1);
  for (let n = 0; n < 3; n++) {
    s.saveUntil = 0;
    s.balls[0].x = 56; s.balls[0].y = 214; s.balls[0].vx = 0; s.balls[0].vy = 50;
    run(s, 0.1);
  }
  assert.ok(s.over);
  assert.equal(types(s).filter(t => t === 'drain').length, 3);
  const score = s.score; run(s, 1); assert.equal(s.score, score, 'frozen after game over');
});

test('nudge pushes the ball; three nudges in 5 s tilt the flippers dead until the drain', () => {
  const s = L.create();
  const b = s.balls[0]; b.x = 56; b.y = 100; b.vx = 0; b.vy = 0;
  L.nudge(s, 1);
  assert.ok(b.vx > 0 && b.vy < 0);
  L.nudge(s, -1); L.nudge(s, 1);
  assert.ok(s.tilted);
  L.flip(s, 0, true); assert.equal(s.left, false);
  s.saveUntil = 0; b.x = 56; b.y = 214; b.vx = 0; b.vy = 50; run(s, 0.1);
  assert.equal(s.tilted, false);
  assert.equal(s.ball, 2);
});

test('nudges spaced out never tilt', () => {
  const s = L.create();
  for (let i = 0; i < 5; i++) { L.nudge(s, 1); run(s, 3); }
  assert.equal(s.tilted, false);
});

test('shake detector needs a real jolt', () => {
  assert.equal(L.shakeDir(2), 0);
  assert.equal(L.shakeDir(9), -1);
  assert.equal(L.shakeDir(-9), 1);
});
