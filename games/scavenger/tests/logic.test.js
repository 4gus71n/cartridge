const test = require('node:test');
const assert = require('node:assert');
const Py = require('../web/py.js');
const L = require('../web/logic.js');

const py = src => { const out = []; Py.run(Py.compile(src), { out: s => out.push(s) }); return out.join('\n'); };
const pyErr = src => { try { py(src); } catch (e) { return e; } assert.fail('no error'); };

test('python: core semantics', () => {
  assert.strictEqual(py('print(7 // 2, -7 % 3, 2 ** 10, 1 < 2 <= 2, 3 / 2)'), '3 2 1024 True 1.5');
  assert.strictEqual(py('a, b = 1, 2\na, b = b, a\nprint(a, b)'), '2 1');
  assert.strictEqual(py('x = [3, 1, 2]\nx.sort()\nprint(x, x[-1], x[1:], len(x))'), '[1, 2, 3] 3 [2, 3] 3');
  assert.strictEqual(py('print([i * i for i in range(5) if i % 2])'), '[1, 9]');
  assert.strictEqual(py('d = {"a": 1}\nd["b"] = 2\nprint(d, d.get("c", 0), "a" in d)'), "{'a': 1, 'b': 2} 0 True");
  assert.strictEqual(py('s = set()\ns.add((1, 2))\nprint((1, 2) in s, (2, 1) in s, len(s))'), 'True False 1');
  assert.strictEqual(py('n = 5\nprint(f"n={n} sq={n*n}")'), 'n=5 sq=25');
  assert.strictEqual(py('print("yes" if 0 else "no", not [], (1,), str(None))'), 'no True (1,) None');
  assert.strictEqual(py('print(sorted([3, 1, 2], key=lambda v: -v), max([1, 5, 2]), sum([1, 2, 3]))'), '[3, 2, 1] 5 6');
  assert.strictEqual(py('for i, v in enumerate("ab"):\n    print(i, v)'), '0 a\n1 b');
});

test('python: control flow, functions, scopes', () => {
  assert.strictEqual(py('def f(k):\n    if k <= 1:\n        return 1\n    return k * f(k - 1)\nprint(f(10))'), '3628800');
  assert.strictEqual(py('c = 0\ndef inc():\n    global c\n    c += 1\ninc()\ninc()\nprint(c)'), '2');
  assert.strictEqual(py('g = 10\ndef f():\n    return g + 1\nprint(f())'), '11');
  assert.strictEqual(py('def f(a, b=2):\n    return a * b\nprint(f(3), f(3, b=5))'), '6 15');
  assert.strictEqual(py('i = 0\nwhile True:\n    i += 1\n    if i == 2:\n        continue\n    if i > 4:\n        break\nprint(i)'), '5');
  assert.strictEqual(py('x = []\nfor a in range(3):\n    for b in range(3):\n        if b > a:\n            break\n        x.append((a, b))\nprint(len(x))'), '6');
  assert.strictEqual(py('import random\nrandom.shuffle([1, 2])\nprint(random.randint(1, 1))'), '1');
});

test('python: errors carry type and line', () => {
  let e = pyErr('x = 1\nprint(y)'); assert.strictEqual(e.type, 'NameError'); assert.strictEqual(e.line, 2);
  e = pyErr('if True\n    pass'); assert.strictEqual(e.type, 'SyntaxError'); assert.strictEqual(e.line, 1);
  e = pyErr('def f():\nreturn 1'); assert.strictEqual(e.type, 'IndentationError');
  e = pyErr('x = [1]\n\nx[3]'); assert.strictEqual(e.type, 'IndexError'); assert.strictEqual(e.line, 3);
  e = pyErr('print("a" + 1)'); assert.strictEqual(e.type, 'TypeError');
  e = pyErr('print(1 / 0)'); assert.strictEqual(e.type, 'ZeroDivisionError');
  e = pyErr('def f():\n    return f()\nf()'); assert.strictEqual(e.type, 'RecursionError');
  e = pyErr('x = (1,'); assert.strictEqual(e.type, 'SyntaxError');
});

