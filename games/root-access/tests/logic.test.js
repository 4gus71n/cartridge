const test = require('node:test');
const assert = require('node:assert');
const L = require('../web/logic.js');
const D = L.D;

// Run the clock in 0.25 s steps until cond() or a timeout (real seconds).
function run(s, cond, max = 600, ff = false) {
  const ev = [];
  for (let t = 0; t < max && !cond(); t += 0.25) ev.push(...L.tick(s, 0.25, ff));
  return ev;
}
// Break every layer of the connected target with whatever tools the rig has.
function breakIn(s) {
  const t = L.target(s);
  while (!s.conn.access) {
    t.layers.forEach((_, i) => L.start(s, 'crack', i));
    const ev = run(s, () => !s.conn || s.conn.procs.every(p => p.kind === 'damp'), 300);
    if (!s.conn) return ev;
  }
  return [];
}
const maxed = s => { s.money = 1e7; for (const k of Object.keys(D.TOOLS)) while (L.buyTool(s, k).ok); for (const k of Object.keys(D.HARDWARE)) while (L.buyHardware(s, k).ok); };
const relays = (s, n) => Object.values(s.servers).filter(x => x.type === 'relay').slice(0, n).map(x => { x.known = true; return x.id; });

test('world generation is seeded, complete and on land', () => {
  const a = L.newGame(7), b = L.newGame(7), c = L.newGame(8);
  assert.strictEqual(JSON.stringify(a.servers), JSON.stringify(b.servers));
  assert.notStrictEqual(JSON.stringify(a.servers), JSON.stringify(c.servers));
  const S = Object.values(a.servers);
  assert.strictEqual(S.length, 1 + D.ORGS.length + D.RELAY_NAMES.length);
  for (const s of S) {
    assert.strictEqual(D.MAP[(s.y - 1) / 2][(s.x - 1) / 2], '#', s.id + ' on land');
    assert.match(s.ip, /^\d+\.\d+\.\d+\.\d+$/);
  }
  assert.strictEqual(new Set(S.map(s => s.ip)).size, S.length, 'unique ips');
  assert.deepStrictEqual(a.servers.audit.layers.map(l => l.t + l.lvl), ['pass4', 'enc4', 'fw3', 'proxy2']);
  assert.ok(a.servers.audit.audited && !a.servers.pinnacle.audited);
  assert.strictEqual(a.servers.pinnacle.monitor, 0);
  assert.ok(a.servers.halvane.monitor > a.servers.sable.monitor, 'higher security traces faster');
  assert.ok(a.servers.tess_core.hidden && !a.servers.tess_core.known);
  assert.ok(a.servers.tess_core.files.some(f => f.story === 'locust'));
});

test('bounce chain validity', () => {
  const s = L.newGame(1), [r1, r2] = relays(s, 2);
  assert.ok(L.chainCheck(s, [r1, r2, 'pinnacle']).ok);
  assert.strictEqual(L.chainCheck(s, []).ok, false);
  assert.match(L.chainCheck(s, [r1, r1, 'pinnacle']).why, /twice/);
  assert.match(L.chainCheck(s, ['tess_core']).why, /not known/);
  assert.match(L.chainCheck(s, ['gw', 'pinnacle']).why, /Unknown/);
  const many = relays(s, 10);
  assert.match(L.chainCheck(s, [...many, 'pinnacle']).why, /Max/);
  const res = L.connect(s, [r1, r2, 'pinnacle']);
  assert.ok(res.ok);
  assert.strictEqual(L.connect(s, ['pinnacle']).ok, false, 'one line at a time');
  // Every hop logged its neighbours.
  const l1 = s.servers[r1].logs.at(-1), lt = s.servers.pinnacle.logs.at(-1);
  assert.strictEqual(l1.from, s.servers.gw.ip); assert.strictEqual(l1.to, s.servers[r2].ip);
  assert.strictEqual(lt.from, s.servers[r2].ip); assert.strictEqual(lt.to, null);
});

