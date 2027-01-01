const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');

const lineOk = l => assert.ok(l && l.who && l.en && l.es, 'bad line ' + JSON.stringify(l));
const walk = (s, room) => { const h = L.ROOMS[s.room].hotspots.find(h => h.exit === room || (room === 'office' && h.id === 'office')); assert.ok(h, `no way ${s.room} → ${room}`); return L.act(s, 'use', h.id); };

function solve() {
  const s = L.newState();
  L.act(s, 'take', 'chair'); L.act(s, 'take', 'rack');
  walk(s, 'atrium'); walk(s, 'food');
  assert.match(L.act(s, 'talk', 'rosa').say[0].en, /can't hear/);
  L.act(s, 'use', 'radio');
  assert.equal(L.act(s, 'talk', 'rosa').dialog, 'rosa');
  for (const id of ['out', 'bernie', 'arcade']) L.choose(s, 'rosa', id);
  L.act(s, 'take', 'stand');
  walk(s, 'atrium'); walk(s, 'arcade');
  assert.match(L.act(s, 'use', 'claw', 'quarter').say[0].en, /tokens/);
  L.act(s, 'use', 'change', 'quarter'); L.act(s, 'use', 'claw', 'token');
  L.act(s, 'use', 'inv:bracelet', 'yoyo');
  assert.deepEqual(s.inv.sort(), ['magyoyo', 'pretzel']);
  walk(s, 'atrium');
  L.act(s, 'use', 'fountain', 'magyoyo');
  walk(s, 'food'); L.act(s, 'give', 'rosa', 'earring');
  assert.ok(L.has(s, 'key'));
  walk(s, 'atrium'); walk(s, 'arcade');
  assert.doesNotMatch(L.act(s, 'look', 'goose').say.map(l => l.en).join(' '), /2741/);
  L.act(s, 'use', 'breaker', 'key');
  assert.match(L.act(s, 'look', 'goose').say.map(l => l.en).join(' '), /2741/);
  walk(s, 'atrium');
  assert.equal(L.act(s, 'use', 'keypad').keypad, true);
  assert.equal(L.enterCode(s, '1234').ok, false);
  assert.equal(L.enterCode(s, L.CODE).ok, true);
  assert.equal(walk(s, 'office').goto, 'office');
  L.act(s, 'take', 'bernie'); assert.ok(!L.has(s, 'keycard'));
  L.act(s, 'give', 'bernie', 'pretzel'); assert.ok(L.has(s, 'keycard'));
  walk(s, 'atrium'); walk(s, 'food');
  const r = L.act(s, 'use', 'dock', 'keycard');
  assert.ok(r.win && s.won);
  return s;
}

test('full walkthrough wins', () => { const s = solve(); assert.ok(s.moves > 20); });

test('office is locked until the code is entered', () => {
  const s = L.newState(); s.room = 'atrium';
  assert.equal(L.act(s, 'use', 'office').goto, undefined);
});

test('earring only shows up after Rosa mentions it, and Rosa needs unplugging first', () => {
  const s = L.newState(); s.room = 'atrium';
  assert.doesNotMatch(L.act(s, 'look', 'fountain').say[0].en, /earring/);
  s.flags.askedArcade = 1;
  assert.match(L.act(s, 'look', 'fountain').say[0].en, /earring/);
  s.room = 'food';
  assert.equal(L.act(s, 'talk', 'rosa').dialog, undefined);
});

test('dialog options unlock in order', () => {
  const s = L.newState(); s.flags.unplugged = 1;
  const ids = () => L.dialogOptions(s, 'rosa').map(o => o.id);
  assert.deepEqual(ids(), ['out', 'dance', 'bye']);
  L.choose(s, 'rosa', 'out'); assert.ok(ids().includes('bernie') && !ids().includes('out'));
  L.choose(s, 'rosa', 'bernie'); assert.ok(ids().includes('arcade'));
  assert.deepEqual(L.choose(s, 'rosa', 'earring').say, []); // locked option does nothing
});

test('hints follow progress and end after winning', () => {
  const s = L.newState();
  const first = L.hint(s).en;
  L.act(s, 'take', 'chair');
  assert.notEqual(L.hint(s).en, first);
  const won = solve();
  assert.match(L.hint(won).en, /out/);
});

test('every verb × hotspot × item in every room, at several stages, returns bilingual text', () => {
  const verbs = Object.keys(L.VERBS);
  const items = [undefined, ...Object.keys(L.ITEMS)];
  for (const stage of [0, 1]) {
    for (const room of Object.keys(L.ROOMS)) {
      for (const h of L.ROOMS[room].hotspots) for (const v of verbs) for (const item of items) {
        const s = L.newState(); s.room = room; s.inv = Object.keys(L.ITEMS);
        if (stage) Object.assign(s.flags, { quarter: 1, bracelet: 1, unplugged: 1, askedOut: 1, askedBernie: 1, askedArcade: 1, power: 1, officeOpen: 1 });
        const r = L.act(s, v, h.id, item);
        assert.ok(r && Array.isArray(r.say), `${room}.${h.id} ${v} ${item}`);
        r.say.forEach(lineOk);
        if (!r.goto && !r.dialog && !r.keypad) assert.ok(r.say.length, `${room}.${h.id} ${v} ${item} says nothing`);
      }
    }
  }
  for (const a of Object.keys(L.ITEMS)) for (const b of Object.keys(L.ITEMS)) {
    const s = L.newState(); s.inv = [a, b];
    L.act(s, 'use', 'inv:' + b, a).say.forEach(lineOk);
  }
  [...L.OPENING, ...L.ENDING, ...Object.values(L.INTRO), ...Object.values(L.ITEMS).map(i => i.look)].forEach(lineOk);
  for (const o of L.DIALOG.rosa) assert.ok(o.q.en && o.q.es);
});

test('hotspots sit inside the scene and walk spots are on the floor', () => {
  for (const [room, def] of Object.entries(L.ROOMS)) for (const h of def.hotspots) {
    const [x, y, w, hh] = h.r;
    assert.ok(x >= 0 && y >= 0 && x + w <= L.W && y + hh <= L.H, `${room}.${h.id} rect`);
    assert.ok(h.at[1] >= 80 && h.at[1] <= 108, `${room}.${h.id} walk spot`);
    assert.ok(h.name.en && h.name.es);
    if (h.exit) assert.ok(L.ROOMS[h.exit], `${room}.${h.id} exit`);
  }
});

test('save round-trip and bad saves rejected', () => {
  const s = solve();
  assert.deepEqual(L.load(L.save(s)), s);
  assert.equal(L.load('nope'), null);
  assert.equal(L.load('{"v":1,"room":"mars","inv":[]}'), null);
});
