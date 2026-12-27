// Pure rules (no DOM): bubbles rise, a tap pops one, the animal inside falls to the grass, hops happily
// and trots off. There is no score, timer or way to fail. World units are art pixels.
(function (root) {
  const NAMES = ['cow', 'pig', 'sheep', 'horse', 'duck', 'chicken', 'dog', 'cat', 'frog'];
  const MAX_BUBBLES = 4, SPAWN_S = 0.7, HAPPY_S = 1.4, GRAVITY = 260, TROT = 34, CELEBRATE_EVERY = 10;

  function createWorld(w, h, rand = Math.random) {
    const world = { w, h, rand, bubbles: [], animals: [], events: [], pops: 0, spawnT: 0, bag: [], last: null, id: 0 };
    resize(world, w, h);
    // Start with bubbles already floating at different heights, so there is something to tap at once.
    for (let i = 0; i < MAX_BUBBLES; i++) spawn(world, h * (0.2 + 0.7 * i / MAX_BUBBLES));
    return world;
  }

  function resize(world, w, h) {
    world.w = w; world.h = h;
    world.R = Math.max(10, Math.round(w * 0.15)); // bubble radius: ~30% of the screen width across
    world.groundTop = Math.round(h * 0.78);
    world.laneMin = Math.round(h * 0.86); world.laneMax = Math.round(h * 0.96); // animals' feet
  }

  // Shuffled bag: every animal shows up once per round, never the same one twice in a row.
  function nextAnimal(world) {
    if (!world.bag.length) {
      const bag = NAMES.slice();
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(world.rand() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
      if (bag[bag.length - 1] === world.last) [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
      world.bag = bag;
    }
    return (world.last = world.bag.pop());
  }

  // New bubble at height y (default: just below the screen), at the x with most room from the others.
  function spawn(world, y = world.h + world.R) {
    const { R, w, rand } = world;
    let best = null, bestGap = -1;
    for (let k = 0; k < 8; k++) {
      const x = R + rand() * Math.max(1, w - 2 * R);
      const gap = Math.min(Infinity, ...world.bubbles.map(b => Math.hypot(b.x - x, b.y - y)));
      if (gap > bestGap) { bestGap = gap; best = x; }
    }
    const b = { id: ++world.id, x: best, x0: best, y, r: R, vy: 14 + rand() * 8, phase: rand() * 6.28,
      color: Math.floor(rand() * 6), animal: nextAnimal(world) };
    world.bubbles.push(b);
    return b;
  }

  function step(world, dt) {
    for (const b of world.bubbles) {
      b.y -= b.vy * dt; b.phase += dt * 1.6;
      b.x = Math.min(world.w - b.r * 0.6, Math.max(b.r * 0.6, b.x0 + Math.sin(b.phase) * 4));
    }
    world.bubbles = world.bubbles.filter(b => b.y > -b.r * 2); // floats away up top: no penalty
    if ((world.spawnT -= dt) <= 0 && world.bubbles.length < MAX_BUBBLES) { spawn(world); world.spawnT = SPAWN_S; }

    for (const a of world.animals) {
      a.t += dt;
      if (a.state === 'fall') {
        a.vy += GRAVITY * dt; a.y += a.vy * dt;
        a.scale = Math.min(2, a.scale + dt * 5);
        if (a.y >= a.lane) { a.y = a.lane; a.state = 'happy'; a.t = 0; world.events.push({ type: 'land', animal: a }); }
      } else if (a.state === 'happy') {
        a.hop = Math.abs(Math.sin(a.t * Math.PI * 2.2)) * 7;
        if (a.t >= HAPPY_S) { a.state = 'trot'; a.t = 0; a.hop = 0; }
      } else if (a.state === 'trot') {
        a.x += a.dir * TROT * dt;
        a.hop = Math.abs(Math.sin(a.t * Math.PI * 4)) * 1.5;
      }
    }
    world.animals = world.animals.filter(a => a.x > -40 && a.x < world.w + 40);
  }

  // Toddler fingers are imprecise: accept taps a bit outside the bubble, pick the closest one.
  function hitBubble(world, x, y) {
    let best = null, bestD = Infinity;
    for (const b of world.bubbles) {
      const d = Math.hypot(b.x - x, b.y - y);
      if (d <= b.r * 1.3 && d < bestD) { best = b; bestD = d; }
    }
    return best;
  }

  function hitAnimal(world, x, y) {
    return world.animals.find(a => a.state !== 'fall' && Math.abs(a.x - x) <= 20 && y <= a.y + 4 && y >= a.y - 34) || null;
  }

  function pop(world, b) {
    world.bubbles = world.bubbles.filter(o => o !== b);
    world.pops++;
    const lane = world.laneMin + world.rand() * (world.laneMax - world.laneMin);
    const a = { id: b.id, name: b.animal, x: b.x, y: Math.min(b.y + 7, lane), vy: -40, lane, t: 0, state: 'fall', scale: 1, hop: 0,
      dir: b.x < world.w / 2 ? -1 : 1 }; // trots off through the nearer side
    world.animals.push(a);
    return { animal: a, celebrate: world.pops % CELEBRATE_EVERY === 0 };
  }

  // Tapping an animal on the grass makes it hop and say hello again.
  function cheer(a) { if (a.state === 'trot') a.state = 'happy'; a.t = 0; }

  const Logic = { NAMES, MAX_BUBBLES, HAPPY_S, CELEBRATE_EVERY, createWorld, resize, nextAnimal, spawn, step, hitBubble, hitAnimal, pop, cheer };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