test('directories reveal their region', () => {
  const s = L.newGame(3);
  const before = Object.values(s.servers).filter(x => x.known).length;
  const res = L.connect(s, ['dir_na']);
  assert.ok(res.found.length > 0);
  assert.ok(Object.values(s.servers).filter(x => x.known).length > before);
  assert.ok(!s.servers.tess_core.known, 'hidden servers stay hidden');
  assert.ok(s.servers.dir_eu.known, 'directories list each other');
});

test('trace time grows with chain length, modem and damper', () => {
  const s = L.newGame(4), rs = relays(s, 3);
  s.servers.halvane.known = true;
  L.connect(s, ['halvane']);
  const one = L.traceTotal(s);
  L.disconnect(s);
  L.connect(s, [...rs, 'halvane']);
  const four = L.traceTotal(s);
  assert.ok(Math.abs(four - one * 4) < 1e-9, 'time is per link');
  L.disconnect(s);
  s.rig.modem = 3;
  L.connect(s, [...rs, 'halvane']);
  assert.ok(L.traceTotal(s) > four);
  s.tools.damper = 2;
  assert.ok(L.start(s, 'damp').ok);
  assert.ok(Math.abs(L.traceTotal(s) - four * 1.2 * 1.55) < 1e-9);
});

test('security layers need the right tool version, open in order, and faster with upgrades', () => {
  const s = L.newGame(5);
  s.servers.halvane.known = true;
  L.connect(s, [...relays(s, 4), 'halvane']);
  assert.match(L.canStart(s, 'crack', 0).why, /Keysmith v2/);
  assert.match(L.canStart(s, 'crack', 1).why, /earlier/);
  s.tools.keysmith = 2; s.tools.unravel = 2; s.tools.breach = 1;
  assert.ok(L.start(s, 'crack', 0).ok);
  assert.ok(s.conn.trace, 'attacking a monitored server starts the active trace');
  assert.match(L.canStart(s, 'crack', 0).why, /Running/);
  assert.match(L.canStart(s, 'dl', s.servers.halvane.files[0].id).why, /Memory|access/);
  run(s, () => s.servers.halvane.layers[0].broken);
  assert.ok(L.start(s, 'crack', 1).ok);
  run(s, () => s.servers.halvane.layers[1].broken);
  assert.ok(L.start(s, 'crack', 2).ok);
  run(s, () => s.conn.access);
  assert.ok(s.conn && s.conn.access);
  // Rates: higher versions and CPU are faster.
  const base = L.toolRate(s, 1); s.rig.cpu = 3;
  assert.ok(L.toolRate(s, 1) > base && L.toolRate(s, 3) > L.toolRate(s, 1));
  // Stage 2 layers (firewall + proxy) run in parallel.
  const s2 = L.newGame(5); maxed(s2); s2.servers.orrin.known = true;
  L.connect(s2, ['orrin']);
  breakInStage(s2, 2);
  assert.ok(L.start(s2, 'crack', 2).ok && L.start(s2, 'crack', 3).ok);
  // Layers re-arm after disconnect.
  L.disconnect(s2);
  assert.ok(s2.servers.orrin.layers.every(l => !l.broken));
});
function breakInStage(s, stage) {
  const t = L.target(s);
  t.layers.forEach((l, i) => { if (L.LAYER_STAGE[l.t] < stage) l.broken = true; void i; });
}

test('memory limits running tools', () => {
  const s = L.newGame(6); maxed(s); s.rig.mem = 1; s.servers.orrin.known = true;
  L.connect(s, ['orrin']);
  breakInStage(s, 2);
  assert.ok(L.start(s, 'crack', 2).ok && L.start(s, 'crack', 3).ok);
  assert.match(L.canStart(s, 'damp').why, /Memory/);
  L.kill(s, s.conn.procs[0].id);
  assert.ok(L.start(s, 'damp').ok);
});

