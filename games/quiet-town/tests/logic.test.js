const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');

const fresh = (seed = 7) => L.newGame(seed);
const objOf = (s, k) => s.objs.find(o => o.k === k);

test('world: every object is reachable from the start, start tile is free', () => {
  for (const seed of [1, 2, 3, 42, 999]) {
    const s = fresh(seed);
    assert.ok(L.free(s, s.x, s.y), 'start tile free');
    for (const o of s.objs) {
      if (o.deco) continue;
      const p = L.path(s, (x, y) => Math.abs(x - o.x) + Math.abs(y - o.y) === 1);
      assert.ok(p, `seed ${seed}: ${o.k} at ${o.x},${o.y} unreachable`);
    }
  }
});

test('world: creek reachable, town has the promised buildings and key items', () => {
  const s = fresh(3);
  assert.ok(L.tapTarget(s, 42, 20).path, 'creek reachable');
  const kinds = k => s.objs.filter(o => o.k === k).length;
  assert.strictEqual(kinds('bed'), 9, 'home + 8 houses');
  assert.ok(kinds('shelf') >= 12 && kinds('cooler') >= 6 && kinds('rack') >= 9);
  assert.ok(kinds('tree') > 40 && kinds('bush') > 5 && kinds('rock') > 5);
  const all = s.objs.flatMap(o => o.items || []).map(i => i.id);
  for (const id of ['book_fish', 'book_farm', 'book_rain', 'book_wood', 'book_cook', 'axe', 'shovel', 'hammer', 'rope', 'seed_carrot'])
    assert.ok(all.includes(id), id);
  const fridge = objOf(s, 'fridge');
  assert.ok(fridge.items.length >= 6 && fridge.items.every(i => i.s >= 3));
});

test('stats drain; starving and thirst kill in a few days; eating restores', () => {
  const s = fresh();
  L.tick(s, L.DAY);
  assert.ok(s.hunger < 70 && s.thirst < 60 && !s.dead);
  const ev = L.tick(s, 5 * L.DAY);
  assert.ok(s.dead && ev.some(e => e.k === 'dead'));
  const s2 = fresh(); s2.hunger = 10; L.give(s2, 'beans', 1);
  L.use(s2, 0, 'eat');
  assert.ok(s2.hunger > 40 && s2.inv.length === 0);
});

test('water sputters then shuts off ~day 7; power flickers then off ~day 14, fridge food spoils', () => {
  const s = fresh(5), sink = objOf(s, 'sink');
  assert.ok(L.waterOn(s) && L.powerOn(s));
  const ev = []; s.hunger = s.thirst = 100;
  while (s.t < 15 * L.DAY) { s.hunger = s.thirst = s.health = 100; ev.push(...L.tick(s, 600)); }
  const order = ev.map(e => e.k).filter(k => ['sputter', 'water_off', 'flicker', 'power_off'].includes(k));
  assert.deepStrictEqual(order, ['sputter', 'water_off', 'flicker', 'power_off']);
  assert.ok(L.dayOf(s.waterOff) === 7 && L.dayOf(s.powerOff) === 14);
  assert.ok(!L.waterOn(s) && !L.powerOn(s));
  assert.strictEqual(L.actions(s, sink)[0].ok, false);
  const fridge = objOf(s, 'fridge');
  assert.ok(fridge.items.filter(i => i.s !== undefined).every(i => i.s <= 15));
});

test('spoiled food hurts', () => {
  const s = fresh(); L.give(s, 'milk', 1, 1); s.t = 3 * L.DAY;
  const h = s.health; const ev = L.use(s, 0, 'drink');
  assert.strictEqual(ev[0].k, 'yuck'); assert.ok(s.health < h);
});

test('fill bottles at the sink, creek water is dirty, boiling at a campfire cleans it', () => {
  const s = fresh(), sink = objOf(s, 'sink');
  L.give(s, 'bottle', 2);
  L.act(s, sink, 'fill');
  assert.strictEqual(L.count(s.inv, 'water'), 2);
  L.give(s, 'bottle', 1);
  L.act(s, { k: 'water', x: 42, y: 20 }, 'fill');
  assert.strictEqual(L.count(s.inv, 'dirty'), 1);
  L.give(s, 'stick', 3); L.give(s, 'stone', 3);
  assert.strictEqual(L.canCraft(s, 'campfire').why, 'need_fire');
  L.give(s, 'lighter', 1);
  const ev = L.craft(s, 'campfire');
  assert.ok(ev.some(e => e.k === 'crafted'));
  const fire = objOf(s, 'campfire');
  assert.ok(fire && Math.abs(fire.x - s.x) <= 1 && Math.abs(fire.y - s.y) <= 1);
  assert.strictEqual(L.cook(s, fire, 'boil')[0].k, 'no_fuel'); L.give(s, 'stick', 1);
  L.cook(s, fire, 'boil');
  assert.strictEqual(L.count(s.inv, 'dirty'), 0); assert.strictEqual(L.count(s.inv, 'water'), 3);
});

