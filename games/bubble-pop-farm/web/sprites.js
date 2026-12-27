// Farm animal pixel art, facing right. Fill only: game.js adds the dark outline around every sprite.
// Rows of the body, then two leg frames (walk cycle). '.' is transparent, 'k' is ink (eyes, nostrils).
(function (root) {
  const ANIMALS = {
    cow: {
      colors: { w: '#fcfcfc', b: '#1c1c1c', p: '#f8b8f8', h: '#fce0a8', k: '#1c1c1c', s: '#bcbcbc' },
      body: [
        '...........h..h.',
        '...........wwww.',
        '..........wwkww.',
        'w.........wwwwpp',
        '.wwwwbbwwwwwwppp',
        '.wwbbbwwwbbwwpkp',
        '.wbbbwwwbbbwwppp',
        '.wwwwwwwwbwww...',
        '.wwwbbwwwwwww...',
        '.wwwwwwwwwwww...',
        '..ww.pp...ww....',
      ],
      legs: [
        ['..ww.ww..ww.ww..', '..ss.ss..ss.ss..'],
        ['.ww...ww.ww...ww', '.ss...ss.ss...ss'],
      ],
    },
    pig: {
      colors: { p: '#f878f8', r: '#f8b8f8', d: '#a8006c', k: '#1c1c1c' },
      body: [
        '..........dd.dd.',
        '..........pppp..',
        '..........pkppp.',
        '.d.pppppppppprrr',
        'd.pppppppppppkrk',
        '.ppprrpppppppprr',
        '.pprrppppppppp..',
        '.ppppppppppppp..',
        '..pppppppppppp..',
        '...pppppppppp...',
      ],
      legs: [
        ['...pp.pp.pp.pp..', '...dd.dd.dd.dd..'],
        ['..pp..pp.pp..pp.', '..dd..dd.dd..dd.'],
      ],
    },
    sheep: {
      colors: { w: '#fcfcfc', s: '#bcbcbc', f: '#1c1c1c', k: '#fcfcfc', e: '#fcfcfc' },
      body: [
        '...ww.ww...ff...',
        '..wwwwwwww.fff..',
        '.wwswwwswwffefff',
        'wwwwwwwwwwwffff.',
        'wswwwswwwwwwff..',
        'wwwwwwwwwswww...',
        'wwswwwwswwwww...',
        '.wwwwwwwwwww....',
        '..ww.ww.ww.w....',
      ],
      legs: [
        ['...ff.ff.ff.ff..', '...ff.ff.ff.ff..'],
        ['..ff..ff.ff..ff.', '..ff..ff.ff..ff.'],
      ],
    },
    horse: {
      colors: { b: '#ac7c00', d: '#503000', m: '#2c1800', k: '#1c1c1c', w: '#fce0a8' },
      body: [
        '...........mb...',
        '..........mbbb..',
        '.........mbbkbb.',
        '.........mbbbbbb',
        '........mbbbbbww',
        '........mbbb.ww.',
        'm.bbbbbbbbbb....',
        'mmbbbbbbbbbb....',
        'm.bbbbbbbbbb....',
        'm.bbbbbbbbbb....',
        '..bbbbbbbbbb....',
        '..bb.....bb.....',
      ],
      legs: [
        ['..bb.bb..bb.bb..', '..bb.bb..bb.bb..', '..dd.dd..dd.dd..'],
        ['.bb...bb.bb...bb', '.bb...bb.bb...bb', '.dd...dd.dd...dd'],
      ],
    },
    duck: {
      colors: { y: '#f8b800', l: '#fce0a8', o: '#e45c10', k: '#1c1c1c' },
      body: [
        '.......yyy....',
        '......yyyyy...',
        '......yyyky...',
        '......yyyyyoo',
        '.......yyyooo',
        '.......yyy...',
        'y....yyyyyy..',
        'yyyyyyllyyyy.',
        '.yyyylllyyyy.',
        '.yyyyyyyyyyy.',
        '..yyyyyyyyy..',
      ],
      legs: [
        ['.....o..o....', '....oo.oo....'],
        ['....o....o...', '...oo...oo...'],
      ],
    },
    chicken: {
      colors: { w: '#fcfcfc', s: '#bcbcbc', r: '#f83800', o: '#f8b800', k: '#1c1c1c' },
      body: [
        '........rr...',
        '.......rrr...',
        '.......www...',
        '......wwkwoo.',
        '......wwwwo..',
        'w.....wwwr...',
        'ww...wwwwr...',
        'wwwwwwwwww...',
        '.wwsswwwww...',
        '.wwwsswwww...',
        '..wwwwwww....',
      ],
      legs: [
        ['....o..o.....', '...oo.oo.....'],
        ['...o....o....', '..oo...oo....'],
      ],
    },
    dog: {
      colors: { t: '#e45c10', c: '#fca044', d: '#503000', k: '#1c1c1c', p: '#f83800' },
      body: [
        '.........dccc...',
        '........ddccccc.',
        '........ddckccck',
        '.........cccccc.',
        't.........ccpp..',
        '.t.ccccccccc....',
        '..ccccccccccc...',
        '..cccccccccc....',
        '..cccccccccc....',
        '..ccccccccc.....',
      ],
      legs: [
        ['..cc.cc..cc.cc..', '..dd.dd..dd.dd..'],
        ['.cc...cc.cc...cc', '.dd...dd.dd...dd'],
      ],
    },
    cat: {
      colors: { g: '#7c7c7c', s: '#bcbcbc', p: '#f8b8f8', k: '#1c1c1c', e: '#58d854' },
      body: [
        '..........g...g.',
        '..........gg.gg.',
        '..........ggggg.',
        'g.........gegeg.',
        'g.........ggpgg.',
        '.g.ggggggggggg..',
        '.gggsgggsggg....',
        '..gggggggggg....',
        '..gsgggsgggg....',
        '..gggggggggg....',
      ],
      legs: [
        ['..gg.gg..gg.gg..', '..ss.ss..ss.ss..'],
        ['.gg...gg.gg...gg', '.ss...ss.ss...ss'],
      ],
    },
    frog: {
      colors: { g: '#58d854', d: '#00a800', l: '#b8f8b8', w: '#fcfcfc', k: '#1c1c1c', p: '#f878f8' },
      body: [
        '..ww.....ww...',
        '.wwkw...wkww..',
        '.gwwgggggwwg..',
        'gggggggggggg..',
        'gkgggggggggkg.',
        'gpkkkkkkkkkpg.',
        'ggggggggggggg.',
        'ddgglllllggdd.',
        'dddglllllgddd.',
      ],
      legs: [
        ['.dd.......dd..', 'ddd.......ddd.'],
        ['dd.........dd.', 'dd.........dd.'],
      ],
    },
  };

  // Rows at one width (right-padded), so sprite centring and hit boxes are exact.
  function frames(a) {
    return a.legs.map(l => {
      const rows = a.body.concat(l), w = Math.max(...rows.map(r => r.length));
      return rows.map(r => r.padEnd(w, '.'));
    });
  }

  const Sprites = { ANIMALS, NAMES: Object.keys(ANIMALS), frames };
  root.Sprites = Sprites;
  if (typeof module !== 'undefined') module.exports = Sprites;
})(typeof window !== 'undefined' ? window : globalThis);
