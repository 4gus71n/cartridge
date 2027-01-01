/* Closing Time: rules, rooms, puzzles and all text (EN + ES). Pure: no DOM. Tested by tests/logic.test.js.
 * Scene coordinates are art pixels on a 128×112 screen; r = hotspot rect [x, y, w, h], at = walk-to spot (feet). */
(function (root) {
  'use strict';
  const W = 128, H = 112;
  const CODE = '2741';
  const say = (who, en, es) => ({ who, en, es });
  const me = (en, es) => say('me', en, es);
  const rosa = (en, es) => say('rosa', en, es);
  const bern = (en, es) => say('bernie', en, es);

  const VERBS = {
    look: { en: 'Look at', es: 'Mirar' }, take: { en: 'Pick up', es: 'Agarrar' },
    use: { en: 'Use', es: 'Usar' }, talk: { en: 'Talk to', es: 'Hablar con' }, give: { en: 'Give', es: 'Dar' },
  };

  const ITEMS = {
    quarter: { en: 'quarter', es: 'moneda', look: me('A shiny quarter. My entire fortune.', 'Una moneda brillante. Toda mi fortuna.') },
    bracelet: { en: 'magnet bracelet', es: 'pulsera imantada', look: me('"Magnetic Aura Bracelet." It sticks to everything metal. Including my belt.', '"Pulsera Aura Magnética." Se pega a todo lo metálico. Incluido mi cinturón.') },
    token: { en: 'arcade token', es: 'ficha', look: me('A Pixel Palace token. Smells like 1994.', 'Una ficha de Pixel Palace. Huele a 1994.') },
    yoyo: { en: 'yo-yo', es: 'yoyó', look: me('A yo-yo with a long string. Great prize. Truly.', 'Un yoyó con un hilo largo. Gran premio. De verdad.') },
    magyoyo: { en: 'magnet yo-yo', es: 'yoyó imantado', look: me('A yo-yo with a magnet on it. Fishing technology.', 'Un yoyó con un imán. Tecnología de pesca.') },
    earring: { en: 'gold earring', es: 'arete de oro', look: me('A gold hoop earring with a little pink stone.', 'Un arete de oro con una piedrita rosa.') },
    key: { en: 'breaker key', es: 'llave del tablero', look: me('A small key tagged "ARCADE BREAKER".', 'Una llavecita con una etiqueta: "TABLERO ARCADE".') },
    pretzel: { en: 'old pretzel', es: 'pretzel viejo', look: me('Day-old pretzel. Hard enough to hammer nails. Still smells great.', 'Pretzel de ayer. Duro como para clavar clavos. Igual huele rico.') },
    keycard: { en: 'keycard', es: 'tarjeta', look: me('"B. OKAFOR - NIGHT SECURITY". My ticket out.', '"B. OKAFOR - SEGURIDAD NOCTURNA". Mi pasaje a la libertad.') },
  };

  const has = (s, id) => s.inv.includes(id);
  const gain = (s, id) => { if (!has(s, id)) s.inv.push(id); };
  const lose = (s, id) => { s.inv = s.inv.filter(i => i !== id); };

  // ---- rooms ----
  const ROOMS = {
    relax: {
      name: { en: 'Relaxorama', es: 'Relaxorama' },
      hotspots: [
        { id: 'chair', name: { en: 'massage chair', es: 'sillón masajeador' }, r: [18, 40, 38, 44], at: [62, 98] },
        { id: 'rack', name: { en: 'bracelet display', es: 'exhibidor de pulseras' }, r: [74, 40, 20, 40], at: [84, 100] },
        { id: 'poster', name: { en: 'poster', es: 'póster' }, r: [60, 14, 22, 22], at: [70, 94] },
        { id: 'toAtrium', name: { en: 'mall hall', es: 'pasillo del mall' }, r: [108, 24, 20, 84], at: [124, 98], exit: 'atrium', spawn: [10, 98] },
      ],
    },
    atrium: {
      name: { en: 'Atrium', es: 'Atrio' },
      hotspots: [
        { id: 'toRelax', name: { en: 'Relaxorama', es: 'Relaxorama' }, r: [0, 74, 8, 36], at: [3, 98], exit: 'relax', spawn: [112, 98] },
        { id: 'toFood', name: { en: 'food court', es: 'patio de comidas' }, r: [120, 74, 8, 36], at: [125, 98], exit: 'food', spawn: [10, 98] },
        { id: 'office', name: { en: 'security door', es: 'puerta de seguridad' }, r: [4, 26, 20, 48], at: [14, 84] },
        { id: 'keypad', name: { en: 'keypad', es: 'teclado' }, r: [24, 44, 7, 10], at: [26, 84] },
        { id: 'mannequin', name: { en: 'mannequin', es: 'maniquí' }, r: [32, 44, 12, 38], at: [46, 88] },
        { id: 'doors', name: { en: 'main doors', es: 'puertas principales' }, r: [48, 24, 34, 50], at: [64, 84] },
        { id: 'toArcade', name: { en: 'Pixel Palace', es: 'Pixel Palace' }, r: [88, 22, 30, 52], at: [102, 82], exit: 'arcade', spawn: [12, 98] },
        { id: 'fountain', name: { en: 'wishing fountain', es: 'fuente de los deseos' }, r: [42, 84, 44, 20], at: [92, 102] },
      ],
    },
    food: {
      name: { en: 'Food court', es: 'Patio de comidas' },
      hotspots: [
        { id: 'toAtrium', name: { en: 'atrium', es: 'atrio' }, r: [0, 74, 8, 36], at: [3, 98], exit: 'atrium', spawn: [116, 98] },
        { id: 'stand', name: { en: 'pretzel stand', es: 'puesto de pretzels' }, r: [6, 20, 38, 54], at: [26, 88] },
        { id: 'soda', name: { en: 'soda machine', es: 'máquina de gaseosas' }, r: [46, 30, 14, 44], at: [53, 88] },
        { id: 'plug', name: { en: 'wall socket', es: 'enchufe' }, r: [78, 48, 8, 9], at: [76, 96] },
        { id: 'radio', name: { en: 'boombox', es: 'radio' }, r: [76, 60, 16, 10], at: [76, 96] },
        { id: 'cart', name: { en: 'janitor cart', es: 'carrito de limpieza' }, r: [76, 70, 18, 22], at: [76, 98] },
        { id: 'rosa', name: { en: 'janitor', es: 'conserje' }, r: [56, 60, 14, 32], at: [50, 96] },
        { id: 'reader', name: { en: 'card reader', es: 'lector de tarjetas' }, r: [94, 42, 6, 10], at: [106, 86] },
        { id: 'dock', name: { en: 'loading dock door', es: 'puerta del depósito' }, r: [100, 22, 24, 52], at: [112, 86] },
      ],
    },
    arcade: {
      name: { en: 'Pixel Palace', es: 'Pixel Palace' },
      hotspots: [
        { id: 'toAtrium', name: { en: 'atrium', es: 'atrio' }, r: [0, 74, 8, 36], at: [3, 98], exit: 'atrium', spawn: [102, 90] },
        { id: 'goose', name: { en: 'Galaxy Goose cabinet', es: 'máquina Galaxy Goose' }, r: [12, 26, 22, 54], at: [24, 94] },
        { id: 'claw', name: { en: 'claw machine', es: 'máquina de la garra' }, r: [42, 22, 28, 60], at: [56, 98] },
        { id: 'change', name: { en: 'change machine', es: 'máquina de cambio' }, r: [78, 34, 14, 42], at: [84, 94] },
        { id: 'breaker', name: { en: 'breaker panel', es: 'tablero eléctrico' }, r: [100, 28, 16, 24], at: [108, 92] },
      ],
    },
    office: {
      name: { en: 'Security office', es: 'Oficina de seguridad' },
      hotspots: [
        { id: 'toAtrium', name: { en: 'atrium', es: 'atrio' }, r: [120, 60, 8, 50], at: [125, 98], exit: 'atrium', spawn: [16, 88] },
        { id: 'monitors', name: { en: 'monitors', es: 'monitores' }, r: [36, 8, 76, 30], at: [96, 96] },
        { id: 'bernie', name: { en: 'guard', es: 'guardia' }, r: [50, 44, 26, 44], at: [40, 98] },
        { id: 'mug', name: { en: 'mug', es: 'taza' }, r: [92, 50, 8, 8], at: [96, 96] },
        { id: 'lockers', name: { en: 'lockers', es: 'casilleros' }, r: [4, 26, 24, 56], at: [20, 96] },
      ],
    },
  };
  const hotspot = (room, id) => ROOMS[room].hotspots.find(h => h.id === id);

  // ---- rules: (s, verb, item) → result or undefined (= generic reply) ----
  const R = {
    chair(s, v, item) {
      if (v === 'look') return s.flags.quarter
        ? me('The Zen-O-Matic 3000. It relaxed me so hard I slept through closing time.', 'El Zen-O-Matic 3000. Me relajó tanto que me dormí y cerraron el mall.')
        : me('The Zen-O-Matic 3000. Something shiny is stuck between the cushions.', 'El Zen-O-Matic 3000. Hay algo brillante entre los almohadones.');
      if (v === 'take' && !s.flags.quarter) { s.flags.quarter = 1; gain(s, 'quarter'); return { say: [me('I dig between the cushions... a quarter! And a fossilized fry. I keep the quarter.', 'Meto la mano entre los almohadones... ¡una moneda! Y una papa frita fosilizada. Me quedo la moneda.')], sfx: 'coin' }; }
      if (v === 'take') return me('Nothing else in there. Except the fry.', 'No queda nada. Salvo la papa frita.');
      if (v === 'use' && !item) return me('No. Never again. That chair is a trap.', 'No. Nunca más. Ese sillón es una trampa.');
    },
    rack(s, v) {
      if (v === 'look') return me('"Magnetic Aura Bracelets. Realign your energy! FREE SAMPLE, TAKE ONE."', '"Pulseras Aura Magnética. ¡Realineá tu energía! MUESTRA GRATIS, TOMÁ UNA."');
      if (v === 'take' && !s.flags.bracelet) { s.flags.bracelet = 1; gain(s, 'bracelet'); return { say: [me('Free sample? Don\'t mind if I do. My aura feels... sticky.', '¿Muestra gratis? No me lo tienen que decir dos veces. Mi aura se siente... pegajosa.')], sfx: 'pop' }; }
      if (v === 'take') return me('"TAKE ONE." I\'m a rule follower.', '"TOMÁ UNA." Yo respeto las reglas.');
    },
    poster(s, v) {
      if (v === 'look') return me('"RELAX OR ELSE." Very soothing.', '"RELAJATE O ATENETE A LAS CONSECUENCIAS." Muy tranquilizador.');
      if (v === 'take') return me('It\'s glued on. Relaxingly.', 'Está pegado. Relajadamente.');
    },
    office(s, v) {
      if (v === 'look') return me('"SECURITY - STAFF ONLY". There\'s a keypad next to it.', '"SEGURIDAD - SOLO PERSONAL". Tiene un teclado al lado.');
      if (v === 'use' && !s.flags.officeOpen) return me('Locked. The keypad wants a 4-digit code.', 'Cerrada. El teclado pide un código de 4 dígitos.');
    },
    keypad(s, v, item) {
      if (v === 'look') return me('A 4-digit keypad. The 2, 4, 7 and 1 keys are worn out.', 'Un teclado de 4 dígitos. Las teclas 2, 4, 7 y 1 están gastadas.');
      if (v === 'use' && !item) return s.flags.officeOpen ? me('It\'s already open.', 'Ya está abierta.') : { keypad: true, say: [] };
    },
    mannequin(s, v, item) {
      if (v === 'look') return me('A mannequin in a tuxedo. Better dressed than me, and it has no face.', 'Un maniquí de smoking. Se viste mejor que yo, y no tiene cara.');
      if (v === 'talk') return s.flags.mannequin++ % 2
        ? me('...It\'s giving me the silent treatment. Again.', '...Me está ignorando. Otra vez.')
        : me('"Hey. Come here often?" ... Nothing. Tough crowd.', '"Hola. ¿Venís seguido?" ... Nada. Público difícil.');
      if (v === 'take') return me('It\'s bolted down. Smart mall.', 'Está atornillado. Mall inteligente.');
      if (item) return me('It doesn\'t have hands. Or interest.', 'No tiene manos. Ni interés.');
    },
    doors(s, v) {
      if (v === 'look') return me('The main doors. Chained from the outside, padlock the size of my head.', 'Las puertas principales. Encadenadas desde afuera, con un candado del tamaño de mi cabeza.');
      if (v === 'use') return { say: [me('I push. The chain rattles. Somewhere, a pigeon laughs at me.', 'Empujo. La cadena tintinea. En algún lado, una paloma se ríe de mí.')], sfx: 'error', shake: true };
    },
    fountain(s, v, item) {
      const lost = s.flags.askedArcade && !s.flags.earring;
      if (v === 'look') return lost
        ? me('Coins and wishes... and there! A gold earring at the bottom. Too deep to reach.', 'Monedas y deseos... ¡y ahí! Un arete de oro en el fondo. Demasiado hondo.')
        : me('The wishing fountain. Lots of pennies. Lots of sad wishes.', 'La fuente de los deseos. Muchas monedas. Muchos deseos tristes.');
      if (v === 'take') return me('It\'s deeper than it looks. I\'m not losing a sneaker in there.', 'Es más honda de lo que parece. No voy a perder una zapatilla ahí.');
      if (item === 'quarter') return me('Throw away my only money on a wish? I wish I were home. There, free wish.', '¿Tirar mi única plata en un deseo? Deseo estar en casa. Listo, deseo gratis.');
      if (item === 'bracelet') return me('If I drop it in, I\'ll need a second bracelet to fish out the first one.', 'Si la tiro, voy a necesitar otra pulsera para pescar la primera.');
      if (item === 'yoyo') return me('The yo-yo bobs around down there. Plastic doesn\'t stick to anything.', 'El yoyó flota por ahí abajo. El plástico no se pega a nada.');
      if (item === 'magyoyo') {
        if (s.flags.earring) return me('I fish out... a penny. I put it back. Wishes are wishes.', 'Pesco... una moneda de un centavo. La devuelvo. Los deseos se respetan.');
        s.flags.earring = 1; gain(s, 'earring');
        return { say: [me('I lower the magnet yo-yo... click! Got it. A gold earring. Fishing is easy.', 'Bajo el yoyó imantado... ¡clic! Lo tengo. Un arete de oro. Pescar es fácil.')], sfx: 'win' };
      }
    },
    stand(s, v) {
      if (v === 'look') return s.flags.pretzel
        ? me('"PRINCE OF PRETZELS". Closed, and now also pretzel-free.', '"EL PRÍNCIPE DEL PRETZEL". Cerrado, y ahora también sin pretzels.')
        : me('"PRINCE OF PRETZELS". Closed. There\'s a day-old pretzel in the discard tray.', '"EL PRÍNCIPE DEL PRETZEL". Cerrado. Hay un pretzel de ayer en la bandeja de descarte.');
      if (v === 'take' && !s.flags.pretzel) { s.flags.pretzel = 1; gain(s, 'pretzel'); return { say: [me('A pretzel from the discard tray. It\'s not stealing if it\'s trash. Probably.', 'Un pretzel de descarte. No es robar si es basura. Creo.')], sfx: 'pop' }; }
      if (v === 'take') return me('The tray is empty now.', 'La bandeja ya está vacía.');
    },
    soda(s, v, item) {
      if (v === 'look') return me('Sodas, $2.50. Robbery, in can form.', 'Gaseosas, $2.50. Un robo, en lata.');
      if (item === 'quarter') return me('One quarter. The machine makes a sad noise. So do I.', 'Una moneda. La máquina hace un ruido triste. Yo también.');
      if (v === 'use') return me('I shake it a little. Nothing falls. I feel watched.', 'La sacudo un poco. No cae nada. Me siento observado.');
    },
    plug(s, v) {
      if (v === 'look') return s.flags.unplugged ? me('An empty wall socket.', 'Un enchufe vacío.') : me('The boombox is plugged in here.', 'La radio está enchufada acá.');
      if (v === 'use' || v === 'take') return R.radio(s, 'use');
    },
    radio(s, v) {
      if (v === 'look') return s.flags.unplugged
        ? me('A boombox. Unplugged. Peace and quiet.', 'Una radio. Desenchufada. Paz y silencio.')
        : me('A boombox on the cart, wired to her headphones. Plugged into the wall. Blasting.', 'Una radio en el carrito, conectada a sus auriculares. Enchufada a la pared. A todo volumen.');
      if ((v === 'use' || v === 'take') && !s.flags.unplugged) {
        s.flags.unplugged = 1;
        return { say: [me('I pull the plug.', 'Tiro del enchufe.'), rosa('Hey! My music! ...Wait, who are YOU? The mall closed two hours ago!', '¡Eh! ¡Mi música! ...Esperá, ¿y VOS quién sos? ¡El mall cerró hace dos horas!')], sfx: 'hit', shake: true };
      }
      if (v === 'use' || v === 'take') return rosa('Touch my radio again and I mop you.', 'Tocá mi radio otra vez y te paso el trapo.');
    },
    cart(s, v) {
      if (v === 'look') return s.flags.key
        ? me('Mop, bucket, spray bottles. Rosa\'s kingdom.', 'Trapo, balde, rociadores. El reino de Rosa.')
        : me('Mop, bucket, and a big ring of keys hanging from a hook.', 'Trapo, balde, y un llavero enorme colgando de un gancho.');
      if (v === 'take') return s.flags.unplugged
        ? rosa('Hands off my cart, kid.', 'Las manos lejos de mi carrito, nene.')
        : me('She\'d notice. Stealing from the janitor is a new low, even for me.', 'Se daría cuenta. Robarle a la conserje es caer muy bajo, incluso para mí.');
    },
    rosa(s, v, item) {
      if (v === 'look') return s.flags.unplugged
        ? me('The night janitor. Her name tag says ROSA. She does not look thrilled.', 'La conserje nocturna. Su gafete dice ROSA. No parece contenta.')
        : me('The night janitor, mopping and dancing with huge headphones on.', 'La conserje nocturna, trapeando y bailando con auriculares gigantes.');
      if (!s.flags.unplugged && (v === 'talk' || v === 'give' || item))
        return me('HELLO? ...She can\'t hear me. Those headphones are wired to that boombox.', '¿HOLA? ...No me escucha. Esos auriculares están conectados a esa radio.');
      if (v === 'talk') return { dialog: 'rosa', say: [rosa('What?', '¿Qué?')] };
      if (item === 'earring') return giveEarring(s);
      if (item === 'pretzel') return rosa('I\'ve seen where that pretzel has been. No.', 'Yo vi dónde estuvo ese pretzel. No.');
      if (item) return rosa('Why would I want that?', '¿Y para qué quiero eso?');
      if (v === 'take') return me('I am not picking up the janitor.', 'No voy a levantar a la conserje.');
    },
    reader(s, v, item) {
      if (v === 'look') return me('A card reader with a red light. It wants a keycard.', 'Un lector con una luz roja. Pide una tarjeta.');
      if (item === 'keycard') return escape(s);
      if (v === 'use') return me('I wave my hand at it. It stays red. So do I.', 'Le paso la mano. Sigue en rojo. Yo también me pongo rojo.');
    },
    dock(s, v, item) {
      if (v === 'look') return me('"LOADING DOCK - STAFF ONLY". Freedom is on the other side.', '"DEPÓSITO - SOLO PERSONAL". La libertad está del otro lado.');
      if (item === 'keycard') return escape(s);
      if (v === 'use') return me('Locked. The card reader next to it blinks red.', 'Cerrada. El lector de al lado parpadea en rojo.');
    },
    goose(s, v) {
      if (v === 'look') return s.flags.power
        ? { say: [me('GALAXY GOOSE - HIGH SCORES:', 'GALAXY GOOSE - RÉCORDS:'), say('screen', '1. BRN ... 2741   2. ROS ... 1990   3. AAA ... 0100', '1. BRN ... 2741   2. ROS ... 1990   3. AAA ... 0100')], codeSeen: true }
        : me('Galaxy Goose. Dark. The arcade power is off for the night.', 'Galaxy Goose. Apagada. La luz del arcade está cortada de noche.');
      if (v === 'use') {
        if (!s.flags.power) return me('No power. Just my reflection, looking trapped.', 'Sin luz. Solo mi reflejo, con cara de atrapado.');
        s.flags.codeSeen = 1;
        return { say: [me('I play a round. A goose eats me in four seconds. BRN scored 2741? Respect.', 'Juego una partida. Un ganso me come en cuatro segundos. ¿BRN hizo 2741? Respeto.')], sfx: 'lose' };
      }
    },
    claw(s, v, item) {
      if (v === 'look') return s.flags.yoyo
        ? me('The Claw of Fate. Still glowing. It took my token and I\'d do it again.', 'La Garra del Destino. Sigue encendida. Se llevó mi ficha y lo volvería a hacer.')
        : me('The Claw of Fate. Still glowing: these things never sleep. A yo-yo sits right by the chute.', 'La Garra del Destino. Sigue encendida: estas máquinas nunca duermen. Hay un yoyó justo al lado de la salida.');
      if (item === 'token') {
        lose(s, 'token'); s.flags.yoyo = 1; gain(s, 'yoyo');
        return { say: [me('The claw grabs... slips... the yo-yo bounces... into the chute! I WIN!', 'La garra agarra... resbala... el yoyó rebota... ¡y cae en la salida! ¡GANÉ!')], sfx: 'win' };
      }
      if (item === 'quarter') return me('It only takes tokens. Like a snob.', 'Solo acepta fichas. Qué snob.');
      if (v === 'use') return me('"INSERT TOKEN". The claw stares at me.', '"INSERTE FICHA". La garra me mira fijo.');
    },
    change(s, v, item) {
      if (v === 'look') return me('A change machine: "COINS → TOKENS". It hums. It has its own outlet.', 'Una máquina de cambio: "MONEDAS → FICHAS". Zumba. Tiene su propio enchufe.');
      if (item === 'quarter') { lose(s, 'quarter'); gain(s, 'token'); return { say: [me('Clunk. One quarter in, one token out. Fair trade.', 'Clonc. Entra una moneda, sale una ficha. Trato justo.')], sfx: 'coin' }; }
      if (v === 'use') return me('It wants coins.', 'Pide monedas.');
    },
    breaker(s, v, item) {
      if (v === 'look') return s.flags.power ? me('The breaker panel. Arcade power: ON.', 'El tablero eléctrico. Luz del arcade: ENCENDIDA.') : me('A locked breaker panel. "ARCADE MAIN". The lock is tiny.', 'Un tablero eléctrico con llave. "ARCADE PRINCIPAL". La cerradura es chiquita.');
      if (item === 'key' && !s.flags.power) { s.flags.power = 1; return { say: [me('Click, clunk, BZZZT. The arcade wakes up!', 'Clic, clonc, BZZZT. ¡El arcade se despierta!')], sfx: 'modem', power: true }; }
      if (v === 'use' && !s.flags.power) return me('Locked. I need a key.', 'Con llave. Necesito la llave.');
      if (v === 'use') return me('I leave it on. Pretty lights.', 'Lo dejo encendido. Lucecitas lindas.');
    },
    monitors(s, v) {
      if (v === 'look') return me('Camera 3 shows a person looking at monitors. Oh. It\'s me. Hi, me.', 'La cámara 3 muestra a alguien mirando monitores. Ah. Soy yo. Hola, yo.');
    },
    bernie(s, v, item) {
      if (v === 'look') return s.flags.keycard
        ? me('Bernie, hugging a pretzel in his sleep. He looks happier than I\'ve ever been.', 'Bernie, abrazado a un pretzel mientras duerme. Se lo ve más feliz que yo en toda mi vida.')
        : me('The night guard, snoring like a leaf blower. A keycard is clutched in his hand.', 'El guardia nocturno, roncando como una sopladora de hojas. Tiene una tarjeta agarrada en la mano.');
      if (v === 'talk') return s.flags.keycard
        ? bern('Zzz... best... night... ever...', 'Zzz... la mejor... noche... de mi vida...')
        : bern('Zzz... mmm... pretzels... extra salt... zzz...', 'Zzz... mmm... pretzels... con mucha sal... zzz...');
      if (item === 'pretzel') {
        lose(s, 'pretzel'); s.flags.keycard = 1; gain(s, 'keycard');
        return { say: [me('I wave the pretzel under his nose...', 'Le paso el pretzel por la nariz...'), bern('Mmm... pretzel...', 'Mmm... pretzel...'), me('He grabs it with both hands and lets go of the keycard. Got it!', 'Lo agarra con las dos manos y suelta la tarjeta. ¡La tengo!')], sfx: 'win' };
      }
      if ((v === 'take' || v === 'use') && !s.flags.keycard)
        return { say: [me('I tug the card. He grips it tighter.', 'Tiro de la tarjeta. La aprieta más fuerte.'), bern('Five more minutes, mom...', 'Cinco minutitos más, mamá...')], sfx: 'error' };
      if (item) return me('He\'s asleep. He doesn\'t want that. He wants... I don\'t know, snacks?', 'Está dormido. No quiere eso. Quiere... no sé, ¿algo de comer?');
    },
    mug(s, v) {
      if (v === 'look') return me('"WORLD\'S OKAYEST GUARD". Cold coffee inside.', '"EL GUARDIA MÁS O MENOS DEL MUNDO". Tiene café frío.');
      if (v === 'take') return me('I\'m not drinking a stranger\'s cold coffee. I have standards. Low ones, but still.', 'No voy a tomar café frío de un desconocido. Tengo estándares. Bajos, pero los tengo.');
    },
    lockers(s, v) {
      if (v === 'look') return me('Staff lockers. One has a sticker: "I BRAKE FOR GEESE".', 'Casilleros del personal. Uno tiene un sticker: "YO FRENO POR LOS GANSOS".');
      if (v === 'use') return me('Locked. Everything in this mall is locked except that massage chair.', 'Cerrados. En este mall todo está cerrado menos ese sillón masajeador.');
    },
  };

  function giveEarring(s) {
    lose(s, 'earring'); s.flags.key = 1; gain(s, 'key');
    return { say: [rosa('My lucky earring! Where... the fountain? Of course.', '¡Mi arete de la suerte! ¿Dónde...? ¿En la fuente? Obvio.'), rosa('A deal\'s a deal. Here: the arcade breaker key. Don\'t break anything.', 'Trato es trato. Tomá: la llave del tablero del arcade. No rompas nada.')], sfx: 'win' };
  }

  function escape(s) {
    s.won = true;
    return { say: [me('Beep. Green light. The door rolls up...', 'Bip. Luz verde. La puerta se levanta...')], sfx: 'win', win: true };
  }

  // ---- dialog with Rosa ----
  const DIALOG = {
    rosa: [
      { id: 'out', when: s => !s.flags.askedOut, q: { en: 'How do I get out of here?', es: '¿Cómo salgo de acá?' },
        a: s => [rosa('At night? Only through the loading dock, behind me. Needs a keycard. Bernie has the keycard.', '¿De noche? Solo por el depósito, atrás mío. Necesita tarjeta. La tarjeta la tiene Bernie.')], then: s => { s.flags.askedOut = 1; } },
      { id: 'bernie', when: s => s.flags.askedOut && !s.flags.askedBernie, q: { en: 'Who\'s Bernie?', es: '¿Quién es Bernie?' },
        a: s => [rosa('Night guard. Asleep in the security office, like every night. Door has a keypad.', 'El guardia nocturno. Dormido en la oficina de seguridad, como todas las noches. La puerta tiene teclado.'),
          rosa('He uses his Galaxy Goose high score as his code for everything. Won\'t shut up about that score.', 'Usa su récord del Galaxy Goose como clave para todo. No para de hablar de ese récord.')], then: s => { s.flags.askedBernie = 1; } },
      { id: 'arcade', when: s => s.flags.askedBernie && !s.flags.askedArcade && !s.flags.key, q: { en: 'Can you turn the arcade on?', es: '¿Podés prender el arcade?' },
        a: s => [rosa('The breaker key is on my ring. But I\'m not doing favors tonight.', 'La llave del tablero está en mi llavero. Pero hoy no hago favores.'),
          rosa('I lost my lucky earring somewhere by the fountain. Find it and we\'ll talk.', 'Perdí mi arete de la suerte por la fuente. Encontralo y hablamos.')], then: s => { s.flags.askedArcade = 1; } },
      { id: 'earring', when: s => has(s, 'earring'), q: { en: 'I found your earring!', es: '¡Encontré tu arete!' }, a: s => giveEarring(s).say, sfx: 'win' },
      { id: 'dance', when: s => !s.flags.danced, then: s => { s.flags.danced = 1; }, q: { en: 'Nice moves.', es: 'Buenos pasos.' },
        a: s => [rosa('Thirty years mopping this floor. The floor and me, we have an understanding.', 'Treinta años trapeando este piso. El piso y yo nos entendemos.')] },
      { id: 'bye', q: { en: 'Bye.', es: 'Chau.' }, a: s => [rosa('Don\'t step on the wet part.', 'No pises lo mojado.')], end: true },
    ],
  };
  const dialogOptions = (s, who) => DIALOG[who].filter(o => !o.when || o.when(s)).map(o => ({ id: o.id, q: o.q }));
  function choose(s, who, id) {
    const o = DIALOG[who].find(o => o.id === id);
    if (!o || (o.when && !o.when(s))) return { say: [] };
    s.moves++;
    const lines = o.a(s); if (o.then) o.then(s);
    return { say: [me(o.q.en, o.q.es), ...lines], end: !!o.end, sfx: o.sfx };
  }

  // ---- combining inventory items ----
  function combine(s, a, b) {
    const pair = [a, b].sort().join('+');
    if (pair === 'bracelet+yoyo') {
      lose(s, 'bracelet'); lose(s, 'yoyo'); gain(s, 'magyoyo');
      return { say: [me('I clip the magnet bracelet onto the yo-yo. Behold: a fishing rod for rich people.', 'Engancho la pulsera imantada al yoyó. Contemplen: una caña de pescar para ricos.')], sfx: 'coin' };
    }
    if (pair === 'bracelet+quarter') return me('The quarter doesn\'t stick. Not all coins are magnetic. Science!', 'La moneda no se pega. No todas las monedas son magnéticas. ¡Ciencia!');
    if (pair === 'key+magyoyo' || pair === 'earring+magyoyo') return me('Click, it sticks. I pull it back off. Good magnet though.', 'Clic, se pega. Lo despego. Buen imán, igual.');
    return me('Those don\'t go together.', 'Eso no combina.');
  }

  const GENERIC = {
    look: me('Nothing special.', 'Nada especial.'),
    take: me('I can\'t pick that up.', 'No puedo agarrar eso.'),
    use: me('That doesn\'t do anything.', 'Eso no hace nada.'),
    talk: me('It\'s not much of a talker.', 'No es muy conversador.'),
    give: me('It doesn\'t want that.', 'No lo quiere.'),
    item: me('That won\'t work.', 'Eso no funciona.'),
  };

  const newState = () => ({ v: 1, room: 'relax', x: 56, y: 98, inv: [], flags: { mannequin: 0 }, moves: 0, won: false, seen: {} });

  const norm = r => r === undefined ? undefined : (r.who ? { say: [r] } : r);

  /** verb on a hotspot (or on an inventory item with target 'inv:<id>'); item = selected inventory item for use/give. */
  function act(s, verb, target, item) {
    s.moves++;
    if (target.startsWith('inv:')) {
      const id = target.slice(4);
      if (item && item !== id) return norm(combine(s, item, id));
      if (verb === 'look') return { say: [ITEMS[id].look] };
      if (verb === 'use') return { say: [me('Use it with what?', '¿Usarlo con qué?')] };
      return { say: [GENERIC[verb] || GENERIC.item] };
    }
    const h = hotspot(s.room, target);
    if (!h) return { say: [] };
    if (h.exit && !item && (verb === 'use' || verb === 'walk')) return go(s, h.exit, h.spawn);
    if (target === 'office' && verb === 'use' && !item && s.flags.officeOpen) return go(s, 'office', [112, 98]);
    if (target === 'toArcade' && verb === 'look') return norm(me('PIXEL PALACE, the arcade. The neon is off, but the door is open.', 'PIXEL PALACE, el arcade. El neón está apagado, pero la puerta está abierta.'));
    if (h.exit && verb === 'look') return norm(me(`That way: ${h.name.en}.`, `Por ahí: ${h.name.es}.`));
    let r = R[target] && R[target](s, verb, item);
    r = norm(r);
    if (r) { if (r.codeSeen) s.flags.codeSeen = 1; return r; }
    return { say: [item ? GENERIC.item : GENERIC[verb]] };
  }

  function go(s, room, spawn) {
    s.room = room; [s.x, s.y] = spawn;
    const first = !s.seen[room]; s.seen[room] = 1;
    const intro = first && INTRO[room];
    return { goto: room, say: intro ? [intro] : [], sfx: 'whoosh' };
  }
  const INTRO = {
    atrium: me('The mall at night. Creepy. Quiet. Someone is blasting music somewhere to the east.', 'El mall de noche. Tétrico. Silencioso. Alguien tiene música a todo volumen hacia el este.'),
    food: me('The food court. The night janitor is dancing with her mop.', 'El patio de comidas. La conserje nocturna baila con su trapo.'),
    arcade: me('Pixel Palace. Dark, except for one greedy claw machine.', 'Pixel Palace. A oscuras, salvo una máquina de la garra codiciosa.'),
    office: me('The security office. And the security: fast asleep.', 'La oficina de seguridad. Y la seguridad: profundamente dormida.'),
  };

  function enterCode(s, code) {
    s.moves++;
    if (code === CODE) { s.flags.officeOpen = 1; return { ok: true, say: [me('Beep-beep! The security door clicks open.', '¡Bip-bip! La puerta de seguridad se abre.')], sfx: 'win' }; }
    return { ok: false, say: [me('BZZT. Wrong code.', 'BZZT. Código incorrecto.')], sfx: 'error' };
  }

  // ---- hints: the first unsolved step ----
  const HINTS = [
    [s => s.flags.quarter, me('That chair swallowed me whole. Maybe it swallowed other things too.', 'Ese sillón me tragó entero. Quizás se tragó otras cosas también.')],
    [s => s.seen.atrium, me('I should look around the rest of the mall. The store exit is to the right.', 'Debería recorrer el resto del mall. La salida del local está a la derecha.')],
    [s => s.seen.food, me('That music to the east... someone is still here!', 'Esa música hacia el este... ¡todavía hay alguien!')],
    [s => s.flags.unplugged, me('She can\'t hear me over the music. Her headphones are plugged into that boombox...', 'No me escucha con la música. Sus auriculares están conectados a esa radio...')],
    [s => s.flags.askedArcade || s.flags.key, me('Rosa seems to know this mall. I should keep asking her questions.', 'Rosa parece conocer el mall. Debería seguir preguntándole cosas.')],
    [s => s.flags.bracelet, me('That store I woke up in was giving away free samples.', 'El local donde me desperté regalaba muestras gratis.')],
    [s => has(s, 'token') || s.flags.yoyo, me('The arcade probably doesn\'t take quarters directly. But something there trades them.', 'El arcade seguro no acepta monedas directo. Pero algo ahí las cambia.')],
    [s => s.flags.yoyo, me('That claw machine is still on. And a prize sits right by the chute.', 'La máquina de la garra sigue prendida. Y hay un premio justo al lado de la salida.')],
    [s => s.flags.earring || has(s, 'magyoyo'), me('A yo-yo has a long string. If only something metal would stick to it...', 'Un yoyó tiene un hilo largo. Si tan solo algo metálico se le pegara...')],
    [s => s.flags.earring, me('Time to go fishing in that fountain.', 'Hora de ir a pescar a esa fuente.')],
    [s => s.flags.key, me('Rosa will be happy to get her earring back.', 'Rosa va a estar feliz de recuperar su arete.')],
    [s => s.flags.power, me('That key says "ARCADE BREAKER".', 'Esa llave dice "TABLERO ARCADE".')],
    [s => s.flags.codeSeen || s.flags.officeOpen, me('Bernie uses his Galaxy Goose high score for everything.', 'Bernie usa su récord del Galaxy Goose para todo.')],
    [s => s.flags.officeOpen, me('BRN is surely Bernie. His score goes on the keypad by the security door.', 'BRN seguro es Bernie. Su récord va en el teclado de la puerta de seguridad.')],
    [s => s.flags.keycard || s.flags.pretzel, me('Bernie dreams about snacks. The food court must have something.', 'Bernie sueña con comida. En el patio de comidas tiene que haber algo.')],
    [s => s.flags.keycard, me('Bernie won\'t let go of that card... unless his hands are busy with something tastier.', 'Bernie no va a soltar esa tarjeta... salvo que tenga las manos ocupadas con algo más rico.')],
    [s => s.won, me('The loading dock in the food court takes a keycard. I have one!', 'El depósito del patio de comidas pide tarjeta. ¡Tengo una!')],
  ];
  const hint = s => (HINTS.find(([done]) => !done(s)) || [0, me('I\'m out! Go home.', '¡Salí! A casa.')])[1];

  const OPENING = [
    me('Mmmh... what time is it?', 'Mmmh... ¿qué hora es?'),
    me('The lights are dim. The store is dark. The mall is... CLOSED?!', 'Las luces están bajas. El local está a oscuras. El mall está... ¿CERRADO?'),
    me('I fell asleep in a massage chair. Great. I have to find a way out.', 'Me dormí en un sillón masajeador. Genial. Tengo que encontrar una salida.'),
  ];
  const ENDING = [
    me('Cold night air. Stars. FREEDOM!', 'Aire frío de la noche. Estrellas. ¡LIBERTAD!'),
    me('...Wait. Where\'s my phone?', '...Esperá. ¿Y mi celular?'),
    me('Oh no. It\'s in the massage chair.', 'No. Está en el sillón masajeador.'),
  ];

  const save = s => JSON.stringify(s);
  function load(str) {
    try { const s = JSON.parse(str); return s && s.v === 1 && ROOMS[s.room] && Array.isArray(s.inv) ? s : null; } catch (e) { return null; }
  }

  const api = { W, H, CODE, VERBS, ITEMS, ROOMS, DIALOG, hotspot, act, choose, dialogOptions, combine, enterCode, hint, newState, save, load, OPENING, ENDING, INTRO, has };
  if (typeof module !== 'undefined') module.exports = api; else root.Logic = api;
})(this);
