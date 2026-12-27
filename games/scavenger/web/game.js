// Scavenger Protocol: DOM + feel. Rules in logic.js, Python in py.js, art in art.js.
(() => {
  const T = {
    en: {
      day: 'Day', food: 'Food', scrap: 'Scrap', scrapTop: 'Scrap', circuit: 'Chips', code: 'Code', workshop: 'Workshop', deploy: 'Deploy drone',
      back: 'Back', manual: 'Manual', check: 'Check', reset: 'Reset script', pickSite: 'Pick a site for today', skip: 'Skip',
      bat: 'Bat', endDay: 'End day', ok: 'OK', decorate: 'Decorate', close: 'Close', empty: 'Empty',
      home: 'Back home', stranded: 'Stranded', battery: 'Battery dead', destroyed: 'Destroyed',
      homeTxt: 'The drone made it back to the hatch.', strandedTxt: 'The script ended away from the hatch. Cargo lost.',
      batteryTxt: 'The battery ran flat outside. Cargo lost.', destroyedTxt: 'A patrol bot got it. Cargo lost, repairs cost {n} scrap.',
      nothing: 'Nothing brought back', lost: 'Lost: {n} items', error: 'Script error, line {l}',
      eat: 'You eat one ration. {n} left.', hungry: 'No food left. Tomorrow you starve unless the drone brings some.',
      starved: 'You starved', starvedTxt: 'Day {d}. The bunker is quiet now. Best: day {b}.', newRun: 'New run',
      dawn: 'Day {d}', seen: 'Your script is kept. Everything else is gone.',
      statusFirst: 'The surface is dead. Your drone is not. Write its script, then deploy it.',
      statusDecor: 'Tap the room to place what you found.',
      tier: ['Quiet', 'Radiation', 'Patrols · vault', 'Radiation · patrols · vault'],
      lootHint: ['Food, scrap', 'Food, scrap, chips', 'Chips, food, odd things', 'Chips, odd things'],
      places: ['Mall', 'Metro', 'Clinic', 'Depot', 'School', 'Factory', 'Hotel', 'Lab', 'Archive', 'Garage'],
      adjs: ['Collapsed', 'Flooded', 'Silent', 'Burnt', 'Buried', 'Frozen', 'North', 'South'],
      droneLine: 'Drone: {e} charge · {c} cargo{m}', modsNone: '',
      synErr: 'Fix the script before you deploy', ok2: 'Script OK',
      itemNames: { food: 'Ration', scrap: 'Scrap', circuit: 'Chip', decor: 'Find' },
      up: {
        battery: ['Battery cells', 'More charge: {v}'], cargo: ['Cargo rack', 'Carry more: {v}'],
        scan: ['Scanner', 'See loot and bots within 5 tiles'], nav: ['Nav chip', 'Shortest path to any tile'],
        shield: ['Rad shielding', 'Radiation costs 1 instead of 3'], lock: ['Door actuator', 'Lock doors on bots, open vaults'],
        mine: ['Mine layer', '3 mines a run. Bots that step on one are gone'], gun: ['Pulse gun', '3 shots a run, range 6'],
      },
      owned: 'Installed', maxed: 'Max',
      decor: { plant: 'Plant', poster: 'Poster', lamp: 'Lamp', radio: 'Radio', rug: 'Rug', teddy: 'Teddy', clock: 'Clock', globe: 'Globe', guitar: 'Guitar', gnome: 'Gnome', tank: 'Fish tank', painting: 'Painting' },
    },
    es: {
      day: 'Día', food: 'Comida', scrap: 'Chatarra', scrapTop: 'Metal', circuit: 'Chips', code: 'Código', workshop: 'Taller', deploy: 'Enviar dron',
      back: 'Volver', manual: 'Manual', check: 'Revisar', reset: 'Reiniciar script', pickSite: 'Elige un sitio para hoy', skip: 'Saltar',
      bat: 'Bat', endDay: 'Terminar día', ok: 'OK', decorate: 'Decorar', close: 'Cerrar', empty: 'Vacío',
      home: 'De vuelta', stranded: 'Varado', battery: 'Sin batería', destroyed: 'Destruido',
      homeTxt: 'El dron volvió a la escotilla.', strandedTxt: 'El script terminó lejos de la escotilla. Carga perdida.',
      batteryTxt: 'La batería se agotó afuera. Carga perdida.', destroyedTxt: 'Un robot patrulla lo atrapó. Carga perdida, reparar cuesta {n} de chatarra.',
      nothing: 'No trajo nada', lost: 'Perdido: {n} objetos', error: 'Error en el script, línea {l}',
      eat: 'Comes una ración. Quedan {n}.', hungry: 'No queda comida. Mañana mueres de hambre si el dron no trae algo.',
      starved: 'Moriste de hambre', starvedTxt: 'Día {d}. El búnker quedó en silencio. Récord: día {b}.', newRun: 'Nueva partida',
      dawn: 'Día {d}', seen: 'Tu script se conserva. Todo lo demás se perdió.',
      statusFirst: 'La superficie está muerta. Tu dron no. Escribe su script y envíalo.',
      statusDecor: 'Toca la habitación para poner lo que encontraste.',
      tier: ['Tranquilo', 'Radiación', 'Patrullas · bóveda', 'Radiación · patrullas · bóveda'],
      lootHint: ['Comida, chatarra', 'Comida, chatarra, chips', 'Chips, comida, rarezas', 'Chips, rarezas'],
      places: ['Centro comercial', 'Metro', 'Clínica', 'Depósito', 'Escuela', 'Fábrica', 'Hotel', 'Laboratorio', 'Archivo', 'Garaje'],
      adjs: ['en ruinas', 'sin luz', 'bajo la nieve', 'del norte', 'del sur', 'del río', 'del puerto', 'de la colina'],
      droneLine: 'Dron: {e} de carga · {c} de bodega{m}', modsNone: '',
      synErr: 'Arregla el script antes de enviarlo', ok2: 'Script OK',
      itemNames: { food: 'Ración', scrap: 'Chatarra', circuit: 'Chip', decor: 'Hallazgo' },
      up: {
        battery: ['Celdas de batería', 'Más carga: {v}'], cargo: ['Bodega', 'Lleva más: {v}'],
        scan: ['Escáner', 'Ve botín y robots a 5 casillas'], nav: ['Chip de navegación', 'Camino más corto a cualquier casilla'],
        shield: ['Blindaje', 'La radiación cuesta 1 en vez de 3'], lock: ['Actuador de puertas', 'Cierra puertas a los robots, abre bóvedas'],
        mine: ['Minador', '3 minas por salida. El robot que pisa una, desaparece'], gun: ['Cañón de pulso', '3 disparos por salida, alcance 6'],
      },
      owned: 'Instalado', maxed: 'Máx',
      decor: { plant: 'Planta', poster: 'Póster', lamp: 'Lámpara', radio: 'Radio', rug: 'Alfombra', teddy: 'Osito', clock: 'Reloj', globe: 'Globo', guitar: 'Guitarra', gnome: 'Gnomo', tank: 'Pecera', painting: 'Cuadro' },
    },
  };
  const lang = (navigator.language || 'en').slice(0, 2) === 'es' ? 'es' : 'en';
  const t = T[lang];
  const fmt = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });
  document.documentElement.lang = lang;

  // API reference shown in the manual. mod = module that unlocks it.
  const API = [
    ['move(d)', null, { en: 'Move one tile. d is N, E, S or W. Returns True, or False if a wall is in the way (still costs 1).', es: 'Mueve una casilla. d es N, E, S o W. Devuelve True, o False si hay pared (igual cuesta 1).' }],
    ['look(d)', null, { en: 'What is next to you: "wall", "floor", "door", "locked", "item", "bot", "rad", "home", "mine". Free.', es: 'Qué hay al lado: "wall", "floor", "door", "locked", "item", "bot", "rad", "home", "mine". Gratis.' }],
    ['here()', null, { en: 'What is under you (same words as look). Free.', es: 'Qué hay debajo (mismas palabras que look). Gratis.' }],
    ['pick()', null, { en: 'Pick up the item here. False if nothing or cargo is full.', es: 'Levanta el objeto de aquí. False si no hay o la bodega está llena.' }],
    ['wait()', null, { en: 'Do nothing for one tick. Bots keep moving.', es: 'No hace nada por un turno. Los robots siguen.' }],
    ['pos(), home()', null, { en: 'Your (x, y) and the hatch (x, y). x grows east, y grows south.', es: 'Tu (x, y) y la escotilla (x, y). x crece al este, y al sur.' }],
    ['battery(), cargo(), capacity()', null, { en: 'Charge left, items carried, cargo size.', es: 'Carga restante, objetos llevados, tamaño de bodega.' }],
    ['print(...)', null, { en: 'Write to the drone log.', es: 'Escribe en el registro del dron.' }],
    ['scan()', 'scan', { en: 'List of (kind, x, y) for loot ("food", "scrap", "circuit", "decor") and "bot" within 5 tiles. Costs 2.', es: 'Lista de (tipo, x, y) del botín ("food", "scrap", "circuit", "decor") y "bot" a 5 casillas. Cuesta 2.' }],
    ['path_to(x, y)', 'nav', { en: 'Directions of the shortest path, like ["n", "n", "e"]. [] if unreachable. Ignores bots and radiation.', es: 'Direcciones del camino más corto, como ["n", "n", "e"]. [] si no se llega. Ignora robots y radiación.' }],
    ['lock(d), unlock(d)', 'lock', { en: 'Lock or unlock the door next to you. Bots turn back at locked doors.', es: 'Cierra o abre la puerta de al lado. Los robots se dan vuelta ante puertas cerradas.' }],
    ['mine()', 'mine', { en: 'Drop a mine here (3 per run).', es: 'Deja una mina aquí (3 por salida).' }],
    ['shoot(d)', 'gun', { en: 'Fire along d, hits the first bot within 6 tiles. 3 shots, costs 3.', es: 'Dispara hacia d, da al primer robot a 6 casillas. 3 disparos, cuesta 3.' }],
  ];
  const RULES = {
    en: ['Each day: write the script, pick a site, deploy. The drone runs the script on its own; you only watch.',
      'Loot counts only if the script ends with the drone on the hatch. Stranded or dead drones lose their cargo.',
      'Every move costs 1 charge, radiation 3 more. Thinking costs too: long loops burn charge.',
      'You eat 1 ration at the end of each day. Run out and the run is over.',
      'Supported Python: variables, if/elif/else, while, for, def, return, lists, tuples, dicts, sets, f-strings, comprehensions. No classes or try.'],
    es: ['Cada día: escribe el script, elige un sitio, envía el dron. El dron ejecuta el script solo; tú solo miras.',
      'El botín cuenta solo si el script termina con el dron en la escotilla. Si queda varado o muere, pierde la carga.',
      'Cada paso cuesta 1 de carga, la radiación 3 más. Pensar también: los bucles largos gastan carga.',
      'Comes 1 ración al final de cada día. Si se acaban, la partida termina.',
      'Python soportado: variables, if/elif/else, while, for, def, return, listas, tuplas, dicts, sets, f-strings, comprensiones. Sin clases ni try.'],
  };
  const EXAMPLE = `for kind, x, y in scan():
    if kind != "bot":
        for d in path_to(x, y):
            move(d)
        pick()
hx, hy = home()
for d in path_to(hx, hy):
    move(d)`;

  const $ = id => document.getElementById(id);
  const SAVE = 'scavenger.save', BEST = 'scavenger.best';
  let S = load();
  function load() {
    try { const s = JSON.parse(localStorage.getItem(SAVE)); if (s && s.v === 1) return s; } catch (e) { /* fresh */ }
    return Logic.newGame((Math.random() * 2 ** 31) | 0);
  }
  const save = () => localStorage.setItem(SAVE, JSON.stringify(S));
  const best = () => +localStorage.getItem(BEST) || 0;

  // ---------------------------------------------------------------- top bar + screens
  function hud() {
    $('sDay').textContent = S.day; $('sFood').textContent = S.food; $('sScrap').textContent = S.scrap; $('sCirc').textContent = S.circuit;
    $('foodStat').classList.toggle('low', S.food <= 1);
  }
  const SCREENS = ['bunker', 'codeScr', 'manual', 'deploy', 'shop', 'run'];
  let screen = 'bunker';
  function show(id) {
    screen = id;
    SCREENS.forEach(s => { $(s).hidden = s !== id; });
    if (id === 'bunker') { fitBunker(); bunkerStatus(); }
    if (id === 'codeScr') { syncGutter(); }
    if (id === 'deploy') renderSites();
    if (id === 'shop') renderShop();
    if (id === 'manual') renderManual();
    hud();
  }
  const syncMute = () => { $('mute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };
  const click = (id, fn) => { $(id).onclick = () => { Juice.sfx('tap'); Juice.haptic('light'); fn(); }; };
  click('goCode', () => show('codeScr'));
  click('goShop', () => show('shop'));
  click('goDeploy', () => show('deploy'));
  click('codeBack', () => show('bunker'));
  click('goManual', () => show('manual'));
  click('manualBack', () => show('codeScr'));
  click('deployBack', () => show('bunker'));
  click('shopBack', () => show('bunker'));

  // ---------------------------------------------------------------- bunker
  const bcv = $('bunkerCv'), bg = bcv.getContext('2d');
  let bw = 110, bh = 80, boxes = [];
  function fitBunker() {
    const r = bcv.getBoundingClientRect();
    if (!r.width) return;
    const P = Math.max(2, Math.round(r.width / 110));
    bw = Math.ceil(r.width / P); bh = Math.ceil(r.height / P);
    bcv.width = bw; bcv.height = bh; bg.imageSmoothingEnabled = false;
  }
  addEventListener('resize', () => { if (screen === 'bunker') fitBunker(); });
  function bunkerStatus() {
    const last = S.log[S.log.length - 1];
    $('bstatus').textContent = !S.ran ? t.statusFirst : (S.decor.length && S.slots.every(x => x === null) ? t.statusDecor : (last || ''));
  }
  bcv.addEventListener('pointerdown', e => {
    if (!S.decor.length) return;
    const r = bcv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * bw, y = (e.clientY - r.top) / r.height * bh;
    let bi = -1, bd = 1e9;
    boxes.forEach((b, i) => { const dd = Math.hypot(b.x + b.s / 2 - x, b.y + b.s / 2 - y); if (dd < bd) { bd = dd; bi = i; } });
    if (bi >= 0 && bd < 30) openPicker(bi);
  });
  function iconCanvas(rows) {
    const c = document.createElement('canvas'); c.width = c.height = 8;
    Art.sprite(c.getContext('2d'), rows, 0, 0); return c;
  }
  function openPicker(slot) {
    Juice.sfx('tap');
    const grid = $('pickGrid'); grid.textContent = '';
    const add = (label, rows, idx) => {
      const b = document.createElement('button');
      if (rows) b.appendChild(iconCanvas(rows));
      b.appendChild(document.createTextNode(label));
      if (S.slots[slot] === idx) b.className = 'on';
      b.onclick = () => { Logic.place(S, slot, idx); save(); $('picker').hidden = true; Juice.sfx('pop'); Juice.haptic('light'); bunkerStatus(); };
      grid.appendChild(b);
    };
    add(t.empty, null, null);
    S.decor.forEach((d, i) => add(t.decor[d], Art.D[d], i));
    $('picker').hidden = false;
  }
  click('pickClose', () => { $('picker').hidden = true; });

  // ---------------------------------------------------------------- editor
  const code = $('code'), gutter = $('gutter');
  code.value = S.code;
  let errLine = 0;
  function syncGutter(cur = 0) {
    const n = code.value.split('\n').length;
    gutter.innerHTML = Array.from({ length: n }, (_, i) => {
      const l = i + 1, cls = l === errLine ? 'bad' : l === cur ? 'cur' : '';
      return cls ? `<span class="${cls}">${l}</span>` : String(l);
    }).join('\n');
    gutter.scrollTop = code.scrollTop;
  }
  code.addEventListener('scroll', () => { gutter.scrollTop = code.scrollTop; });
  code.addEventListener('input', () => { S.code = code.value; save(); if (errLine) { errLine = 0; $('errbar').hidden = true; } syncGutter(); });
  function insert(text) {
    code.focus();
    if (!document.execCommand('insertText', false, text)) code.setRangeText(text, code.selectionStart, code.selectionEnd, 'end');
    code.dispatchEvent(new Event('input'));
  }
  const curLineText = () => { const v = code.value, i = code.selectionStart; return v.slice(v.lastIndexOf('\n', i - 1) + 1, i); };
  function newline() {
    const before = curLineText(), ind = (/^ */.exec(before)[0].length) + (/:\s*$/.test(before) ? 4 : 0);
    insert('\n' + ' '.repeat(ind));
  }
  code.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); newline(); }
    else if (e.key === 'Tab') { e.preventDefault(); insert('    '); }
  });
  code.addEventListener('beforeinput', e => {
    if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') { e.preventDefault(); newline(); }
  });
  function dedent() {
    const v = code.value, i = code.selectionStart, ls = v.lastIndexOf('\n', i - 1) + 1;
    const sp = /^ {1,4}/.exec(v.slice(ls));
    if (!sp) return;
    code.focus();
    code.setSelectionRange(ls, ls + sp[0].length);
    document.execCommand('delete') || code.setRangeText('', ls, ls + sp[0].length, 'end');
    code.dispatchEvent(new Event('input'));
  }
  function renderTokens() {
    const bar = $('tokens'); bar.textContent = '';
    const mods = new Set(S.mods);
    const toks = [
      ['⇥', '    ', 'k'], ['⇤', dedent, 'k'], ['↵', newline, 'k'],
      ['move(', 'move(', 'f'], ['look(', 'look(', 'f'], ['pick()', 'pick()', 'f'], ['here()', 'here()', 'f'],
      ['N', 'N'], ['E', 'E'], ['S', 'S'], ['W', 'W'], ['(', '('], [')', ')'], [':', ':'],
      ['if ', 'if ', 'k'], ['else:', 'else:', 'k'], ['elif ', 'elif ', 'k'], ['for ', 'for ', 'k'], [' in ', ' in ', 'k'], ['while ', 'while ', 'k'],
      ['def ', 'def ', 'k'], ['return', 'return ', 'k'], ['break', 'break', 'k'], ['not ', 'not ', 'k'], ['and', ' and ', 'k'], ['or', ' or ', 'k'],
      ['==', ' == '], ['!=', ' != '], ['<', ' < '], ['>', ' > '], ['=', ' = '], ['+', ' + '], ['-', ' - '], ['"', '"'], ['[', '['], [']', ']'], [',', ', '],
      ['battery()', 'battery()', 'f'], ['cargo()', 'cargo()', 'f'], ['pos()', 'pos()', 'f'], ['home()', 'home()', 'f'], ['wait()', 'wait()', 'f'], ['print(', 'print(', 'f'],
      ['range(', 'range(', 'f'], ['len(', 'len(', 'f'], ['True', 'True', 'k'], ['False', 'False', 'k'],
    ];
    const extra = { scan: [['scan()', 'scan()']], nav: [['path_to(', 'path_to(']], lock: [['lock(', 'lock('], ['unlock(', 'unlock(']], mine: [['mine()', 'mine()']], gun: [['shoot(', 'shoot(']] };
    for (const m of Object.keys(extra)) if (mods.has(m)) toks.splice(7, 0, ...extra[m].map(x => [x[0], x[1], 'f']));
    for (const [label, val, cls] of toks) {
      const b = document.createElement('button');
      b.textContent = label;
      if (cls) b.className = cls;
      b.addEventListener('pointerdown', e => e.preventDefault()); // keep the keyboard open
      b.onclick = () => { Juice.sfx('key'); typeof val === 'function' ? val() : insert(val); };
      bar.appendChild(b);
    }
  }
  function showErr(e) {
    errLine = e.line || 0;
    $('errbar').textContent = (errLine ? `${errLine}: ` : '') + `${e.type}: ${e.msg}`;
    $('errbar').hidden = false;
    syncGutter();
  }
  function compileOk() {
    try { Py.compile(code.value); return true; } catch (e) { if (e instanceof Py.PyError) { showErr(e); return false; } throw e; }
  }
  click('codeCheck', () => {
    if (compileOk()) { $('errbar').hidden = true; errLine = 0; syncGutter(); Juice.sfx('coin'); Juice.floatText(innerWidth / 2, innerHeight / 2, t.ok2, { color: '#58d854', size: 24 }); }
    else { Juice.sfx('error'); Juice.haptic('error'); }
  });
  click('manualReset', () => { code.value = Logic.STARTER; code.dispatchEvent(new Event('input')); show('codeScr'); });

  function renderManual() {
    const mods = new Set(S.mods);
    const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    let h = `<h3>${t.manual}</h3><p></p>` + RULES[lang].map(p => `<p>${esc(p)}</p>`).join('');
    h += `<h3>API</h3><p></p>`;
    for (const [sig, mod, d] of API) {
      if (mod && !mods.has(mod)) continue;
      h += `<div class="fn"><code>${esc(sig)}</code><span>${esc(d[lang])}</span></div>`;
    }
    const locked = API.filter(([, m]) => m && !mods.has(m)).length;
    if (locked) h += `<p>+${locked} ${lang === 'es' ? 'funciones más en el taller' : 'more functions in the workshop'}</p>`;
    if (mods.has('scan') && mods.has('nav')) h += `<h3>${lang === 'es' ? 'Ejemplo' : 'Example'}</h3><pre>${esc(EXAMPLE)}</pre>`;
    $('manualBody').innerHTML = h;
    $('manualBody').scrollTop = 0;
  }

  // ---------------------------------------------------------------- workshop
  function renderShop() {
    const list = $('shopList'); list.textContent = '';
    for (const u of Logic.UPGRADES) {
      const cost = Logic.upgradeCost(S, u.id), [name, desc] = t.up[u.id];
      const lvl = u.id === 'battery' ? S.up.battery : u.id === 'cargo' ? S.up.cargo : (S.mods.includes(u.id) ? 1 : 0);
      const next = u.id === 'battery' ? Logic.BATTERY[Math.min(lvl + 1, 3)] : u.id === 'cargo' ? Logic.CARGO[Math.min(lvl + 1, 2)] : '';
      const b = document.createElement('button');
      const can = Logic.canAfford(S, cost);
      b.className = 'card' + (!cost ? ' done' : can ? '' : ' off');
      const price = cost ? `${cost.scrap || 0} ${t.scrap}${cost.circuit ? ` + ${cost.circuit} ${t.circuit}` : ''}` : (u.levels.length > 1 ? t.maxed : t.owned);
      const lvTxt = u.levels.length > 1 ? ` · ${lvl}/${u.levels.length}` : '';
      b.innerHTML = `<div class="name">${name}${lvTxt}</div><div class="sub">${fmt(desc, { v: next })}</div>` +
        (u.api ? `<div class="api">${u.api.join('  ')}</div>` : '') + `<span class="buy">${price}</span>`;
      b.onclick = () => {
        if (!cost) return;
        if (!Logic.buy(S, u.id)) { Juice.sfx('error'); Juice.haptic('error'); Juice.shake(b, 6); return; }
        save(); Juice.sfx('win'); Juice.haptic('success');
        const r = b.getBoundingClientRect();
        Juice.burst(r.left + r.width / 2, r.top + r.height / 2, { color: ['#58d854', '#b8f8b8', '#fcfcfc'] });
        renderShop(); renderTokens(); hud(); Juice.punch($('sScrap'));
      };
      list.appendChild(b);
    }
  }

  // ---------------------------------------------------------------- deploy
  function siteName(site) {
    const p = t.places[site.name % t.places.length], a = t.adjs[(site.name / 10 | 0) % t.adjs.length];
    return lang === 'es' ? `${p} ${a}` : `${a} ${p}`;
  }
  function renderSites() {
    const sp = Logic.droneSpec(S);
    $('droneLine').textContent = fmt(t.droneLine, { e: sp.energy, c: sp.cap, m: S.mods.length ? ' · ' + S.mods.map(m => t.up[m][0]).join(', ') : '' });
    const list = $('sites'); list.textContent = '';
    Logic.sites(S).forEach(site => {
      const b = document.createElement('button');
      b.className = 'card';
      b.innerHTML = `<div class="name">${siteName(site)}</div><div class="tags">${'!'.repeat(site.tier) || '·'} ${t.tier[site.tier]}</div><div class="sub">${t.lootHint[site.tier]}</div>`;
      b.onclick = () => {
        if (!compileOk()) { Juice.sfx('error'); Juice.haptic('error'); show('codeScr'); return; }
        Juice.sfx('modem'); Juice.haptic('medium');
        startRun(site);
      };
      list.appendChild(b);
    });
  }

  // ---------------------------------------------------------------- run replay
  const rcv = $('runCv'), rg = rcv.getContext('2d');
  rcv.width = Logic.W * Art.TS; rcv.height = Logic.H * Art.TS;
  const fx = Pixel.particles();
  let run = null;
  function fitRun() {
    const r = $('runWrap').getBoundingClientRect();
    const P = Math.max(1, Math.min(Math.floor(r.width / rcv.width), Math.floor(r.height / rcv.height)) || 1);
    const s = P >= 2 ? P : Math.min(r.width / rcv.width, r.height / rcv.height);
    rcv.style.width = rcv.width * s + 'px'; rcv.style.height = rcv.height * s + 'px';
  }
  addEventListener('resize', () => { if (screen === 'run') fitRun(); });
  const srcLines = () => S.code.split('\n');
  function startRun(site) {
    const map = Logic.generate(site.seed, site.tier);
    const spec = Logic.droneSpec(S);
    const res = Logic.simulate(map, S.code, spec);
    run = { site, map, spec, res, i: 0, acc: 0, speed: 1, grid: map.grid.map(r => r.split('')), items: new Map(map.items), mines: new Set(), shots: [], done: false, lines: srcLines() };
    $('console').textContent = '';
    show('run'); fitRun();
    setSpeed(1);
    applyFrame(0);
  }
  function setSpeed(s) {
    if (!run) return;
    if (s === 0) { while (run.i < run.res.frames.length - 1) applyFrame(run.i + 1, true); finishRun(); return; }
    run.speed = s;
    document.querySelectorAll('.speed button').forEach(b => b.classList.toggle('on', +b.dataset.s === s));
  }
  document.querySelectorAll('.speed button').forEach(b => { b.onclick = () => { Juice.sfx('tap'); setSpeed(+b.dataset.s); }; });
  function log(text, cls) {
    const c = $('console'), d = document.createElement('div');
    d.textContent = text; if (cls) d.className = cls;
    c.appendChild(d);
    while (c.childNodes.length > 60) c.removeChild(c.firstChild);
    c.scrollTop = c.scrollHeight;
  }
  const cx = x => x * Art.TS + 4;
  function applyFrame(i, quiet) {
    run.i = i;
    const f = run.res.frames[i];
    for (const e of f.ev) {
      const [k, x, y] = e;
      if (k === 'pick') { run.items.delete(Logic.key(x, y)); if (!quiet) { Juice.sfx('coin'); Juice.haptic('light'); fx.burst(cx(x), cx(y), [Pixel.C.gold, Pixel.C.cream], 10, 30, 10); } log('+ ' + t.itemNames[e[3]], 'ev'); }
      else if (k === 'lock' || k === 'unlock') { run.grid[y][x] = k === 'lock' ? 'L' : '+'; if (!quiet) Juice.sfx('key'); }
      else if (k === 'mine') { run.mines.add(Logic.key(x, y)); if (!quiet) Juice.sfx('beep'); }
      else if (k === 'boom') { run.mines.delete(Logic.key(x, y)); if (!quiet) { Juice.sfx('hit'); Juice.shake(rcv, 6); fx.burst(cx(x), cx(y), [Pixel.C.red, Pixel.C.orange, Pixel.C.gold], 24, 50, 20); } }
      else if (k === 'shot') { run.shots.push({ x, y, x2: e[3], y2: e[4], t: 6 }); if (!quiet) { Juice.sfx('beep', { pitch: 1.6 }); if (e[5]) fx.burst(cx(e[3]), cx(e[4]), [Pixel.C.red, Pixel.C.white], 16, 40, 10); } }
      else if (k === 'dead') { if (!quiet) { Juice.sfx('hit'); Juice.haptic('error'); Juice.shake(rcv, 12); fx.burst(cx(x), cx(y), [Pixel.C.sky, Pixel.C.white, Pixel.C.red], 30, 60, 20); } }
      else if (k === 'bump') { if (!quiet) Juice.sfx('tap', { pitch: 0.6 }); }
      else if (k === 'scan') { run.scanT = 8; if (!quiet) Juice.sfx('beep', { pitch: 0.8, volume: 0.5 }); }
      else if (k === 'say') log('> ' + x);
    }
    const ln = f.line, txt = (run.lines[ln - 1] || '').trim();
    $('curLine').textContent = ln ? `${String(ln).padStart(3)}  ${txt}` : '';
    const bar = $('batBar'), pct = Math.max(0, f.e / run.spec.energy);
    bar.firstElementChild.style.width = (pct * 100).toFixed(1) + '%';
    bar.classList.toggle('low', pct < 0.25);
    $('cargoTxt').textContent = `${f.c}/${run.spec.cap}`;
  }
  function finishRun() {
    if (!run || run.done) return;
    run.done = true;
    const res = run.res;
    if (res.error) log(`${res.error.type}: ${res.error.msg} (${lang === 'es' ? 'línea' : 'line'} ${res.error.line})`, 'bad');
    setTimeout(showResult, 500);
  }
  function showResult() {
    const res = run.res;
    $('resTitle').textContent = t[res.result];
    $('resTitle').style.color = res.result === 'home' ? '' : 'var(--bad)';
    $('resText').textContent = fmt(t[res.result + 'Txt'], { n: Math.min(Logic.REPAIR, S.scrap) });
    const counts = {};
    res.cargo.forEach(it => { const k = it.kind === 'decor' ? t.decor[it.decor] : t.itemNames[it.kind]; counts[k] = (counts[k] || 0) + it.n; });
    $('resLoot').innerHTML = res.cargo.length ? Object.entries(counts).map(([k, n]) => `+${n} ${k}`).join('<br>') : (res.lost.length ? fmt(t.lost, { n: res.lost.length }) : t.nothing);
    if (res.error) {
      $('resErr').hidden = false;
      $('resErr').textContent = fmt(t.error, { l: res.error.line }) + `\n${res.error.type}: ${res.error.msg}`;
    } else $('resErr').hidden = true;
    $('result').hidden = false;
    if (res.result === 'home') { Juice.sfx(res.cargo.length ? 'win' : 'tap'); Juice.haptic('success'); }
    else { Juice.sfx('lose'); Juice.haptic('error'); }
  }
  click('resOk', () => {
    $('result').hidden = true;
    const res = run.res;
    if (res.error) showErr(res.error); else { errLine = 0; $('errbar').hidden = true; }
    const out = Logic.finishDay(S, res);
    S.ran = true;
    const got = res.cargo.length ? res.cargo.length : 0;
    S.log.push(`${t.day} ${S.day - 1}: ${siteName(run.site)} · ${t[res.result]}${got ? ` · +${got}` : ''}`);
    S.log = S.log.slice(-10);
    run = null;
    if (out.starved) return gameOver();
    save();
    $('dawnTitle').textContent = fmt(t.dawn, { d: S.day });
    $('dawnText').textContent = fmt(t.eat, { n: S.food }) + (S.food === 0 ? ' ' + t.hungry : '') + (out.got.decor.length ? ' ' + t.statusDecor : '');
    $('dawnOk').textContent = t.ok;
    $('dawnOk').onclick = () => { $('dawn').hidden = true; Juice.sfx('tap'); show('bunker'); };
    $('dawn').hidden = false;
    show('bunker');
    if (S.food === 0) { Juice.punch($('sFood')); Juice.haptic('warning'); }
  });
  function gameOver() {
    const d = S.day - 1, b = Math.max(best(), d);
    localStorage.setItem(BEST, b);
    const keep = S.code;
    S = Logic.newGame((Math.random() * 2 ** 31) | 0);
    S.code = keep; S.ran = true;
    save();
    $('dawnTitle').textContent = t.starved;
    $('dawnText').textContent = fmt(t.starvedTxt, { d, b }) + ' ' + t.seen;
    $('dawnOk').textContent = t.newRun;
    $('dawnOk').onclick = () => { $('dawn').hidden = true; Juice.sfx('whoosh'); renderTokens(); show('bunker'); };
    $('dawn').hidden = false;
    Juice.sfx('lose'); Juice.shake(document.body, 14);
    show('bunker');
  }

  function drawRun(now) {
    const { map } = run, f = run.res.frames[run.i], g = rg, TS = Art.TS;
    for (let y = 0; y < Logic.H; y++) for (let x = 0; x < Logic.W; x++) Art.tile(g, run.grid[y][x], x, y, map.rad.has(Logic.key(x, y)), now);
    for (const [k, it] of run.items) { const [x, y] = k.split(',').map(Number); Art.sprite(g, Art.S[it.kind], x * TS, y * TS + ((now / 400 | 0) % 2 ? 0 : -1)); }
    for (const k of run.mines) { const [x, y] = k.split(',').map(Number); if ((now / 300 | 0) % 2) Art.sprite(g, Art.S.mine, x * TS, y * TS); }
    f.bots.forEach(([x, y, alive]) => { if (alive) Art.sprite(g, (now / 200 | 0) % 2 ? Art.S.bot : Art.S.bot2, x * TS, y * TS); });
    const dead = run.res.result === 'destroyed' && run.i === run.res.frames.length - 1;
    if (!dead) Art.sprite(g, (now / 120 | 0) % 2 ? Art.S.drone : Art.S.drone2, f.x * TS, f.y * TS);
    if (run.scanT > 0) {
      g.strokeStyle = Pixel.C.sky; g.globalAlpha = run.scanT / 8;
      const r = (8 - run.scanT) / 8 * Logic.SCAN_R * TS;
      g.strokeRect(Math.round(cx(f.x) - r), Math.round(cx(f.y) - r), Math.round(r * 2), Math.round(r * 2));
      g.globalAlpha = 1;
    }
    run.shots = run.shots.filter(s => {
      g.fillStyle = Pixel.C.white;
      const x0 = Math.min(cx(s.x), cx(s.x2)), y0 = Math.min(cx(s.y), cx(s.y2));
      g.fillRect(x0, y0, Math.abs(cx(s.x2) - cx(s.x)) || 1, Math.abs(cx(s.y2) - cx(s.y)) || 1);
      return --s.t > 0;
    });
    fx.draw(g);
  }

  // ---------------------------------------------------------------- main loop
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (screen === 'bunker') boxes = Art.bunker(bg, bw, bh, S.slots.map(i => (i === null ? null : S.decor[i])), now);
    if (screen === 'run' && run) {
      if (!run.done) {
        run.acc += dt * 6 * run.speed;
        while (run.acc >= 1 && run.i < run.res.frames.length - 1) { run.acc -= 1; applyFrame(run.i + 1, run.speed > 3 && run.acc >= 1); }
        if (run.i >= run.res.frames.length - 1) finishRun();
      }
      if (run.scanT > 0) run.scanT -= dt * 12;
      fx.step(dt);
      drawRun(now);
    }
    requestAnimationFrame(loop);
  }
  renderTokens();
  show('bunker');
  requestAnimationFrame(loop);
  window.__scavenger = { get state() { return S; }, show, startRun };
})();