test('books unlock recipes; carpentry level gates the crate', () => {
  const s = fresh();
  L.give(s, 'stick', 4); L.give(s, 'rope', 1);
  assert.strictEqual(L.canCraft(s, 'rod').why, 'need_book');
  L.give(s, 'book_fish', 1);
  L.use(s, s.inv.findIndex(i => i.id === 'book_fish'), 'read');
  assert.ok(s.books.includes('fish'));
  L.craft(s, 'rod'); assert.ok(L.count(s.inv, 'rod'));
  s.books.push('wood'); L.give(s, 'log', 4); L.give(s, 'nails', 6); L.give(s, 'hammer', 1);
  s.xp.carp = 0;
  assert.strictEqual(L.canCraft(s, 'crate').why, 'need_carp');
  s.xp.carp = 10;
  assert.ok(L.canCraft(s, 'crate').ok);
});

test('fishing: rod needed, catches with a seeded rng, skill rises', () => {
  const s = fresh(), water = { k: 'water', x: 42, y: 20 };
  assert.strictEqual(L.act(s, water, 'fish')[0].k, 'no_rod');
  L.give(s, 'rod', 1);
  const r = L.rng(1);
  for (let i = 0; i < 20; i++) L.act(s, water, 'fish', r);
  assert.ok(L.count(s.inv, 'fish') > 0 && L.lvl(s, 'fish') >= 1);
});

test('garden: plant, water daily, harvest after 4 days', () => {
  const s = fresh(); s.books.push('farm');
  L.give(s, 'stick', 4); L.give(s, 'shovel', 1); L.give(s, 'seed_carrot', 1); L.give(s, 'water', 6);
  // Step outside onto grass first.
  s.x = 13; s.y = 15;
  const ev = L.craft(s, 'plot'); assert.ok(ev.some(e => e.k === 'crafted'), JSON.stringify(ev));
  const plot = objOf(s, 'plot');
  L.act(s, plot, 'plant:seed_carrot');
  assert.strictEqual(plot.crop, 'carrot');
  for (let d = 0; d < 4; d++) {
    s.hunger = s.thirst = 100;
    if (!plot.wet) L.act(s, plot, 'water');
    L.tick(s, L.DAY);
  }
  assert.strictEqual(L.actions(s, plot)[0].id, 'harvest');
  L.act(s, plot, 'harvest');
  assert.ok(L.count(s.inv, 'carrot') >= 2 && !plot.crop);
});

test('rain fills barrels; trees give sticks then logs with an axe', () => {
  const s = fresh(11);
  s.objs.push({ id: s.objs.length, k: 'barrel', x: 13, y: 15, w: 0 }); s.rev++;
  let d = 2; while (!L.rainOf(s, d)) d++;
  const rn = L.rainOf(s, d); s.t = rn.start - 30;
  s.hunger = s.thirst = 100; L.tick(s, rn.len + 60);
  assert.ok(objOf(s, 'barrel').w >= 2);
  const tree = objOf(s, 'tree');
  L.act(s, tree, 'sticks');
  assert.ok(L.count(s.inv, 'stick') >= 1);
  assert.strictEqual(L.act(s, tree, 'sticks')[0].k, 'later');
  L.give(s, 'axe', 1); L.act(s, tree, 'chop');
  assert.strictEqual(tree.k, 'stump'); assert.strictEqual(L.count(s.inv, 'log'), 2);
});

test('containers: take to bag, store only in crates; bag has a slot limit', () => {
  const s = fresh(), fridge = objOf(s, 'fridge'), n = fridge.items.length;
  L.act(s, fridge, 'open'); L.takeFrom(s, fridge, 0);
  assert.strictEqual(fridge.items.length, n - 1); assert.strictEqual(s.inv.length, 1);
  assert.strictEqual(L.storeIn(s, fridge, 0)[0].k, 'cant');
  const crate = { id: 999, k: 'crate', items: [] };
  L.storeIn(s, crate, 0); assert.strictEqual(crate.items.length, 1); assert.strictEqual(s.inv.length, 0);
  const ids = Object.keys(L.ITEMS).filter(id => !L.ITEMS[id].rot);
  for (const id of ids) L.give(s, id, 1);
  assert.strictEqual(s.inv.length, L.SLOTS);
});

