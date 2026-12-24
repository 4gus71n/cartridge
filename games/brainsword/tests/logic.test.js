const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');
const ROWS = require('../web/questions.js');
const Pixel = require('../../_shared/pixel.js');
const BANK = L.loadBank(ROWS);

// ---- question bank integrity
test('bank: 600+ questions per language, valid category/difficulty, unique ids', () => {
  assert.ok(BANK.length >= 600, `only ${BANK.length}`);
  assert.strictEqual(new Set(BANK.map(q => q.id)).size, BANK.length, 'duplicate EN question text');
  for (const q of BANK) {
    assert.ok(L.CATS.includes(q.cat), q.cat);
    assert.ok([1, 2, 3].includes(q.d), q.en[0]);
  }
  for (const cat of L.CATS) {
    const n = BANK.filter(q => q.cat === cat);
    assert.ok(n.length >= 70, `${cat}: ${n.length}`);
    for (const d of [1, 2, 3]) assert.ok(n.some(q => q.d === d), `${cat} has no difficulty ${d}`);
  }
});

test('bank: every question has a text and 4 unique options (one right) in EN and ES', () => {
  for (const q of BANK) for (const lang of ['en', 'es']) {
    const [text, ...opts] = q[lang];
    assert.strictEqual(q[lang].length, 5, `${lang}: ${q[lang].join('|')}`);
    assert.ok(text.trim().length > 8, text);
    assert.strictEqual(new Set(opts.map(o => o.trim().toLowerCase())).size, 4, `duplicate option: ${q[lang].join('|')}`);
    for (const o of opts) assert.ok(o.trim().length > 0 && o === o.trim(), `bad option in ${text}`);
  }
  assert.strictEqual(new Set(BANK.map(q => q.es[0])).size, BANK.length, 'duplicate ES question text');
});

test('bank: fits the screen and only uses characters the Cartridge Pixel font has', () => {
  const ok = ch => Pixel.GLYPHS[ch] || Pixel.GLYPHS[ch.toUpperCase()];
  for (const q of BANK) for (const lang of ['en', 'es']) {
    const [text, ...opts] = q[lang];
    assert.ok(text.length <= 120, `too long (${text.length}): ${text}`);
    for (const o of opts) assert.ok(o.length <= 34, `option too long: ${o}`);
    for (const ch of q[lang].join('')) assert.ok(ok(ch), `glyph missing for "${ch}" in ${text}`);
    if (lang === 'es' && text.includes('?')) assert.ok(text.includes('¿'), `missing ¿: ${text}`);
  }
});

// ---- run / map
test('run: 4 realms of fight, treasure/inn, fight, inn/treasure, fight, boss; doors are 2 different categories', () => {
  const s = L.newRun(42);
  assert.strictEqual(s.map.length, 4);
  for (const realm of s.map) {
    assert.deepStrictEqual(realm.map(n => n.type).filter(t => t !== 'treasure' && t !== 'inn'), ['fight', 'fight', 'fight', 'boss']);
    assert.ok(realm.some(n => n.type === 'inn') && realm.some(n => n.type === 'treasure'));
    for (const n of realm.filter(n => n.type === 'fight')) {
      assert.strictEqual(n.doors.length, 2);
      assert.notStrictEqual(n.doors[0], n.doors[1]);
      assert.ok(n.doors.every(c => L.CATS.includes(c)));
    }
  }
  assert.notDeepStrictEqual(L.newRun(1).map, L.newRun(2).map);
});

// ---- combat
test('combat: faster answers hit harder, the first quarter of the timer is a crit', () => {
  const lim = 20000;
  const fast = L.heroDamage(12, 1000, lim), mid = L.heroDamage(12, 10000, lim), late = L.heroDamage(12, 19999, lim);
  assert.ok(fast.crit && !mid.crit && !late.crit);
  assert.ok(fast.dmg > mid.dmg && mid.dmg > late.dmg);
  assert.strictEqual(L.heroDamage(12, lim, lim).dmg, 9);
  assert.ok(L.monsterHp(0, true) > L.monsterHp(0, false) && L.monsterHp(3, false) > L.monsterHp(0, false));
  assert.ok(L.timeLimit(0, true) < L.timeLimit(0, false));
});

function toFight(s) { while (!['fight', 'boss'].includes(L.currentNode(s).type)) L.advance(s); }
const rightSlot = s => s.fight.q.order.indexOf(0);