test('active trace completing = caught: fine, rating loss, strike, disconnected', () => {
  const s = L.newGame(9); s.money = 1000; s.rating = 30;
  s.tools.keysmith = 2; s.tools.unravel = 2; s.tools.breach = 1;
  s.servers.halvane.known = true;
  L.connect(s, ['halvane']);
  L.start(s, 'crack', 0);
  const ev = run(s, () => !s.conn, 200);
  const caught = ev.find(e => e.type === 'caught');
  assert.ok(caught && caught.why === 'active');
  assert.strictEqual(s.strikes, 1); assert.strictEqual(s.money, 750); assert.strictEqual(s.rating, 18);
  assert.strictEqual(s.traces.length, 0, 'no passive trace on top');
});

test('three strikes = arrested; new identity resets the career', () => {
  const s = L.newGame(10);
  L.penalty(s, 'x'); L.penalty(s, 'x');
  assert.ok(!s.arrested);
  assert.ok(L.penalty(s, 'x').arrested);
  const n = L.newIdentity(s);
  assert.strictEqual(n.arrests, 1); assert.strictEqual(n.identity, 2); assert.strictEqual(n.strikes, 0); assert.strictEqual(n.money, 300);
});

test('strikes fade after five clean days', () => {
  const s = L.newGame(11); L.penalty(s, 'x');
  L.advance(s, 4 * L.DAY); assert.strictEqual(s.strikes, 1);
  L.advance(s, 2 * L.DAY); assert.strictEqual(s.strikes, 0);
});

// Steal a file from Pinnacle through `chain`, optionally scrub, then disconnect.
function pinnacleJob(seed, chain, scrub) {
  const s = L.newGame(seed);
  const job = s.board[0];
  L.accept(s, job.id);
  L.connect(s, [...chain(s), 'pinnacle']);
  breakIn(s);
  L.start(s, 'dl', job.file.id);
  run(s, () => s.files.length);
  if (scrub) { L.start(s, 'scrub'); run(s, () => !L.mineLogs(s.servers.pinnacle).length); }
  L.disconnect(s);
  return s;
}

test('passive trace: unwiped logs walk back to you', () => {
  const s = pinnacleJob(12, s => relays(s, 1), false);
  s.servers.relay_gull.retention = 99;
  assert.strictEqual(s.traces.length, 1);
  const ev = L.advance(s, 3 * L.DAY);
  assert.ok(ev.some(e => e.type === 'passiveHop'));
  assert.ok(ev.some(e => e.type === 'passiveCaught'));
  assert.strictEqual(s.strikes, 1);
  assert.ok(s.mail.some(m => /names a suspect/.test(m.subj)));
});

test('passive trace: scrubbed target log stops it cold', () => {
  const s = pinnacleJob(13, s => relays(s, 1), true);
  const ev = L.advance(s, 3 * L.DAY);
  assert.ok(ev.some(e => e.type === 'passiveLost' && e.at === 'pinnacle'));
  assert.strictEqual(s.strikes, 0);
});

test('passive trace: relays that rotate their logs lose the trail', () => {
  const s = pinnacleJob(14, s => relays(s, 2), false);
  for (const id of ['relay_gull', 'relay_moth']) s.servers[id].retention = 4;
  const ev = L.advance(s, 3 * L.DAY);
  const lost = ev.find(e => e.type === 'passiveLost');
  assert.ok(lost && lost.at.startsWith('relay_'));
  assert.strictEqual(s.strikes, 0);
});

test('audited logs need Scrub v2, which forges instead of deleting', () => {
  const s = L.newGame(15); maxed(s); s.tools.scrub = 1; s.servers.orrin.known = true;
  L.connect(s, ['orrin']);
  breakIn(s);
  assert.match(L.canStart(s, 'scrub').why, /Scrub v2/);
  s.tools.scrub = 2;
  L.start(s, 'scrub');
  run(s, () => !L.mineLogs(s.servers.orrin).length);
  const mine = s.servers.orrin.logs.filter(l => l.mine);
  assert.ok(mine.length && mine.every(l => l.forged && l.from !== s.servers.gw.ip));
  assert.ok(!L.logAlive(s, s.servers.orrin, s.conn.id));
});

