// Brainsword rules: run/map generation, question picking, combat, items, save. Pure (no DOM), tested in node.
(function (root) {
  'use strict';
  const CATS = ['tech', 'movies', 'music', 'games', 'sports', 'science', 'geo', 'food'];
  const REALMS = 4;
  const PRICES = { potion: 12, fifty: 15, skip: 15, rest: 25 };
  const POTION_HEAL = 30, SEEN_CAP = 450, CRIT_FRAC = 0.75;

  // FNV-1a → uint32. Used for ids, daily seeds and per-question option order.
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  // mulberry32 with its state kept on the run (s.rng), so a saved run continues the same sequence.
  function rand(s) {
    let t = (s.rng = (s.rng + 0x6D2B79F5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const pick = (s, arr) => arr[Math.floor(rand(s) * arr.length)];
  function shuffle(s, arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const dateKey = d => d.toISOString().slice(0, 10);
  const dailySeed = key => hash('brainsword-daily-' + key);

  // Bank rows: [cat, difficulty, 'q|right|wrong|wrong|wrong' EN, same ES]. The right answer is always first in the data.
  function loadBank(rows) {
    return rows.map(([cat, d, en, es]) => ({ id: hash(en).toString(36), cat, d, en: en.split('|'), es: es.split('|') }));
  }

  // Realm path: fight, (treasure|inn), fight, (inn|treasure), fight, boss. Fights offer two category doors.
  function newRun(seed, daily = null) {
    const s = { v: 1, seed: seed >>> 0, rng: seed >>> 0, daily, map: [], realm: 0, node: 0,
      hp: 60, maxHp: 60, lvl: 1, xp: 0, atk: 12, gold: 10, score: 0, items: { potion: 1, fifty: 1, skip: 1 },
      used: [], fight: null, over: null, answered: 0, correct: 0 };
    for (let r = 0; r < REALMS; r++) {
      const mid = shuffle(s, ['treasure', 'inn']);
      const types = ['fight', mid[0], 'fight', mid[1], 'fight', 'boss'];
      s.map.push(types.map(type => {
        if (type !== 'fight') return { type };
        const [a, b] = shuffle(s, CATS);
        return { type, doors: [a, b] };
      }));
    }
    return s;
  }
  const currentNode = s => s.map[s.realm] && s.map[s.realm][s.node];

  // Difficulty by realm: early realms lean easy, the last leans hard; bosses one step harder.
  function targetDiff(s, boss) {
    const r = rand(s), base = [[1, 1, 1, 2], [1, 2, 2, 2], [2, 2, 3, 2], [2, 3, 3, 3]][s.realm];
    return Math.min(3, base[Math.floor(r * 4)] + (boss && rand(s) < 0.5 ? 1 : 0));
  }

  // Pick a question: never one used this run; prefer the target difficulty; outside the daily, prefer
  // questions not in the cross-run `seen` list (oldest first), so players don't meet the same ones too soon.
  function pickQuestion(s, bank, cat, seen = []) {
    const boss = s.fight && s.fight.boss, d = targetDiff(s, boss);
    const used = new Set(s.used);
    let pool = bank.filter(q => (cat === 'mix' || q.cat === cat) && !used.has(q.id));
    if (!pool.length) pool = bank.filter(q => !used.has(q.id));
    if (!pool.length) { s.used = []; pool = bank.slice(); } // bank exhausted: start over
    if (!s.daily) { // freshness beats difficulty: a seen question is worse than a slightly easier one
      const age = new Map(seen.map((id, i) => [id, i]));
      const fresh = pool.filter(q => !age.has(q.id));
      if (fresh.length) pool = fresh;
      else { const oldest = Math.min(...pool.map(q => age.get(q.id))); pool = pool.filter(q => age.get(q.id) === oldest); }
    }
    const exact = pool.filter(q => q.d === d);
    if (exact.length) pool = exact;
    const q = pick(s, pool);
    s.used.push(q.id);
    return { id: q.id, d: q.d, cat: q.cat, order: shuffle(s, [0, 1, 2, 3]), removed: [] };
  }
  function remember(seen, id) {
    const out = seen.filter(x => x !== id);
    out.push(id);
    return out.slice(-SEEN_CAP);
  }

  // Combat numbers.
  const monsterHp = (realm, boss) => boss ? 80 + 30 * realm : 30 + 12 * realm;
  const monsterAtk = (realm, boss) => boss ? 14 + 4 * realm : 10 + 3 * realm;
  const timeLimit = (realm, boss) => boss ? 15000 - 1000 * realm : 20000 - 1500 * realm;
  // Faster answers hit harder: 0.75×atk at the buzzer up to 1.5×; answering in the first quarter is a 1.5× crit.
  function heroDamage(atk, ms, limit) {
    const frac = Math.max(0, Math.min(1, 1 - ms / limit)), crit = frac >= CRIT_FRAC;
    return { dmg: Math.round(atk * (0.75 + 0.75 * frac) * (crit ? 1.5 : 1)), crit, frac };
  }
  const xpNeeded = lvl => 2 * lvl;

  function startFight(s, bank, cat, seen) {
    const node = currentNode(s), boss = node.type === 'boss';
    s.fight = { cat: boss ? 'mix' : cat, boss, kind: boss ? 'boss' + s.realm : cat, mhp: monsterHp(s.realm, boss),
      mmax: monsterHp(s.realm, boss), limit: timeLimit(s.realm, boss), q: null };
    s.fight.q = pickQuestion(s, bank, s.fight.cat, seen);
    return s.fight;
  }
  const isRight = (q, choice) => choice >= 0 && q.order[choice] === 0;

  // choice = option slot 0..3 as shown, or -1 for a timeout. Returns what happened for the UI.
  function answer(s, choice, ms) {
    const f = s.fight, q = f.q, res = { correct: isRight(q, choice), rightSlot: q.order.indexOf(0) };
    s.answered++;
    if (res.correct) {
      const h = heroDamage(s.atk, ms, f.limit);
      Object.assign(res, h);
      f.mhp = Math.max(0, f.mhp - h.dmg);
      res.points = 50 + 50 * q.d + Math.round(100 * h.frac) + (h.crit ? 50 : 0);
      s.score += res.points; s.correct++;
      if (!f.mhp) Object.assign(res, win(s));
    } else {
      res.hurt = monsterAtk(s.realm, f.boss);
      s.hp = Math.max(0, s.hp - res.hurt);
      if (!s.hp) { s.over = 'dead'; res.dead = true; s.fight = null; }
    }
    return res;
  }
  function win(s) {
    const f = s.fight, out = { killed: true, boss: f.boss };
    out.gold = f.boss ? 30 + 10 * s.realm : 8 + 4 * s.realm + Math.floor(rand(s) * 5);
    s.gold += out.gold;
    if (f.boss) { out.bonus = 500 * (s.realm + 1); s.score += out.bonus; }
    s.xp += f.boss ? 3 : 1;
    while (s.xp >= xpNeeded(s.lvl)) { s.xp -= xpNeeded(s.lvl); s.lvl++; s.maxHp += 10; s.hp += 10; s.atk += 3; out.levelUp = s.lvl; }
    s.fight = null;
    advance(s);
    if (s.over === 'won') { out.won = true; out.bonus = (out.bonus || 0) + 2000 + 10 * s.hp; s.score += 2000 + 10 * s.hp; }
    return out;
  }
  function nextQuestion(s, bank, seen) { s.fight.q = pickQuestion(s, bank, s.fight.cat, seen); return s.fight.q; }

  // Items. Each returns false when it can't be used.
  function useItem(s, item, bank, seen) {
    if (!s.items[item]) return false;
    if (item === 'potion') { if (s.hp >= s.maxHp) return false; s.hp = Math.min(s.maxHp, s.hp + POTION_HEAL); }
    else if (!s.fight) return false;
    else if (item === 'fifty') {
      const q = s.fight.q;
      if (q.removed.length) return false;
      q.removed = shuffle(s, [0, 1, 2, 3].filter(i => q.order[i] !== 0)).slice(0, 2).sort();
    } else if (item === 'skip') nextQuestion(s, bank, seen);
    s.items[item]--;
    return true;
  }
  function buy(s, item) {
    const node = currentNode(s);
    if (!node || node.type !== 'inn' || s.gold < PRICES[item]) return false;
    if (item === 'rest') { if (s.hp >= s.maxHp) return false; s.hp = s.maxHp; }
    else s.items[item]++;
    s.gold -= PRICES[item];
    return true;
  }
  function openTreasure(s) {
    const gold = 15 + 5 * s.realm + Math.floor(rand(s) * 10), item = pick(s, ['potion', 'potion', 'fifty', 'skip']);
    s.gold += gold; s.items[item]++;
    advance(s);
    return { gold, item };
  }
  // Move past the current node; after the 4th boss the run is won.
  function advance(s) {
    s.node++;
    if (s.node >= s.map[s.realm].length) { s.realm++; s.node = 0; }
    if (s.realm >= REALMS) { s.over = 'won'; s.realm = REALMS - 1; s.node = s.map[REALMS - 1].length - 1; }
  }

  const save = s => JSON.stringify(s);
  function load(str) {
    try { const s = JSON.parse(str); return s && s.v === 1 && Array.isArray(s.map) && !s.over ? s : null; } catch (_) { return null; }
  }
  // Records: best score and furthest realm (1-based; 5 = beat the last boss).
  function record(rec, s) {
    const reached = s.over === 'won' ? REALMS + 1 : s.realm + 1;
    return { score: Math.max(rec.score || 0, s.score), realm: Math.max(rec.realm || 0, reached) };
  }

  const Logic = { CATS, REALMS, PRICES, POTION_HEAL, SEEN_CAP, hash, rand, shuffle, dateKey, dailySeed, loadBank, newRun, currentNode,
    targetDiff, pickQuestion, remember, monsterHp, monsterAtk, timeLimit, heroDamage, xpNeeded, startFight, isRight, answer,
    nextQuestion, useItem, buy, openTreasure, advance, save, load, record };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