test('combat: right answer damages the monster and scores; wrong or timeout hurts the hero', () => {
  const s = L.newRun(7);
  toFight(s); L.startFight(s, BANK, L.currentNode(s).doors[0], []);
  const r = L.answer(s, rightSlot(s), 500);
  assert.ok(r.correct && r.crit && r.points > 0);
  assert.strictEqual(s.fight.mhp, s.fight.mmax - r.dmg);
  L.nextQuestion(s, BANK, []);
  const hp = s.hp, w = L.answer(s, (rightSlot(s) + 1) % 4, 500);
  assert.ok(!w.correct && s.hp === hp - L.monsterAtk(0, false) && w.rightSlot === rightSlot(s));
  L.nextQuestion(s, BANK, []);
  assert.ok(!L.answer(s, -1, s.fight.limit).correct && s.hp === hp - 2 * L.monsterAtk(0, false));
});

test('combat: killing a monster pays gold and xp, moves on; level up; dying ends the run', () => {
  const s = L.newRun(9);
  toFight(s);
  const node = s.node, gold = s.gold;
  L.startFight(s, BANK, L.currentNode(s).doors[1], []);
  let r;
  do { r = L.answer(s, rightSlot(s), 0); if (!r.killed) L.nextQuestion(s, BANK, []); } while (!r.killed);
  assert.ok(r.gold > 0 && s.gold === gold + r.gold && s.node === node + 1 && !s.fight);
  // two kills at level 1 → level 2
  toFight(s); L.startFight(s, BANK, 'food', []);
  do { r = L.answer(s, rightSlot(s), 0); if (!r.killed) L.nextQuestion(s, BANK, []); } while (!r.killed);
  assert.strictEqual(r.levelUp, 2); assert.strictEqual(s.maxHp, 70); assert.strictEqual(s.atk, 15);
  toFight(s); L.startFight(s, BANK, 'geo', []);
  do { r = L.answer(s, -1, 1e9); if (!r.dead) L.nextQuestion(s, BANK, []); } while (!r.dead);
  assert.strictEqual(s.over, 'dead'); assert.strictEqual(s.hp, 0);
});

test('a perfect bot beats all 4 bosses and wins the run', () => {
  const s = L.newRun(123);
  let guard = 0;
  while (!s.over && guard++ < 500) {
    const n = L.currentNode(s);
    if (n.type === 'treasure') L.openTreasure(s);
    else if (n.type === 'inn') { L.buy(s, 'potion'); L.advance(s); }
    else {
      L.startFight(s, BANK, n.doors ? n.doors[0] : null, []);
      assert.strictEqual(s.fight.cat, n.type === 'boss' ? 'mix' : n.doors[0]);
      let r; do { r = L.answer(s, rightSlot(s), 100); if (!r.killed) L.nextQuestion(s, BANK, []); } while (!r.killed);
    }
  }
  assert.strictEqual(s.over, 'won');
  assert.deepStrictEqual(L.record({}, s), { score: s.score, realm: 5 });
});

// ---- items
test('items: potion heals (capped, not at full HP), 50/50 removes two wrong options, skip swaps the question', () => {
  const s = L.newRun(5);
  assert.strictEqual(L.useItem(s, 'potion'), false, 'full HP');
  s.hp = 50; assert.ok(L.useItem(s, 'potion')); assert.strictEqual(s.hp, 60); assert.strictEqual(s.items.potion, 0);
  assert.strictEqual(L.useItem(s, 'potion'), false, 'none left');
  assert.strictEqual(L.useItem(s, 'fifty', BANK, []), false, 'not in a fight');
  toFight(s); L.startFight(s, BANK, 'music', []);
  const q = s.fight.q;
  assert.ok(L.useItem(s, 'fifty', BANK, []));
  assert.strictEqual(q.removed.length, 2);
  assert.ok(q.removed.every(slot => q.order[slot] !== 0));
  assert.strictEqual(L.useItem(s, 'fifty', BANK, []), false);
  const hp = s.hp, id = q.id;
  assert.ok(L.useItem(s, 'skip', BANK, []));
  assert.notStrictEqual(s.fight.q.id, id); assert.strictEqual(s.hp, hp); assert.strictEqual(s.items.skip, 0);
});

test('inn: buying needs the inn and enough gold; rest heals to full', () => {
  const s = L.newRun(11);
  assert.strictEqual(L.buy(s, 'potion'), false, 'not at the inn');
  while (L.currentNode(s).type !== 'inn') L.advance(s);
  s.gold = 30;
  assert.ok(L.buy(s, 'potion')); assert.strictEqual(s.gold, 30 - L.PRICES.potion); assert.strictEqual(s.items.potion, 2);
  assert.strictEqual(L.buy(s, 'rest'), false, 'full HP');
  s.hp = 1; s.gold = L.PRICES.rest - 1;
  assert.strictEqual(L.buy(s, 'rest'), false, 'too poor');
  s.gold = L.PRICES.rest; assert.ok(L.buy(s, 'rest')); assert.strictEqual(s.hp, s.maxHp); assert.strictEqual(s.gold, 0);
});

