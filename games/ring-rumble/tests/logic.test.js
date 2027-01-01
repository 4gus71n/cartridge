const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');

test('world is deterministic and actors spawn clear of obstacles', () => {
  const a = L.genWorld(7), b = L.genWorld(7);
  assert.deepStrictEqual(a, b);
  assert.ok(a.houses.length >= 4 && a.obs.length > 100 && a.loot.length > 20);
  const s = L.newGame(7);
  assert.strictEqual(s.actors.length, 12);
  for (const x of s.actors) assert.strictEqual(L.pointHit(s.world, x.x, x.y), null);
  assert.ok(!s.actors[0].bot && s.actors.slice(1).every(x => x.bot));
});

test('ring shrinks through every phase and each circle fits inside the previous one', () => {
  const z = L.makeZone(3);
  let t = 0, prev = L.zoneAt(z, 0);
  for (const p of z) {
    assert.ok(Math.hypot(p.to.cx - p.from.cx, p.to.cy - p.from.cy) + p.to.r <= p.from.r + 1e-6);
    t += p.wait + p.shrink;
    const now = L.zoneAt(z, t - 0.01);
    assert.ok(now.r < prev.r);
    prev = now;
  }
  assert.strictEqual(L.zoneAt(z, 1e4).r, 0);
  assert.ok(!L.zoneAt(z, 1).shrinking && L.zoneAt(z, z[0].wait + 1).shrinking);
});

test('armor cuts bullet damage but not ring damage; kills credit the shooter', () => {
  const s = L.newGame(1), [p, b] = s.actors;
  b.armor = 2; L.hurt(s, b, 20, p); assert.strictEqual(b.hp, 100 - 20 * 0.6);
  b.hp = 50; L.hurt(s, b, 20, null, false); assert.strictEqual(b.hp, 30);
  L.hurt(s, b, 100, p);
  assert.ok(!b.alive && p.kills === 1 && b.place === 12);
  assert.ok(s.world.loot.some(l => l.kind === 'armor' && l.lvl === 2), 'drops its armor');
});

test('walls stop movement and bullets', () => {
  const s = L.newGame(5), w = s.world.obs.find(o => o.t === 'wall' && o.w > 10), a = s.actors[1];
  a.x = w.x + 5; a.y = w.y - 10;
  for (let i = 0; i < 60; i++) { a.y += 1; L.resolve(s.world, a); }
  assert.ok(a.y <= w.y - a.r + 1e-6, 'pushed out of the wall');
  assert.ok(!L.clearLine(s.world, w.x + 5, w.y - 10, w.x + 5, w.y + 10));
});

test('guns fire, empty the magazine, reload; better loot is picked up automatically', () => {
  const s = L.newGame(2), p = s.player;
  s.actors.slice(1).forEach(b => { b.alive = false; }); s.actors[1].alive = true; s.actors[1].x = p.x + 200;
  for (let i = 0; i < 12; i++) { p.cool = 0; assert.ok(L.fire(s, p)); }
  assert.strictEqual(p.ammo, 0); assert.ok(p.reloading > 0);
  for (let i = 0; i < 80; i++) L.step(s, 1 / 60, {});
  assert.strictEqual(p.ammo, L.WEAPONS.pistol.mag);
  s.world.loot.push({ kind: 'gun', id: 'rifle', x: p.x, y: p.y });
  L.step(s, 1 / 60, {});
  assert.strictEqual(p.gun, 'rifle');
  s.world.loot.push({ kind: 'gun', id: 'smg', x: p.x, y: p.y });
  L.step(s, 1 / 60, {});
  assert.strictEqual(p.gun, 'rifle', 'lower tier is not auto-taken');
  assert.ok(s.nearLoot && s.nearLoot.id === 'smg');
  L.step(s, 1 / 60, { take: true });
  assert.strictEqual(p.gun, 'smg');
});

test('healing takes time and respects the caps', () => {
  const s = L.newGame(4), p = s.player;
  s.actors.slice(1).forEach(b => { b.bot = false; });
  p.hp = 70; p.bands = 1; L.startHeal(p);
  for (let i = 0; i < 100; i++) L.step(s, 1 / 60, {});
  assert.strictEqual(p.hp, 75); assert.strictEqual(p.bands, 0);
  p.hp = 30; p.meds = 1; L.startHeal(p);
  for (let i = 0; i < 200; i++) L.step(s, 1 / 60, {});
  assert.strictEqual(p.hp, 90);
});

test('bots alone play a whole match down to one winner', () => {
  for (const seed of [11, 12, 13]) {
    const s = L.newGame(seed, { allBots: true });
    let shots = 0, kills = 0;
    while (!s.over && s.t < 400) { L.step(s, 1 / 30); for (const e of s.events) { if (e.type === 'shot') shots++; if (e.type === 'kill' && e.by) kills++; } s.events.length = 0; }
    assert.ok(s.over, 'match ends (seed ' + seed + ', t=' + s.t.toFixed(0) + ', alive ' + L.aliveCount(s) + ')');
    assert.ok(s.winner && s.winner.place === 1);
    assert.ok(shots > 100 && kills >= 3, `bots actually fight: ${shots} shots, ${kills} kills`);
    const places = s.actors.map(a => a.place).sort((a, b) => a - b);
    assert.deepStrictEqual(places, [...Array(12)].map((_, i) => i + 1));
  }
});

test('an idle player dies and the match ends for them with a place', () => {
  const s = L.newGame(21);
  while (!s.over && s.t < 400) { L.step(s, 1 / 30, {}); s.events.length = 0; }
  assert.ok(s.over && (!s.player.alive || s.winner === s.player));
  assert.ok(s.player.place >= 1 && s.player.place <= 12);
});