test('downloads take size / bandwidth and respect storage', () => {
  const s = L.newGame(16); const job = s.board[0];
  L.accept(s, job.id); L.connect(s, ['pinnacle']); breakIn(s);
  L.start(s, 'dl', job.file.id);
  const t0 = s.time; run(s, () => s.files.length);
  assert.ok(Math.abs(s.time - t0 - job.file.size) <= 0.5, 'modem 1 = 1 MB/s');
  const big = s.servers.pinnacle.files.find(f => f.id !== job.file.id);
  big.size = 999;
  assert.match(L.canStart(s, 'dl', big.id).why, /Storage/);
});

test('tutorial steps advance in order and pay out', () => {
  const s = L.newGame(17);
  assert.strictEqual(L.tutorialStep(s), 0);
  s.mail[0].read = true; assert.strictEqual(L.tutorialStep(s), 1);
  const job = s.board[0]; L.accept(s, job.id); assert.strictEqual(L.tutorialStep(s), 2);
  L.connect(s, ['relay_gull', 'pinnacle']); assert.strictEqual(L.tutorialStep(s), 3);
  breakIn(s); assert.strictEqual(L.tutorialStep(s), 4);
  L.start(s, 'dl', job.file.id); run(s, () => s.files.length); assert.strictEqual(L.tutorialStep(s), 5);
  L.start(s, 'scrub'); run(s, () => !L.mineLogs(s.servers.pinnacle).length); assert.strictEqual(L.tutorialStep(s), 6);
  L.disconnect(s); assert.strictEqual(L.tutorialStep(s), 7);
  const res = L.submit(s, job.id);
  assert.ok(res.ok); assert.strictEqual(s.money, 800); assert.strictEqual(L.tutorialStep(s), -1);
  assert.strictEqual(s.board.length, 5, 'board opens');
  assert.ok(s.files.every(f => f.id !== job.file.id), 'stolen file delivered');
});

// Complete any generated contract with a maxed rig. Returns the state after submit.
function solve(s, c) {
  L.accept(s, c.id);
  const t = s.servers[c.target];
  L.connect(s, [...relays(s, 4), c.target]);
  L.start(s, 'damp');
  breakIn(s);
  assert.ok(s.conn && s.conn.access, c.type + ' access');
  if (c.type === 'steal') { L.start(s, 'dl', c.file.id); run(s, () => s.files.some(f => f.id === c.file.id)); }
  if (c.type === 'delete') c.file ? L.deleteFile(s, c.file.id) : L.deleteRecord(s, c.rec.id);
  if (c.type === 'alter') L.alterRecord(s, c.rec.id, c.rec.field, c.rec.value);
  if (c.type === 'wipe') for (const f of t.files.slice()) L.deleteFile(s, f.id);
  if (c.type === 'plant') { L.start(s, 'ul', c.file.id); run(s, () => t.files.some(f => f.id === c.file.id)); }
  if (c.type === 'transfer') assert.ok(L.transfer(s, c.xfer.from, c.xfer.to, c.xfer.amount).ok);
  if (c.type === 'trace') {
    // Follow the logs back: the suspect entry on each server names the previous hop.
    const byIp = {}; for (const x of Object.values(s.servers)) byIp[x.ip] = x.id;
    for (let hop = 0; hop < 5 && !L.check(s, c); hop++) {
      L.readLogs(s);
      const entry = L.target(s).logs.find(l => c.trail.includes(l.id));
      const prev = byIp[entry.from];
      assert.ok(s.servers[prev].known, 'reading the log revealed ' + prev);
      if (s.servers[prev].type === 'gateway') break;
      L.disconnect(s); L.connect(s, [prev]); breakIn(s);
    }
  }
  assert.ok(L.check(s, c), c.type + ' complete');
  L.disconnect(s);
  return L.submit(s, c.id);
}

