// Rainbow Train rules: pure, no DOM. Tested by tests/logic.test.js.
// Each train is one of three kinds:
//   balloon: every wagon carries a coloured balloon; paint it with the same colour.
//   number:  wagons and paint pots show numbers; paint each wagon with the pot that has its number.
//   letter:  same with letters.
// A wrong pot never counts against you: the wagon just wiggles and stays grey.
(function (root) {
  const COLORS = ['red', 'orange', 'gold', 'green', 'blue', 'purple'];
  const MODES = ['balloon', 'number', 'letter'];
  const LETTERS = 'ABCDEFGHIJKLMNOPRSTUVWXYZ'; // no Q: it reads like an O at 6×7

  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(a, r) {
    for (let i = a.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  const modeFor = n => MODES[n % 3];
  const carsFor = n => (n < 3 ? 3 : 4);
  // Numbers 1-5 and letters A-F at first, the whole set later.
  const poolFor = (mode, n) => mode === 'number' ? (n < 6 ? '12345' : '123456789') : (n < 6 ? 'ABCDEF' : LETTERS);

  // Train number n (0-based) is the same every time, so smoke scripts and the poster are stable.
  function makeTrain(n) {
    const r = rng(n * 9973 + 1), mode = modeFor(n), count = carsFor(n);
    if (mode === 'balloon') {
      const cars = Array.from({ length: count }, () => ({ want: COLORS[(r() * COLORS.length) | 0], label: null, color: null }));
      return { n, mode, cars, pots: COLORS.map(color => ({ color, label: null })) };
    }
    const labels = shuffle([...poolFor(mode, n)], r);
    const cars = labels.slice(0, count).map(label => ({ want: null, label, color: null }));
    const potLabels = shuffle(labels.slice(0, Math.min(count + 2, 6, labels.length)), r); // the wagons' labels + decoys
    const colors = shuffle([...COLORS], r);
    return { n, mode, cars, pots: potLabels.map((label, i) => ({ color: colors[i], label })) };
  }

  const matches = (t, pot, car) => (t.mode === 'balloon' ? pot.color === car.want : pot.label === car.label);

  // Paint wagon `ci` with pot `pi`. Returns 'ok', 'wrong' or 'already'.
  function paint(t, pi, ci) {
    const pot = t.pots[pi], car = t.cars[ci];
    if (!pot || !car) return 'wrong';
    if (car.color) return 'already';
    if (!matches(t, pot, car)) return 'wrong';
    car.color = pot.color;
    return 'ok';
  }
  const complete = t => t.cars.every(c => c.color);
  // The pot that fits the first grey wagon (for the idle hint).
  function hint(t) {
    const ci = t.cars.findIndex(c => !c.color);
    return ci < 0 ? null : { ci, pi: t.pots.findIndex(p => matches(t, p, t.cars[ci])) };
  }

  const Logic = { COLORS, MODES, rng, modeFor, carsFor, makeTrain, matches, paint, complete, hint };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
