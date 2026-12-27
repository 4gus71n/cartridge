// Hungry Monster rules: pure, no DOM. Tested by tests/logic.test.js.
(function (root) {
  'use strict';

  const COLORS = ['red', 'yellow', 'blue', 'green', 'orange', 'purple'];
  const SHAPES = ['circle', 'square', 'triangle', 'star', 'heart'];
  const STAGE_LEN = 8; // feeds per stage: colours, then shapes, then both forever

  const stageFor = fed => (fed < STAGE_LEN ? 'color' : fed < 2 * STAGE_LEN ? 'shape' : 'both');
  // First feeds of each stage use 3 foods, then 4.
  const foodCount = fed => (fed % STAGE_LEN < 3 && fed < 2 * STAGE_LEN ? 3 : 4);
  // On launch, resume at the start of the stage reached (a toddler shouldn't land mid-way).
  const resumeFed = fed => Math.min(Math.floor(Math.max(0, fed | 0) / STAGE_LEN), 2) * STAGE_LEN;

  function matches(food, want, stage) {
    if (stage === 'color') return food.color === want.color;
    if (stage === 'shape') return food.shape === want.shape;
    return food.color === want.color && food.shape === want.shape;
  }

  function pick(list, rng, not) {
    const pool = list.filter(x => x !== not);
    return pool[Math.floor(rng() * pool.length)];
  }
  function shuffle(a, rng) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // One round: what the monster wants and the foods on the table (exactly one matches).
  // prev = last round's want, so the same request never repeats twice in a row.
  function makeRound(fed, rng = Math.random, prev = null) {
    const stage = stageFor(fed), n = foodCount(fed);
    let want, foods;
    if (stage === 'color') {
      want = { color: pick(COLORS, rng, prev && prev.color), shape: 'circle' };
      foods = shuffle(COLORS.filter(c => c !== want.color), rng).slice(0, n - 1).map(color => ({ color, shape: 'circle' }));
    } else if (stage === 'shape') {
      want = { color: 'cookie', shape: pick(SHAPES, rng, prev && prev.shape) };
      foods = shuffle(SHAPES.filter(s => s !== want.shape), rng).slice(0, n - 1).map(shape => ({ color: 'cookie', shape }));
    } else {
      do want = { color: pick(COLORS, rng), shape: pick(SHAPES, rng) };
      while (prev && prev.color === want.color && prev.shape === want.shape);
      // Distractors: one same colour, one same shape (so both matter), the rest anything else.
      const sameColor = { color: want.color, shape: pick(SHAPES, rng, want.shape) };
      const sameShape = { color: pick(COLORS, rng, want.color), shape: want.shape };
      foods = [sameColor, sameShape];
      const key = f => f.color + f.shape;
      while (foods.length < n - 1) {
        const f = { color: pick(COLORS, rng), shape: pick(SHAPES, rng) };
        if (key(f) !== key(want) && !foods.some(o => key(o) === key(f))) foods.push(f);
      }
    }
    foods.push({ ...want });
    return { stage, want, foods: shuffle(foods, rng) };
  }

  const Logic = { COLORS, SHAPES, STAGE_LEN, stageFor, foodCount, resumeFed, matches, makeRound };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