test('every job type generates, is incomplete at first, and completes', () => {
  for (const type of Object.keys(L.TYPE_UNLOCK)) {
    for (const diff of [1, 4, 8]) {
      const s = L.newGame(100 + diff); maxed(s); s.rating = 300;
      const c = L.genContract(s, L.rng(diff * 13), type, diff);
      assert.strictEqual(c.type, type);
      assert.ok(c.pay > 0 && c.deadline > s.time);
      assert.ok(L.D.ORGS.find(o => o.id === c.target), 'targets an org');
      s.board.push(c);
      if (type !== 'wipe') { L.accept(s, c.id); assert.ok(!L.check(s, c), type + ' not done yet'); s.board.push(c); s.active = []; }
      const money = s.money, res = solve(s, c);
      assert.ok(res.ok, type + ' submit');
      assert.strictEqual(s.money, money + c.pay + (type === 'transfer' ? 0 : 0));
    }
  }
});

test('contract difficulty, security and pay scale with rating; types unlock', () => {
  const s = L.newGame(20);
  const r = L.rng(5);
  const low = Array.from({ length: 40 }, () => L.genContract(s, r));
  assert.ok(low.every(c => c.diff <= 2 && ['steal', 'delete', 'alter'].includes(c.type)));
  assert.ok(low.every(c => s.servers[c.target].sec <= 1));
  s.rating = 90;
  const high = Array.from({ length: 60 }, () => L.genContract(s, r));
  assert.ok(high.some(c => c.type === 'transfer') && high.some(c => c.type === 'wipe'));
  assert.ok(Math.max(...high.map(c => c.pay)) > Math.max(...low.map(c => c.pay)));
  assert.ok(L.payFor(8, 'steal') > L.payFor(4, 'steal') && L.payFor(4, 'steal') > L.payFor(1, 'steal'));
  assert.strictEqual(L.level(0), 1); assert.strictEqual(L.level(8), 2); assert.strictEqual(L.level(300), 8);
  assert.strictEqual(L.title(300), 'Root');
});

test('deadlines expire with a rating hit; abandoning costs rating', () => {
  const s = L.newGame(21); s.story.stage = 1; s.rating = 20; L.refreshBoard(s);
  const [a, b] = s.board; L.accept(s, a.id); L.accept(s, b.id);
  assert.ok(L.abandon(s, b.id).ok); assert.strictEqual(s.rating, 18);
  const ev = L.advance(s, 10 * L.DAY);
  assert.ok(ev.some(e => e.type === 'expired')); assert.strictEqual(s.rating, 14);
  assert.strictEqual(s.board.length, 5, 'board refreshed at midnight');
});

test('economy: buying tools and hardware', () => {
  const s = L.newGame(22);
  assert.match(L.buyTool(s, 'unravel').why, /credits/);
  s.money = 900;
  assert.ok(L.buyTool(s, 'unravel').ok); assert.strictEqual(s.money, 100); assert.strictEqual(s.tools.unravel, 1);
  s.money = 1e6;
  while (L.buyTool(s, 'keysmith').ok);
  assert.strictEqual(s.tools.keysmith, 4); assert.match(L.buyTool(s, 'keysmith').why, /Max/);
  assert.ok(L.buyHardware(s, 'mem').ok); assert.strictEqual(L.hw(s, 'mem'), 3);
  L.connect(s, ['pinnacle']); assert.match(L.buyHardware(s, 'cpu').why, /Disconnect/);
});

test('bank: stealing to your own account pays and is noticed', () => {
  const s = L.newGame(23); maxed(s); s.servers.ferro.known = true; const m = s.money;
  L.connect(s, ['ferro']); breakIn(s);
  const acct = s.servers.ferro.records[0];
  assert.match(L.transfer(s, acct.id, 'self', acct.bal + 1).why, /funds/);
  assert.ok(L.transfer(s, acct.id, 'self', 500).ok);
  assert.strictEqual(s.money, m + 500);
  assert.ok(L.disconnect(s).passive);
});

