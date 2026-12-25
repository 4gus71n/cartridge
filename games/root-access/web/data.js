// Static content for Root Access: world map, organisations, names, tools, story mail. All original.
(function (root) {
  // 64×26 world, '#' = land. Scaled ×2 on the 128-px map canvas.
  const MAP = [
    '................................................................',
    '..........######.........##.......#########.....................',
    '.....###############....####....###############.....######......',
    '...##################...###....####################.########....',
    '..##################......#...######################.#######....',
    '..#################.............#####################.####......',
    '...###############.............######################...........',
    '....#############.............#######################...........',
    '.....##########...............###.##################............',
    '......########.................#....###############.............',
    '.......######.................######..##########.#..............',
    '........####.................##########..######..##.............',
    '.........###.................###########..####....#.............',
    '..........##.#...............############..##.....##............',
    '............###...............###########.........###...........',
    '.............#####.............#########...........#.....##.....',
    '.............#######............#######...................###...',
    '............#########............#####...........##..########...',
    '.............#########...........####...........############....',
    '..............#######............####............###########....',
    '...............######.............##.............##########.....',
    '...............#####..............#...............########......',
    '................###...............................##....##......',
    '................##..............................................',
    '.................#..............................................',
    '................................................................',
  ];
  // Region boxes in map cells: [x0, y0, x1, y1].
  const REGIONS = {
    NA: [2, 1, 20, 10], SA: [12, 13, 22, 24], EU: [30, 1, 42, 9],
    AF: [30, 10, 42, 21], AS: [43, 1, 58, 14], OC: [49, 15, 61, 22],
  };

  // Fixed organisations. sec 0–5 sets the security stack; story flags mark plot servers.
  const ORGS = [
    { id: 'kestrel', name: 'Kestrel Exchange', type: 'broker', region: 'EU', sec: 0, known: true },
    { id: 'dir_na', name: 'Openway Directory NA', type: 'directory', region: 'NA', sec: 0, known: true },
    { id: 'dir_eu', name: 'Openway Directory EU', type: 'directory', region: 'EU', sec: 0 },
    { id: 'dir_as', name: 'Openway Directory AS', type: 'directory', region: 'AS', sec: 0 },
    { id: 'pinnacle', name: 'Pinnacle Media', type: 'corp', region: 'NA', sec: 1, known: true },
    { id: 'brindle', name: 'Brindle Couriers', type: 'corp', region: 'EU', sec: 1 },
    { id: 'gorse', name: 'Gorse Valley College', type: 'uni', region: 'SA', sec: 1 },
    { id: 'lowmarsh', name: 'Lowmarsh State Univ', type: 'uni', region: 'NA', sec: 1 },
    { id: 'cobalt', name: 'Cobalt Insurance', type: 'corp', region: 'NA', sec: 2 },
    { id: 'ostrava', name: 'Ostrava Polytechnic', type: 'uni', region: 'EU', sec: 2 },
    { id: 'coastal', name: 'Coastal Police Ledger', type: 'police', region: 'OC', sec: 2 },
    { id: 'brightwater', name: 'Brightwater Backup', type: 'backup', region: 'OC', sec: 2 },
    { id: 'ferro', name: 'Ferro Savings', type: 'bank', region: 'SA', sec: 2 },
    { id: 'kirin', name: 'Kirin Bay Institute', type: 'uni', region: 'AS', sec: 3 },
    { id: 'meridian', name: 'Meridian Freight', type: 'corp', region: 'AS', sec: 3 },
    { id: 'halvane', name: 'Halvane Biotech', type: 'corp', region: 'EU', sec: 3 },
    { id: 'northgate', name: 'Northgate Police', type: 'police', region: 'NA', sec: 3 },
    { id: 'tessellate', name: 'Tessellate Systems', type: 'corp', region: 'NA', sec: 3 },
    { id: 'saltpan', name: 'Saltpan Mining Co', type: 'corp', region: 'AF', sec: 2 },
    { id: 'halvane_bk', name: 'Halvane Backup', type: 'backup', region: 'EU', sec: 4 },
    { id: 'civic', name: 'Civic Records Bureau', type: 'gov', region: 'NA', sec: 4 },
    { id: 'orrin', name: 'Orrin & Vale Bank', type: 'bank', region: 'EU', sec: 4 },
    { id: 'meridian_cs', name: 'Meridian Cold Store', type: 'backup', region: 'AS', sec: 4 },
    { id: 'sable', name: 'Sable Mutual Bank', type: 'bank', region: 'AS', sec: 5 },
    { id: 'audit', name: 'Federal Audit Dir.', type: 'gov', region: 'EU', sec: 5 },
    { id: 'quiet', name: 'Quiet Hands Drop', type: 'drop', region: 'SA', sec: 1, hidden: true },
    { id: 'tess_core', name: 'Tessellate Core', type: 'core', region: 'NA', sec: 5, hidden: true },
    { id: 'tess_vault', name: 'Tessellate Vault', type: 'backup', region: 'OC', sec: 5, hidden: true },
  ];
  const RELAY_NAMES = ['Gull', 'Moth', 'Tern', 'Wren', 'Heron', 'Finch', 'Kite', 'Lark', 'Swift', 'Plover', 'Rook', 'Egret'];
  const RELAY_REGIONS = ['NA', 'NA', 'EU', 'EU', 'AS', 'AS', 'SA', 'SA', 'AF', 'AF', 'OC', 'OC'];

  const FIRST = ['Ada', 'Bram', 'Cleo', 'Dario', 'Edda', 'Felix', 'Gita', 'Hugo', 'Iris', 'Jonas', 'Kaya', 'Lev', 'Mina',
    'Nico', 'Oona', 'Pavel', 'Quinn', 'Rosa', 'Soren', 'Tilde', 'Umar', 'Vera', 'Wade', 'Xena', 'Yusuf', 'Zora'];
  const LAST = ['Abbot', 'Brisk', 'Calder', 'Dunmore', 'Ekker', 'Falk', 'Grell', 'Hollis', 'Ivers', 'Juno', 'Kemp', 'Lorne',
    'Marsh', 'Nadler', 'Orme', 'Pryce', 'Quill', 'Rusk', 'Stroud', 'Tamsin', 'Ulver', 'Vance', 'Wyck', 'Yarrow'];

  const FILES = {
    corp: ['PAYROLL_Q3.DAT', 'BOARD_MINUTES.TXT', 'MERGER_PLAN.DOC', 'CLIENT_LIST.DB', 'EXEC_MAIL.ARC', 'BUDGET_26.XLS', 'PATENT_DRAFT.DOC', 'AUDIT_NOTES.TXT'],
    uni: ['EXAM_KEYS.DAT', 'GRANT_REPORT.DOC', 'THESIS_ARCHIVE.ARC', 'ADMISSIONS.DB', 'LAB_RESULTS.DAT'],
    police: ['CASE_FILES.ARC', 'INFORMANTS.DB', 'WARRANTS.DAT', 'EVIDENCE_LOG.TXT'],
    gov: ['CENSUS_EXTRACT.DB', 'POLICY_DRAFT.DOC', 'TENDER_BIDS.DAT', 'MINISTER_MAIL.ARC'],
    bank: ['LEDGER_DAILY.DAT', 'LOAN_BOOK.DB', 'RISK_MODEL.XLS', 'VAULT_ROTA.TXT'],
    backup: ['SNAPSHOT_A.BAK', 'SNAPSHOT_B.BAK', 'MAIL_ARCHIVE.BAK', 'DB_DUMP.BAK', 'CONFIG.BAK'],
    drop: ['README.TXT'], core: ['BUILD_NOTES.TXT'], directory: [], broker: [], relay: [],
  };

  // Software. max = highest version, price[v] = cost of version v.
  const TOOLS = {
    keysmith: { name: 'Keysmith', what: 'Password cracker', max: 4, price: [0, 0, 1200, 3200, 6500] },
    unravel: { name: 'Unravel', what: 'Decrypter', max: 4, price: [0, 800, 2200, 4500, 8000] },
    breach: { name: 'Breach', what: 'Firewall bypass', max: 3, price: [0, 1200, 3500, 7000] },
    mirage: { name: 'Mirage', what: 'Proxy disabler', max: 2, price: [0, 1800, 5000] },
    damper: { name: 'Damper', what: 'Slows active traces', max: 3, price: [0, 1000, 2800, 6000] },
    scrub: { name: 'Scrub', what: 'Log cleaner (v2 forges audited logs)', max: 2, price: [0, 0, 2800] },
  };
  // Hardware. val[l] = value at level l (1-based, index 0 unused), price[l] = cost to buy level l.
  const HARDWARE = {
    cpu: { name: 'CPU', unit: 'x speed', val: [0, 1, 1.4, 1.9, 2.5, 3.2], price: [0, 0, 1500, 4000, 9000, 16000] },
    mem: { name: 'Memory', unit: 'tool slots', val: [0, 2, 3, 4, 5, 6], price: [0, 0, 1000, 2800, 6000, 12000] },
    modem: { name: 'Modem', unit: 'MB/s', val: [0, 1, 2, 3.5, 5.5, 8], price: [0, 0, 900, 2500, 5500, 11000] },
    storage: { name: 'Storage', unit: 'MB', val: [0, 24, 48, 96, 160, 256], price: [0, 0, 600, 1600, 3500, 7000] },
  };

  const CLIENTS = ['Mr. Corvid', 'Silent Partner', 'The Accountant', 'Loose Thread', 'Kappa Holdings', 'A Worried Parent',
    'Night Desk', 'Orchid', 'Brass Monkey', 'Lantern Group', 'Mrs. Halloway', 'Static'];
  const TITLES = ['Ping', 'Lurker', 'Splicer', 'Ghost', 'Phantom', 'Wraith', 'Specter', 'Root'];
  const RATING_AT = [0, 8, 24, 50, 90, 140, 210, 300];

  // Story mail. {key, from, subj, body}. Placeholders: {handle}.
  const MAIL = {
    welcome: { from: 'Kestrel Exchange', subj: 'Welcome, operator', body:
      'Your gateway is live, {handle}. Kestrel brokers quiet work for quiet people.\n\nFirst job is on us: a test run against Pinnacle Media. Open JOBS and accept it. Then:\n1. MAP: tap a relay, then Pinnacle, then CONNECT.\n2. Run KEYSMITH on the password.\n3. FILES: copy the draft.\n4. LOGS: run SCRUB.\n5. DISCONNECT, then SUBMIT the job.\n\nNever leave your name in a log.' },
    board: { from: 'Kestrel Exchange', subj: 'The board is open', body:
      'Clean work. The board now shows real contracts. Pay rises with your rating, and so does the security.\n\nTips:\n- Unwiped logs let investigators walk back along your chain. Relays forget fast, corporations do not.\n- Servers with a monitor start an ACTIVE TRACE when you attack. Bounce through more relays to slow it.\n- Buy tools in SHOP. Tap the clock to fast-forward when idle.' },
    voss1: { from: 'Mara Voss', subj: 'A friendly warning', body:
      'You do not know me. I run with the Quiet Hands, we keep an eye on who buys freelancers.\n\nLately one client pays three times the going rate. Their contracts come through a front called Ilk & Partners. The money traces back to Tessellate Systems.\n\nIf an Ilk job lands in your inbox, take it if you like. Just read what you are erasing.' },
    ilk1: { from: 'Desmond Ilk', subj: 'A tidy little job', body:
      'Operator. Ilk & Partners has an untidy file at Halvane Biotech: TRIAL_INCIDENT_7.LOG. We would like it to stop existing.\n\nThe contract is on your board. The pay reflects our gratitude and your discretion.' },
    voss2: { from: 'Mara Voss', subj: 'About that log', body:
      'The log you erased described an overnight incident: forty thousand Halvane patient records rewrote themselves. Doses, allergies, names. No intruder, no trace.\n\nSomething is editing data and nobody can see it. Tessellate calls it LOCUST.\n\nI added our drop server to your map. Keep it quiet.' },
    ilk2: { from: 'Desmond Ilk', subj: 'A civic matter', body:
      'A former employee, Odalys Reyes, has been sharing company secrets. Northgate Police should list her as WANTED. Life becomes inconvenient for wanted people.\n\nContract posted. Generous, as always.' },
    voss3: { from: 'Mara Voss', subj: 'Odalys', body:
      'Odalys Reyes wrote LOCUST, then tried to stop it. She is hiding with us now.\n\nShe says Tessellate keeps the source on a server that is in no directory. Their public box holds the route map. Steal INTERNAL_ROUTES.MAP for us and the core will show up on your map.\n\nThe contract is on your board.' },
    choice: { from: 'Mara Voss', subj: 'Pick a side', body:
      'We have the core address. Ilk knows we do. You will get his offer too.\n\nOur ask: delete LOCUST.SRC from Tessellate Core and wipe the Tessellate Vault backup. Then it cannot come back.\n\nThey can pay more than we can. Accepting one job cancels the other. Choose.' },
    ilk3: { from: 'Desmond Ilk', subj: 'The real offer', body:
      'Let us be adults. LOCUST corrects the world quietly, and Tessellate sells the corrections. Plant LOCUST.BIN on the Federal Audit Directorate and every ledger it touches becomes ours to edit.\n\n60,000 credits. Voss can offer you a thank-you card.' },
    end_release: { from: 'Netwire News', subj: 'The great correction', body:
      'Overnight, millions of records changed: debts vanished, votes moved, criminal files closed. Officials insist everything is in order. Tessellate shares tripled.\n\nMara Voss sent one line before her account closed: "We trusted you."' },
    end_purge: { from: 'Netwire News', subj: 'Tessellate in freefall', body:
      'Tessellate Systems lost a secret project in a single night, along with its backups. Engineer Odalys Reyes testified this morning about a program built to edit any database unseen.\n\nMara Voss: "Somebody chose right. Drinks are on the Quiet Hands."' },
  };

  const Data = { MAP, REGIONS, ORGS, RELAY_NAMES, RELAY_REGIONS, FIRST, LAST, FILES, TOOLS, HARDWARE, CLIENTS, TITLES, RATING_AT, MAIL };
  root.Data = Data;
  if (typeof module !== 'undefined') module.exports = Data;
})(typeof window !== 'undefined' ? window : globalThis);
