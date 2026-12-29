// Quiet Town renderer + UI. A top-down pixel town of 8-px tiles; tap to walk, tap things to use them.
// Rules and state live in logic.js; this file draws, animates, routes taps and shows the panels.
(() => {
  const lang = (new URLSearchParams(location.search).get('lang') || navigator.language || 'en').slice(0, 2) === 'es' ? 'es' : 'en';
  const T = {
    en: {
      title: 'QUIET TOWN', food: 'FOOD', water: 'WATER', health: 'HEALTH', bag: 'Bag', craft: 'Build', skills: 'Skills', day: 'DAY',
      story: 'You wake up. The street is silent, the phone is dead, and nobody answers. The tap still runs and the fridge still hums... for now.',
      cont: 'Continue', new: 'New life', deadT: 'You didn\'t make it', survived: d => `You survived ${d} day${d === 1 ? '' : 's'} on your own.`,
      sky: { cloudy: 'CLOUDS', rain: 'RAIN', storm: 'STORM' }, rain: 'RAIN', take: 'Take', takeAll: 'Take all', store: 'Store', empty: 'Empty.', bagT: 'Bag', slots: (n, m) => `${n}/${m} slots`,
      craftT: 'Build', skillsT: 'Skills', cookT: 'Cook', books: 'Books read', none: 'none yet', lv: 'LV', make: 'Make', cookB: 'Cook',
      spoils: d => `good until day ${d}`, battery: n => `battery ${n}%`, uses: n => `${n} uses left`, spoiledL: 'SPOILED', needs: 'needs', tools: 'tools', fuel: 'uses 1 stick (fire) or power (stove)',
      unreach: 'Can\'t get there', yourBag: 'Your bag', placeTip: 'Tap a yellow tile to build. Tap elsewhere to stop',
      verbs: { eat: 'Eat', drink: 'Drink', read: 'Read', drop: 'Drop', on: 'On', off: 'Off', load: 'New batteries' },
      a: { open: 'Look inside', drink: 'Drink', fill: 'Fill bottles', fish: 'Fish (30m)', cook: 'Cook', sleep: 'Sleep', sticks: 'Gather sticks',
        burn: 'Set on fire', douse: 'Put out the fire', open_door: 'Open', close: 'Close', catch: 'Grab it', add_hen: 'Put chickens in', eggs: 'Collect eggs', bait: 'Bait it', collect: 'Take the catch', remove: 'Take down', chop: 'Chop down (1h)', stone: 'Take stones', pick: 'Pick berries', water: 'Water it', harvest: 'Harvest', plant: 'Plant' },
      plantA: id => `Plant ${name(id)}`,
      why: { no_bottle: 'no empty bottles', no_rod: 'needs a fishing rod', no_water: 'the water is off', no_power: 'no power',
        no_fuel: 'needs a stick', later: 'try again later', no_axe: 'needs an axe', not_ripe: 'not ripe yet', empty: 'empty',
        no_seeds: 'no seeds', watered: 'already watered today', no_water_bottle: 'needs a water bottle', need_book: 'learn it from a book',
        need_carp: 'needs more carpentry', need_skill: 'needs more skill', need_fire: 'needs a lighter or fire drill', too_far: 'it ran off', no_hen: 'catch a chicken first', no_eggs: 'no eggs yet (1 per hen a day)', no_hens: 'no chickens inside', baited: 'already baited', no_bait: 'needs berries or a carrot', need_items: 'missing materials', need_tool: 'missing a tool', cant: 'can\'t' },
      k: { water: 'Creek', sink: 'Sink', stove: 'Stove', campfire: 'Campfire', bed: 'Bed', tree: 'Tree', stump: 'Stump', rock: 'Rocks',
        wall: 'Log wall', trap: 'Snare trap', chicken: 'Chicken', coop: 'Chicken coop', door: 'Door', bush: 'Berry bush', barrel: 'Rain barrel', plot: 'Garden plot', fridge: 'Fridge', pantry: 'Pantry', shelf: 'Shelf',
        cooler: 'Cooler', toolbox: 'Toolbox', bookshelf: 'Bookshelf', rack: 'Hardware rack', crate: 'Storage crate' },
      r: { campfire: 'Campfire', rod: 'Fishing rod', axe: 'Stone axe', plot: 'Garden plot', crate: 'Storage crate', barrel: 'Rain barrel', wall: 'Log wall', trap: 'Snare trap', coop: 'Chicken coop', door: 'Door', drill: 'Fire drill' },
      rd: { campfire: 'Cook and boil water. Careful: wood next to it can catch fire!', rod: 'Catch fish in the creek.', axe: 'Chop trees into logs.',
        plot: 'Grow vegetables from seeds. Water daily.', crate: 'Store 24 stacks of stuff.', barrel: 'Collects rain to drink.', wall: 'Fence in your base. Place several.', trap: 'Catches rabbits and squirrels. Near trees, with bait.', coop: 'Keep chickens you catch. 1 egg per hen a day.', door: 'Put one in a gap in your walls.', drill: 'Start fires without a lighter (slow).' },
      c: { boil: 'Boil water', fish_c: 'Grill fish', meat_c: 'Roast meat', eggs_c: 'Fry eggs', rice_c: 'Cook rice', stew: 'Veggie stew' },
      bk: { fish: 'Fishing Basics', farm: 'Home Gardening', rain: 'Catching Rain', wood: 'Woodworking 101', cook: 'Campfire Recipes' },
      crop: { carrot: 'carrots', potato: 'potatoes', tomato: 'tomatoes' },
      plotS: (c, g, n, wet) => `${c}: day ${g}/${n}${wet ? ', watered' : ', dry'}`, barrelS: n => `${n}/10 water`, ripe: 'ripe!',
      tips: {
        fireOn: 'Fire spreading! Tap it to douse it with water', fridge: 'Tap the fridge to see what\'s inside', eat: 'Open your BAG and eat or drink something',
        book: 'Books teach skills. Check bookshelves', fire: 'Get sticks (trees) and stones (rocks), BUILD a campfire',
        sputter: 'The tap is sputtering! Fill your bottles NOW', nowater: 'Water is off. Boil creek water on a fire (creek: east)',
        nopower: 'Power is out. Food spoils: fish, forage, farm', shop: 'Shops are across the road: grab supplies',
      },
      m: {
        hungry: 'You\'re getting hungry', thirsty: 'You\'re getting thirsty', dead: 'You collapse...',
        sputter: 'The tap coughs brown water. It won\'t last.', water_off: 'The water is OFF', flicker: 'The lights flicker...',
        power_off: 'The power is OUT', rain: 'It starts to rain', new_day: p => `Day ${p.d}`,
        levelup: p => `${skill(p.skill)} up! LV ${p.lv}`, drank: 'Ahh, water', drank_sputter: 'Rusty... but it\'s water',
        drank_dirty: 'Gritty creek water. Your stomach turns', filled: p => `Filled ${p.n} bottle${p.n > 1 ? 's' : ''}`,
        filled_dirty: p => `Filled ${p.n} with creek water (boil it!)`, caught: 'A fish!', no_bite: 'Nothing bites',
        slept: 'You sleep until morning', napped: 'You take a nap', got: p => `+${p.n} ${name(p.id)}`,
        planted: p => `Planted ${T.en.crop[p.id]}`, watered_plot: 'Watered', took: p => `+${p.n} ${name(p.id)}`,
        stored: p => `Stored ${name(p.id)}`, bag_full: 'Your bag is full', crate_full: 'The crate is full', dropped: p => `Dropped ${name(p.id)}`,
        know_book: 'You already know this', read: p => `Learned: ${T.en.bk[p.book]}`, yuck: 'Yuck! It was spoiled',
        ate: p => `${name(p.id)}. Better.`, ate_bad: 'That was a bad idea', crafted: p => `Built: ${T.en.r[p.r]}`,
        cooked: p => `+${p.n} ${name(p.id)}`, need_grass: 'That goes on grass', no_room: 'No room here', removed: 'Taken down', light_on: 'Flashlight on', light_off: 'Flashlight off', loaded: 'Fresh batteries', battery_dead: 'The flashlight dies', lighter_empty: 'The lighter is empty', fire_start: p => `FIRE! The ${t.k[p.k] ? t.k[p.k].toLowerCase() : 'wood'} is burning`, rain_out: 'The rain puts out a fire', lightning: 'CRACK! Lightning hit a tree', forecast: p => ({ cloudy: 'The sky looks grey for tomorrow', rain: 'Smells like rain tomorrow', storm: 'A storm is coming tomorrow' })[p.k], too_hot: 'Too hot! Step away from the fire', doused: 'Fire out', trap_caught: 'Something rustles in a trap!', caught_hen: 'Got the chicken!', hen_fled: 'Bok! It flaps away', hens_in: p => `${p.n} chicken${p.n > 1 ? 's' : ''} in the coop`, baited_trap: 'Trap baited',
      },
    },
    es: {
      title: 'PUEBLO CALLADO', food: 'COMIDA', water: 'AGUA', health: 'SALUD', bag: 'Mochila', craft: 'Armar', skills: 'Saberes', day: 'DÍA',
      story: 'Te despiertas. La calle está en silencio, el teléfono no anda y nadie contesta. La canilla todavía corre y la heladera zumba... por ahora.',
      cont: 'Continuar', new: 'Nueva vida', deadT: 'No lo lograste', survived: d => `Sobreviviste ${d} día${d === 1 ? '' : 's'} solo.`,
      sky: { cloudy: 'NUBES', rain: 'LLUVIA', storm: 'TORMENTA' }, rain: 'LLUVIA', take: 'Tomar', takeAll: 'Tomar todo', store: 'Guardar', empty: 'Vacío.', bagT: 'Mochila', slots: (n, m) => `${n}/${m} lugares`,
      craftT: 'Armar', skillsT: 'Saberes', cookT: 'Cocinar', books: 'Libros leídos', none: 'ninguno', lv: 'NV', make: 'Hacer', cookB: 'Cocinar',
      spoils: d => `bueno hasta el día ${d}`, battery: n => `batería ${n}%`, uses: n => `quedan ${n} usos`, spoiledL: 'PODRIDO', needs: 'necesita', tools: 'herramientas', fuel: 'usa 1 rama (fogata) o luz (cocina)',
      unreach: 'No puedes llegar', yourBag: 'Tu mochila', placeTip: 'Toca un cuadro amarillo para construir. Toca otro lado para parar',
      verbs: { eat: 'Comer', drink: 'Beber', read: 'Leer', drop: 'Tirar', on: 'Prender', off: 'Apagar', load: 'Pilas nuevas' },
      a: { open: 'Mirar adentro', drink: 'Beber', fill: 'Llenar botellas', fish: 'Pescar (30m)', cook: 'Cocinar', sleep: 'Dormir', sticks: 'Juntar ramas',
        burn: 'Prenderle fuego', douse: 'Apagar el fuego', open_door: 'Abrir', close: 'Cerrar', catch: 'Agarrarla', add_hen: 'Meter gallinas', eggs: 'Juntar huevos', bait: 'Poner carnada', collect: 'Sacar la presa', remove: 'Desarmar', chop: 'Talar (1h)', stone: 'Juntar piedras', pick: 'Juntar moras', water: 'Regar', harvest: 'Cosechar', plant: 'Plantar' },
      plantA: id => `Plantar ${name(id)}`,
      why: { no_bottle: 'sin botellas vacías', no_rod: 'necesitas una caña', no_water: 'no hay agua', no_power: 'no hay luz',
        no_fuel: 'necesita una rama', later: 'más tarde', no_axe: 'necesitas un hacha', not_ripe: 'todavía no', empty: 'vacío',
        no_seeds: 'sin semillas', watered: 'ya regada hoy', no_water_bottle: 'necesitas agua', need_book: 'apréndelo de un libro',
        need_carp: 'necesitas más carpintería', need_skill: 'te falta práctica', need_fire: 'necesitas encendedor o taladro de fuego', too_far: 'se escapó', no_hen: 'primero atrapa una gallina', no_eggs: 'sin huevos aún (1 por gallina al día)', no_hens: 'no hay gallinas', baited: 'ya tiene carnada', no_bait: 'necesita moras o una zanahoria', need_items: 'faltan materiales', need_tool: 'falta una herramienta', cant: 'no se puede' },
      k: { water: 'Arroyo', sink: 'Pileta', stove: 'Cocina', campfire: 'Fogata', bed: 'Cama', tree: 'Árbol', stump: 'Tocón', rock: 'Piedras',
        wall: 'Pared de troncos', trap: 'Trampa', chicken: 'Gallina', coop: 'Gallinero', door: 'Puerta', bush: 'Arbusto de moras', barrel: 'Barril de lluvia', plot: 'Huerta', fridge: 'Heladera', pantry: 'Alacena', shelf: 'Estante',
        cooler: 'Heladera de súper', toolbox: 'Caja de herramientas', bookshelf: 'Biblioteca', rack: 'Estante de ferretería', crate: 'Cajón' },
      r: { campfire: 'Fogata', rod: 'Caña de pescar', axe: 'Hacha de piedra', plot: 'Huerta', crate: 'Cajón', barrel: 'Barril de lluvia', wall: 'Pared de troncos', trap: 'Trampa', coop: 'Gallinero', door: 'Puerta', drill: 'Taladro de fuego' },
      rd: { campfire: 'Cocina y hierve agua. ¡Ojo: la madera al lado puede prenderse!', rod: 'Pesca en el arroyo.', axe: 'Tala árboles para sacar troncos.',
        plot: 'Cultiva verduras. Riégala cada día.', crate: 'Guarda 24 pilas de cosas.', barrel: 'Junta lluvia para beber.', wall: 'Cerca tu base. Pon varias.', trap: 'Atrapa conejos y ardillas. Cerca de árboles, con carnada.', coop: 'Guarda las gallinas que atrapes. 1 huevo por gallina al día.', door: 'Ponla en un hueco de tus paredes.', drill: 'Prende fuego sin encendedor (lento).' },
      c: { boil: 'Hervir agua', fish_c: 'Asar pescado', meat_c: 'Asar carne', eggs_c: 'Freír huevos', rice_c: 'Cocinar arroz', stew: 'Guiso de verduras' },
      bk: { fish: 'Pesca básica', farm: 'Huerta en casa', rain: 'Juntar la lluvia', wood: 'Carpintería 101', cook: 'Recetas de fogón' },
      crop: { carrot: 'zanahorias', potato: 'papas', tomato: 'tomates' },
      plotS: (c, g, n, wet) => `${c}: día ${g}/${n}${wet ? ', regada' : ', seca'}`, barrelS: n => `${n}/10 de agua`, ripe: '¡listo!',
      tips: {
        fireOn: '¡Se propaga el fuego! Tócalo para apagarlo con agua', fridge: 'Toca la heladera para ver qué hay', eat: 'Abre la MOCHILA y come o bebe algo',
        book: 'Los libros enseñan. Revisa las bibliotecas', fire: 'Junta ramas y piedras, ARMA una fogata',
        sputter: '¡La canilla escupe! Llena tus botellas YA', nowater: 'Sin agua. Hierve agua del arroyo (al este)',
        nopower: 'Sin luz. La comida se pudre: pesca, junta, cultiva', shop: 'Las tiendas están cruzando la calle',
      },
      m: {
        hungry: 'Tienes hambre', thirsty: 'Tienes sed', dead: 'Te desplomas...',
        sputter: 'La canilla tose agua marrón. No va a durar.', water_off: 'Se cortó el AGUA', flicker: 'Las luces parpadean...',
        power_off: 'Se cortó la LUZ', rain: 'Empieza a llover', new_day: p => `Día ${p.d}`,
        levelup: p => `¡${skill(p.skill)} sube! NV ${p.lv}`, drank: 'Ahh, agua', drank_sputter: 'Oxidada... pero es agua',
        drank_dirty: 'Agua turbia del arroyo. Te revuelve el estómago', filled: p => `Llenaste ${p.n} botella${p.n > 1 ? 's' : ''}`,
        filled_dirty: p => `Llenaste ${p.n} con agua del arroyo (¡hiérvela!)`, caught: '¡Un pescado!', no_bite: 'No pica nada',
        slept: 'Duermes hasta la mañana', napped: 'Duermes una siesta', got: p => `+${p.n} ${name(p.id)}`,
        planted: p => `Plantaste ${T.es.crop[p.id]}`, watered_plot: 'Regada', took: p => `+${p.n} ${name(p.id)}`,
        stored: p => `Guardaste ${name(p.id)}`, bag_full: 'La mochila está llena', crate_full: 'El cajón está lleno', dropped: p => `Tiraste ${name(p.id)}`,
        know_book: 'Ya lo sabes', read: p => `Aprendiste: ${T.es.bk[p.book]}`, yuck: '¡Puaj! Estaba podrido',
        ate: p => `${name(p.id)}. Mejor.`, ate_bad: 'Mala idea', crafted: p => `Construiste: ${T.es.r[p.r]}`,
        cooked: p => `+${p.n} ${name(p.id)}`, need_grass: 'Eso va en el pasto', no_room: 'No hay lugar aquí', removed: 'Desarmado', light_on: 'Flashlight on', light_off: 'Flashlight off', loaded: 'Fresh batteries', battery_dead: 'The flashlight dies', lighter_empty: 'The lighter is empty', light_on: 'Linterna prendida', light_off: 'Linterna apagada', loaded: 'Pilas nuevas', battery_dead: 'Se acabaron las pilas', lighter_empty: 'El encendedor se vació', fire_start: p => `¡FUEGO! Se quema: ${t.k[p.k] ? t.k[p.k].toLowerCase() : 'madera'}`, rain_out: 'La lluvia apaga un fuego', lightning: '¡CRAC! Un rayo le dio a un árbol', forecast: p => ({ cloudy: 'Mañana parece nublado', rain: 'Huele a lluvia para mañana', storm: 'Mañana viene una tormenta' })[p.k], too_hot: '¡Quema! Aléjate del fuego', doused: 'Fuego apagado', trap_caught: '¡Algo se mueve en una trampa!', caught_hen: '¡Atrapaste la gallina!', hen_fled: '¡Cocoró! Se escapa', hens_in: p => `${p.n} gallina${p.n > 1 ? 's' : ''} en el gallinero`, baited_trap: 'Carnada puesta',
      },
    },
  };
  const t = T[lang];
  const name = id => Logic.ITEMS[id][lang];
  const skill = k => Logic.SKILLS[k][lang];
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t[el.dataset.i18n]; });

  const $ = id => document.getElementById(id), C = Pixel.C, R = Pixel.RAMPS, L = Logic;
  const TS = 8, STEP_MS = 125, MIN_PER_S = 2.4, KEY = 'quiet-town.save';
  const cv = $('c'), view = Pixel.screen(cv, 120), g = view.g, fx = Pixel.particles();

  // ---------- art ----------
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const px = (b, x, y, w, h, c) => { b.fillStyle = c; b.fillRect(x, y, w, h); };
  function box(b, x, y, w, h, r, out = C.ink) { // bevelled block, light from the top-left; r = [shadow, dark, mid, light]
    px(b, x, y, w, h, out); px(b, x + 1, y + 1, w - 2, h - 2, r[2]);
    px(b, x + 1, y + 1, w - 2, 1, r[3]); px(b, x + 1, y + 1, 1, h - 2, r[3]);
    px(b, x + 1, y + h - 2, w - 2, 1, r[1]); px(b, x + w - 2, y + 2, 1, h - 3, r[1]);
  }
  const WHITE = [C.gray, C.silver, '#e4e4e4', C.white], WOOD = R.brown, DARK = ['#000', C.ink, '#383838', C.gray], METAL = R.gray;
  function blob(b, cx, cy, r, cols) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const d = Math.hypot(x, y) / r;
      if (d > 1.05) continue;
      const v = 0.9 - d * 0.5 - (x + y) * 0.12 + Pixel.dither(x + 8, y + 8) * 0.3;
      px(b, cx + x, cy + y, 1, 1, v > 0.85 ? cols[3] : v > 0.55 ? cols[2] : v > 0.3 ? cols[1] : cols[0]);
    }
  }
  const ART = {
    fridge(b) { box(b, 0, 0, 8, 8, WHITE); px(b, 1, 3, 6, 1, C.gray); px(b, 6, 1, 1, 1, C.gray); px(b, 6, 5, 1, 2, C.gray); px(b, 2, 5, 1, 1, C.red); },
    stove(b) { box(b, 0, 0, 8, 8, DARK); for (const [x, y] of [[1, 1], [4, 1], [1, 4], [4, 4]]) { px(b, x, y, 3, 3, C.gray); px(b, x + 1, y + 1, 1, 1, C.ink); } },
    sink(b) { box(b, 0, 0, 8, 8, WHITE); px(b, 1, 3, 6, 4, C.gray); px(b, 2, 4, 4, 2, C.ice); px(b, 3, 1, 2, 3, C.silver); px(b, 3, 3, 2, 1, C.gray); },
    pantry(b) { box(b, 0, 0, 8, 8, WOOD); px(b, 4, 1, 1, 6, C.brown); px(b, 3, 3, 1, 2, C.gold); px(b, 5, 3, 1, 2, C.gold); },
    bed(b) { box(b, 0, 0, 8, 8, R.blue); px(b, 1, 1, 6, 2, C.white); px(b, 1, 4, 6, 3, '#0088d8'); px(b, 1, 4, 6, 1, C.sky); },
    bookshelf(b) { box(b, 0, 0, 8, 8, WOOD); const cols = [C.red, C.sky, C.gold, C.green, C.lilac];
      for (const y of [1, 4]) for (let x = 1; x < 7; x++) px(b, x, y, 1, 2 + ((x + y) % 2), cols[(x * 3 + y) % cols.length]); },
    toolbox(b) { box(b, 0, 3, 8, 5, R.red); px(b, 2, 1, 4, 1, C.ink); px(b, 2, 1, 1, 3, C.ink); px(b, 5, 1, 1, 3, C.ink); px(b, 3, 5, 2, 1, C.silver); },
    plant(b) { box(b, 2, 5, 4, 3, R.orange); blob(b, 4, 3, 3, R.green); },
    sofa(b) { box(b, 0, 0, 8, 3, R.purple); box(b, 0, 2, 2, 6, R.purple); box(b, 6, 2, 2, 6, R.purple); box(b, 2, 3, 4, 5, R.purple); },
    shelf(b) { box(b, 0, 0, 8, 8, METAL); const cols = [C.red, C.gold, C.green, C.sky, C.orange, C.pink];
      for (const y of [1, 4]) for (let x = 1; x < 7; x += 2) { px(b, x, y, 2, 2, cols[(x + y * 2) % cols.length]); px(b, x, y, 1, 1, C.white); } },
    cooler(b) { box(b, 0, 0, 8, 8, WHITE); px(b, 1, 1, 6, 6, '#0088d8'); px(b, 1, 1, 6, 1, C.ice); px(b, 2, 3, 2, 2, C.white); px(b, 4, 4, 2, 2, C.red); px(b, 4, 1, 1, 6, C.silver); },
    rack(b) { box(b, 0, 0, 8, 8, R.gold); for (let y = 1; y < 7; y += 2) for (let x = 1; x < 7; x += 2) px(b, x, y, 1, 1, C.tan);
      px(b, 2, 2, 1, 4, C.silver); px(b, 1, 2, 3, 1, C.gray); px(b, 5, 2, 1, 4, C.brown); px(b, 4, 2, 3, 1, C.red); },
    bench(b) { box(b, 0, 2, 8, 2, WOOD); box(b, 0, 5, 8, 2, WOOD); px(b, 1, 7, 1, 1, C.ink); px(b, 6, 7, 1, 1, C.ink); },
    wall(b) { for (const y of [0, 3, 6]) { box(b, 0, y, 8, 3, R.brown, '#2c1800'); px(b, 0, y + 1, 1, 1, C.peach); px(b, 7, y + 1, 1, 1, C.peach); } px(b, 0, 7, 8, 1, 'rgba(0,0,0,.35)'); },
    crate(b) { box(b, 0, 0, 8, 8, R.orange); for (let i = 1; i < 7; i++) { px(b, i, i, 1, 1, C.brown); px(b, 7 - i, i, 1, 1, C.brown); } },
    rock(b) { blob(b, 3, 5, 2, METAL); blob(b, 5, 4, 2, METAL); px(b, 2, 7, 5, 1, 'rgba(0,0,0,.3)'); },
    burnt(b) { px(b, 2, 4, 4, 3, C.ink); px(b, 2, 3, 4, 2, '#383838'); px(b, 3, 3, 1, 1, C.red); px(b, 1, 7, 6, 1, 'rgba(0,0,0,.4)'); },
    stump(b) { px(b, 2, 4, 4, 3, C.brown); px(b, 2, 3, 4, 2, C.tan); px(b, 3, 3, 2, 1, C.peach); px(b, 2, 7, 4, 1, 'rgba(0,0,0,.3)'); },
    plotBase(b) { box(b, 0, 0, 8, 8, R.brown, C.brown); for (const y of [2, 5]) px(b, 1, y, 6, 1, '#2c1800'); },
  };
  const art = {};
  for (const k in ART) { const c = canvas(8, 8); ART[k](c.getContext('2d')); art[k] = c; }
  // Trees: a round leafy one and a pine, 12×14 drawn 2 px left and 6 px up of their tile.
  const trees = [0, 1].map(kind => {
    const c = canvas(12, 14), b = c.getContext('2d');
    px(b, 3, 12, 7, 2, 'rgba(0,0,0,.35)'); px(b, 5, 9, 2, 4, C.brown); px(b, 5, 9, 1, 4, C.tan);
    if (kind === 0) blob(b, 6, 5, 5, ['#002800', C.forest, C.green, C.lime]);
    else for (let y = 0; y < 10; y++) { const w = 1 + Math.floor(y * 0.55) + (y % 3 === 2 ? 0 : 1); for (let x = -w; x <= w; x++) px(b, 6 + x, y, 1, 1, x < -w / 2 ? C.green : x > w / 3 ? '#003800' : C.forest); }
    return c;
  });
  const bushArt = [0, 1].map(ripe => { const c = canvas(8, 8), b = c.getContext('2d'); blob(b, 4, 4, 3, R.green);
    if (ripe) for (const [x, y] of [[2, 3], [5, 2], [4, 5], [6, 5], [2, 6]]) px(b, x, y, 1, 1, C.purple); return c; });

  // Ground baked once per world.
  let baked = null, bakedSeed = null;
  function bake(s) {
    const w = L.world(s), c = canvas(L.W * TS, L.H * TS), b = c.getContext('2d');
    const at = (x, y) => (w.tiles[y] || '')[x] || '#';
    const woods = (x, y) => y < 9 || y > 54 || x > 44;
    for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) {
      const ch = at(x, y), X = x * TS, Y = y * TS;
      for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) {
        const xx = X + i, yy = Y + j, d = Pixel.dither(xx, yy), hsh = (((xx * 73856093) ^ (yy * 19349663) ^ (xx * yy * 83492791)) >>> 0) % 97;
        let col;
        if (ch === 'g') col = woods(x, y) ? (d > 0.2 ? '#003800' : C.forest) : hsh === 0 ? C.gold : hsh < 6 ? C.lime : d > 0.3 ? C.forest : C.green;
        else if (ch === 'r') col = hsh < 5 ? C.gray : '#383838';
        else if (ch === 'f') { const row = (yy / 3) | 0; col = yy % 3 === 2 || (xx + row * 5) % 13 === 0 ? C.brown : row % 2 ? C.tan : '#c08c20'; }
        else if (ch === 'k') col = ((xx >> 2) + (yy >> 2)) % 2 ? '#e4e4e4' : C.silver;
        else if (ch === 'd') col = j % 3 === 2 ? C.brown : C.tan;
        else if (ch === 'w') col = d > 0.35 ? '#0088d8' : C.blue;
        else if (ch === 'b') col = i % 4 === 3 ? C.brown : j === 0 || j === 7 ? C.brown : C.tan;
        else { col = yy % 4 === 3 || (xx + ((yy >> 2) % 2) * 4) % 8 === 7 ? '#2c1800' : yy % 4 === 0 ? C.peach : C.orange; }
        px(b, xx, yy, 1, 1, col);
      }
      if (ch === 'r') { // dashed centre lines
        if ((y === 10 || y === 32) && x % 2 === 0 && at(x, y + 1) === 'r' && !(x === 16 || x === 17)) px(b, X + 1, Y + 7, 5, 1, C.gold);
        if (x === 16 && y % 2 === 0 && y > 11 && y < 52 && y !== 32 && y !== 33) px(b, X + 7, Y + 1, 1, 5, C.gold);
      }
      if (ch === 'w' && at(x - 1, y) === 'g') px(b, X, Y, 1, TS, C.tan);
      if (ch === 'w' && at(x + 1, y) === 'g') px(b, X + 7, Y, 1, TS, C.tan);
      if ('fkd'.includes(ch) && at(x, y - 1) === '#') { b.fillStyle = 'rgba(0,0,0,0.3)'; b.fillRect(X, Y, TS, 2); }
    }
    return c;
  }

  // Player: 7×9, two walking frames.
  const legs = [['..n.n..', '..k.k..'], ['.n...n.', '.k...k.']];
  const HERO = legs.map(l => ['..hhh..', '.hhhhh.', '.hpeph.', '..ppp..', '.ttttt.', 'pttbttp', '..nnn..', ...l]);
  const HC = { h: C.brown, p: C.peach, e: C.ink, t: C.sky, b: '#0088d8', n: C.navy, k: C.ink };
  const HERO_SIL = Object.fromEntries(Object.keys(HC).map(k => [k, '#000']));

  // ---------- state ----------
  let live = false, s = null, walk = null, target = null, paused = true, accum = 0, saveAt = 0, sheet = null, banner = [];
  const hero = { from: { x: 0, y: 0 }, at: -1e9, dir: { x: 0, y: 1 } };
  const audio = (k, o) => Juice.sfx(k, o);

  function start(state, persist = true) {
    s = state; walk = null; target = null; accum = 0;
    hero.from = { x: s.x, y: s.y }; hero.at = -1e9;
    if (bakedSeed !== s.seed) { baked = bake(s); bakedSeed = s.seed; }
    L.reveal(s);
    hud();
    if (!persist) return;
    live = true; $('intro').hidden = true; $('dead').hidden = true; paused = false;
    save();
  }
  function save() { if (live && s && !s.dead) localStorage.setItem(KEY, L.save(s)); }
  addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

  // ---------- messages ----------
  const BIG = ['lightning', 'forecast', 'fire_start', 'sputter', 'water_off', 'flicker', 'power_off', 'new_day', 'levelup', 'dead', 'read'];
  const SFX = { fire_start: 'hit', too_hot: 'error', doused: 'whoosh', rain_out: 'whoosh', levelup: 'win', caught: 'coin', crafted: 'win', read: 'key', water_off: 'lose', power_off: 'lose', yuck: 'error',
    bag_full: 'error', got: 'pop', took: 'pop', cooked: 'coin', filled: 'pop', filled_dirty: 'pop', no_bite: 'tap', rain: 'whoosh', sputter: 'error', flicker: 'beep' };
  function say(list) {
    for (const m of list) {
      const f = t.m[m.k] || t.why[m.k];
      if (!f) continue;
      toast(typeof f === 'function' ? f(m.p || {}) : f, BIG.includes(m.k));
      if (SFX[m.k]) audio(SFX[m.k], { volume: 0.5 });
      if (m.k === 'levelup' || m.k === 'crafted') { Juice.haptic('success'); fx.burst(view.w / 2, view.h / 2, [C.lime, C.gold, C.white], 20, 50); }
      if (m.k === 'power_off' || m.k === 'water_off') { Juice.haptic('heavy'); Juice.shake(cv, 4); }
      if (m.k === 'dead') setTimeout(die, 900);
      if (m.k === 'lightning') { flash = performance.now(); Juice.shake(cv, 5); audio('hit', { pitch: 0.4 }); Juice.haptic('heavy'); }
    }
    hud(); save();
  }
  function toast(text, big) {
    const el = document.createElement('div');
    el.className = 'toast' + (big ? ' big' : ''); el.textContent = text;
    const box2 = $('toasts'); box2.appendChild(el);
    while (box2.children.length > 3) box2.firstChild.remove();
    setTimeout(() => el.remove(), big ? 3600 : 2400);
  }

  // ---------- HUD ----------
  const pad = n => String(n).padStart(2, '0');
  function hud() {
    if (!s) return;
    $('clock').textContent = `${t.day} ${L.dayOf(s.t)} · ${pad(L.hourOf(s.t))}:${pad(Math.floor(s.t % 60))}`;
    const sw = $('sw'), sp = $('sp');
    sw.className = 'svc' + (L.waterOn(s) ? L.sputter(s) ? ' warn' : '' : ' off');
    sp.className = 'svc' + (L.powerOn(s) ? L.flicker(s) ? ' warn' : '' : ' off');
    const k = L.sky(s); $('wx').hidden = k === 'clear'; $('wx').textContent = t.sky[k] || '';
    for (const [id, v] of [['bh', s.hunger], ['bt', s.thirst], ['bl', s.health]]) {
      $(id).querySelector('i').style.width = Math.round(v) + '%';
      $(id).classList.toggle('low', v < 20);
    }
    $('hint').textContent = placing ? t.placeTip : tip();
  }
  function tip() {
    const fridge = s.objs.find(o => o.k === 'fridge'), tp = t.tips;
    if (s.objs.some(o => o.fire)) return tp.fireOn;
    if (!L.waterOn(s) && !L.count(s.inv, 'water') && !s.flags.built_barrel && L.dayOf(s.t) <= 9) return tp.nowater;
    if (L.sputter(s)) return tp.sputter;
    if (!L.powerOn(s) && L.dayOf(s.t) <= 15) return tp.nopower;
    if (!fridge.seen) return tp.fridge;
    if (!s.flags.ate) return tp.eat;
    if (!s.books.length) return tp.book;
    if (!s.flags.built_campfire) return tp.fire;
    if (L.dayOf(s.t) <= 3 && !s.flags.shop) return tp.shop;
    return '';
  }

  // ---------- panels ----------
  function open(kind, o) { sheet = { kind, o }; paused = true; render(); $('sheet').hidden = false; }
  function close() { sheet = null; $('sheet').hidden = true; paused = false; }
  $('sclose').onclick = () => { audio('tap'); close(); };
  $('bBag').onclick = () => { audio('tap'); sheet && sheet.kind === 'bag' ? close() : open('bag'); };
  $('bCraft').onclick = () => { audio('tap'); sheet && sheet.kind === 'craft' ? close() : open('craft'); };
  $('bSkills').onclick = () => { audio('tap'); sheet && sheet.kind === 'skills' ? close() : open('skills'); };

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  function btn(label, fn, ok = true, cls = 'btn') {
    const b = el('button', cls, label); b.disabled = !ok;
    b.onclick = () => { audio('tap', { volume: 0.4 }); fn(); };
    return b;
  }
  function itemRow(it, buttons) {
    const r = el('div', 'row'), n = el('div', 'name', `${name(it.id)}${it.n > 1 ? ' ×' + it.n : ''}`);
    if (it.u !== undefined) n.appendChild(el('small', it.u ? '' : 'bad', it.id === 'flashlight' ? t.battery(Math.round(it.u / L.ITEMS.flashlight.charge * 100)) : t.uses(it.u)));
    if (it.s !== undefined) n.appendChild(L.spoiled(s, it) ? el('small', 'bad', t.spoiledL) : el('small', '', t.spoils(it.s)));
    r.appendChild(n); buttons.forEach(b => r.appendChild(b));
    return r;
  }
  const needText = need => Object.entries(need).map(([id, n]) => `${n} ${id === 'veg' ? (lang === 'es' ? 'verdura' : 'veg') : id === 'game' ? (lang === 'es' ? 'presa' : 'game') : name(id)}`).join(', ');
  function render() {
    if (!sheet) return;
    const body = $('sbody'); body.innerHTML = '';
    const { kind, o } = sheet;
    if (kind === 'act') {
      $('stitle').textContent = t.k[o.k] || o.k;
      if (o.k === 'plot' && o.crop) body.appendChild(el('div', 'note', t.plotS(t.crop[o.crop], o.g || 0, L.growDays(s), o.wet)));
      if (o.k === 'barrel') body.appendChild(el('div', 'note', t.barrelS(o.w || 0)));
      const acts = el('div', 'acts');
      for (const a of L.actions(s, o)) {
        const [verb, arg] = a.id.split(':');
        const b = btn(arg ? t.plantA(arg) : t.a[verb], () => doAct(o, a.id), a.ok);
        if (!a.ok) b.appendChild(el('small', '', t.why[a.why]));
        acts.appendChild(b);
      }
      body.appendChild(acts);
    } else if (kind === 'box') {
      $('stitle').textContent = t.k[o.k];
      if (!o.items.length) body.appendChild(el('div', 'note', t.empty));
      else if (o.items.length > 1) body.appendChild(btn(t.takeAll, () => { const out = []; for (let i = o.items.length - 1; i >= 0; i--) out.push(...L.takeFrom(s, o, i)); say(out.filter(m => m.k !== 'took').slice(0, 1)); audio('pop'); render(); }));
      o.items.forEach((it, i) => body.appendChild(itemRow(it, [btn(t.take, () => { say(L.takeFrom(s, o, i)); render(); })])));
      if (o.k === 'crate') {
        body.appendChild(el('div', 'note', t.yourBag));
        s.inv.forEach((it, i) => body.appendChild(itemRow(it, [btn(t.store, () => { say(L.storeIn(s, o, i)); render(); })])));
      }
    } else if (kind === 'bag') {
      $('stitle').textContent = `${t.bagT} · ${t.slots(s.inv.length, L.SLOTS)}`;
      if (!s.inv.length) body.appendChild(el('div', 'note', t.empty));
      s.inv.forEach((it, i) => body.appendChild(itemRow(it, L.itemVerbs(s, it).map(v =>
        btn(v === 'drop' ? Pixel.ICON.close : t.verbs[v], () => { say(L.use(s, i, v)); if (v !== 'drop') audio(v === 'read' ? 'key' : 'pop'); render(); }, true, v === 'drop' ? 'btn ghost' : 'btn')))));
    } else if (kind === 'craft' || kind === 'cook') {
      const cooking = kind === 'cook', list = cooking ? L.COOK : L.RECIPES;
      $('stitle').textContent = cooking ? t.cookT : t.craftT;
      if (cooking) body.appendChild(el('div', 'note', t.fuel));
      for (const id in list) {
        const R2 = list[id], c = cooking ? L.canCook(s, id) : L.canCraft(s, id);
        const r = el('div', 'row'), n = el('div', 'name', cooking ? t.c[id] : t.r[id]);
        if (!cooking) n.appendChild(el('small', '', t.rd[id]));
        const req = [needText(R2.need), ...(R2.tools || []).map(name)].join(' + ');
        n.appendChild(el('small', c.ok ? 'ok' : '', `${t.needs}: ${req}`));
        if (!c.ok) n.appendChild(el('small', 'bad', t.why[c.why] + (c.why === 'need_carp' ? ` (${t.lv} ${R2.carp})` : c.why === 'need_skill' ? ` (${skill(R2.skill[0])} ${t.lv} ${R2.skill[1]})` : '')));
        r.appendChild(n);
        r.appendChild(btn(cooking ? t.cookB : t.make, () => { if (!cooking && L.RECIPES[id].place) { close(); startPlacing(id); } else { say(cooking ? L.cook(s, o, id) : L.craft(s, id)); render(); } }, c.ok));
        body.appendChild(r);
      }
    } else if (kind === 'skills') {
      $('stitle').textContent = t.skillsT;
      for (const k in L.SKILLS) {
        const lv = L.lvl(s, k), lo = L.LV[lv], hi = L.LV[lv + 1], xp = s.xp[k];
        const r = el('div', 'row'), n = el('div', 'name', `${skill(k)} · ${t.lv} ${lv}`), bar = el('div', 'xp'), fill = el('i');
        fill.style.width = (hi === undefined ? 100 : Math.round((xp - lo) / (hi - lo) * 100)) + '%';
        bar.appendChild(fill); n.appendChild(bar); r.appendChild(n); body.appendChild(r);
      }
      body.appendChild(el('div', 'note', `${t.books}: ${s.books.length ? s.books.map(b => t.bk[b]).join(', ') : t.none}`));
    }
    hud();
  }
  function doAct(o, id) {
    const verb = id.split(':')[0];
    if (verb === 'open') { say(L.act(s, o, id)); open('box', o); return; }
    if (verb === 'cook') { open('cook', o); return; }
    const out = L.act(s, o, id);
    say(out);
    if (verb === 'open_door' || verb === 'close') audio('key', { volume: 0.5 });
    if (verb === 'chop') { Juice.shake(cv, 3); fx.burst(view.w / 2, view.h / 2, [C.tan, C.brown, C.lime], 14, 40); }
    if (o.k === 'stump' || s.dead) close(); else render();
  }

  // ---------- input ----------
  const cam = { x: 0, y: 0 };
  // Placing a build: highlighted tiles around the player; walls keep placing while logs last.
  let placing = null;
  function startPlacing(rid) {
    if (!L.placeSpots(s, rid).length) { say([{ k: rid === 'plot' || rid === 'trap' ? 'need_grass' : 'no_room' }]); return; }
    placing = rid; walk = null; target = null; hud();
  }
  cv.addEventListener('pointerdown', e => {
    if (!s || s.dead || !$('intro').hidden) return;
    if (sheet) close();
    const r = cv.getBoundingClientRect();
    const wx = (e.clientX - r.left) / r.width * view.w + cam.x, wy = (e.clientY - r.top) / r.height * view.h + cam.y;
    const tx = Math.floor(wx / TS), ty = Math.floor(wy / TS);
    if (placing) {
      const rid = placing;
      if (L.canPlace(s, rid, tx, ty)) {
        say(L.craft(s, rid, { x: tx, y: ty })); audio('hit', { volume: 0.4 });
        fx.burst(tx * TS - cam.x + 4, ty * TS - cam.y + 4, [C.tan, C.brown, C.white], 10, 30);
        placing = rid === 'wall' && L.canCraft(s, rid).ok && L.placeSpots(s, rid).length ? rid : null;
      } else placing = null;
      hud(); return;
    }
    // Trees are drawn taller than their tile: a tap on the canopy above counts.
    let res = L.tapTarget(s, tx, ty);
    if (!res.target && !res.path) { const o = L.objAt(s, tx, ty + 1); if (o && o.k === 'tree') res = L.tapTarget(s, tx, ty + 1); }
    if (!res.path) { audio('error', { volume: 0.3 }); toast(t.unreach); return; }
    target = res.target; walk = res.path;
    marker = { x: tx, y: ty, at: performance.now() };
    audio('tap', { volume: 0.3 }); Juice.haptic('light');
    if (!walk.length) arrive();
  });
  let marker = null;
  function arrive() {
    walk = null; marker = null;
    if (!target) return;
    const o = target; target = null;
    if (o.k === 'chicken' && Math.abs(o.x - s.x) + Math.abs(o.y - s.y) !== 1 && o.k !== 'gone') { // it moved: chase
      const p = L.path(s, (a, b) => Math.abs(a - o.x) + Math.abs(b - o.y) === 1);
      if (p && p.length) { walk = p; target = o; return; }
    }
    if (o.x !== s.x) s.face = o.x > s.x ? 1 : -1;
    hero.dir = { x: Math.sign(o.x - s.x), y: Math.sign(o.y - s.y) };
    open('act', o);
  }

  // ---------- update ----------
  function step(now) {
    if (!walk || now - hero.at < STEP_MS) return;
    if (!walk.length) { arrive(); return; }
    const n = walk.shift();
    if (!L.passable(s, n.x, n.y)) { walk = null; return; }
    const door = L.objAt(s, n.x, n.y);
    if (door && door.k === 'door' && !door.open) { door.open = 1; audio('key', { volume: 0.5 }); }
    hero.from = { x: s.x, y: s.y }; hero.at = now;
    if (n.x !== s.x) s.face = n.x > s.x ? 1 : -1;
    hero.dir = { x: n.x - s.x, y: n.y - s.y };
    s.x = n.x; s.y = n.y;
    L.reveal(s);
    if (L.tile(s, s.x, s.y) === 'k') s.flags.shop = 1;
    audio('tap', { pitch: walk.length & 1 ? 0.7 : 0.8, volume: 0.06 });
  }

  // ---------- wildlife (just for looks: rabbits and squirrels hop around the woods, flee when you get close) ----------
  const critters = [];
  function critterStep(now) {
    if (!critters.length) for (let i = 0; i < 14; i++) {
      const x = (i * 37 + 5) % L.W, y = i % 2 ? 2 + (i * 5) % 6 : 56 + (i * 3) % 3;
      critters.push({ x, y, fx: x, fy: y, at: 0, next: now + i * 300, kind: i % 3 ? 'r' : 'q' });
    }
    for (const c of critters) {
      if (now < c.next) continue;
      const near = Math.abs(c.x - s.x) + Math.abs(c.y - s.y) < 4;
      const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: c.x + dx, y: c.y + dy }))
        .filter(p => L.free(s, p.x, p.y) && (p.x !== s.x || p.y !== s.y) && L.tile(s, p.x, p.y) === 'g')
        .sort((a, b) => near ? (Math.abs(b.x - s.x) + Math.abs(b.y - s.y)) - (Math.abs(a.x - s.x) + Math.abs(a.y - s.y)) : Math.random() - 0.5);
      if (opts.length) { c.fx = c.x; c.fy = c.y; c.x = opts[0].x; c.y = opts[0].y; c.at = now; }
      c.next = now + (near ? 220 : 1200 + Math.random() * 2500);
    }
  }
  function drawCritter(c, now) {
    const f = Math.min(1, (now - c.at) / 200), X = Math.round(lerp(c.fx, c.x, f) * TS - cam.x) + 2, Y = Math.round(lerp(c.fy, c.y, f) * TS - cam.y) + 3 - (f < 1 ? Math.round(Math.sin(f * Math.PI) * 2) : 0);
    const col = c.kind === 'r' ? C.silver : C.orange;
    px(g, X, Y + 2, 4, 2, col); px(g, X + 3, Y + 1, 2, 2, col); px(g, X + 4, Y + 1, 1, 1, C.ink);
    if (c.kind === 'r') px(g, X + 3, Y - 1, 1, 2, C.white); else px(g, X - 1, Y, 2, 3, C.peach);
  }

  // ---------- draw ----------
  const lerp = (a, b, f) => a + (b - a) * f;
  const dk = canvas(1, 1), dg = dk.getContext('2d');
  function hole(b, cx, cy, r) { for (let y = -r; y <= r; y++) { const h = Math.floor(Math.sqrt(r * r - y * y)); b.fillRect(cx - h, cy + y, h * 2 + 1, 1); } }
  let last = performance.now(), flash = -1e9;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (s && !paused && !s.dead) {
      step(now);
      accum += dt * MIN_PER_S;
      if (accum >= 1) { const m = Math.floor(accum); accum -= m; const ev = L.tick(s, m); if (ev.length) say(ev); else hud(); }
      if (now > saveAt) { save(); saveAt = now + 5000; }
    }
    draw(now, dt);
    requestAnimationFrame(frame);
  }
  function draw(now, dt) {
    const w = view.w, h = view.h;
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    if (!s) return;
    const f = Math.min(1, (now - hero.at) / STEP_MS);
    const hx = lerp(hero.from.x, s.x, f) * TS + 4, hy = lerp(hero.from.y, s.y, f) * TS + 4;
    cam.x = Math.round(Math.max(0, Math.min(L.W * TS - w, hx - w / 2)));
    cam.y = Math.round(Math.max(0, Math.min(L.H * TS - h, hy - h / 2)));
    g.drawImage(baked, cam.x, cam.y, w, h, 0, 0, w, h);
    const x0 = Math.floor(cam.x / TS) - 1, y0 = Math.floor(cam.y / TS) - 1, x1 = x0 + Math.ceil(w / TS) + 2, y1 = y0 + Math.ceil(h / TS) + 3;
    // Creek sparkle.
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (L.tile(s, x, y) === 'w' && ((x * 13 + y * 7 + (now / 450 | 0)) % 6 === 0))
      px(g, x * TS - cam.x + (x * 3 + y) % 5, y * TS - cam.y + (y * 5 + x) % 6, 2, 1, C.ice);
    // Objects + hero, back to front.
    const list = s.objs.filter(o => o.x >= x0 && o.x <= x1 && o.y >= y0 && o.y <= y1);
    const drawn = list.map(o => ({ y: o.y, o }));
    drawn.push({ y: hy / TS - 0.5 + 0.01, hero: true });
    critterStep(now);
    for (const c of critters) if (c.x >= x0 && c.x <= x1 && c.y >= y0 && c.y <= y1) drawn.push({ y: c.y - 0.1, critter: c });
    drawn.sort((a, b) => a.y - b.y);
    for (const d of drawn) {
      if (d.critter) { drawCritter(d.critter, now); continue; }
      if (d.hero) {
        const X = Math.round(hx - cam.x), Y = Math.round(hy - cam.y) - 1, fr = HERO[walk && walk.length || f < 1 ? (now / 120 | 0) % 2 : 0];
        const rows = s.face < 0 ? fr.map(r => [...r].reverse().join('')) : fr;
        g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(X - 3, Y + 4, 7, 2);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) Pixel.sprite(g, rows, X + dx, Y + dy, HERO_SIL);
        Pixel.sprite(g, rows, X, Y, HC);
        continue;
      }
      drawObj(d.o, d.o.x * TS - cam.x, d.o.y * TS - cam.y, now);
      if (d.o.fire) flames(d.o, d.o.x * TS - cam.x, d.o.y * TS - cam.y, now);
    }
    if (placing && (now / 250 | 0) % 2 === 0) { g.strokeStyle = C.gold; g.lineWidth = 1; for (const p of L.placeSpots(s, placing)) g.strokeRect(p.x * TS - cam.x + 0.5, p.y * TS - cam.y + 0.5, 7, 7); }
    if (marker && (now / 200 | 0) % 2 === 0) { const X = marker.x * TS - cam.x, Y = marker.y * TS - cam.y; g.strokeStyle = C.white; g.lineWidth = 1; g.strokeRect(X + 0.5, Y + 0.5, 7, 7); }
    // Weather: drifting cloud shadows, rain (slanted and heavier in a storm), lightning flashes.
    const k = L.sky(s);
    if (k !== 'clear') {
      g.fillStyle = k === 'storm' ? 'rgba(0,10,30,.42)' : k === 'rain' ? 'rgba(0,30,70,.26)' : 'rgba(0,0,30,.12)'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,20,.14)';
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 97 + now * 0.004 * (1 + i % 2)) % (w + 120)) - 60, cy = (i * 61) % h, r2 = 26 + i * 6;
        hole(g, Math.round(cx), Math.round(cy), r2);
      }
    }
    if (k === 'rain' || k === 'storm') {
      const n = k === 'storm' ? 110 : 50, slant = k === 'storm' ? 0.09 : 0.03;
      g.fillStyle = 'rgba(164,228,252,.7)';
      for (let i = 0; i < n; i++) {
        const ry = (i * 53 + now * 0.25) % (h + 10) - 5, rx = ((i * 37 + i * i + now * slant) % (w + 20)) - 10;
        g.fillRect(rx | 0, ry | 0, 1, 3); if (k === 'storm') g.fillRect((rx | 0) - 1, (ry | 0) + 3, 1, 1);
      }
      if (k === 'storm' && Math.random() < 0.004) flash = now;
    }
    if (now - flash < 160) { g.fillStyle = `rgba(252,252,252,${0.55 * (1 - (now - flash) / 160)})`; g.fillRect(0, 0, w, h); }
    // Night: a dark layer with holes for the player's glow, lit houses (while power lasts) and fires.
    const dark = L.darkness(s.t);
    if (dark > 0) {
      if (dk.width !== w || dk.height !== h) { dk.width = w; dk.height = h; }
      dg.globalCompositeOperation = 'source-over'; dg.clearRect(0, 0, w, h);
      dg.fillStyle = `rgba(4,4,28,${0.86 * dark})`; dg.fillRect(0, 0, w, h);
      dg.globalCompositeOperation = 'destination-out';
      const lit = L.powerOn(s) && !(L.flicker(s) && Math.sin(now / 90) + Math.sin(now / 37) > 1.2);
      if (lit) { dg.fillStyle = 'rgba(0,0,0,.85)'; for (const r of L.world(s).rooms) dg.fillRect(r.x * TS - cam.x + TS, r.y * TS - cam.y + TS, (r.w - 2) * TS, (r.h - 2) * TS); }
      const glow = (x, y, r) => { dg.fillStyle = 'rgba(0,0,0,.45)'; hole(dg, x, y, r); dg.fillStyle = 'rgba(0,0,0,.6)'; hole(dg, x, y, Math.round(r * 0.6)); };
      glow(Math.round(hx - cam.x), Math.round(hy - cam.y), s.light ? 18 : 14);
      if (s.light) { // flashlight beam in the walking direction
        dg.fillStyle = 'rgba(0,0,0,.8)';
        for (let i = 1; i <= 5; i++) hole(dg, Math.round(hx - cam.x + hero.dir.x * i * 7), Math.round(hy - cam.y + hero.dir.y * i * 7), 4 + i * 2);
      }
      for (const o of list) if (o.fire) glow(o.x * TS - cam.x + 4, o.y * TS - cam.y + 2, 18 + ((now / 120 | 0) % 2));
      for (const o of list) if (o.k === 'campfire') glow(o.x * TS - cam.x + 4, o.y * TS - cam.y + 4, 15 + ((now / 150 | 0) % 2));
      g.drawImage(dk, 0, 0);
    }
    // Fog of war: unexplored tiles are black, with a dithered fringe next to explored ground.
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (L.seen(s, x, y)) continue;
      const X = x * TS - cam.x, Y = y * TS - cam.y;
      if (L.seen(s, x - 1, y) || L.seen(s, x + 1, y) || L.seen(s, x, y - 1) || L.seen(s, x, y + 1)) {
        g.fillStyle = '#000';
        for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) if (Pixel.dither(X + i + cam.x, Y + j + cam.y) > -0.25) g.fillRect(X + i, Y + j, 1, 1);
      } else px(g, X, Y, TS, TS, '#000');
    }
    fx.step(dt); fx.draw(g);
  }
  // Burning things: flickering tongues of flame (taller on trees), embers and smoke.
  function flames(o, X, Y, now) {
    const tall = o.k === 'tree' ? 8 : 3, f = (now / 110 + o.id) | 0;
    for (let i = 0; i < 4; i++) {
      const h = 2 + ((f + i * 3) % 4) + (i % 2 ? tall >> 1 : tall >> 2), x = X + 1 + i * 2;
      px(g, x, Y + 7 - h - (o.k === 'tree' ? 4 : 0), 2, h, C.red); px(g, x, Y + 8 - h - (o.k === 'tree' ? 4 : 0), 1, Math.max(1, h - 2), C.gold);
    }
    if (Math.random() < 0.15) fx.burst(X + 4, Y - (o.k === 'tree' ? 6 : 0), [C.gray, C.silver, C.gold], 1, 12, -25);
  }
  function drawObj(o, X, Y, now) {
    switch (o.k) {
      case 'tree': g.drawImage(trees[(o.x * 7 + o.y * 3) % 3 === 0 ? 1 : 0], X - 2, Y - 6); return;
      case 'bush': g.drawImage(bushArt[s.t >= (o.ready || 0) ? 1 : 0], X, Y); return;
      case 'campfire': {
        for (const [dx, dy] of [[1, 5], [3, 6], [5, 5], [0, 3], [6, 3]]) px(g, X + dx, Y + dy, 2, 2, C.gray);
        px(g, X + 2, Y + 5, 4, 1, C.brown);
        const fl = (now / 140 | 0) % 2;
        px(g, X + 2, Y + 2 + fl, 4, 3 - fl, C.red); px(g, X + 3, Y + 1 - fl + 1, 2, 3, C.gold); px(g, X + 3 + fl, Y + fl, 1, 2, C.cream);
        if (Math.random() < 0.05) fx.burst(X + 4, Y + 1, [C.gold, C.red], 1, 10, -30);
        return;
      }
      case 'plot': {
        g.drawImage(art.plotBase, X, Y);
        if (o.wet) { g.fillStyle = 'rgba(0,0,40,.35)'; g.fillRect(X + 1, Y + 1, 6, 6); }
        if (o.crop) {
          const n = L.growDays(s), st = Math.min(n, o.g || 0), col = { carrot: C.orange, potato: C.tan, tomato: C.red }[o.crop];
          for (const [dx, dy] of [[2, 2], [5, 2], [2, 5], [5, 5]]) {
            if (st === 0) px(g, X + dx, Y + dy - 1, 1, 1, C.lime);
            else { px(g, X + dx, Y + dy - 2, 1, 2, C.green); px(g, X + dx - 1, Y + dy - 2, 1, 1, C.lime); if (st >= n) px(g, X + dx, Y + dy, 2, 1, col); }
          }
        }
        return;
      }
      case 'door': {
        const side = L.tile(s, o.x - 1, o.y) === 'g' || L.tile(s, o.x + 1, o.y) === 'g' ? 0 : 1; // 1 = in a horizontal wall
        const vert = o.built ? !(L.objAt(s, o.x - 1, o.y) || {}).k?.startsWith('wall') && !(L.objAt(s, o.x + 1, o.y) || {}).k?.startsWith('wall') : !side;
        if (o.open) { if (vert) px(g, X, Y, 8, 2, C.brown); else px(g, X, Y, 2, 8, C.brown); return; }
        box(g, X, Y, 8, 8, R.brown, '#2c1800');
        for (let i = 2; i < 7; i += 2) vert ? px(g, X + 1, Y + i, 6, 1, C.brown) : px(g, X + i, Y + 1, 1, 6, C.brown);
        px(g, X + (vert ? 6 : 5), Y + (vert ? 5 : 4), 1, 1, C.gold);
        return;
      }
      case 'chicken': {
        const peck = (now / 400 + o.id) % 3 < 0.4, X2 = X + 1, Y2 = Y + 1;
        px(g, X2 + 1, Y2 + 6, 4, 1, 'rgba(0,0,0,.3)'); px(g, X2, Y2 + 2, 5, 4, C.white); px(g, X2, Y2 + 2, 1, 2, C.silver);
        px(g, X2 + 4, Y2 + (peck ? 2 : 0), 2, 3, C.white); px(g, X2 + 5, Y2 + (peck ? 1 : -1), 1, 1, C.red); px(g, X2 + 6, Y2 + (peck ? 3 : 1), 1, 1, C.gold);
        px(g, X2 + 5, Y2 + (peck ? 2 : 0), 1, 1, C.ink); px(g, X2 + 1, Y2 + 6, 1, 1, C.gold); px(g, X2 + 3, Y2 + 6, 1, 1, C.gold);
        return;
      }
      case 'coop': {
        box(g, X, Y + 2, 8, 6, R.red); px(g, X - 1, Y + 1, 10, 2, C.brown); px(g, X, Y, 8, 1, C.tan); px(g, X + 3, Y + 4, 2, 4, C.ink);
        if (o.hens) px(g, X + 3, Y + 5, 2, 2, C.white);
        if (o.eggs) px(g, X + 6, Y + 6, 1, 1, C.cream);
        return;
      }
      case 'trap': {
        px(g, X + 1, Y + 6, 6, 1, C.brown); px(g, X + 1, Y + 3, 1, 4, C.tan); px(g, X + 6, Y + 3, 1, 4, C.tan); px(g, X + 1, Y + 3, 6, 1, C.cream);
        if (o.bait) px(g, X + 3, Y + 5, 2, 1, C.purple);
        if (o.catch) { const c2 = o.catch === 'rabbit' ? C.silver : C.orange; px(g, X + 2, Y + 4, 4, 2, c2); px(g, X + 5, Y + 2, 1, 2, c2); if ((now / 300 | 0) % 2) px(g, X + 2, Y + 3, 1, 1, c2); }
        return;
      }
      case 'barrel': {
        box(g, X + 1, Y, 6, 8, R.blue); px(g, X + 1, Y + 2, 6, 1, C.ink); px(g, X + 1, Y + 5, 6, 1, C.ink);
        if (o.w) px(g, X + 2, Y + 1, 4, 1, C.ice);
        return;
      }
      case 'stump': g.drawImage(o.burnt ? art.burnt : art.stump, X, Y); return;
      default: if (art[o.k]) g.drawImage(art[o.k], X, Y);
    }
  }

  // ---------- intro / death ----------
  function die() {
    localStorage.removeItem(KEY);
    $('deadP').textContent = t.survived(L.dayOf(s.t) - 1);
    $('dead').hidden = false; close(); paused = true;
    audio('lose');
  }
  const saved = L.load(localStorage.getItem(KEY));
  if (saved) $('bCont').hidden = false;
  const fresh = () => { audio('whoosh'); start(L.newGame((Date.now() % 1e9) | 0)); };
  $('bCont').onclick = () => { audio('tap'); start(saved); };
  $('bNew').onclick = fresh;
  $('bAgain').onclick = fresh;
  const syncMute = () => { $('mute').textContent = Juice.muted ? Pixel.ICON.soundOff : Pixel.ICON.soundOn; };
  syncMute();
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); syncMute(); Juice.sfx('tap'); };

  // Hooks for the bot / poster scripts.
  window.__qt = {
    get s() { return s; }, set(state) { start(state); }, L, view, cam, tap(x, y) {
      const r = cv.getBoundingClientRect();
      return [r.left + ((x * TS + 4 - cam.x) / view.w) * r.width, r.top + ((y * TS + 4 - cam.y) / view.h) * r.height];
    }, get sheet() { return sheet && sheet.kind; }, get walking() { return !!walk; },
  };
  // Show the town behind the intro.
  start(saved || L.newGame(12345), false);
  requestAnimationFrame(frame);
})();
