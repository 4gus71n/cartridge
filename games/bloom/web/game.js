// Bloom: DOM renderer + flow (pixel look, games/DESIGN.md). Rules in logic.js, daily/streaks in daily.js.
(() => {
  const T = {
    en: { title: 'Bloom', tag: 'Make English words from the flower. Every word needs the gold centre letter.',
      daily: 'Daily', practice: 'Practice', how: 'How to play', ok: 'Got it', back: 'Back', del: 'Del', enter: 'Enter',
      newPuzzle: 'New puzzle', words: 'words', found: 'Found', hintsTitle: 'Words left, by first two letters',
      ranks: { seed: 'Seed', sprout: 'Sprout', shoot: 'Shoot', bud: 'Bud', bloom: 'Bloom', blossom: 'Blossom', garden: 'Garden' },
      why: { short: 'Too short', center: 'Missing centre letter', letters: 'Bad letters', dup: 'Already found', word: 'Not in word list' },
      good: ['Good!', 'Nice!', 'Great!', 'Superb!'], pangram: 'Pangram!', bonus: 'Bonus word', rankUp: 'Rank up:', streak: 'Daily streak',
      none: 'No words yet', inProgress: 'In progress', allFound: 'You found them all!',
      help1: 'Tap letters to spell a word of 4 or more letters, then ENTER. The gold centre letter must be in every word. Letters can repeat.',
      help2: '4-letter words score 1. Longer words score 1 per letter. A pangram uses all 7 letters: +7 bonus.',
      help3: 'Climb the ranks. Reach BLOOM on the daily puzzle to keep your streak. Rarer words count as bonus points.' },
    es: { title: 'Bloom', tag: 'Forma palabras en inglés con la flor. Cada palabra lleva la letra dorada del centro.',
      daily: 'Diario', practice: 'Práctica', how: 'Cómo jugar', ok: 'Entendido', back: 'Volver', del: 'Borrar', enter: 'Enviar',
      newPuzzle: 'Otra flor', words: 'palabras', found: 'Encontradas', hintsTitle: 'Palabras que faltan, por sus dos primeras letras',
      ranks: { seed: 'Semilla', sprout: 'Brote', shoot: 'Tallo', bud: 'Capullo', bloom: 'Flor', blossom: 'Floración', garden: 'Jardín' },
      why: { short: 'Muy corta', center: 'Falta la letra central', letters: 'Letras inválidas', dup: 'Ya la tienes', word: 'No está en la lista' },
      good: ['¡Bien!', '¡Bien!', '¡Genial!', '¡Soberbio!'], pangram: '¡Pangrama!', bonus: 'Palabra extra', rankUp: 'Subes a:', streak: 'Racha diaria',
      none: 'Aún no hay palabras', inProgress: 'En curso', allFound: '¡Las encontraste todas!',
      help1: 'Toca letras para formar palabras en inglés de 4 letras o más y pulsa ENVIAR. La letra dorada del centro va en todas. Las letras se pueden repetir.',
      help2: 'Las de 4 letras valen 1. Las más largas, 1 por letra. Un pangrama usa las 7 letras: +7 extra.',
      help3: 'Sube de rango. Llega a FLOR en el diario para mantener la racha. Las palabras raras suman puntos extra.' },
  };
  const t = T[(navigator.language || 'en').slice(0, 2)] || T.en;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });
  document.title = t.title;

  const $ = id => document.getElementById(id);
  const D = Logic.make(WORDS);
  const K_DAILY = 'bloom.daily', K_PRACTICE = 'bloom.practice', K_STATS = 'bloom.stats';

  let mode = 'daily', game = null, sol = null, petals = [], typed = '', today = Daily.dateKey();
  let stats = Daily.load(K_STATS, {});

  function load(m, fresh) {
    today = Daily.dateKey();
    if (m === 'daily') {
      const s = Daily.load(K_DAILY);
      return s && s.date === today ? s : { date: today, p: Logic.dailyPuzzle(D, Daily.dayIndex(today)), found: [] };
    }
    const s = Daily.load(K_PRACTICE);
    return !fresh && s ? s : { p: D.puzzles[Math.floor(Math.random() * D.puzzles.length)], found: [] };
  }
  const persist = () => Daily.save(mode === 'daily' ? K_DAILY : K_PRACTICE, game);

  // ---- flower: centre + 6 petals on a ring
  const flower = $('flower'), btns = [];
  for (let i = 0; i < 7; i++) {
    const b = document.createElement('button');
    b.className = 'petal' + (i === 0 ? ' c' : '');
    b.onpointerdown = e => { e.preventDefault(); press(b.dataset.ch, b); };
    flower.appendChild(b); btns.push(b);
  }
  function placePetals() {
    btns[0].style.left = '50%'; btns[0].style.top = '50%';
    for (let i = 1; i < 7; i++) {
      const a = (i - 1) * Math.PI / 3 - Math.PI / 2;
      btns[i].style.left = `calc(50% + ${Math.cos(a).toFixed(3)} * var(--p) * 1.2)`;
      btns[i].style.top = `calc(50% + ${Math.sin(a).toFixed(3)} * var(--p) * 1.2)`;
    }
  }
  function labelPetals() {
    btns[0].textContent = btns[0].dataset.ch = game.p[0];
    petals.forEach((ch, i) => { btns[i + 1].textContent = btns[i + 1].dataset.ch = ch; });
  }

  // ---- HUD
  const bar = $('bar');
  function paint() {
    const sc = Logic.score(game.found, game.p), r = Logic.rank(sc, sol.max);
    $('rankName').textContent = t.ranks[Logic.RANKS[r][0]];
    $('score').textContent = sc;
    bar.innerHTML = Logic.RANKS.map((_, i) => `${i ? `<i class="${i <= r ? 'on' : ''}"></i>` : ''}<b class="${i <= r ? 'on' : ''}${i === Logic.GOAL ? ' goal' : ''}"></b>`).join('');
    const counted = game.found.filter(w => sol.answers.includes(w));
    $('foundCount').textContent = `${counted.length}/${sol.answers.length}`;
    $('foundPeek').textContent = game.found.length ? game.found.slice().reverse().join(' ') : t.none;
    $('streak').textContent = Daily.liveStreak(stats, Daily.dateKey());
    paintWord();
  }
  function paintWord() {
    $('word').innerHTML = [...typed].map(ch => `<span class="${ch === game.p[0] ? 'c' : game.p.includes(ch) ? '' : 'x'}">${ch}</span>`).join('');
  }

  let toastTimer = 0;
  function toast(msg, kind = '', ms = 1200) {
    const el = $('toast'); el.textContent = msg; el.className = kind; el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, ms);
  }
  const active = () => $('menu').hidden && $('found').hidden && $('help').hidden;

  function press(ch, b) {
    if (!active() || typed.length >= 19) return;
    typed += ch; paintWord();
    Juice.sfx('pop', { pitch: 0.8 + typed.length * 0.05, volume: 0.6 }); Juice.haptic('light');
    if (b) { b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 90); }
  }
  function del() { if (!active() || !typed) return; typed = typed.slice(0, -1); paintWord(); Juice.sfx('tap', { pitch: 0.8 }); }

  function submit() {
    if (!active() || !typed) return;
    const w = typed, before = Logic.rank(Logic.score(game.found, game.p), sol.max);
    const res = Logic.check(D, game.p, sol.answers, game.found, w);
    if (!res.ok) {
      const el = $('word'); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
      Juice.sfx('error'); Juice.haptic('error'); toast(t.why[res.why]);
      setTimeout(() => { typed = ''; paintWord(); }, 320);
      return;
    }
    game.found.push(w); typed = ''; persist();
    const after = Logic.rank(Logic.score(game.found, game.p), sol.max);
    const r = btns[0].getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (res.pangram) {
      toast(`${t.pangram} +${res.points}`, 'wow', 1800);
      Juice.sfx('win'); Juice.haptic('success'); Juice.shake(flower, 6);
      for (const b of btns) { const q = b.getBoundingClientRect(); Juice.burst(q.left + q.width / 2, q.top + q.height / 2, { color: '#f8b800' }); }
    } else {
      toast(`${res.bonus ? t.bonus : t.good[Math.min(3, w.length - 4)]} +${res.points}`, res.bonus ? '' : 'good');
      Juice.sfx('coin', { pitch: 1 + Math.min(w.length, 9) * 0.03 }); Juice.haptic('medium');
      Juice.burst(cx, cy, { color: '#f878f8' });
    }
    Juice.floatText(cx, cy - r.height, '+' + res.points);
    if (after > before) {
      setTimeout(() => { toast(`${t.rankUp} ${t.ranks[Logic.RANKS[after][0]]}`, 'wow', 1600); Juice.sfx('win', { pitch: 1.2 }); Juice.punch($('rankName')); }, res.pangram ? 1500 : 900);
      if (mode === 'daily' && after >= Logic.GOAL && before < Logic.GOAL) {
        stats = Daily.record(stats, game.date, true); Daily.save(K_STATS, stats);
      }
    }
    if (sol.answers.every(a => game.found.includes(a))) setTimeout(() => toast(t.allFound, 'wow', 2400), 1800);
    paint();
  }

  function shuffle() {
    if (!active()) return;
    petals = Logic.shufflePetals(petals); labelPetals();
    Juice.sfx('whoosh'); Juice.haptic('light');
    btns.slice(1).forEach(b => { b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 150); });
  }

  function showFound() {
    const sorted = game.found.slice().sort();
    $('foundTitle').textContent = `${t.found} ${game.found.filter(w => sol.answers.includes(w)).length}/${sol.answers.length}`;
    $('list').innerHTML = sorted.length
      ? sorted.map(w => `<div class="${Logic.isPangram(w, game.p) ? 'pg' : sol.answers.includes(w) ? '' : 'bn'}">${w}</div>`).join('')
      : `<div>${t.none}</div>`;
    const h = Logic.hints(sol.answers, game.found);
    $('hintGrid').innerHTML = Object.keys(h).sort().map(k => `<span>${k} ${h[k]}</span>`).join('') || Pixel.ICON.check;
    $('newPractice').hidden = mode !== 'practice';
    $('found').hidden = false;
  }

  function start(m, fresh) {
    mode = m; typed = '';
    game = load(m, fresh); persist();
    sol = Logic.solve(D, game.p);
    petals = game.p.slice(1).split('');
    labelPetals(); placePetals();
    ['menu', 'found', 'help'].forEach(id => { $(id).hidden = true; });
    paint();
    Juice.sfx('whoosh');
  }

  function menu() {
    today = Daily.dateKey();
    const d = load('daily'), ds = Logic.solve(D, d.p), dr = Logic.rank(Logic.score(d.found, d.p), ds.max);
    $('dailyInfo').textContent = d.found.length ? t.ranks[Logic.RANKS[dr][0]] : '#' + (Daily.dayIndex(today) + 1);
    const p = Daily.load(K_PRACTICE);
    $('practiceInfo').textContent = p && p.found.length ? t.inProgress : '';
    $('menuStreak').textContent = `${Pixel.ICON.fire} ${t.streak}: ${Daily.liveStreak(stats, today)}`;
    ['found', 'help'].forEach(id => { $(id).hidden = true; });
    $('menu').hidden = false;
  }

  $('playDaily').onclick = () => { Juice.sfx('tap'); start('daily'); };
  $('playPractice').onclick = () => { Juice.sfx('tap'); start('practice'); };
  $('showHelp').onclick = () => { Juice.sfx('tap'); $('help').hidden = false; };
  $('newPractice').onclick = () => { Juice.sfx('tap'); start('practice', true); };
  document.querySelectorAll('.close-btn').forEach(b => { b.onclick = () => { Juice.sfx('tap'); b.closest('.overlay').hidden = true; }; });
  $('foundBtn').onclick = () => { Juice.sfx('tap'); showFound(); };
  $('del').onclick = del;
  $('enter').onclick = submit;
  $('shuffle').onclick = shuffle;
  $('home').onclick = () => { Juice.sfx('tap'); menu(); };
  const syncMute = () => { $('mute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Enter') submit();
    else if (e.key === 'Backspace') del();
    else if (e.key === ' ') shuffle();
    else if (/^[a-zA-Z]$/.test(e.key) && game) press(e.key.toLowerCase());
  });

  // Test hook for tools/bot.py.
  window.__bloom = () => ({ mode, p: game && game.p, found: game ? game.found.slice() : [], answers: sol ? sol.answers : [],
    score: game ? Logic.score(game.found, game.p) : 0, rank: game ? Logic.rank(Logic.score(game.found, game.p), sol.max) : 0, stats });

  start('daily');
  menu();
})();