test('sleep at night skips to 7:00; save round-trips', () => {
  const s = fresh(); s.t = 22 * 60;
  L.act(s, objOf(s, 'bed'), 'sleep');
  assert.strictEqual(s.t % L.DAY, 7 * 60);
  const back = L.load(L.save(s));
  assert.deepStrictEqual(back, JSON.parse(JSON.stringify(s)));
  assert.strictEqual(L.load('nope'), null);
});

test('log walls: place on a chosen tile next to you, block walking, take down for a log back', () => {
  const s = fresh(); s.x = 13; s.y = 15;
  L.give(s, 'log', 4);
  assert.strictEqual(L.craft(s, 'wall', { x: 13, y: 13 })[0].k, 'no_room', 'too far');
  L.craft(s, 'wall', { x: 14, y: 15 });
  L.craft(s, 'wall', { x: 14, y: 16 });
  assert.strictEqual(L.count(s.inv, 'log'), 0);
  const w = L.objAt(s, 14, 15);
  assert.ok(w && w.k === 'wall' && !L.free(s, 14, 15));
  assert.strictEqual(L.canCraft(s, 'wall').why, 'need_items');
  L.act(s, w, 'remove');
  assert.ok(L.free(s, 14, 15) && L.count(s.inv, 'log') === 1);
  assert.strictEqual(L.objAt(s, 14, 15), null);
});

test('traps: need foraging 1, go on grass, catch game over time (bait helps), meat cooks', () => {
  const s = fresh(); s.x = 13; s.y = 15;
  L.give(s, 'stick', 8); L.give(s, 'rope', 2); L.give(s, 'berries', 2);
  assert.strictEqual(L.canCraft(s, 'trap').why, 'need_skill');
  s.xp.forage = 10;
  L.craft(s, 'trap', { x: 14, y: 15 });
  const trap = L.objAt(s, 14, 15);
  assert.ok(trap && trap.k === 'trap');
  L.act(s, trap, 'bait'); assert.ok(trap.bait);
  for (let i = 0; i < 20 && !trap.catch; i++) { s.hunger = s.thirst = 100; L.tick(s, L.DAY); }
  assert.ok(trap.catch === 'rabbit' || trap.catch === 'squirrel');
  L.act(s, trap, 'collect');
  assert.strictEqual(L.count(s.inv, 'game'), 1); assert.strictEqual(trap.catch, null);
  L.give(s, 'stick', 1);
  s.objs.push({ id: s.objs.length, k: 'campfire', x: 12, y: 15 }); s.rev++;
  L.cook(s, s.objs[s.objs.length - 1], 'meat_c');
  assert.strictEqual(L.count(s.inv, 'meat_c'), 1);
});

test('chickens wander, can be caught, live in a coop and lay an egg per hen per day', () => {
  const s = fresh(9);
  const hens = s.objs.filter(o => o.k === 'chicken');
  assert.ok(hens.length >= 5);
  const before = hens.map(o => o.x + ',' + o.y).join();
  s.hunger = s.thirst = 100; L.tick(s, 120);
  assert.notStrictEqual(hens.map(o => o.x + ',' + o.y).join(), before, 'they move');
  const hen = hens[0]; s.x = hen.x - 1; s.y = hen.y;
  if (!L.free(s, s.x, s.y)) { s.x = hen.x + 1; }
  const r = L.rng(3); let tries = 0;
  while (L.count(s.inv, 'chicken') === 0 && tries++ < 30) {
    if (Math.abs(hen.x - s.x) + Math.abs(hen.y - s.y) !== 1) { const p = L.path(s, (a, b) => Math.abs(a - hen.x) + Math.abs(b - hen.y) === 1); const e = p[p.length - 1] || s; s.x = e.x; s.y = e.y; }
    L.act(s, hen, 'catch', r);
  }
  assert.strictEqual(L.count(s.inv, 'chicken'), 1); assert.strictEqual(hen.k, 'gone');
  s.x = 13; s.y = 15; s.xp.carp = 10;
  L.give(s, 'log', 4); L.give(s, 'nails', 4); L.give(s, 'stick', 2); L.give(s, 'hammer', 1);
  L.craft(s, 'coop', { x: 14, y: 15 });
  const coop = L.objAt(s, 14, 15); assert.strictEqual(coop.k, 'coop');
  assert.strictEqual(L.actions(s, coop)[1].why, 'no_hens');
  L.act(s, coop, 'add_hen'); assert.strictEqual(coop.hens, 1);
  s.t = Math.ceil(s.t / L.DAY) * L.DAY + 60; L.tick(s, 2 * L.DAY);
  L.act(s, coop, 'eggs');
  assert.ok(L.count(s.inv, 'eggs') >= 2);
});

