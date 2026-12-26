// Pure scene rules: no DOM, so tests/logic.test.js can run them in node.
// Coordinates are art pixels. Every sprite is anchored at its bottom centre (x, y = feet).
(function (root) {
  const THEMES = ['park', 'beach', 'circus', 'city', 'snow'];
  const PROPS = {
    park: ['tree', 'bush', 'bench', 'ball', 'dog', 'flowers'],
    beach: ['umbrella', 'towel', 'castle', 'ball', 'bucket'],
    circus: ['balloons', 'drum', 'popcorn', 'ball', 'flag'],
    city: ['lamp', 'car', 'hydrant', 'dog', 'bush'],
    snow: ['pine', 'snowman', 'sled', 'bush'],
  };
  // [width, height] of each sprite, shared with game.js so hit boxes match the art.
  const SIZE = {
    clown: [7, 13], person: [7, 13],
    tree: [11, 16], bush: [7, 4], bench: [11, 5], ball: [4, 4], dog: [7, 5], flowers: [5, 3],
    umbrella: [11, 12], towel: [9, 4], castle: [9, 7], bucket: [4, 5],
    balloons: [7, 15], drum: [7, 6], popcorn: [9, 12], flag: [5, 10],
    lamp: [3, 14], car: [13, 7], hydrant: [3, 5], pine: [9, 14], snowman: [7, 10], sled: [8, 3],
  };
  const SKIN = 4, HAIR = 5, HATS = ['none', 'cap', 'beanie', 'tophat', 'sunhat', 'bow', 'cone'];
  const SHIRTS = 9, PANTS = 4, PATTERNS = ['plain', 'stripes', 'dots'];

  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pick = (r, list) => list[Math.floor(r() * list.length)];

  // Difficulty ramps with crowd density; from level 4 some people wear cone hats like Pip's.
  function levelConfig(level) {
    const n = Math.max(1, level | 0);
    return {
      theme: THEMES[(n - 1) % THEMES.length],
      people: Math.min(8 + (n - 1) * 9, 120),
      props: Math.min(3 + n, 14),
      lookalikes: n < 4 ? 0 : Math.min(n - 3, 12),
    };
  }

  const box = (o, pad = 0) => {
    const [w, h] = SIZE[o.kind];
    const x0 = o.x - (w >> 1);
    return { x0: x0 - pad, y0: o.y - h - pad, x1: x0 + w - 1 + pad, y1: o.y - 1 + pad };
  };
  const overlap = (a, b) => a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1;

  function randomLook(r, cone) {
    return {
      skin: Math.floor(r() * SKIN), hair: Math.floor(r() * HAIR),
      hat: cone ? 'cone' : pick(r, HATS.slice(0, -1)),
      shirt: Math.floor(r() * SHIRTS), pants: Math.floor(r() * PANTS), pattern: pick(r, PATTERNS),
      balloon: r() < 0.12 ? Math.floor(r() * SHIRTS) : -1, flip: r() < 0.5, phase: Math.floor(r() * 4),
    };
  }

  // A scene for `level` on a w×h art-pixel field (top = `top` rows of sky/backdrop, kept free).
  // Same inputs → same scene. Pip is never covered: nothing drawn after Pip (feet lower) overlaps Pip's box (+1 px).
  function makeScene(level, w, h, top = 0) {
    const cfg = levelConfig(level), r = rng(level * 7919 + w * 31 + h);
    const minY = top + 14, maxY = h - 2, minX = 5, maxX = w - 6;
    const clown = { kind: 'clown', x: minX + 2 + Math.floor(r() * (maxX - minX - 4)), y: minY + 2 + Math.floor(r() * (maxY - minY - 2)) };
    const keepOut = box(clown, 1), items = [];
    function place(kind, extra) {
      for (let i = 0; i < 40; i++) {
        const [, sh] = SIZE[kind];
        const o = { kind, x: minX + Math.floor(r() * (maxX - minX + 1)), y: Math.max(minY, top + sh) + Math.floor(r() * (maxY - Math.max(minY, top + sh) + 1)), ...extra };
        if (o.y >= clown.y && overlap(box(o), keepOut)) continue;
        if (items.some(p => Math.abs(p.x - o.x) < 3 && Math.abs(p.y - o.y) < 3)) continue;
        items.push(o);
        return true;
      }
      return false;
    }
    for (let i = 0; i < cfg.props; i++) place(pick(r, PROPS[cfg.theme]));
    for (let i = 0; i < cfg.people; i++) place('person', { look: randomLook(r, i < cfg.lookalikes) });
    const all = [...items, clown].sort((a, b) => a.y - b.y || a.x - b.x); // painter's order
    return { level, theme: cfg.theme, w, h, top, clown, items: all };
  }

  // Generous for small fingers: Pip's box plus `pad` art pixels.
  const hitClown = (scene, x, y, pad = 4) => {
    const b = box(scene.clown, pad);
    return x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
  };

  // Topmost non-clown thing under a tap (for the little "boop" hop), or null.
  function itemAt(scene, x, y) {
    for (let i = scene.items.length - 1; i >= 0; i--) {
      const o = scene.items[i], b = box(o);
      if (o.kind !== 'clown' && x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1) return o;
    }
    return null;
  }

  // Hint ring that always contains Pip's centre. Step 1 = big, off-centre; step 2+ = small, centred.
  function hintRing(scene, step) {
    const c = scene.clown, cx = c.x, cy = c.y - 6;
    if (step >= 2) return { cx, cy, r: 11 };
    const R = 24, r2 = rng(scene.level * 131 + 7), a = r2() * Math.PI * 2, d = r2() * R * 0.5;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    return { cx: clamp(Math.round(cx + Math.cos(a) * d), 0, scene.w), cy: clamp(Math.round(cy + Math.sin(a) * d), 0, scene.h), r: R };
  }

  const Logic = { THEMES, PROPS, SIZE, HATS, SHIRTS, rng, levelConfig, makeScene, box, overlap, hitClown, itemAt, hintRing };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
