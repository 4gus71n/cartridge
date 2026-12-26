// Hunch rules: pure, no DOM, so tests/logic.test.js runs them in node.
(function (root) {
  const LEN = 5, TRIES = 6;
  const RANK = { miss: 1, near: 2, hit: 3 };

  const split = s => s.match(/.{5}/g) || [];

  function make(W) {
    const answers = split(W.answers);
    const valid = new Set(answers.concat(split(W.valid)));
    return { answers, isWord: w => valid.has(w) };
  }

  // Two passes so repeated letters are marked right: exact hits first, then nears from what's left.
  function score(guess, answer) {
    const res = Array(LEN).fill('miss'), left = {};
    for (let i = 0; i < LEN; i++) {
      if (guess[i] === answer[i]) res[i] = 'hit';
      else left[answer[i]] = (left[answer[i]] || 0) + 1;
    }
    for (let i = 0; i < LEN; i++) {
      if (res[i] !== 'hit' && left[guess[i]] > 0) { res[i] = 'near'; left[guess[i]]--; }
    }
    return res;
  }

  // Best state seen per letter, for colouring the keyboard.
  function keyStates(guesses, answer) {
    const k = {};
    for (const g of guesses) score(g, answer).forEach((s, i) => { if (!k[g[i]] || RANK[s] > RANK[k[g[i]]]) k[g[i]] = s; });
    return k;
  }

  // Answers are pre-shuffled at build time, so day n just takes entry n.
  const dailyIndex = (answers, day) => ((day % answers.length) + answers.length) % answers.length;

  // 'won' | 'lost' | 'playing'
  function status(guesses, answer) {
    if (guesses.includes(answer)) return 'won';
    return guesses.length >= TRIES ? 'lost' : 'playing';
  }

  // Guess distribution: dist[n-1] counts wins in n tries.
  function addResult(dist, guesses, won) {
    const d = (dist && dist.length === TRIES ? dist : Array(TRIES).fill(0)).slice();
    if (won) d[guesses.length - 1]++;
    return d;
  }

  // Emoji-free share grid in plain letters: H hit, N near, . miss.
  const grid = (guesses, answer) => guesses.map(g => score(g, answer).map(s => (s === 'hit' ? 'H' : s === 'near' ? 'N' : '.')).join('')).join('\n');

  const Logic = { LEN, TRIES, make, score, keyStates, dailyIndex, status, addResult, grid };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
