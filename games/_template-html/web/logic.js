// Pure game rules: no DOM, so tests/logic.test.js can run them in node.
(function (root) {
  const Logic = {
    ROUND_MS: 1600,
    // Faster taps score more: 100 at 0 ms down to 10 at the deadline.
    scoreFor(ms) { return ms >= this.ROUND_MS ? 0 : Math.round(100 - 90 * ms / this.ROUND_MS); },
    // Rounds get shorter as the streak grows, floored at 600 ms.
    roundMs(streak) { return Math.max(600, this.ROUND_MS - streak * 60); },
  };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