test('generator: valid, reachable maps for every tier', () => {
  for (let tier = 0; tier < 4; tier++) for (let s = 0; s < 150; s++) {
    const m = L.generate(s * 7 + 1, tier);
    assert.strictEqual(m.grid.length, L.H);
    assert.strictEqual(m.grid[m.home.y][m.home.x], 'H');
    const reach = L.bfs(m, m.home.x, m.home.y, null);
    const lockedOut = [...m.items.keys()].filter(k => !reach.has(k));
    if (!L.TIERS[tier].vault) assert.strictEqual(lockedOut.length, 0, `tier ${tier} seed ${s}`);
    assert.ok(m.items.size >= 2);
    assert.strictEqual(m.bots.length > 0, L.TIERS[tier].bots > 0 && m.bots.length > 0);
    if (L.TIERS[tier].rad) assert.ok(m.rad.size > 0);
    for (const b of m.bots) for (const [x, y] of b.path) assert.ok('.+'.includes(m.grid[y][x]));
  }
  assert.deepStrictEqual(L.generate(42, 2).grid, L.generate(42, 2).grid); // deterministic
});

const spec = (mods = [], energy = 100, cap = 3) => ({ energy, cap, mods: new Set(mods) });

test('sim: starter script clears quiet sites and comes home', () => {
  let home = 0, items = 0;
  for (let s = 0; s < 60; s++) {
    const r = L.simulate(L.generate(s, 0), L.STARTER, spec());
    assert.strictEqual(r.error, null);
    if (r.result === 'home') home++;
    items += r.cargo.length;
  }
  assert.strictEqual(home, 60);
  assert.ok(items / 60 > 2, 'starter should bring back over 2 items on average');
});

test('sim: loot only counts at home; battery and infinite loops', () => {
  const m = L.generate(3, 0);
  let r = L.simulate(m, 'move(N)\nmove(N)\nmove(E)', spec());
  if (r.result !== 'home') assert.strictEqual(r.cargo.length, 0);
  r = L.simulate(m, 'while True:\n    pass', spec());
  assert.strictEqual(r.result, 'home');
  assert.strictEqual(r.why, 'battery');
  assert.strictEqual(r.frames[r.frames.length - 1].e, 0);
  r = L.simulate(m, 'while True:\n    move(N)\n    move(S)', spec([], 20));
  assert.strictEqual(r.why, 'battery');
  r = L.simulate(m, 'scan()', spec());
  assert.strictEqual(r.error.type, 'NameError');
  assert.match(r.error.msg, /SCAN/);
  r = L.simulate(m, 'move("up")\nmove(S)', spec());
  assert.strictEqual(r.error, null);
  r = L.simulate(m, 'move("sideways")', spec());
  assert.strictEqual(r.error.type, 'ValueError');
});

// Hand-built map for exact mechanics: corridor with a door between home and a bot.
function corridor(extra = {}) {
  const rows = Array.from({ length: L.H }, () => '#'.repeat(L.W).split(''));
  for (let x = 1; x <= 11; x++) rows[5][x] = '.';
  rows[5][1] = 'H'; rows[5][4] = '+';
  return Object.assign({ W: L.W, H: L.H, tier: 2, seed: 1, grid: rows.map(r => r.join('')), home: { x: 1, y: 5 },
    items: new Map([['10,5', { kind: 'food', n: 1 }]]), rad: new Set(), bots: [{ path: [[8, 5], [7, 5], [6, 5], [5, 5], [4, 5], [3, 5], [2, 5]] }] }, extra);
}