test('doors: every house and shop door has one, closed doors still let you path through, build your own', () => {
  const s = fresh();
  const doors = s.objs.filter(o => o.k === 'door');
  assert.strictEqual(doors.length, 9 + 4, '9 houses + 2 double shop doors');
  assert.ok(doors.every(d => !d.open && L.tile(s, d.x, d.y) === 'd'));
  assert.ok(L.passable(s, doors[0].x, doors[0].y) && !L.free(s, doors[0].x, doors[0].y));
  const wx = [...Array(L.W).keys()].find(x => L.tile(s, x, 12) === 'w');
  assert.ok(L.tapTarget(s, wx, 12).path, 'leave the house through the closed door');
  L.act(s, doors[0], 'open_door'); assert.strictEqual(doors[0].open, 1);
  s.x = 13; s.y = 15; L.give(s, 'log', 2); L.give(s, 'nails', 2); L.give(s, 'hammer', 1);
  L.craft(s, 'door', { x: 14, y: 15 });
  const mine = L.objAt(s, 14, 15);
  assert.ok(mine.k === 'door' && mine.built && L.actions(s, mine).some(a => a.id === 'remove'));
  // An old save without doors gets them on load.
  const old = fresh(); old.objs = old.objs.filter(o => o.k !== 'door').map((o, i) => ({ ...o, id: i }));
  const back = L.load(JSON.stringify(old));
  assert.strictEqual(back.objs.filter(o => o.k === 'door').length, 13);
});

test('fire: a campfire next to wood sets it alight, fire spreads, burns out, douses with water, rain puts it out', () => {
  const s = fresh(21); s.x = 20; s.y = 12;
  // Clear rain so the test is about fire (rain checked separately below).
  const dry = () => { while (L.raining(s) || L.rainOf(s, L.dayOf(s.t))) s.t += L.DAY; };
  dry();
  const put = (k, x, y) => { const o = { id: s.objs.length, k, x, y }; s.objs.push(o); s.rev++; return o; };
  const fire = put('campfire', 22, 13), w1 = put('wall', 23, 13), w2 = put('wall', 24, 13), w3 = put('wall', 25, 13);
  for (let i = 0; i < 60 && w3.k !== 'gone'; i++) { s.hunger = s.thirst = s.health = 100; L.tick(s, 10); }
  assert.ok([w1, w2, w3].every(w => w.k === 'gone' && w.burnt), 'the wall line burned down');
  assert.strictEqual(fire.k, 'campfire', 'the campfire itself stays');
  // A tree burns to a black stump; dousing stops it.
  const tree = put('tree', 20, 15), tree2 = put('tree', 30, 15);
  L.ignite(s, tree, []);
  assert.strictEqual(L.actions(s, tree)[0].id, 'douse');
  L.give(s, 'water', 1);
  L.act(s, tree, 'douse');
  assert.ok(!tree.fire && tree.k === 'tree' && L.count(s.inv, 'bottle') >= 1);
  L.ignite(s, tree2, []); s.hunger = s.thirst = s.health = 100; L.tick(s, 130);
  assert.ok(tree2.k === 'stump' && tree2.burnt);
  // Rain puts fires out.
  let d = L.dayOf(s.t) + 1; while (!L.rainOf(s, d)) d++;
  const rn = L.rainOf(s, d), t3 = put('tree', 34, 15);
  s.t = rn.start + 1; L.ignite(s, t3, []); s.hunger = s.thirst = s.health = 100; L.tick(s, Math.min(100, rn.len - 10));
  assert.ok(t3.k === 'tree' && !t3.fire, 'rain saved the tree');
});