test('treasure: gives gold and an item, then moves on', () => {
  const s = L.newRun(3);
  while (L.currentNode(s).type !== 'treasure') L.advance(s);
  const before = { ...s.items }, gold = s.gold, node = s.node;
  const t = L.openTreasure(s);
  assert.ok(t.gold >= 15 && s.gold === gold + t.gold && s.items[t.item] === before[t.item] + 1 && s.node === node + 1);
});

// ---- daily
test('daily: the seed comes from the date; same date → same map and same questions', () => {
  const k = L.dateKey(new Date('2026-12-24T10:00:00Z'));
  assert.strictEqual(k, '2026-12-24');
  assert.strictEqual(L.dailySeed(k), L.dailySeed('2026-12-24'));
  assert.notStrictEqual(L.dailySeed(k), L.dailySeed('2026-12-25'));
  const play = seen => {
    const s = L.newRun(L.dailySeed(k), k), ids = [];
    toFight(s); L.startFight(s, BANK, L.currentNode(s).doors[0], seen);
    for (let i = 0; i < 6; i++) { ids.push(s.fight.q.id + ':' + s.fight.q.order.join('')); L.nextQuestion(s, BANK, seen); }
    return { map: JSON.stringify(s.map), ids };
  };
  // the daily ignores each player's seen history, so everyone gets the same questions
  assert.deepStrictEqual(play([]), play(BANK.map(q => q.id).slice(0, 300)));
});

// ---- repeat avoidance
test('no repeats within a run; prefers questions not seen in earlier runs', () => {
  const s = L.newRun(77);
  toFight(s); L.startFight(s, BANK, 'tech', []);
  const ids = new Set([s.fight.q.id]);
  for (let i = 0; i < 300; i++) { L.nextQuestion(s, BANK, []); assert.ok(!ids.has(s.fight.q.id), 'repeat at ' + i); ids.add(s.fight.q.id); }
  // with every tech question but 3 already seen, the next tech picks come from those 3 first
  const tech = BANK.filter(q => q.cat === 'tech').map(q => q.id), fresh = tech.slice(-3), seen = tech.slice(0, -3);
  const s2 = L.newRun(78); toFight(s2); s2.realm = 0;
  const got = [];
  L.startFight(s2, BANK, 'tech', seen); got.push(s2.fight.q.id);
  L.nextQuestion(s2, BANK, seen); got.push(s2.fight.q.id);
  L.nextQuestion(s2, BANK, seen); got.push(s2.fight.q.id);
  assert.deepStrictEqual(got.sort(), fresh.slice().sort());
  // when everything was seen, the oldest seen comes first
  const s3 = L.newRun(79); toFight(s3);
  const allTech = tech.slice().reverse(); // last element = most recent
  L.startFight(s3, BANK, 'tech', allTech);
  assert.strictEqual(s3.fight.q.id, allTech[0]);
});

test('seen history: re-seen ids move to the end and the list is capped', () => {
  let seen = [];
  for (let i = 0; i < L.SEEN_CAP + 50; i++) seen = L.remember(seen, 'q' + i);
  assert.strictEqual(seen.length, L.SEEN_CAP);
  assert.strictEqual(seen[0], 'q50');
  seen = L.remember(seen, 'q60');
  assert.strictEqual(seen[seen.length - 1], 'q60');
  assert.strictEqual(seen.filter(x => x === 'q60').length, 1);
});

// ---- save / resume
test('save/resume: a reloaded run continues exactly like the original', () => {
  const s = L.newRun(2024);
  toFight(s); L.startFight(s, BANK, L.currentNode(s).doors[0], []);
  L.answer(s, rightSlot(s), 3000); L.nextQuestion(s, BANK, []);
  const copy = L.load(L.save(s));
  assert.deepStrictEqual(copy, s);
  const step = x => { L.answer(x, rightSlot(x), 2000); if (x.fight) L.nextQuestion(x, BANK, []); return L.save(x); };
  assert.strictEqual(step(copy), step(s));
  assert.strictEqual(L.load('garbage'), null);
  assert.strictEqual(L.load(JSON.stringify({ ...s, over: 'dead' })), null, 'finished runs are not resumed');
});
