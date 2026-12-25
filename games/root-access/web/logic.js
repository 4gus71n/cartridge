// Root Access rules: world, bounce chains, intrusion, traces, logs, contracts, economy, story, save.
// Pure: no DOM. Time is in game minutes (state.time); tick() takes real seconds (1 s = 1 game minute).
(function (root) {
  const D = root.Data || require('./data.js');

  // ---------- random ----------
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const int = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const round50 = v => Math.round(v / 50) * 50;

  // ---------- constants ----------
  const STACK = [[], [['pass', 1]], [['pass', 1], ['enc', 1]], [['pass', 2], ['enc', 2], ['fw', 1]],
    [['pass', 3], ['enc', 3], ['fw', 2], ['proxy', 1]], [['pass', 4], ['enc', 4], ['fw', 3], ['proxy', 2]]];
  const LAYER_TOOL = { pass: 'keysmith', enc: 'unravel', fw: 'breach', proxy: 'mirage' };
  const LAYER_STAGE = { pass: 0, enc: 1, fw: 2, proxy: 2 };
  const LAYER_NAME = { pass: 'Password', enc: 'Encryption', fw: 'Firewall', proxy: 'Proxy' };
  const MONITOR_BASE = [0, 0, 30, 22, 16, 12]; // seconds per chain link, by security
  const MODEM_TRACE = [0, 1, 1.1, 1.2, 1.3, 1.4]; // line scrambling: better modems slow traces
  const DAMP = [1, 1.25, 1.55, 2]; // Damper vN multiplies the time per link
  const RETENTION = { relay: [4, 12], directory: [6, 12], broker: [6, 12], corp: [36, 96], uni: [36, 96], drop: [12, 24],
    backup: [48, 120], bank: [120, 240], gov: [120, 240], police: [120, 240], core: [200, 300], gateway: [1000, 1000] };
  const REC_FIELDS = {
    uni: { GRADE: ['A', 'B', 'C', 'D', 'F'], STANDING: ['GOOD', 'PROBATION', 'EXPELLED'] },
    police: { RECORD: ['CLEAN', 'MINOR', 'FELONY'], STATUS: ['FREE', 'PAROLE', 'WANTED'] },
    gov: { STATUS: ['CITIZEN', 'FLAGGED', 'DECEASED'], TAX: ['CLEAR', 'ARREARS'] },
  };
  const TYPE_TARGETS = {
    steal: ['corp', 'uni', 'gov', 'police', 'bank'], delete: ['corp', 'uni', 'gov', 'police'], alter: ['uni', 'police', 'gov'],
    wipe: ['backup'], plant: ['corp', 'uni', 'gov', 'police'], trace: ['corp', 'uni', 'gov', 'police', 'bank'], transfer: ['bank'],
  };
  const TYPE_UNLOCK = { steal: 1, delete: 1, alter: 1, plant: 2, trace: 2, wipe: 3, transfer: 3 };
  const PAY_MULT = { steal: 1, delete: 0.9, alter: 1.1, wipe: 1.3, plant: 1.1, trace: 1.2, transfer: 1.4, purge: 1 };
  const SEC_FOR_DIFF = [0, 1, 1, 2, 3, 3, 4, 5, 5];
  const MAX_HOPS = 8, MAX_ACTIVE = 3, BOARD_SIZE = 5, FF_RATE = 60, DAY = 1440;

  const level = rating => D.RATING_AT.filter(t => rating >= t).length; // 1..8
  const title = rating => D.TITLES[level(rating) - 1];
  const hw = (state, k) => D.HARDWARE[k].val[state.rig[k]];
  const toolV = (state, t) => state.tools[t] || 0;
  const toolRate = (state, v) => hw(state, 'cpu') * (1 + 0.6 * (v - 1));
  const payFor = (diff, type) => round50((250 + 300 * Math.pow(diff, 1.45)) * PAY_MULT[type]);
  const repFor = diff => 2 + 2 * diff;
  const uid = (state, p) => p + (state.nextId++);

  // ---------- world ----------
  function landCells(region) {
    const [x0, y0, x1, y1] = D.REGIONS[region], out = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (D.MAP[y] && D.MAP[y][x] === '#') out.push([x * 2 + 1, y * 2 + 1]);
    return out;
  }
  const ip = r => `${int(r, 11, 223)}.${int(r, 0, 255)}.${int(r, 0, 255)}.${int(r, 1, 254)}`;
  const personName = r => pick(r, D.FIRST) + ' ' + pick(r, D.LAST);

  function placer(r) {
    const placed = [];
    return region => {
      const cells = landCells(region);
      let best = cells[0], bestD = -1;
      for (let i = 0; i < 40; i++) {
        const c = pick(r, cells);
        const d = placed.reduce((m, p) => Math.min(m, Math.abs(p[0] - c[0]) + Math.abs(p[1] - c[1])), 99);
        if (d >= 7) { best = c; break; }
        if (d > bestD) { best = c; bestD = d; }
      }
      placed.push(best);
      return best;
    };
  }

  function makeLayers(sec, r) {
    return STACK[sec].map(([t, lvl]) => {
      const L = { t, lvl, broken: false };
      if (t === 'pass') { L.len = 5 + lvl * 2 + int(r, 0, 1); L.code = Array.from({ length: L.len }, () => pick(r, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789')).join(''); }
      return L;
    });
  }

  function makeFile(state, r, name, size, extra) {
    return Object.assign({ id: uid(state, 'f'), name, size }, extra || {});
  }

  function makeRecords(type, r) {
    const out = [], n = type === 'bank' ? 8 : 10;
    for (let i = 0; i < n; i++) {
      const rec = { id: 'r' + i, name: personName(r) };
      if (type === 'bank') { rec.acct = String(int(r, 1000000, 9999999)); rec.bal = int(r, 2, 90) * 500; } else {
        rec.f = {};
        for (const [k, opts] of Object.entries(REC_FIELDS[type])) rec.f[k] = opts[int(r, 0, Math.min(1, opts.length - 1))];
      }
      out.push(rec);
    }
    return out;
  }

  function fillerLogs(state, s, r) {
    const notes = ['LOGIN admin', 'BACKUP RUN', 'ROUTE', 'LOGIN ops', 'PATCH APPLIED'];
    const out = [];
    for (let i = 0, n = s.type === 'gateway' ? 0 : int(r, 1, 3); i < n; i++) out.push({ id: uid(state, 'l'), at: state.time - int(r, 30, 600), from: ip(r), note: pick(r, notes), keep: true });
    return out;
  }

  function makeServer(state, r, o, at) {
    const [lo, hi] = RETENTION[o.type];
    const s = { id: o.id, name: o.name, type: o.type, region: o.region, sec: o.sec, x: at[0], y: at[1], ip: ip(r), known: !!o.known,
      hidden: !!o.hidden, layers: makeLayers(o.sec, r), monitor: o.sec >= 2 ? MONITOR_BASE[o.sec] : 0, audited: o.sec >= 4,
      retention: int(r, lo, hi), files: [], records: [], logs: [] };
    const names = D.FILES[o.type] || [];
    const nf = o.type === 'backup' ? int(r, 3, 5) : names.length ? int(r, 2, 4) : 0;
    const pool = names.slice();
    for (let i = 0; i < nf && pool.length; i++) s.files.push(makeFile(state, r, pool.splice(int(r, 0, pool.length - 1), 1)[0], int(r, 2, 18)));
    if (REC_FIELDS[o.type] || o.type === 'bank') s.records = makeRecords(o.type, r);
    s.logs = fillerLogs(state, s, r);
    return s;
  }

  function genWorld(state, seed) {
    const r = rng(seed), place = placer(r), servers = {};
    const gwRegion = pick(r, ['NA', 'EU', 'SA', 'AF', 'OC']);
    servers.gw = { id: 'gw', name: 'Your Gateway', type: 'gateway', region: gwRegion, sec: 0, ip: ip(r), known: true, layers: [], files: [], records: [], logs: [] };
    [servers.gw.x, servers.gw.y] = place(gwRegion);
    for (const o of D.ORGS) servers[o.id] = makeServer(state, r, o, place(o.region));
    D.RELAY_NAMES.forEach((n, i) => {
      const id = 'relay_' + n.toLowerCase();
      servers[id] = makeServer(state, r, { id, name: n + ' Relay', type: 'relay', region: D.RELAY_REGIONS[i], sec: 1, known: i < 2 }, place(D.RELAY_REGIONS[i]));
    });
    // Story payloads.
    servers.tess_core.files.push(makeFile(state, r, 'LOCUST.SRC', 22, { story: 'locust' }));
    servers.quiet.files.push(makeFile(state, r, 'DAMPER_V1.PKG', 3, { pkg: ['damper', 1] }));
    servers.tessellate.files.push(makeFile(state, r, 'ORG_CHART.DOC', 3));
    return servers;
  }

  // ---------- new game / identity ----------
  function newGame(seed = (Math.random() * 2 ** 32) >>> 0, handle = 'OPERATOR', carry = {}) {
    const state = { v: 1, seed, handle, identity: (carry.identity || 0) + 1, arrests: carry.arrests || 0, endings: carry.endings || [],
      time: 8 * 60, money: 300, rating: 0, strikes: 0, lastStrikeAt: 0,
      rig: { cpu: 1, mem: 1, modem: 1, storage: 1 }, tools: { keysmith: 1, scrub: 1 }, files: [], servers: null,
      board: [], active: [], mail: [], traces: [], conn: null, story: { stage: 0 }, ending: null, arrested: false,
      stats: { done: 0, failed: 0, traced: 0 }, nextId: 1 };
    state.servers = genWorld(state, seed);
    addMail(state, 'welcome');
    state.board.push({ id: uid(state, 'c'), type: 'steal', client: 'Kestrel Exchange', target: 'pinnacle', diff: 1, pay: 500, rep: 6,
      deadline: null, tutorial: true, file: { name: 'SCOOP_DRAFT.TXT', size: 6 } });
    return state;
  }

  function newIdentity(state) {
    return newGame(undefined, state.handle, { identity: state.identity, arrests: state.arrests + (state.arrested ? 1 : 0), endings: state.endings });
  }

  // ---------- mail ----------
  function addMail(state, key, extra) {
    const m = D.MAIL[key];
    state.mail.unshift({ id: uid(state, 'm'), key, from: m ? m.from : extra.from, subj: m ? m.subj : extra.subj,
      body: (m ? m.body : extra.body).replace(/\{handle\}/g, state.handle), at: state.time, read: false });
    return state.mail[0];
  }
  const news = (state, subj, body) => addMail(state, null, { from: 'Netwire News', subj, body });

  // ---------- chain + connection ----------
  function chainCheck(state, chain) {
    if (!chain.length) return { ok: false, why: 'Pick a target' };
    if (chain.length - 1 > MAX_HOPS) return { ok: false, why: 'Max ' + MAX_HOPS + ' relays' };
    const seen = new Set();
    for (const id of chain) {
      const s = state.servers[id];
      if (!s || id === 'gw') return { ok: false, why: 'Unknown node' };
      if (!s.known) return { ok: false, why: 'Address not known' };
      if (seen.has(id)) return { ok: false, why: 'Node used twice' };
      seen.add(id);
    }
    return { ok: true };
  }

  function connect(state, chain) {
    if (state.conn) return { ok: false, why: 'Already connected' };
    const c = chainCheck(state, chain);
    if (!c.ok) return c;
    const id = uid(state, 'k'), full = ['gw', ...chain], S = state.servers;
    for (let i = 1; i < full.length; i++) {
      const s = S[full[i]], last = i === full.length - 1;
      s.logs.push({ id: uid(state, 'l'), at: state.time, conn: id, mine: true, from: S[full[i - 1]].ip, to: last ? null : S[full[i + 1]].ip, note: last ? 'LOGIN guest' : 'ROUTE' });
    }
    const target = S[chain[chain.length - 1]];
    state.conn = { id, chain: full, target: target.id, trace: null, procs: [], noticed: false, access: target.layers.length === 0 };
    const found = target.type === 'directory' ? discover(state, Object.values(S).filter(s => !s.hidden && s.type !== 'gateway' &&
      (s.region === target.region || s.type === 'directory')).map(s => s.id)) : [];
    return { ok: true, found };
  }

  function discover(state, ids) {
    const out = [];
    for (const id of ids) { const s = state.servers[id]; if (s && !s.known) { s.known = true; out.push(id); } }
    return out;
  }

  const target = state => state.conn && state.servers[state.conn.target];
  const links = state => state.conn.chain.length - 1;
  function perLink(state) {
    const damp = state.conn.procs.find(p => p.kind === 'damp');
    return target(state).monitor * MODEM_TRACE[state.rig.modem] * (damp ? DAMP[damp.v] : 1);
  }
  const traceTotal = state => perLink(state) * links(state);

  function startTrace(state) {
    const t = target(state);
    if (t.monitor && !state.conn.trace) { state.conn.trace = { p: 0 }; return true; }
    return false;
  }

  function disconnect(state) {
    const c = state.conn;
    if (!c) return { ok: false };
    const t = state.servers[c.target];
    let passive = null;
    if (c.noticed || c.trace) {
      passive = { id: uid(state, 't'), conn: c.id, chain: c.chain.slice(), org: t.name, idx: c.chain.length - 1,
        nextAt: state.time + (6 - Math.max(1, t.sec)) * 60, perHop: 120 + t.sec * 30 };
      state.traces.push(passive);
    }
    for (const L of t.layers) L.broken = false;
    state.conn = null;
    return { ok: true, passive, clean: !logAlive(state, t, c.id) };
  }

  // ---------- processes (tools) ----------
  const memUsed = state => state.conn ? state.conn.procs.length : 0;
  const storageUsed = state => state.files.reduce((a, f) => a + f.size, 0) +
    (state.conn ? state.conn.procs.filter(p => p.kind === 'dl').reduce((a, p) => a + p.size, 0) : 0);
  const stageOpen = (t, i) => t.layers.every(L => L.broken || LAYER_STAGE[L.t] >= LAYER_STAGE[t.layers[i].t]);
  const mineLogs = (s) => s.logs.filter(l => l.mine && !l.forged);

  function canStart(state, kind, arg) {
    const c = state.conn;
    if (!c) return { ok: false, why: 'Not connected' };
    const t = target(state);
    if (memUsed(state) >= hw(state, 'mem')) return { ok: false, why: 'Memory full' };
    if (kind === 'crack') {
      const L = t.layers[arg];
      if (!L || L.broken) return { ok: false, why: 'Nothing to break' };
      if (c.procs.some(p => p.layer === arg)) return { ok: false, why: 'Running' };
      if (!stageOpen(t, arg)) return { ok: false, why: 'Break earlier layers first' };
      const tool = LAYER_TOOL[L.t], v = toolV(state, tool);
      if (!v) return { ok: false, why: 'Need ' + D.TOOLS[tool].name };
      if (v < L.lvl) return { ok: false, why: 'Need ' + D.TOOLS[tool].name + ' v' + L.lvl };
      return { ok: true, tool, v, work: L.t === 'pass' ? L.len * L.lvl * 1.2 : L.t === 'enc' ? 10 * L.lvl : L.t === 'fw' ? 8 * L.lvl : 10 * L.lvl };
    }
    if (kind === 'damp') {
      const v = toolV(state, 'damper');
      if (!v) return { ok: false, why: 'Need Damper' };
      if (c.procs.some(p => p.kind === 'damp')) return { ok: false, why: 'Running' };
      return { ok: true, tool: 'damper', v, work: Infinity };
    }
    if (!c.access) return { ok: false, why: 'No access' };
    if (kind === 'dl') {
      const f = t.files.find(x => x.id === arg);
      if (!f) return { ok: false, why: 'No such file' };
      if (state.files.some(x => x.id === arg) || c.procs.some(p => p.file === arg && p.kind === 'dl')) return { ok: false, why: 'Already copied' };
      if (storageUsed(state) + f.size > hw(state, 'storage')) return { ok: false, why: 'Storage full' };
      return { ok: true, tool: 'copy', v: 1, work: f.size, size: f.size };
    }
    if (kind === 'ul') {
      const f = state.files.find(x => x.id === arg);
      if (!f) return { ok: false, why: 'No such file' };
      if (t.files.some(x => x.id === arg) || c.procs.some(p => p.file === arg)) return { ok: false, why: 'Already there' };
      return { ok: true, tool: 'upload', v: 1, work: f.size };
    }
    if (kind === 'scrub') {
      const n = mineLogs(t).length, v = toolV(state, 'scrub');
      if (!n) return { ok: false, why: 'Logs are clean' };
      if (c.procs.some(p => p.kind === 'scrub')) return { ok: false, why: 'Running' };
      if (t.audited && v < 2) return { ok: false, why: 'Audited: need Scrub v2' };
      return { ok: true, tool: 'scrub', v, work: 3 * n * (t.audited ? 1.5 : 1) };
    }
    return { ok: false, why: 'Unknown tool' };
  }

  function start(state, kind, arg) {
    const ok = canStart(state, kind, arg);
    if (!ok.ok) return ok;
    const p = { id: uid(state, 'p'), kind, tool: ok.tool, v: ok.v, work: ok.work, done: 0 };
    if (kind === 'crack') p.layer = arg; else if (kind === 'dl' || kind === 'ul') p.file = arg;
    if (ok.size) p.size = ok.size;
    state.conn.procs.push(p);
    const traceStarted = (kind === 'crack' || kind === 'scrub') && startTrace(state);
    return { ok: true, proc: p, traceStarted };
  }

  function kill(state, pid) {
    if (state.conn) state.conn.procs = state.conn.procs.filter(p => p.id !== pid);
  }

  function rateOf(state, p) {
    if (p.kind === 'dl' || p.kind === 'ul') return hw(state, 'modem');
    return toolRate(state, p.v);
  }

  function finish(state, p, ev) {
    const t = target(state), c = state.conn;
    if (p.kind === 'crack') {
      t.layers[p.layer].broken = true;
      ev.push({ type: 'broken', layer: p.layer });
      if (t.layers.every(L => L.broken)) { c.access = true; ev.push({ type: 'access' }); }
    } else if (p.kind === 'dl') {
      const f = t.files.find(x => x.id === p.file);
      if (!f) return;
      const copy = Object.assign({}, f);
      state.files.push(copy);
      c.noticed = c.noticed || !['directory', 'drop'].includes(t.type);
      ev.push({ type: 'copied', file: copy });
      if (copy.reveals) ev.push({ type: 'found', ids: discover(state, copy.reveals) });
      if (copy.pkg) {
        const [tool, v] = copy.pkg;
        if (toolV(state, tool) < v) { state.tools[tool] = v; ev.push({ type: 'installed', tool, v }); }
        state.files = state.files.filter(x => x !== copy);
      }
    } else if (p.kind === 'ul') {
      const f = state.files.find(x => x.id === p.file);
      if (f) { t.files.push(Object.assign({}, f)); c.noticed = true; ev.push({ type: 'planted', file: f }); }
    } else if (p.kind === 'scrub') {
      for (const l of mineLogs(t)) {
        if (t.audited) { l.forged = true; l.from = ip(rng(state.nextId++)); } else t.logs = t.logs.filter(x => x !== l);
      }
      ev.push({ type: 'scrubbed', forged: t.audited });
    }
  }

  // ---------- instant actions inside a server ----------
  function needAccess(state) { return state.conn && state.conn.access ? target(state) : null; }
  function deleteFile(state, fid) {
    const t = needAccess(state); if (!t) return { ok: false, why: 'No access' };
    const n = t.files.length;
    t.files = t.files.filter(f => f.id !== fid);
    if (t.files.length === n) return { ok: false, why: 'No such file' };
    state.conn.procs = state.conn.procs.filter(p => p.file !== fid || p.kind !== 'dl');
    state.conn.noticed = true; startTrace(state);
    return { ok: true };
  }
  function deleteRecord(state, rid) {
    const t = needAccess(state); if (!t) return { ok: false, why: 'No access' };
    const n = t.records.length;
    t.records = t.records.filter(r => r.id !== rid);
    if (t.records.length === n) return { ok: false, why: 'No such record' };
    state.conn.noticed = true; startTrace(state);
    return { ok: true };
  }
  function alterRecord(state, rid, field, value) {
    const t = needAccess(state); if (!t) return { ok: false, why: 'No access' };
    const rec = t.records.find(r => r.id === rid), opts = REC_FIELDS[t.type] && REC_FIELDS[t.type][field];
    if (!rec || !opts || !opts.includes(value)) return { ok: false, why: 'Bad edit' };
    rec.f[field] = value;
    state.conn.noticed = true; startTrace(state);
    return { ok: true };
  }
  function transfer(state, fromId, toAcct, amount) {
    const t = needAccess(state); if (!t || t.type !== 'bank') return { ok: false, why: 'No access' };
    const from = t.records.find(r => r.id === fromId);
    amount = Math.floor(amount);
    if (!from || amount <= 0 || amount > from.bal) return { ok: false, why: 'Insufficient funds' };
    if (toAcct === 'self') { from.bal -= amount; state.money += amount; }
    else {
      const to = t.records.find(r => r.acct === toAcct);
      if (!to || to === from) return { ok: false, why: 'Unknown account' };
      from.bal -= amount; to.bal += amount;
    }
    state.conn.noticed = true; startTrace(state);
    return { ok: true };
  }
  // Reading a log reveals the servers its entries point at (how trace jobs are followed).
  function readLogs(state) {
    const t = needAccess(state); if (!t) return [];
    const byIp = {};
    for (const s of Object.values(state.servers)) byIp[s.ip] = s.id;
    return discover(state, t.logs.flatMap(l => [byIp[l.from], byIp[l.to]]).filter(id => id && id !== 'gw'));
  }

  // ---------- penalties ----------
  function penalty(state, why) {
    const fine = Math.max(200, Math.round(state.money * 0.25));
    state.money = Math.max(0, state.money - fine);
    state.rating = Math.max(0, state.rating - 12);
    state.strikes++; state.lastStrikeAt = state.time; state.stats.traced++;
    if (state.strikes >= 3) state.arrested = true;
    return { type: 'caught', why, fine, strikes: state.strikes, arrested: state.arrested };
  }

  // ---------- time ----------
  function tick(state, dt, ff) {
    const ev = [], c = state.conn;
    if (c) {
      for (const p of c.procs.slice()) {
        if (p.kind === 'damp') continue;
        p.done += rateOf(state, p) * dt;
        if (p.done >= p.work) { c.procs = c.procs.filter(x => x !== p); finish(state, p, ev); }
      }
      if (c.trace) {
        const before = Math.floor(c.trace.p);
        c.trace.p += dt / perLink(state);
        if (Math.floor(c.trace.p) > before && c.trace.p < links(state)) ev.push({ type: 'hop', p: c.trace.p });
        if (c.trace.p >= links(state)) {
          c.noticed = false; c.trace = null; // already caught: no passive trace on top
          disconnect(state);
          ev.push(penalty(state, 'active'));
        }
      }
    }
    ev.push(...advance(state, dt * (ff && !state.conn ? FF_RATE : 1)));
    return ev;
  }

  // Advance the clock by game minutes, firing passive-trace steps, midnights and deadlines in order.
  function advance(state, minutes) {
    const ev = [], end = state.time + minutes;
    for (;;) {
      const nextMid = (Math.floor(state.time / DAY) + 1) * DAY;
      const tr = state.traces.reduce((a, t) => (!a || t.nextAt < a.nextAt ? t : a), null);
      const at = Math.min(nextMid, tr ? tr.nextAt : Infinity);
      if (at > end) break;
      state.time = at;
      if (tr && tr.nextAt === at) ev.push(...stepTrace(state, tr)); else ev.push(...midnight(state));
    }
    state.time = end;
    for (const c of state.active.slice()) {
      if (c.deadline && state.time > c.deadline) {
        state.active = state.active.filter(x => x !== c);
        state.rating = Math.max(0, state.rating - 4); state.stats.failed++;
        addMail(state, null, { from: c.client, subj: 'Contract expired', body: 'You missed the deadline. Do not expect a call back. (-4 rating)' });
        ev.push({ type: 'expired', contract: c });
      }
    }
    return ev;
  }

  function logAlive(state, s, connId) {
    const l = s.logs.find(x => x.conn === connId);
    return !!l && !l.forged && state.time - l.at < s.retention * 60;
  }

  function stepTrace(state, tr) {
    if (tr.idx === 0) {
      state.traces = state.traces.filter(x => x !== tr);
      news(state, tr.org + ' names a suspect', 'Investigators followed access logs back to a private gateway. A fine was issued.');
      return [penalty(state, 'passive'), { type: 'passiveCaught', trace: tr }];
    }
    const s = state.servers[tr.chain[tr.idx]];
    if (!logAlive(state, s, tr.conn)) {
      state.traces = state.traces.filter(x => x !== tr);
      news(state, tr.org + ' probe stalls', 'Investigators lost the trail at ' + s.name + '. The logs ran dry.');
      return [{ type: 'passiveLost', trace: tr, at: s.id }];
    }
    if (tr.idx === tr.chain.length - 1) news(state, tr.org + ' reports intrusion', 'Security staff are tracing the connection through its access logs.');
    tr.idx--; tr.nextAt += tr.perHop;
    return [{ type: 'passiveHop', trace: tr, at: s.id }];
  }

  function midnight(state) {
    const ev = [{ type: 'day' }];
    if (state.strikes > 0 && state.time - state.lastStrikeAt >= 5 * DAY) { state.strikes--; state.lastStrikeAt = state.time; }
    if (state.story.stage >= 1) refreshBoard(state);
    return ev;
  }

  // ---------- contracts ----------
  function refreshBoard(state, r) {
    r = r || rng(state.seed ^ (state.time * 7919) ^ state.nextId);
    state.board = state.board.filter(c => c.story);
    for (let tries = 0; state.board.filter(c => !c.story).length < BOARD_SIZE && tries < 40; tries++) {
      const c = genContract(state, r);
      if (tries > 30 || !state.board.concat(state.active).some(x => x.type === c.type && x.target === c.target)) state.board.push(c);
    }
  }

  function genContract(state, r, type, diff) {
    const L = level(state.rating);
    diff = diff || clamp(L - 1 + int(r, 0, 2), 1, 8);
    type = type || pick(r, Object.keys(TYPE_UNLOCK).filter(k => TYPE_UNLOCK[k] <= L));
    const want = SEC_FOR_DIFF[diff];
    const cands = Object.values(state.servers).filter(s => TYPE_TARGETS[type].includes(s.type) && !s.hidden);
    const bestD = Math.min(...cands.map(s => Math.abs(s.sec - want)));
    const t = pick(r, cands.filter(s => Math.abs(s.sec - want) === bestD));
    const c = { id: uid(state, 'c'), type, client: pick(r, D.CLIENTS), target: t.id, diff, pay: payFor(diff, type), rep: repFor(diff),
      deadline: state.time + (2 + Math.ceil(diff / 2)) * DAY };
    const pool = D.FILES[t.type];
    if (type === 'steal' || type === 'plant' || (type === 'delete' && (!t.records.length || r() < 0.5))) {
      const base = type === 'plant' ? pick(r, ['EVIDENCE.DAT', 'MEMO_FAKE.DOC', 'INVOICE_99.DAT', 'BACKDOOR.PKG']) : pick(r, pool);
      c.file = { name: base.replace('.', '_' + int(r, 10, 99) + '.'), size: int(r, 3, 6 + diff * 3) };
    } else if (type === 'delete') {
      const rec = pick(r, t.records); c.rec = { id: rec.id, name: rec.name };
    } else if (type === 'alter') {
      const rec = pick(r, t.records), field = pick(r, Object.keys(REC_FIELDS[t.type]));
      const opts = REC_FIELDS[t.type][field].filter(v => v !== rec.f[field]);
      c.rec = { id: rec.id, name: rec.name, field, value: pick(r, opts) };
    } else if (type === 'transfer') {
      const a = pick(r, t.records), b = pick(r, t.records.filter(x => x !== a));
      c.xfer = { from: a.id, fromName: a.name, to: b.acct, toName: b.name, amount: Math.min(a.bal, 1000 * diff) };
    }
    return c;
  }

  // Put the contract's objects into the world (files, intruder trail) when accepted.
  function materialize(state, c) {
    const t = state.servers[c.target], r = rng(state.seed ^ state.nextId * 31);
    t.known = true;
    if (c.file && !c.file.id) {
      c.file.id = uid(state, 'f');
      const f = { id: c.file.id, name: c.file.name, size: c.file.size };
      if (c.file.reveals) f.reveals = c.file.reveals;
      if (c.type === 'plant') state.files.push(f); else t.files.push(f);
    }
    if (c.rec && c.story === 's2' && !t.records.some(x => x.id === c.rec.id)) t.records.unshift({ id: c.rec.id, name: c.rec.name, f: { RECORD: 'CLEAN', STATUS: 'FREE' } });
    if (c.xfer) {
      c.xfer.fromBal0 = t.records.find(x => x.id === c.xfer.from).bal;
      c.xfer.toBal0 = t.records.find(x => x.acct === c.xfer.to).bal;
    }
    if (c.type === 'trace') {
      const region = pick(r, Object.keys(D.REGIONS)), cells = landCells(region), at = pick(r, cells);
      const g = { id: uid(state, 'g'), name: personName(r) + "'s rig", type: 'gateway', region, sec: 0, x: at[0], y: at[1], ip: ip(r), known: false,
        hidden: true, layers: [], monitor: 0, retention: 1000, files: [], records: [], logs: [] };
      state.servers[g.id] = g;
      const relays = Object.values(state.servers).filter(s => s.type === 'relay');
      const hops = [];
      while (hops.length < (c.diff >= 5 ? 3 : 2)) { const s = pick(r, relays); if (!hops.includes(s)) hops.push(s); }
      const path = [g, ...hops, t];
      c.trail = [];
      for (let i = 1; i < path.length; i++) {
        const l = { id: uid(state, 'l'), at: state.time - 60, from: path[i - 1].ip, to: path[i + 1] ? path[i + 1].ip : null, note: i === path.length - 1 ? 'LOGIN root' : 'ROUTE', keep: true };
        path[i].logs.push(l); c.trail.push(l.id);
      }
      c.answer = g.id;
    }
  }

  function accept(state, id) {
    const c = state.board.find(x => x.id === id);
    if (!c) return { ok: false, why: 'Gone' };
    if (state.active.length >= MAX_ACTIVE) return { ok: false, why: 'Max ' + MAX_ACTIVE + ' active jobs' };
    if (c.type === 'plant' && storageUsed(state) + c.file.size > hw(state, 'storage')) return { ok: false, why: 'Storage full' };
    state.board = state.board.filter(x => x !== c && !(c.group && x.group === c.group));
    materialize(state, c);
    state.active.push(c);
    return { ok: true, contract: c };
  }

  function abandon(state, id) {
    const c = state.active.find(x => x.id === id);
    if (!c || c.tutorial) return { ok: false };
    state.active = state.active.filter(x => x !== c);
    state.rating = Math.max(0, state.rating - 2); state.stats.failed++;
    if (c.story) state.board.push(c); // story jobs come back
    return { ok: true };
  }

  function check(state, c) {
    const S = state.servers, t = S[c.target];
    switch (c.type) {
      case 'steal': return state.files.some(f => f.id === c.file.id);
      case 'delete': return c.file ? !t.files.some(f => f.id === c.file.id) : !t.records.some(r => r.id === c.rec.id);
      case 'alter': { const r = t.records.find(x => x.id === c.rec.id); return !!r && r.f[c.rec.field] === c.rec.value; }
      case 'wipe': return t.files.length === 0;
      case 'plant': return t.files.some(f => f.id === c.file.id);
      case 'trace': return !!S[c.answer] && S[c.answer].known;
      case 'transfer': {
        const a = t.records.find(x => x.id === c.xfer.from), b = t.records.find(x => x.acct === c.xfer.to);
        return !!a && !!b && a.bal <= c.xfer.fromBal0 - c.xfer.amount && b.bal >= c.xfer.toBal0 + c.xfer.amount;
      }
      case 'purge': return !S.tess_core.files.some(f => f.story === 'locust') && S.tess_vault.files.length === 0;
    }
    return false;
  }

  function submit(state, id) {
    const c = state.active.find(x => x.id === id);
    if (!c) return { ok: false, why: 'No such job' };
    if (!check(state, c)) return { ok: false, why: 'Not done yet' };
    const before = level(state.rating);
    state.active = state.active.filter(x => x !== c);
    if (c.type === 'steal') state.files = state.files.filter(f => f.id !== c.file.id);
    if (c.type === 'plant') state.files = state.files.filter(f => f.id !== c.file.id);
    state.money += c.pay; state.rating += c.rep; state.stats.done++;
    const ev = { ok: true, pay: c.pay, rep: c.rep, levelUp: level(state.rating) > before, mail: [] };
    if (c.tutorial) { state.story.stage = 1; ev.mail.push(addMail(state, 'board')); refreshBoard(state); }
    if (c.story) storyDone(state, c, ev);
    ev.mail.push(...storyCheck(state));
    return ev;
  }

  // ---------- story ----------
  const storyJob = (state, o) => Object.assign({ id: uid(state, 'c'), deadline: null, rep: repFor(o.diff) }, o);
  function storyCheck(state) {
    const st = state.story, L = level(state.rating), out = [];
    if (st.stage === 1 && L >= 2) {
      out.push(addMail(state, 'voss1'), addMail(state, 'ilk1'));
      state.board.unshift(storyJob(state, { type: 'delete', story: 's1', client: 'Ilk & Partners', target: 'halvane', diff: 4, pay: 4000,
        file: { name: 'TRIAL_INCIDENT_7.LOG', size: 4 } }));
      st.stage = 2;
    } else if (st.stage === 3 && L >= 3) {
      out.push(addMail(state, 'ilk2'));
      state.board.unshift(storyJob(state, { type: 'alter', story: 's2', client: 'Ilk & Partners', target: 'northgate', diff: 4, pay: 5000,
        rec: { id: 'odalys', name: 'Odalys Reyes', field: 'STATUS', value: 'WANTED' } }));
      st.stage = 4;
    } else if (st.stage === 6 && L >= 4) {
      out.push(addMail(state, 'choice'), addMail(state, 'ilk3'));
      state.board.unshift(
        storyJob(state, { type: 'purge', story: 'purge', group: 'finale', client: 'Quiet Hands', target: 'tess_core', diff: 8, pay: 15000 }),
        storyJob(state, { type: 'plant', story: 'release', group: 'finale', client: 'Ilk & Partners', target: 'audit', diff: 8, pay: 60000,
          file: { name: 'LOCUST.BIN', size: 16 } }));
      st.stage = 7;
    }
    return out;
  }
  function storyDone(state, c, ev) {
    const st = state.story;
    if (c.story === 's1') { ev.mail.push(addMail(state, 'voss2')); discover(state, ['quiet']); st.stage = 3; }
    if (c.story === 's2') {
      ev.mail.push(addMail(state, 'voss3'));
      state.board.unshift(storyJob(state, { type: 'steal', story: 's3', client: 'Quiet Hands', target: 'tessellate', diff: 4, pay: 3000,
        file: { name: 'INTERNAL_ROUTES.MAP', size: 8, reveals: ['tess_core', 'tess_vault'] } }));
      st.stage = 5;
    }
    if (c.story === 's3') st.stage = 6;
    if (c.story === 'release' || c.story === 'purge') {
      state.ending = c.story; st.stage = 8;
      if (!state.endings.includes(c.story)) state.endings.push(c.story);
      ev.mail.push(addMail(state, 'end_' + c.story)); ev.ending = c.story;
    }
  }

  // ---------- market ----------
  function buyTool(state, tool) {
    const T = D.TOOLS[tool], v = toolV(state, tool) + 1;
    if (!T || v > T.max) return { ok: false, why: 'Max version' };
    if (state.money < T.price[v]) return { ok: false, why: 'Not enough credits' };
    state.money -= T.price[v]; state.tools[tool] = v;
    return { ok: true, v };
  }
  function buyHardware(state, k) {
    const H = D.HARDWARE[k], l = state.rig[k] + 1;
    if (!H || l >= H.val.length) return { ok: false, why: 'Max level' };
    if (state.money < H.price[l]) return { ok: false, why: 'Not enough credits' };
    if (state.conn) return { ok: false, why: 'Disconnect first' };
    state.money -= H.price[l]; state.rig[k] = l;
    return { ok: true, level: l };
  }
  function deleteOwnFile(state, fid) {
    const n = state.files.length;
    if (state.active.some(c => c.file && c.file.id === fid)) return { ok: false, why: 'Needed for a job' };
    state.files = state.files.filter(f => f.id !== fid);
    return { ok: state.files.length < n };
  }

  // ---------- tutorial ----------
  const TUTORIAL = ['Open MAIL and read the welcome', 'Open JOBS and ACCEPT the test run', 'MAP: tap a RELAY, then PINNACLE, then CONNECT',
    'HOST: RUN KEYSMITH on the password', 'FILES: COPY SCOOP_DRAFT.TXT', 'LOGS: RUN SCRUB to erase your entry', 'DISCONNECT from Pinnacle',
    'JOBS: SUBMIT the test run'];
  function tutorialStep(state) {
    if (state.story.stage > 0) return -1;
    const job = state.active.find(c => c.tutorial) || state.board.find(c => c.tutorial);
    const p = state.servers.pinnacle, onP = state.conn && state.conn.target === 'pinnacle';
    if (!state.mail.some(m => m.key === 'welcome' && m.read)) return 0;
    if (!state.active.includes(job)) return 1;
    const have = state.files.some(f => f.id === job.file.id);
    if (!onP) return have ? 7 : 2;
    if (!state.conn.access) return 3;
    if (!have) return 4;
    if (mineLogs(p).length) return 5;
    return 6;
  }

  // ---------- save ----------
  const serialize = state => JSON.stringify(state);
  function deserialize(str) {
    const s = JSON.parse(str);
    if (!s || s.v !== 1 || !s.servers) throw new Error('bad save');
    if (s.conn) disconnect(s); // the line drops when the app is closed
    return s;
  }

  const Logic = { D, rng, int, pick, level, title, hw, toolV, toolRate, payFor, repFor, landCells, genWorld, newGame, newIdentity,
    addMail, chainCheck, connect, disconnect, discover, perLink, traceTotal, links, target, canStart, start, kill, rateOf, tick,
    advance, deleteFile, deleteRecord, alterRecord, transfer, readLogs, penalty, logAlive, refreshBoard, genContract, materialize,
    accept, abandon, check, submit, storyCheck, buyTool, buyHardware, deleteOwnFile, tutorialStep, serialize, deserialize,
    memUsed, storageUsed, mineLogs, stageOpen, LAYER_TOOL, LAYER_NAME, LAYER_STAGE, REC_FIELDS, TYPE_UNLOCK, TUTORIAL, MAX_HOPS, DAY, FF_RATE, DAMP, MODEM_TRACE };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