test('weather: clear, cloudy, rain and storm days; storms strike trees; evening forecast', () => {
  const s = fresh(5), kinds = new Set();
  for (let d = 1; d <= 80; d++) kinds.add(L.weatherOf(s, d).kind);
  assert.deepStrictEqual([...kinds].sort(), ['clear', 'cloudy', 'rain', 'storm']);
  assert.strictEqual(L.weatherOf(s, 1).kind, 'clear');
  let d = 2; while (L.weatherOf(s, d).kind !== 'storm') d++;
  const w = L.weatherOf(s, d);
  s.t = w.start - 6 * 60; s.hunger = s.thirst = 100;
  const ev = [];
  while (s.t < w.start + w.len) { s.hunger = s.thirst = s.health = 100; ev.push(...L.tick(s, 10)); if (L.storming(s)) assert.strictEqual(L.sky(s), 'storm'); }
  const strikes = ev.filter(e => e.k === 'lightning').length;
  // Over many storms, lightning shows up; check across seeds to avoid luck.
  let total = strikes;
  for (let seed = 30; seed < 45 && !total; seed++) {
    const q = fresh(seed); let e = 2; while (L.weatherOf(q, e).kind !== 'storm') e++;
    const ww = L.weatherOf(q, e); q.t = ww.start;
    while (q.t < ww.start + ww.len) { q.hunger = q.thirst = q.health = 100; total += L.tick(q, 10).filter(x => x.k === 'lightning').length; }
  }
  assert.ok(total > 0, 'lightning strikes in storms');
  // Forecast at 19:00 the evening before a non-clear day.
  const f = fresh(5); let fd = 2; while (L.weatherOf(f, fd + 1).kind === 'clear') fd++;
  f.t = (fd - 1) * L.DAY + 18 * 60; f.hunger = f.thirst = 100;
  assert.ok(L.tick(f, 120).some(e => e.k === 'forecast'));
});

test('lighter and flashlight: lighters run out, fire drill never does, flashlight drains and reloads', () => {
  const s = fresh();
  const home = s.objs.find(o => o.k === 'pantry');
  assert.ok(home.items.some(i => i.id === 'lighter' && i.u === 12), 'a lighter at home');
  L.give(s, 'lighter', 1); L.give(s, 'lighter', 1);
  assert.strictEqual(s.inv.filter(i => i.id === 'lighter').length, 2, 'lighters do not stack');
  s.x = 20; s.y = 12; const tree = { id: s.objs.length, k: 'tree', x: 21, y: 12 }; s.objs.push(tree); s.rev++;
  assert.ok(L.actions(s, tree).some(a => a.id === 'burn'));
  L.act(s, tree, 'burn');
  assert.ok(tree.fire && s.inv.find(i => i.id === 'lighter').u === 11);
  s.inv = [{ id: 'lighter', n: 1, u: 1 }]; L.give(s, 'stick', 3); L.give(s, 'stone', 3);
  const ev = L.craft(s, 'campfire');
  assert.ok(ev.some(e => e.k === 'lighter_empty') && !s.inv.some(i => i.id === 'lighter'));
  assert.strictEqual(L.canSpark(s), false);
  L.give(s, 'drill', 1); assert.strictEqual(L.canSpark(s), true);
  // Flashlight.
  s.inv = []; L.give(s, 'flashlight', 1); L.give(s, 'batteries', 1);
  const fl = s.inv[0];
  assert.deepStrictEqual(L.itemVerbs(s, fl), ['on', 'drop']);
  L.use(s, 0, 'on'); assert.strictEqual(s.light, 1);
  s.hunger = s.thirst = 100; L.tick(s, 300);
  assert.strictEqual(fl.u, 180);
  L.use(s, 0, 'load'); assert.strictEqual(fl.u, 480); assert.strictEqual(L.count(s.inv, 'batteries'), 0);
  const evs = []; for (let i = 0; i < 6; i++) { s.hunger = s.thirst = s.health = 100; evs.push(...L.tick(s, 100)); }
  assert.ok(evs.some(e => e.k === 'battery_dead') && !s.light && fl.u === 0);
  // Containers keep charges when moving items.
  const crate = { id: 999, k: 'crate', items: [] }; L.storeIn(s, crate, 0); assert.strictEqual(crate.items[0].u, 0);
});

test('fog of war: start sees home and a bit of yard; walking reveals; houses stay dark until you enter', () => {
  const s = fresh();
  assert.ok(L.seen(s, s.x, s.y) && L.seen(s, 1, 13) && L.seen(s, 10, 20), 'whole home room');
  assert.ok(!L.seen(s, 42, 40) && !L.seen(s, 25, 17), 'far away and the supermarket unseen');
  s.x = 24; s.y = 12; L.reveal(s);
  assert.ok(L.seen(s, 24, 9) && L.seen(s, 24, 13), 'road and the shop wall around you');
  assert.ok(!L.seen(s, 24, 15), 'but not inside the shop');
  s.x = 24; s.y = 15; L.reveal(s);
  assert.ok(L.seen(s, 20, 20) && L.seen(s, 30, 14), 'inside: the whole shop');
  const back = L.load(L.save(s)); assert.ok(L.seen(back, 30, 14));
  const old = fresh(); delete old.fog; assert.ok(L.seen(L.load(JSON.stringify(old)), old.x, old.y), 'old saves get fog');
});