test('sim: bots destroy the drone, locked doors stop them', () => {
  let r = L.simulate(corridor(), 'move(E)\nfor i in range(8):\n    wait()', spec());
  assert.strictEqual(r.result, 'destroyed');
  assert.strictEqual(r.cargo.length, 0);
  r = L.simulate(corridor(), 'move(E)\nmove(E)\nlock(E)\nfor i in range(12):\n    wait()\nmove(W)\nmove(W)', spec(['lock']));
  assert.strictEqual(r.result, 'home');
  assert.ok(r.frames.some(f => f.ev.some(e => e[0] === 'lock')));
});

test('sim: mines, gun, scan, path_to, radiation, shield', () => {
  let r = L.simulate(corridor(), 'move(E)\nmine()\nmove(W)\nfor i in range(10):\n    wait()', spec(['mine']));
  assert.strictEqual(r.result, 'home');
  assert.ok(r.frames.some(f => f.ev.some(e => e[0] === 'boom')));
  r = L.simulate(corridor(), 'wait()\nprint(shoot(E))\nfor i in range(10):\n    wait()', spec(['gun']));
  assert.strictEqual(r.result, 'home');
  assert.ok(r.frames.some(f => f.ev.some(e => e[0] === 'say' && e[1] === 'True')));
  const src = 'wait()\nshoot(E)\nfor kind, x, y in scan():\n    if kind == "food":\n        for d in path_to(x, y):\n            move(d)\n        pick()\nhx, hy = home()\nfor d in path_to(hx, hy):\n    move(d)';
  r = L.simulate(corridor({ items: new Map([['6,5', { kind: 'food', n: 1 }]]) }), src, spec(['gun', 'scan', 'nav']));
  assert.strictEqual(r.result, 'home');
  assert.strictEqual(r.cargo.length, 1);
  const rad = corridor({ bots: [], rad: new Set(['2,5']) });
  r = L.simulate(rad, 'move(E)', spec());
  assert.strictEqual(r.frames[r.frames.length - 1].e, 100 - 1 - L.RAD_COST);
  r = L.simulate(rad, 'move(E)', spec(['shield']));
  assert.strictEqual(r.frames[r.frames.length - 1].e, 98);
});

test('economy: buying, eating, starving, decor', () => {
  const s = L.newGame(7);
  assert.strictEqual(L.buy(s, 'battery'), false);
  s.scrap = 20; s.circuit = 5;
  assert.ok(L.buy(s, 'battery'));
  assert.strictEqual(L.droneSpec(s).energy, L.BATTERY[1]);
  assert.ok(L.buy(s, 'scan'));
  assert.strictEqual(L.upgradeCost(s, 'scan'), null);
  assert.strictEqual(L.buy(s, 'scan'), false);
  const out = L.finishDay(s, { result: 'home', cargo: [{ kind: 'food', n: 1 }, { kind: 'decor', n: 1, decor: 'plant' }, { kind: 'scrap', n: 2 }] });
  assert.strictEqual(s.food, L.START_FOOD);
  assert.deepStrictEqual(out.got.decor, ['plant']);
  L.place(s, 2, 0); L.place(s, 4, 0);
  assert.deepStrictEqual(s.slots, [null, null, null, null, 0, null]);
  s.food = 0;
  assert.strictEqual(L.finishDay(s, { result: 'stranded', cargo: [] }).starved, true);
  const sc = s.scrap;
  L.finishDay(s, { result: 'destroyed', cargo: [] });
  assert.strictEqual(s.scrap, sc - Math.min(L.REPAIR, sc));
});

test('sites: a quiet site every day, danger grows', () => {
  const s = L.newGame(9);
  for (let d = 1; d < 15; d++) {
    s.day = d;
    const ss = L.sites(s);
    assert.strictEqual(ss.length, 3);
    assert.strictEqual(ss[0].tier, 0);
    if (d === 1) assert.ok(ss.every(x => x.tier <= 1));
  }
  s.day = 12;
  assert.ok(L.sites(s).some(x => x.tier >= 2));
});