test('story: rating unlocks the arc, files reveal hidden servers, two endings', () => {
  for (const side of ['purge', 'release']) {
    const s = L.newGame(30); maxed(s);
    s.mail[0].read = true;
    s.story.stage = 1; s.rating = 8;
    L.storyCheck(s);
    const s1 = s.board.find(c => c.story === 's1');
    assert.ok(s1 && s.mail.some(m => m.key === 'ilk1'));
    assert.ok(solve(s, s1).ok);
    assert.ok(s.servers.quiet.known && s.story.stage === 3);
    // The drop server gives a free Damper.
    s.tools.damper = 0;
    L.connect(s, ['quiet']); breakIn(s);
    L.start(s, 'dl', s.servers.quiet.files.find(f => f.pkg).id); run(s, () => s.tools.damper);
    assert.strictEqual(s.tools.damper, 1); L.disconnect(s); maxed(s);
    s.rating = Math.max(s.rating, 24); L.storyCheck(s);
    const s2 = s.board.find(c => c.story === 's2');
    assert.ok(solve(s, s2).ok);
    const s3 = s.board.find(c => c.story === 's3');
    assert.ok(!s.servers.tess_core.known);
    assert.ok(solve(s, s3).ok);
    assert.ok(s.servers.tess_core.known && s.servers.tess_vault.known, 'route map reveals the core');
    s.rating = Math.max(s.rating, 50); L.storyCheck(s);
    const fin = s.board.filter(c => c.group === 'finale');
    assert.strictEqual(fin.length, 2);
    const mine = fin.find(c => c.story === side);
    L.accept(s, mine.id); s.active = s.active.filter(c => c !== mine); s.board.push(mine);
    assert.ok(!s.board.some(c => c.group === 'finale' && c !== mine), 'accepting one side cancels the other');
    if (side === 'purge') {
      L.accept(s, mine.id);
      L.connect(s, [...relays(s, 4), 'tess_core']); L.start(s, 'damp'); breakIn(s);
      L.deleteFile(s, s.servers.tess_core.files.find(f => f.story === 'locust').id);
      L.disconnect(s);
      assert.ok(!L.check(s, mine), 'vault still holds a copy');
      L.connect(s, [...relays(s, 4), 'tess_vault']); L.start(s, 'damp'); breakIn(s);
      for (const f of s.servers.tess_vault.files.slice()) L.deleteFile(s, f.id);
      L.disconnect(s);
      const res = L.submit(s, mine.id);
      assert.strictEqual(res.ending, 'purge');
    } else {
      const res = solve(s, mine);
      assert.strictEqual(res.ending, 'release'); assert.strictEqual(res.pay, 60000);
    }
    assert.strictEqual(s.ending, side);
    assert.ok(s.mail.some(m => m.key === 'end_' + side));
  }
});

test('save/load round-trip; a live connection drops on load', () => {
  const s = L.newGame(40);
  const job = s.board[0]; L.accept(s, job.id);
  L.connect(s, ['relay_gull', 'pinnacle']); breakIn(s);
  L.start(s, 'dl', job.file.id); run(s, () => s.files.length);
  const copy = L.deserialize(L.serialize(s));
  assert.strictEqual(copy.conn, null);
  assert.strictEqual(copy.traces.length, 1, 'noticed theft still gets investigated');
  L.disconnect(s);
  assert.deepStrictEqual(JSON.parse(L.serialize(copy)), JSON.parse(L.serialize(s)));
  assert.throws(() => L.deserialize('{"v":0}'));
});

test('fast-forward runs the clock 60x when idle, never while connected', () => {
  const s = L.newGame(41), t0 = s.time;
  L.tick(s, 1, true); assert.strictEqual(s.time, t0 + 60);
  L.connect(s, ['pinnacle']); L.tick(s, 1, true); assert.strictEqual(s.time, t0 + 61);
});
