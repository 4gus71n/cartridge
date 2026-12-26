// Hunch: DOM renderer + flow (pixel look, games/DESIGN.md). Rules in logic.js, daily/streaks in daily.js.
(() => {
  const T = {
    en: { tag: 'Guess the hidden 5-letter word in 6 tries.', daily: 'Daily', practice: 'Practice', stats: 'Stats', how: 'How to play',
      menu: 'Menu', ok: 'Got it', done: 'Done', inProgress: 'In progress', new: 'New word', notWord: 'Not in word list',
      short: 'Not enough letters', won: ['Genius!', 'Brilliant!', 'Great!', 'Nice!', 'Good!', 'Phew!'], lost: 'The word was',
      played: 'Played', winPct: 'Win %', streak: 'Streak', best: 'Best', next: 'Next daily in', enter: 'Enter',
      help1: 'Type a 5-letter English word and press ENTER. Each tile changes colour:',
      help2: 'C is in the word and in the right spot (green). A is in the word but somewhere else (gold). R, N and E are not in it (gray). A new daily word every day, the same for everyone.' },
    es: { tag: 'Adivina la palabra oculta en inglés de 5 letras en 6 intentos.', daily: 'Diaria', practice: 'Práctica', stats: 'Estadísticas',
      how: 'Cómo jugar', menu: 'Menú', ok: 'Entendido', done: 'Hecha', inProgress: 'En curso', new: 'Palabra nueva',
      notWord: 'No está en la lista', short: 'Faltan letras', won: ['¡Genio!', '¡Brillante!', '¡Genial!', '¡Bien!', '¡Bien!', '¡Uf!'],
      lost: 'La palabra era', played: 'Jugadas', winPct: '% Ganadas', streak: 'Racha', best: 'Mejor', next: 'Próxima en', enter: 'Enviar',
      help1: 'Escribe una palabra en inglés de 5 letras y pulsa ENVIAR. Cada casilla cambia de color:',
      help2: 'La C está en la palabra y en su lugar (verde). La A está pero en otro lugar (dorado). R, N y E no están (gris). Una palabra diaria nueva cada día, igual para todos.' },
  };
  const t = T[(navigator.language || 'en').slice(0, 2)] || T.en;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });

  const $ = id => document.getElementById(id);
  const D = Logic.make(WORDS);
  const K_DAILY = 'hunch.daily', K_PRACTICE = 'hunch.practice', K_STATS = 'hunch.stats';

  // ---- state: mode 'daily' | 'practice'; game = { answer, guesses, date? }
  let mode = 'daily', game = null, typed = '', busy = false, today = Daily.dateKey();
  let stats = Daily.load(K_STATS, {});

  function dailyGame() {
    today = Daily.dateKey();
    const saved = Daily.load(K_DAILY);
    if (saved && saved.date === today) return saved;
    return { date: today, answer: D.answers[Logic.dailyIndex(D.answers, Daily.dayIndex(today))], guesses: [] };
  }
  function practiceGame(fresh) {
    const saved = Daily.load(K_PRACTICE);
    if (!fresh && saved && Logic.status(saved.guesses, saved.answer) === 'playing') return saved;
    return { answer: D.answers[Math.floor(Math.random() * D.answers.length)], guesses: [] };
  }
  const persist = () => Daily.save(mode === 'daily' ? K_DAILY : K_PRACTICE, game);

  // ---- board + keyboard
  const board = $('board'), rows = [];
  for (let r = 0; r < Logic.TRIES; r++) {
    const row = document.createElement('div'); row.className = 'row';
    for (let i = 0; i < Logic.LEN; i++) row.appendChild(Object.assign(document.createElement('div'), { className: 'tile' }));
    board.appendChild(row); rows.push(row);
  }
  const keys = {};
  ['qwertyuiop', 'asdfghjkl', '+zxcvbnm-'].forEach(line => {
    const div = document.createElement('div');
    for (const ch of line) {
      const b = document.createElement('button');
      if (ch === '+') { b.textContent = t.enter; b.className = 'wide'; b.onclick = () => submit(); }
      else if (ch === '-') { b.textContent = Pixel.ICON.left; b.className = 'wide icon'; b.style.fontSize = '24px'; b.setAttribute('aria-label', 'Delete'); b.onclick = () => del(); }
      else { b.textContent = ch; b.onclick = () => type(ch); keys[ch] = b; }
      div.appendChild(b);
    }
    $('kb').appendChild(div);
  });

  function paint() {
    const ks = Logic.keyStates(game.guesses, game.answer);
    rows.forEach((row, r) => {
      const g = game.guesses[r], res = g && Logic.score(g, game.answer);
      [...row.children].forEach((tile, i) => {
        const ch = g ? g[i] : r === game.guesses.length ? typed[i] || '' : '';
        tile.textContent = ch;
        tile.className = 'tile' + (res ? ' ' + res[i] : ch ? ' full' : '');
      });
    });
    for (const [ch, b] of Object.entries(keys)) b.className = ks[ch] || '';
    $('modeName').textContent = mode === 'daily' ? t.daily : t.practice;
    $('puzzle').textContent = mode === 'daily' ? '#' + (Daily.dayIndex(today) + 1) : `${game.guesses.length}/${Logic.TRIES}`;
    $('streak').textContent = Daily.liveStreak(stats, Daily.dateKey());
  }

  let toastTimer = 0;
  function toast(msg, ms = 1400) {
    const el = $('toast'); el.textContent = msg; el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, ms);
  }

  const playing = () => !busy && $('menu').hidden && $('over').hidden && $('help').hidden && Logic.status(game.guesses, game.answer) === 'playing';

  function type(ch) {
    if (!playing() || typed.length >= Logic.LEN) return;
    typed += ch; Juice.sfx('key', { pitch: 0.9 + typed.length * 0.05 }); Juice.haptic('light');
    paint();
  }
  function del() {
    if (!playing() || !typed) return;
    typed = typed.slice(0, -1); Juice.sfx('tap', { pitch: 0.8 }); paint();
  }
  function reject(msg) {
    const row = rows[game.guesses.length];
    row.classList.remove('shake'); void row.offsetWidth; row.classList.add('shake');
    Juice.sfx('error'); Juice.haptic('error'); toast(msg);
  }
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  async function submit() {
    if (!playing()) return;
    if (typed.length < Logic.LEN) return reject(t.short);
    if (!D.isWord(typed)) return reject(t.notWord);
    busy = true;
    const r = game.guesses.length, res = Logic.score(typed, game.answer), word = typed;
    game.guesses.push(word); typed = ''; persist();
    // Flip each tile; its colour lands mid-flip.
    const tiles = [...rows[r].children];
    for (let i = 0; i < Logic.LEN; i++) {
      tiles[i].classList.add('flip');
      await sleep(180);
      tiles[i].className = 'tile flip ' + res[i];
      Juice.sfx(res[i] === 'hit' ? 'coin' : res[i] === 'near' ? 'beep' : 'tap', { pitch: 1 + i * 0.06, volume: res[i] === 'miss' ? 0.6 : 0.8 });
      await sleep(180);
    }
    paint();
    const st = Logic.status(game.guesses, game.answer);
    if (st !== 'playing') await finish(st, r);
    busy = false;
  }

  async function finish(st, r) {
    if (mode === 'daily') {
      stats = Daily.record(stats, game.date, st === 'won');
      stats.dist = Logic.addResult(stats.dist, game.guesses, st === 'won');
      Daily.save(K_STATS, stats);
    }
    if (st === 'won') {
      toast(t.won[r], 1800);
      Juice.sfx('win'); Juice.haptic('success');
      [...rows[r].children].forEach((tile, i) => setTimeout(() => {
        tile.classList.add('jump');
        const b = tile.getBoundingClientRect();
        Juice.burst(b.left + b.width / 2, b.top + b.height / 2, { color: i % 2 ? '#58d854' : '#f8b800' });
      }, i * 90));
    } else {
      Juice.sfx('lose'); Juice.haptic('error'); Juice.shake(board, 8);
      toast(game.answer.toUpperCase(), 2200);
    }
    await sleep(1700);
    showOver(st);
  }

  function statsHTML() {
    const s = { played: 0, wins: 0, best: 0, ...stats };
    const cells = [[t.played, s.played], [t.winPct, s.played ? Math.round(100 * s.wins / s.played) : 0],
      [t.streak, Daily.liveStreak(stats, Daily.dateKey())], [t.best, s.best]];
    $('statsBox').innerHTML = cells.map(([k, v]) => `<div><b>${v}</b>${k}</div>`).join('');
    const dist = stats.dist || Array(6).fill(0), max = Math.max(1, ...dist);
    const mine = mode === 'daily' && game && Logic.status(game.guesses, game.answer) === 'won' ? game.guesses.length - 1 : -1;
    $('dist').innerHTML = dist.map((n, i) => `<div>${i + 1}<i class="${i === mine ? 'me' : ''}" style="width:${8 + 88 * n / max}%">${n}</i></div>`).join('');
  }

  function showOver(st) {
    $('overTitle').textContent = st === 'won' ? t.won[game.guesses.length - 1] : st === 'lost' ? t.lost : t.stats;
    $('answer').innerHTML = st ? [...game.answer].map(ch => `<span class="tile ${st === 'won' ? 'hit' : 'near'}">${ch}</span>`).join('') : '';
    statsHTML();
    $('again').textContent = mode === 'practice' && st ? t.new : t.practice;
    $('next').textContent = mode === 'daily' || !st ? `${t.next} ${untilMidnight()}` : '';
    $('over').hidden = false;
  }

  function untilMidnight() {
    const n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1), s = Math.floor((m - n) / 1000);
    return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}`;
  }

  function start(m, fresh) {
    mode = m; typed = '';
    game = m === 'daily' ? dailyGame() : practiceGame(fresh);
    persist();
    ['menu', 'over', 'help'].forEach(id => { $(id).hidden = true; });
    paint();
    Juice.sfx('whoosh');
    const st = Logic.status(game.guesses, game.answer);
    if (st !== 'playing') setTimeout(() => showOver(st), 400);
  }

  function menu() {
    today = Daily.dateKey();
    const d = dailyGame(), ds = Logic.status(d.guesses, d.answer);
    $('dailyInfo').textContent = ds === 'playing' ? (d.guesses.length ? t.inProgress : '#' + (Daily.dayIndex(today) + 1)) : Pixel.ICON.check + ' ' + t.done;
    const p = Daily.load(K_PRACTICE);
    $('practiceInfo').textContent = p && Logic.status(p.guesses, p.answer) === 'playing' && p.guesses.length ? t.inProgress : '';
    ['over', 'help'].forEach(id => { $(id).hidden = true; });
    $('menu').hidden = false;
    $('streak').textContent = Daily.liveStreak(stats, today);
  }

  // Logo: HUNCH in result tiles.
  $('logo').innerHTML = [...'hunch'].map((ch, i) => `<span class="tile ${['hit', 'near', 'miss', 'hit', 'near'][i]}">${ch}</span>`).join('');

  $('playDaily').onclick = () => { Juice.sfx('tap'); start('daily'); };
  $('playPractice').onclick = () => { Juice.sfx('tap'); start('practice'); };
  $('showStats').onclick = () => { Juice.sfx('tap'); mode = 'daily'; game = dailyGame(); $('menu').hidden = true; showOver(null); };
  $('showHelp').onclick = () => { Juice.sfx('tap'); $('help').hidden = false; };
  document.querySelectorAll('.close-btn').forEach(b => { b.onclick = () => { Juice.sfx('tap'); $('help').hidden = true; }; });
  document.querySelectorAll('.to-menu').forEach(b => { b.onclick = () => { Juice.sfx('tap'); menu(); }; });
  $('again').onclick = () => { Juice.sfx('tap'); start('practice', true); };
  $('home').onclick = () => { Juice.sfx('tap'); menu(); };
  const syncMute = () => { $('mute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };

  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Enter') submit();
    else if (e.key === 'Backspace') del();
    else if (/^[a-zA-Z]$/.test(e.key)) type(e.key.toLowerCase());
  });

  // Test hook for tools/bot.py.
  window.__hunch = () => ({ mode, answer: game && game.answer, guesses: game ? game.guesses.slice() : [], typed, busy,
    status: game ? Logic.status(game.guesses, game.answer) : null, stats });

  game = dailyGame();
  paint();
  menu();
})();
