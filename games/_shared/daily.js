/* Cartridge daily kit: seeded puzzles + streaks for "one a day" cartridges. No deps.
 * Copied into each export by its tools/build.sh (like juice.js), never edit the copy.
 *
 *   Daily.dateKey()                 'YYYY-MM-DD' on the player's local clock
 *   Daily.dayIndex(key)             days since 2026-01-01 (puzzle number)
 *   Daily.seed('slug', key)         FNV-1a hash → 32-bit seed, same for everyone that day
 *   Daily.rng(seed)                 mulberry32, floats in [0, 1)
 *   Daily.shuffle(arr, rand)        Fisher-Yates copy
 *   Daily.record(stats, key, won)   → new stats {played, wins, streak, best, last, lastWin}; one entry per day
 *   Daily.load(k) / Daily.save(k,v) JSON in localStorage (mirrored to the app's save bridge)
 */
(function (root) {
  'use strict';
  const EPOCH = Date.UTC(2026, 0, 1);

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const pad = n => String(n).padStart(2, '0');
  const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const utc = key => { const [y, m, d] = key.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  const dayIndex = key => Math.round((utc(key) - EPOCH) / 864e5);
  const addDays = (key, n) => new Date(utc(key) + n * 864e5).toISOString().slice(0, 10);

  function seed(...parts) {
    let h = 0x811c9dc5;
    for (const ch of parts.join(':')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193); }
    return h >>> 0;
  }

  function shuffle(arr, rand = Math.random) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // A day counts once. A win extends the streak if the previous win was yesterday, a loss resets it.
  function record(stats, key, won) {
    const s = { played: 0, wins: 0, streak: 0, best: 0, last: null, lastWin: null, ...(stats || {}) };
    if (s.last === key) return s;
    s.played++; s.last = key;
    if (won) {
      s.wins++;
      s.streak = s.lastWin === addDays(key, -1) ? s.streak + 1 : 1;
      s.lastWin = key;
      s.best = Math.max(s.best, s.streak);
    } else s.streak = 0;
    return s;
  }

  // Streak to show today: it's broken once a whole day passed without a win.
  const liveStreak = (s, key) => (s && s.lastWin && (s.lastWin === key || s.lastWin === addDays(key, -1)) ? s.streak : 0);

  const store = typeof localStorage !== 'undefined' ? localStorage : null;
  function load(k, fallback = null) { try { const v = JSON.parse(store.getItem(k)); return v == null ? fallback : v; } catch (_) { return fallback; } }
  function save(k, v) { try { store.setItem(k, JSON.stringify(v)); } catch (_) { /* quota / no storage */ } }

  const Daily = { rng, dateKey, dayIndex, addDays, seed, shuffle, record, liveStreak, load, save };
  root.Daily = Daily;
  if (typeof module !== 'undefined') module.exports = Daily;
})(typeof window !== 'undefined' ? window : globalThis);
