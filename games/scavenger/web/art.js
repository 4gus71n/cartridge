/* Pixel art: dungeon tiles (8×8), drone, bots, loot, decor, bunker room. Draws with Pixel.sprite. */
(function (root) {
  'use strict';
  const C = Pixel.C;
  const PAL = {
    k: C.ink, g: C.gray, s: C.silver, w: C.white, r: C.red, m: C.maroon, o: C.orange, p: C.peach, b: C.brown, t: C.tan,
    y: C.gold, c: C.cream, f: C.forest, G: C.green, l: C.lime, n: C.navy, B: C.blue, S: C.sky, i: C.ice, P: C.pink,
    u: C.purple, L: C.lilac, x: '#2c2c2c', d: '#101010',
  };
  // Sprites are 8×8 and drawn from their top-left corner.
  const S = {
    drone: ['S......S', '.S.ss.S.', '..siis..', '..sBBs..', '..sBBs..', '..siis..', '.S.ss.S.', 'S......S'],
    drone2: ['.S....S.', 'S.S..S.S', '..siis..', '..sBBs..', '..sBBs..', '..siis..', 'S.S..S.S', '.S....S.'],
    bot: ['..mmmm..', '.mrrrrm.', 'mrwrrwrm', 'mrrrrrrm', '.mmmmmm.', '.m.mm.m.', 'm..mm..m', '........'],
    bot2: ['..mmmm..', '.mrrrrm.', 'mrrwwrrm', 'mrrrrrrm', '.mmmmmm.', 'm..mm..m', '.m.mm.m.', '........'],
    food: ['........', '..ssss..', '.wrrrrw.', '.rwwwwr.', '.rwrrwr.', '.rwwwwr.', '.wrrrrw.', '..ssss..'],
    scrap: ['........', '...ss...', '.s.ss.s.', '..sggs..', 'sssgkss.', '..sggs..', '.s.ss.s.', '...ss...'],
    circuit: ['........', '.ffffff.', '.fyGGyf.', '.fGkkGf.', '.fGkkGf.', '.fyGGyf.', '.ffffff.', '..y..y..'],
    decor: ['........', '.PPPPPP.', '.PwPPwP.', '.PPwwPP.', '.PPwwPP.', '.PwPPwP.', '.PPPPPP.', '........'],
    mine: ['........', '........', '...rr...', '..rmmr..', '..rmmr..', '...rr...', '........', '........'],
  };
  // Decor: 8×8 icons for the picker, drawn bigger in the bunker.
  const D = {
    plant: ['..lGl...', '.lGlGl..', '..GlGl..', '...G....', '.bbbbb..', '..ttt...', '..ttt...', '........'],
    poster: ['yyyyyyyy', 'ySSSSSSy', 'ySSyySSy', 'ySyyyySy', 'yGGGGGGy', 'yGGGGGGy', 'yyyyyyyy', '........'],
    lamp: ['..yyyy..', '.yyyyyy.', 'ycccccy.', '...g....', '...g....', '...g....', '..ggg...', '.ggggg..'],
    radio: ['......s.', '.....s..', 'bbbbbbbb', 'bkkkbssb', 'bkgkbssb', 'bkkkbbbb', 'bbbbbbbb', '.b....b.'],
    rug: ['........', '........', '........', '........', 'rPrPrPrP', 'PyPyPyPy', 'rPrPrPrP', '........'],
    teddy: ['.tt..tt.', '.tbttbt.', '..tttt..', '.tktktt.', '..tppt..', '.tttttt.', 'tt.tt.tt', '.t....t.'],
    clock: ['..gggg..', '.gwwwwg.', 'gwwkwwwg', 'gwwkwwwg', 'gwwkkkwg', 'gwwwwwwg', '.gwwwwg.', '..gggg..'],
    globe: ['..SSSS..', '.SGGSSS.', 'SGGGSSGS', 'SSGSSGGS', 'SSSSGGSS', '.SSSSSS.', '..tttt..', '.tttttt.'],
    guitar: ['......gg', '.....gg.', '....tb..', '...tb...', '.oot....', 'okkoo...', 'ookoo...', '.ooo....'],
    gnome: ['...r....', '..rrr...', '..rrr...', '.ppppp..', '.cwwwc..', '..BBB...', '..BBB...', '.bb.bb..'],
    tank: ['gggggggg', 'gSSSSSSg', 'gSoSSSSg', 'gSSSoSSg', 'gSlSSlSg', 'gGlGGlGg', 'gggggggg', '.g....g.'],
    painting: ['tttttttt', 'tSSSSSyt', 'tSSSSSSt', 'tSGGSSSt', 'tGGGGSGt', 'tGfGGGGt', 'tttttttt', '........'],
  };
  const sprite = (g, rows, x, y, scale = 1) => {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const c = row[i];
        if (c !== '.') { g.fillStyle = PAL[c]; g.fillRect(x + i * scale, y + j * scale, scale, scale); }
      }
    });
  };

  const TS = 8;
  function tile(g, t, x, y, rad, now) {
    const px = x * TS, py = y * TS;
    if (t === '#') {
      g.fillStyle = '#1c1c1c'; g.fillRect(px, py, TS, TS);
      g.fillStyle = '#2c2c2c';
      const off = (y & 1) * 4;
      g.fillRect(px, py, TS, 1); g.fillRect(px + ((off + 0) & 7), py, 1, 4); g.fillRect(px, py + 4, TS, 1); g.fillRect(px + ((off + 4) & 7), py + 4, 1, 4);
      return;
    }
    g.fillStyle = '#080808'; g.fillRect(px, py, TS, TS);
    g.fillStyle = '#1a1a1a';
    if ((x * 7 + y * 3) % 5 === 0) g.fillRect(px + 2, py + 5, 1, 1);
    if ((x * 3 + y * 5) % 7 === 0) g.fillRect(px + 6, py + 2, 1, 1);
    if (rad) {
      const ph = (now / 220 | 0);
      for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) {
        if (Pixel.dither(px + i + ph, py + j) > 0.32) { g.fillStyle = '#0a3a0a'; g.fillRect(px + i, py + j, 1, 1); }
      }
      if (((x + y + ph) % 4) === 0) { g.fillStyle = C.lime; g.fillRect(px + 3, py + 3, 1, 1); }
    }
    if (t === '+' || t === 'L') {
      g.fillStyle = C.brown; g.fillRect(px + 1, py + 1, 6, 6);
      g.fillStyle = C.tan; g.fillRect(px + 1, py + 1, 6, 1); g.fillRect(px + 1, py + 1, 1, 6);
      g.fillStyle = '#2c1800'; g.fillRect(px + 4, py + 2, 1, 5);
      if (t === 'L') { g.fillStyle = C.red; g.fillRect(px, py + 3, 8, 2); g.fillStyle = C.gold; g.fillRect(px + 3, py + 3, 2, 2); }
    }
    if (t === 'H') {
      g.fillStyle = C.tan; g.fillRect(px + 1, py + 1, 6, 6);
      g.fillStyle = C.gold; g.fillRect(px + 2, py + 2, 4, 4);
      g.fillStyle = C.brown; g.fillRect(px + 3, py + 3, 2, 2);
    }
  }

  // Bunker room drawn into a w×h low-res canvas. slots: decor ids or null. Returns slot boxes for hit tests.
  function bunker(g, w, h, slots, now) {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    const floorY = Math.round(h * 0.68);
    // back wall: concrete blocks with dither
    for (let y = 0; y < floorY; y++) for (let x = 0; x < w; x++) {
      const v = Pixel.dither(x, y) + ((y % 10 === 0 || (x + (((y / 10) | 0) & 1) * 12) % 24 === 0) ? -0.6 : 0);
      g.fillStyle = v < -0.3 ? '#141414' : v < 0.25 ? '#242424' : '#2c2c2c';
      g.fillRect(x, y, 1, 1);
    }
    // floor
    for (let y = floorY; y < h; y++) for (let x = 0; x < w; x++) {
      g.fillStyle = Pixel.dither(x, y) + (y - floorY) / (h - floorY) * 0.6 > 0.25 ? '#3c2a14' : '#2c1c0c';
      g.fillRect(x, y, 1, 1);
    }
    g.fillStyle = '#5c4020'; g.fillRect(0, floorY, w, 1);
    // ceiling pipe + bulb
    g.fillStyle = C.gray; g.fillRect(0, 4, w, 2); g.fillStyle = C.silver; g.fillRect(0, 4, w, 1);
    const flick = (now / 1400 | 0) % 7 === 3 ? 0 : 1;
    g.fillStyle = C.gray; g.fillRect((w >> 1), 6, 1, 6);
    g.fillStyle = flick ? C.cream : C.tan; g.fillRect((w >> 1) - 1, 12, 3, 3);
    // hatch door on the right
    const dx = w - 22, dh = floorY - 18;
    g.fillStyle = '#3c3c3c'; g.fillRect(dx, 18, 16, dh);
    g.fillStyle = C.gray; g.fillRect(dx + 1, 19, 14, dh - 1);
    g.fillStyle = '#3c3c3c'; g.fillRect(dx + 5, 18 + (dh >> 1) - 4, 6, 8);
    g.fillStyle = C.gold; g.fillRect(dx + 7, 18 + (dh >> 1) - 2, 2, 4);
    // terminal on a desk (left)
    const tx = 6, ty = floorY - 22;
    g.fillStyle = C.brown; g.fillRect(tx - 2, floorY - 8, 26, 3); g.fillRect(tx, floorY - 5, 2, 5); g.fillRect(tx + 20, floorY - 5, 2, 5);
    g.fillStyle = C.gray; g.fillRect(tx + 2, ty, 18, 14);
    g.fillStyle = '#002000'; g.fillRect(tx + 4, ty + 2, 14, 10);
    g.fillStyle = C.lime;
    for (let i = 0; i < 4; i++) g.fillRect(tx + 5, ty + 3 + i * 2, ((i * 5 + (now / 300 | 0)) % 9) + 3, 1);
    // cot (middle)
    const bx = Math.round(w * 0.36), bw = Math.round(w * 0.3);
    g.fillStyle = C.gray; g.fillRect(bx, floorY + 2, 2, 8); g.fillRect(bx + bw - 2, floorY + 2, 2, 8);
    g.fillStyle = '#004058'; g.fillRect(bx, floorY - 2, bw, 5);
    g.fillStyle = C.sky; g.fillRect(bx, floorY - 2, bw, 1);
    g.fillStyle = C.cream; g.fillRect(bx + 1, floorY - 4, 7, 3);
    // the little drone parked on the floor
    sprite(g, (now / 160 | 0) % 2 ? S.drone : S.drone2, w - 34, h - 12);
    // decor slots: 2 on the wall, 1 on the desk, 3 on the floor
    const sc = Math.max(1, Math.floor(w / 60));
    const box = (x, y) => ({ x, y, s: 8 * sc });
    const boxes = [
      box(Math.round(w * 0.34), 18), box(Math.round(w * 0.58), 18),
      box(tx + 26, floorY - 8 - 8 * sc),
      box(4, h - 8 * sc - 3), box(Math.round(w * 0.38), h - 8 * sc - 2), box(w - 18 - 8 * sc, h - 8 * sc - 14),
    ];
    boxes.forEach((b, i) => {
      if (slots[i]) sprite(g, D[slots[i]], b.x, b.y, sc);
      else if ((now / 600 | 0) % 2) { g.fillStyle = '#3c3c3c'; g.fillRect(b.x, b.y + b.s - 1, b.s, 1); g.fillRect(b.x, b.y, 1, 1); g.fillRect(b.x + b.s - 1, b.y, 1, 1); }
    });
    return boxes;
  }

  root.Art = { PAL, S, D, TS, sprite, tile, bunker };
})(typeof window !== 'undefined' ? window : globalThis);
