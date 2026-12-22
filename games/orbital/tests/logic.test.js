const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');

const run = (s, secs) => { for (let i = 0; i < secs * 120; i++) L.step(s, 1 / 120); };

test('the next planet is always above and inside the world', () => {
  const s = L.create(1);
  for (let i = 1; i < s.planets.length; i++) {
    assert.ok(s.planets[i].y < s.planets[i - 1].y);
    assert.ok(s.planets[i].x >= 70 && s.planets[i].x <= L.W - 70);
  }
});

test('launching straight at the next planet captures it and scores', () => {
  const s = L.create(2), p0 = s.planets[0], p1 = s.planets[1];
  // Put the ship on p0's orbit at the point whose tangent heads toward p1.
  const toward = Math.atan2(p1.y - p0.y, p1.x - p0.x);
  s.ship.a = toward - Math.PI / 2; s.ship.dir = 1; s.ship.rad = p0.orbit;
  run(s, 0); L.step(s, 0);
  // Recentre the flight line on p1 by moving p0 sideways so the tangent passes through p1.
  const tx = -Math.sin(s.ship.a), ty = Math.cos(s.ship.a);
  const sx = p0.x + Math.cos(s.ship.a) * p0.orbit, sy = p0.y + Math.sin(s.ship.a) * p0.orbit;
  const along = (p1.x - sx) * tx + (p1.y - sy) * ty;
  p1.x = sx + tx * along; p1.y = sy + ty * along; p1.vx = 0;
  s.planets.slice(2).forEach(p => { p.x = -999; p.vx = 0; });
  assert.ok(L.launch(s));
  run(s, 3);
  assert.ok(!s.dead, 'should not die: ' + s.events);
  assert.strictEqual(s.cur, 1);
  assert.ok(s.score >= 1);
  assert.ok(s.events.includes('capture'));
});

test('launching into empty space loses', () => {
  const s = L.create(3);
  s.planets.slice(1).forEach(p => { p.x = -999; p.vx = 0; });
  L.launch(s);
  run(s, 5);
  assert.ok(s.dead);
  assert.ok(s.events.includes('lost'));
});

test('cannot launch twice mid-flight', () => {
  const s = L.create(4);
  assert.ok(L.launch(s));
  assert.ok(!L.launch(s));
});
