// Root Access UI: a phone-sized terminal OS. Rules live in logic.js, content in data.js.
(() => {
  const L = Logic, D = Data, C = Pixel.C, I = Pixel.ICON;
  const KEY = 'root-access.save';
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = n => '$' + Math.floor(n).toLocaleString('en-US');
  const clock = t => { const d = Math.floor(t / 1440) + 1, m = Math.floor(t % 1440); return `D${d} ${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

  let S = load() || L.newGame();
  let app = 'mail', hostTab = 'sec', jobsTab = 'board', openMail = null, openJob = null, openRec = null;
  let chain = [], picked = null, ff = false, confirmReset = false, msg = '', msgUntil = 0;

  function load() { try { const s = localStorage.getItem(KEY); return s ? L.deserialize(s) : null; } catch (_) { return null; } }
  function save() { try { localStorage.setItem(KEY, L.serialize(S)); } catch (_) { /* storage full or blocked */ } }
  addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

  // ---------- dock ----------
  const ICONS = {
    map: ['..###..', '.#.#.#.', '#######', '#..#..#', '#######', '.#.#.#.', '..###..'],
    mail: ['#######', '##...##', '#.#.#.#', '#..#..#', '#.....#', '#######', '.......'],
    jobs: ['..###..', '..#.#..', '#######', '#.....#', '###.###', '#.....#', '#######'],
    host: ['#######', '#.....#', '#.#...#', '#..#..#', '#.#.###', '#.....#', '#######'],
    rig: ['#######', '#.....#', '#.#...#', '#.....#', '#######', '..###..', '.#####.'],
    shop: ['..#.#..', '...#...', '.#####.', '##.#.##', '#..#..#', '##.#.##', '.#####.'],
  };
  const APPS = ['map', 'mail', 'jobs', 'host', 'rig', 'shop'];
  $('dock').innerHTML = APPS.map(a => `<button data-app="${a}" aria-label="${a}"><canvas width="7" height="7"></canvas><span>${a}</span><span class="badge"></span></button>`).join('');
  for (const b of $('dock').children) {
    const g = b.querySelector('canvas').getContext('2d');
    Pixel.sprite(g, ICONS[b.dataset.app], 3, 3, { '#': C.lime });
    b.onclick = () => { open(b.dataset.app); };
  }
  function open(a) {
    if (a === 'host' && !S.conn) return;
    app = a; openMail = null; openJob = null; openRec = null; confirmReset = false;
    blip(); render();
  }

  // ---------- feedback ----------
  function blip() { Juice.sfx('key'); Juice.haptic('light'); }
  function say(text, ms = 2600) { msg = text; msgUntil = performance.now() + ms; renderHint(); }
  function center(el) { const r = (el || $('win')).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
  function sparkle(el, colors = [C.lime, C.mint, C.white]) { const [x, y] = center(el); Juice.burst(x, y, { color: colors }); }

  // ---------- top + hint ----------
  function renderTop() {
    $('clock').textContent = clock(S.time) + (ff ? ' ' + I.right + I.right : '');
    $('clock').classList.toggle('ff', ff);
    $('money').textContent = money(S.money);
    $('rank').textContent = L.title(S.rating);
    $('mute').textContent = Juice.muted ? I.soundOff : I.soundOn;
    const unread = S.mail.filter(m => !m.read).length;
    for (const b of $('dock').children) {
      b.classList.toggle('on', b.dataset.app === app);
      b.disabled = b.dataset.app === 'host' && !S.conn;
      b.querySelector('.badge').textContent = b.dataset.app === 'mail' && unread ? unread : b.dataset.app === 'jobs' && S.active.some(c => L.check(S, c)) ? I.check : '';
    }
  }
  function renderHint() {
    const h = $('hint'), step = L.tutorialStep(S);
    if (performance.now() < msgUntil) { h.className = 'info'; h.textContent = msg; return; }
    h.className = '';
    h.textContent = step >= 0 ? `Step ${step + 1}/8: ${L.TUTORIAL[step]}` : '';
  }
  $('clock').onclick = () => {
    if (S.conn) { say('Fast-forward only while offline'); Juice.sfx('error'); return; }
    ff = !ff; Juice.sfx(ff ? 'whoosh' : 'tap'); renderTop();
  };
  $('mute').onclick = () => { Juice.setMuted(!Juice.muted); renderTop(); Juice.sfx('tap'); };

  // ---------- windows ----------
  const typeLabel = { steal: 'Steal', delete: 'Delete', alter: 'Alter', wipe: 'Wipe', plant: 'Plant', trace: 'Trace', transfer: 'Transfer', purge: 'Purge' };
  const sname = id => S.servers[id] ? S.servers[id].name : '?';
  function describe(c) {
    const t = sname(c.target);
    switch (c.type) {
      case 'steal': return `Copy ${c.file.name} (${c.file.size} MB) from ${t} to your rig, then submit.`;
      case 'delete': return c.file ? `Delete the file ${c.file.name} on ${t}.` : `Delete the record of ${c.rec.name} at ${t}.`;
      case 'alter': return `At ${t}, set the ${c.rec.field} of ${c.rec.name} to ${c.rec.value}.`;
      case 'wipe': return `Wipe every file on the backup server ${t}.`;
      case 'plant': return `Upload ${c.file.name} (${c.file.size} MB, given to you) onto ${t}.`;
      case 'trace': return `Someone broke into ${t}. Read its logs, follow the SUSPECT entries back through the relays and find the intruder's gateway.`;
      case 'transfer': return `At ${t}, move ${money(c.xfer.amount)} from ${c.xfer.fromName} to account ${c.xfer.to} (${c.xfer.toName}).`;
      case 'purge': return 'Delete LOCUST.SRC on Tessellate Core, then wipe every file on Tessellate Vault.';
    }
    return '';
  }
  const stars = n => I.star.repeat(Math.min(5, Math.ceil(n / 1.6)));
  const jobTargets = () => new Set(S.active.flatMap(c => c.type === 'purge' ? ['tess_core', 'tess_vault'] : [c.target]));

  function render() {
    renderTop(); renderHint();
    const body = $('wbody'), top = body.scrollTop, keep = body.dataset.app === app + hostTab + jobsTab + openMail + openJob;
    $('wtitle').textContent = { map: 'World map', mail: 'Mail', jobs: 'Contracts', host: S.conn ? sname(S.conn.target) : 'Host', rig: 'Gateway', shop: 'Market' }[app];
    $('wsub').textContent = app === 'host' && S.conn ? 'Sec ' + S.servers[S.conn.target].sec : app === 'rig' ? `${L.storageUsed(S)}/${L.hw(S, 'storage')} MB` : '';
    body.innerHTML = VIEWS[app]();
    if (app === 'map') { body.prepend(mapc); fitMap(); }
    body.dataset.app = app + hostTab + jobsTab + openMail + openJob;
    body.scrollTop = keep ? top : 0;
    const step = L.tutorialStep(S);
    document.querySelectorAll('.glow').forEach(e => e.classList.remove('glow'));
    const tut = { 0: '[data-app=mail], [data-act=mail]', 1: '[data-app=jobs], [data-act=job], [data-act=accept]', 2: '[data-app=map], [data-act=pick][data-id^=relay_], [data-act=pick][data-id=pinnacle], [data-act=connect]',
      3: '[data-act=crack]', 4: '[data-act=tab][data-tab=files], [data-act=dl]', 5: '[data-act=tab][data-tab=logs], [data-act=scrub]', 6: '[data-act=disconnect]',
      7: '[data-app=jobs], [data-act=tabj][data-tab=active], [data-act=job], [data-act=submit]' }[step];
    if (tut) {
      // Glow only the first target that is on screen right now, in the order listed.
      for (const sel of tut.split(', ')) {
        const el = [...document.querySelectorAll(sel)].find(e => !e.disabled && !(e.dataset.act === 'pick' && chain.includes(e.dataset.id)));
        if (el && !(sel.includes('data-app') && app === el.dataset.app)) {
          if (step === 2 && sel.includes('relay_') && chain.some(id => id.startsWith('relay_'))) continue;
          if (step === 2 && sel.includes('pinnacle') && !chain.length) continue;
          if (step === 2 && sel.includes('connect') && !chain.includes('pinnacle')) continue;
          el.classList.add('glow'); break;
        }
      }
    }
    renderProcs(true);
  }

  const VIEWS = {
    map() {
      const known = Object.values(S.servers).filter(s => s.known && s.id !== 'gw');
      const order = { relay: 0, directory: 1, broker: 2 }, targets = jobTargets();
      known.sort((a, b) => (order[a.type] ?? 3) - (order[b.type] ?? 3) || a.sec - b.sec || a.name.localeCompare(b.name));
      if (S.conn) chain = S.conn.chain.slice(1);
      const ok = L.chainCheck(S, chain), tgt = chain.length ? S.servers[chain[chain.length - 1]] : null;
      const est = S.conn ? (tgt.monitor ? `Trace time ${Math.round(L.traceTotal(S))}s` : 'No monitor')
        : tgt && tgt.monitor ? `Trace time ${Math.round(tgt.monitor * L.MODEM_TRACE[S.rig.modem] * chain.length)}s` : tgt ? 'No monitor' : '';
      let h = `<div class="chain"><span class="muted">Chain:</span> You ${chain.map(id => '&gt; ' + esc(sname(id))).join(' ')}${chain.length ? '' : '<span class="muted"> &gt; tap nodes</span>'}</div>`;
      h += `<div class="chain muted">${chain.length ? Math.max(0, chain.length - 1) + ' relays. ' + est : 'Tap relays to bounce, the last pick is the target.'}</div>`;
      h += `<div class="row" style="margin-bottom:10px">${S.conn ? '<button class="btn red grow" data-act="disconnect">Disconnect</button>'
        : `<button class="btn ghost sm" data-act="undo" ${chain.length ? '' : 'disabled'}>${I.undo}</button><button class="btn ghost sm" data-act="clear" ${chain.length ? '' : 'disabled'}>${I.close}</button>
           <button class="btn grow" data-act="connect" ${ok.ok ? '' : 'disabled'}>Connect</button>`}</div>`;
      for (const s of known) {
        const i = chain.indexOf(s.id);
        h += `<button class="item ${i >= 0 ? 'sel' : ''}" data-act="pick" data-id="${s.id}" ${S.conn ? 'disabled' : ''}>
          <span class="tag t-${s.type}">${i >= 0 ? i + 1 : s.type.slice(0, 3)}</span><span class="grow">${esc(s.name)}${targets.has(s.id) ? ' <span class="warn">JOB</span>' : ''}</span>
          <span class="r muted">${s.sec ? 'Sec ' + s.sec : 'Open'}</span></button>`;
      }
      return h;
    },
    mail() {
      if (openMail) {
        const m = S.mail.find(x => x.id === openMail);
        return `<button class="btn ghost sm" data-act="back">${I.left} Inbox</button><div class="gap"></div>
          <p class="info">From: ${esc(m.from)}</p><p class="warn">${esc(m.subj)}</p><div class="mail">${esc(m.body)}</div>`;
      }
      if (!S.mail.length) return '<p class="muted">No mail.</p>';
      return S.mail.map(m => `<button class="item" data-act="mail" data-id="${m.id}"><span class="${m.read ? 'muted' : 'warn'}">${m.read ? I.check : I.star}</span>
        <span class="grow"><span class="info">${esc(m.from)}</span><br>${esc(m.subj)}</span><span class="r muted">D${Math.floor(m.at / 1440) + 1}</span></button>`).join('');
    },
    jobs() {
      const list = jobsTab === 'board' ? S.board : S.active;
      let h = `<div class="tabs"><button data-act="tabj" data-tab="board" class="${jobsTab === 'board' ? 'on' : ''}">Board ${S.board.length}</button>
        <button data-act="tabj" data-tab="active" class="${jobsTab === 'active' ? 'on' : ''}">Active ${S.active.length}/3</button></div>`;
      if (!list.length) h += `<p class="muted">${jobsTab === 'board' ? 'No offers. New contracts post at midnight: tap the clock to fast-forward.' : 'No active jobs. Pick one from the board.'}</p>`;
      for (const c of list) {
        const done = jobsTab === 'active' && L.check(S, c), left = c.deadline ? Math.max(0, c.deadline - S.time) : null;
        h += `<button class="item ${openJob === c.id ? 'sel' : ''}" data-act="job" data-id="${c.id}">
          <span class="grow"><span class="${c.story ? 'info' : 'warn'}">${typeLabel[c.type]}</span> ${esc(sname(c.target))}<br><span class="muted">${esc(c.client)} ${stars(c.diff)}</span></span>
          <span class="r">${money(c.pay)}<br>${done ? '<span class="good">Done ' + I.check + '</span>' : left !== null ? `<span class="muted">${(left / 1440).toFixed(1)}d</span>` : ''}</span></button>`;
        if (openJob === c.id) {
          h += `<div class="box"><p>${esc(describe(c))}</p><p class="muted">Target security ${S.servers[c.target].sec}. +${c.rep} rating.</p><div class="row">`;
          if (jobsTab === 'board') h += `<button class="btn grow" data-act="accept" data-id="${c.id}">Accept</button>`;
          else h += `<button class="btn grow" data-act="submit" data-id="${c.id}" ${done ? '' : 'disabled'}>Submit</button>${c.tutorial ? '' : `<button class="btn ghost sm" data-act="abandon" data-id="${c.id}">Drop</button>`}`;
          h += '</div></div>';
        }
      }
      return h;
    },
    host() {
      if (!S.conn) return '<p class="muted">Not connected.</p>';
      const t = L.target(S), c = S.conn;
      const tabs = [['sec', 'Security'], ['files', 'Files'], ...(t.records.length ? [['recs', 'Records']] : []), ['logs', 'Logs']];
      if (!tabs.some(x => x[0] === hostTab)) hostTab = 'sec';
      let h = `<div class="tabs">${tabs.map(([k, n]) => `<button data-act="tab" data-tab="${k}" class="${hostTab === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
      if (hostTab === 'sec') {
        h += `<p class="muted">IP ${t.ip}</p><p class="${c.access ? 'good' : 'warn'}">${c.access ? I.check + ' Access granted' : 'Access denied'}</p>`;
        if (!t.layers.length) h += `<p class="muted">${t.type === 'directory' ? 'Public directory. Its listings are now on your map.' : 'Open server, no security.'}</p>`;
        t.layers.forEach((Ly, i) => {
          const run = c.procs.find(p => p.layer === i), can = L.canStart(S, 'crack', i), tool = D.TOOLS[L.LAYER_TOOL[Ly.t]];
          h += `<div class="box ${Ly.broken ? 'done' : run ? 'live' : ''}"><div class="row"><span class="grow">${L.LAYER_NAME[Ly.t]} L${Ly.lvl}</span>
            <span class="${Ly.broken ? 'good' : 'muted'}">${Ly.broken ? 'Broken' : run ? 'Running' : 'Locked'}</span></div>
            <div class="code" data-layer="${i}">${layerCode(Ly, run)}</div>
            ${Ly.broken || run ? '' : `<button class="btn ${can.ok ? '' : 'ghost'}" style="width:100%" data-act="crack" data-i="${i}" ${can.ok ? '' : 'disabled'}>${can.ok ? 'Run ' + tool.name + ' v' + L.toolV(S, L.LAYER_TOOL[Ly.t]) : esc(can.why)}</button>`}</div>`;
        });
        h += `<div class="box"><div class="row"><span class="grow">Monitor</span><span class="${t.monitor ? 'bad' : 'muted'}">${t.monitor ? (c.trace ? 'Tracing!' : 'Armed') : 'None'}</span></div>
          <p class="muted" style="margin-top:6px">${t.monitor ? 'Attacking starts an active trace along your chain.' : 'Nobody is watching this box.'}</p>
          ${L.toolV(S, 'damper') ? (c.procs.some(p => p.kind === 'damp') ? '' : `<button class="btn ghost" style="width:100%" data-act="damp">Run Damper v${L.toolV(S, 'damper')}</button>`) : ''}</div>`;
        h += '<button class="btn red" style="width:100%" data-act="disconnect">Disconnect</button>';
        return h;
      }
      if (!c.access) return h + '<p class="warn">Access denied.</p><p class="muted">Break every security layer first.</p>';
      if (hostTab === 'files') {
        if (!t.files.length) h += '<p class="muted">No files.</p>';
        const jobFiles = new Set(S.active.map(j => j.file && j.file.id));
        for (const f of t.files.slice().sort((a, b) => jobFiles.has(b.id) - jobFiles.has(a.id))) {
          const mine = S.files.some(x => x.id === f.id), dl = c.procs.some(p => p.file === f.id), can = L.canStart(S, 'dl', f.id);
          h += `<div class="item"><span class="grow">${esc(f.name)}<br><span class="muted">${f.size} MB</span>${jobFiles.has(f.id) ? ' <span class="warn">JOB</span>' : ''}</span>
            <button class="btn sm" data-act="dl" data-id="${f.id}" ${can.ok ? '' : 'disabled'}>${mine ? I.check : dl ? '...' : 'Copy'}</button>
            <button class="btn red sm" data-act="del" data-id="${f.id}">Del</button></div>`;
        }
        const up = S.files.filter(f => !t.files.some(x => x.id === f.id));
        if (up.length) h += '<p class="info" style="margin-top:12px">Upload from your rig</p>';
        for (const f of up) {
          const can = L.canStart(S, 'ul', f.id);
          h += `<div class="item"><span class="grow">${esc(f.name)}<br><span class="muted">${f.size} MB</span></span>
            <button class="btn sm" data-act="ul" data-id="${f.id}" ${can.ok ? '' : 'disabled'}>${c.procs.some(p => p.file === f.id) ? '...' : 'Plant'}</button></div>`;
        }
        return h;
      }
      if (hostTab === 'recs') {
        for (const r of t.records) {
          const sel = openRec === r.id;
          const summary = t.type === 'bank' ? `#${r.acct} <span class="warn">${money(r.bal)}</span>` : Object.entries(r.f).map(([k, v]) => `${k} ${v}`).join(' ');
          h += `<button class="item ${sel ? 'sel' : ''}" data-act="rec" data-id="${r.id}"><span class="grow">${esc(r.name)}<br><span class="muted">${summary}</span></span></button>`;
          if (!sel) continue;
          h += '<div class="box">';
          if (t.type === 'bank') {
            for (const j of S.active.filter(j => j.type === 'transfer' && j.target === t.id && j.xfer.from === r.id))
              h += `<button class="btn" style="width:100%;margin-bottom:8px" data-act="xfer" data-id="${r.id}" data-to="${j.xfer.to}" data-amt="${j.xfer.amount}">Send ${money(j.xfer.amount)} to #${j.xfer.to}</button>`;
            h += `<button class="btn ghost" style="width:100%" data-act="xfer" data-id="${r.id}" data-to="self" data-amt="${Math.min(r.bal, 1000)}" ${r.bal ? '' : 'disabled'}>Take ${money(Math.min(r.bal, 1000))} (risky)</button>`;
          } else {
            for (const [k, opts] of Object.entries(L.REC_FIELDS[t.type])) {
              h += `<p class="muted">${k}</p><div class="row" style="flex-wrap:wrap;margin-bottom:8px">${opts.map(v => `<button class="btn sm ${r.f[k] === v ? '' : 'ghost'}" data-act="alter" data-id="${r.id}" data-k="${k}" data-v="${v}">${v}</button>`).join('')}</div>`;
            }
            h += `<button class="btn red" style="width:100%" data-act="delrec" data-id="${r.id}">Delete record</button>`;
          }
          h += '</div>';
        }
        return h;
      }
      // logs
      const trail = new Set(S.active.flatMap(j => j.trail || [])), can = L.canStart(S, 'scrub'), mine = L.mineLogs(t).length;
      h += `<p class="muted">Kept ${t.retention}h${t.audited ? ', audited' : ''}. ${mine ? `<span class="warn">${mine} entr${mine > 1 ? 'ies' : 'y'} point at you.</span>` : '<span class="good">Clean.</span>'}</p>`;
      if (mine) h += `<button class="btn" style="width:100%;margin-bottom:10px" data-act="scrub" ${can.ok ? '' : 'disabled'}>${can.ok ? 'Run Scrub v' + L.toolV(S, 'scrub') : esc(can.why)}</button>`;
      for (const l of t.logs.slice().reverse()) {
        const who = l.mine && !l.forged ? '<span class="warn">You</span>' : trail.has(l.id) ? '<span class="bad">Suspect</span>' : l.forged ? '<span class="muted">Forged</span>' : '';
        h += `<div class="box ${l.mine && !l.forged ? 'live' : ''}"><div class="row"><span class="grow muted">${clock(l.at)} ${esc(l.note)}</span>${who}</div>
          <div>From ${l.from}${l.to ? '<br>To ' + l.to : ''}</div></div>`;
      }
      return h;
    },
    rig() {
      const lv = L.level(S.rating), next = D.RATING_AT[lv];
      let h = `<div class="box"><p class="info">${esc(S.handle)} ${I.star} ${L.title(S.rating)}</p><p>Rating ${S.rating}${next !== undefined ? ' / ' + next : ''}</p>
        <p>Strikes <span class="${S.strikes ? 'bad' : 'good'}">${S.strikes}/3</span>${S.arrests ? ` <span class="muted">Arrests ${S.arrests}</span>` : ''}</p>
        <p>Jobs done ${S.stats.done}, investigations open <span class="${S.traces.length ? 'warn' : 'good'}">${S.traces.length}</span></p></div>`;
      h += '<p class="info">Hardware</p>';
      for (const [k, H] of Object.entries(D.HARDWARE)) h += `<div class="item"><span class="grow">${H.name} L${S.rig[k]}</span><span class="r">${H.val[S.rig[k]]} ${H.unit}</span></div>`;
      h += '<p class="info">Software</p>';
      for (const [k, T] of Object.entries(D.TOOLS)) if (L.toolV(S, k)) h += `<div class="item"><span class="grow">${T.name} v${L.toolV(S, k)}<br><span class="muted">${T.what}</span></span></div>`;
      h += `<p class="info">Storage ${L.storageUsed(S)}/${L.hw(S, 'storage')} MB</p>`;
      if (!S.files.length) h += '<p class="muted">Empty.</p>';
      for (const f of S.files) h += `<div class="item"><span class="grow">${esc(f.name)}<br><span class="muted">${f.size} MB</span></span><button class="btn red sm" data-act="rmfile" data-id="${f.id}">Del</button></div>`;
      if (S.endings.length) h += `<p class="info">Endings seen: ${S.endings.map(e => e === 'purge' ? 'Clean slate' : 'Great correction').join(', ')}</p>`;
      h += `<div class="gap"></div><button class="btn ghost" style="width:100%" data-act="reset">${confirmReset ? 'Tap again: burn this identity' : 'New identity (restart)'}</button>`;
      return h;
    },
    shop() {
      let h = '<p class="info">Software</p>';
      for (const [k, T] of Object.entries(D.TOOLS)) {
        const v = L.toolV(S, k), nv = v + 1, max = nv > T.max;
        h += `<div class="item"><span class="grow">${T.name} ${max ? 'v' + v : (v ? 'v' + v + ' ' + I.right + ' ' : '') + 'v' + nv}<br><span class="muted">${T.what}</span></span>
          <button class="btn sm" data-act="buyt" data-id="${k}" ${max || S.money < T.price[nv] || S.conn ? 'disabled' : ''}>${max ? 'Max' : money(T.price[nv])}</button></div>`;
      }
      h += '<p class="info" style="margin-top:12px">Hardware</p>';
      for (const [k, H] of Object.entries(D.HARDWARE)) {
        const l = S.rig[k] + 1, max = l >= H.val.length;
        h += `<div class="item"><span class="grow">${H.name} L${S.rig[k]}${max ? '' : ' ' + I.right + ' L' + l}<br><span class="muted">${max ? H.val[S.rig[k]] : H.val[l]} ${H.unit}</span></span>
          <button class="btn sm" data-act="buyh" data-id="${k}" ${max || S.money < H.price[l] || S.conn ? 'disabled' : ''}>${max ? 'Max' : money(H.price[l])}</button></div>`;
      }
      if (S.conn) h += '<p class="muted">Disconnect to install.</p>';
      return h;
    },
  };

  // Password characters resolve one by one; other layers fill a block meter.
  const NOISE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789#%&';
  function layerCode(Ly, run) {
    const f = Ly.broken ? 1 : run ? run.done / run.work : 0;
    const noise = () => NOISE[Math.random() * NOISE.length | 0];
    if (Ly.t === 'pass') {
      const n = Math.floor(f * Ly.len);
      return [...Ly.code].map((ch, i) => i < n ? `<span class="ok">${ch}</span>` : run ? noise() : '?').join('');
    }
    const cells = Ly.t === 'enc' ? 12 : 10, n = Math.floor(f * cells);
    return Array.from({ length: cells }, (_, i) => i < n ? '<span class="ok">' + (Ly.t === 'enc' ? '0' : '#') + '</span>' : run ? (Ly.t === 'enc' ? noise() : '-') : (Ly.t === 'enc' ? '?' : '-')).join('');
  }

  // ---------- running tools strip ----------
  let procKey = '';
  function renderProcs(force) {
    const c = S.conn, list = c ? c.procs : [];
    const key = (c ? c.id + (c.trace ? 'T' : '') : '') + list.map(p => p.id).join();
    const el = $('procs');
    if (force || key !== procKey) {
      procKey = key;
      let h = '';
      if (c && c.trace) h += '<div class="proc trace"><span class="nm" id="trn">Trace</span><span class="bar"><b id="trb"></b></span><span id="trs" style="width:56px;text-align:right;padding-right:8px"></span></div>';
      for (const p of list) h += `<div class="proc"><span class="nm">${p.kind === 'dl' ? 'Copy' : p.kind === 'ul' ? 'Upload' : D.TOOLS[p.tool].name + ' v' + p.v}</span><span class="bar"><b data-pid="${p.id}"></b></span><button data-kill="${p.id}" aria-label="Stop">${I.close}</button></div>`;
      if (c) h += `<div class="proc mem"><span class="nm muted">Mem ${list.length}/${L.hw(S, 'mem')}</span><span class="muted" style="flex:1">${list.length ? '' : 'Idle'}</span><button class="dis" data-dis="1">Disconnect</button></div>`;
      el.innerHTML = h;
      const dis = el.querySelector('[data-dis]'); if (dis) dis.onclick = () => doDisconnect();
      el.querySelectorAll('[data-kill]').forEach(b => { b.onclick = () => { L.kill(S, b.dataset.kill); Juice.sfx('tap'); save(); render(); }; });
    }
    for (const p of list) { const b = el.querySelector(`[data-pid="${p.id}"]`); if (b) b.style.width = (p.kind === 'damp' ? 100 : Math.min(100, p.done / p.work * 100)) + '%'; }
    if (c && c.trace) {
      const n = L.links(S), left = (n - c.trace.p) * L.perLink(S);
      $('trb').style.width = (c.trace.p / n * 100) + '%';
      $('trn').textContent = `Trace ${Math.floor(c.trace.p)}/${n}`;
      $('trs').textContent = Math.ceil(left) + 's';
    }
  }

  // ---------- map ----------
  const mapc = document.createElement('canvas');
  mapc.id = 'mapc'; mapc.width = 128; mapc.height = 64;
  const mg = mapc.getContext('2d');
  const land = document.createElement('canvas'); land.width = 128; land.height = 52;
  (() => {
    const g = land.getContext('2d'), M = D.MAP, at = (x, y) => M[y] && M[y][x] === '#';
    for (let y = 0; y < 52; y++) for (let x = 0; x < 128; x += 1) {
      const cx = x >> 1, cy = y >> 1;
      if (!at(cx, cy)) { if (x % 16 === 0 && y % 2 === 0 || y % 13 === 0 && x % 2 === 0) { g.fillStyle = C.ink; g.fillRect(x, y, 1, 1); } continue; }
      const edge = !at(cx - 1, cy) || !at(cx + 1, cy) || !at(cx, cy - 1) || !at(cx, cy + 1);
      g.fillStyle = edge ? C.green : Pixel.dither(x, y) > 0.5 ? C.forest : '#003000';
      g.fillRect(x, y, 1, 1);
    }
  })();
  const NODE = { relay: C.green, directory: C.sky, broker: C.white, corp: C.lime, bank: C.gold, uni: C.ice, gov: C.lilac, police: C.lilac, backup: C.peach, core: C.pink, drop: C.pink, gateway: C.white };
  function fitMap() {
    // Whole device pixels per map pixel, using the full window width (the canvas bleeds into the padding).
    const w = $('wbody').clientWidth - 4, dpr = devicePixelRatio || 1, k = Math.max(1, Math.floor(w * dpr / 128)) / dpr;
    mapc.style.width = 128 * k + 'px'; mapc.style.height = 64 * k + 'px';
    mapc.style.marginLeft = mapc.style.marginRight = Math.round((w - 128 * k) / 2 - 6) + 'px';
  }
  function line(g, x0, y0, x1, y1, color, upto = 1, dash) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), m = Math.round(n * upto);
    g.fillStyle = color;
    for (let i = 0; i <= m; i++) if (!dash || (i + dash) % 3) g.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 1, 1);
  }
  function drawMap(now) {
    const g = mg;
    g.fillStyle = C.black; g.fillRect(0, 0, 128, 64);
    g.drawImage(land, 0, 0);
    const ids = S.conn ? S.conn.chain : ['gw', ...chain], pts = ids.map(id => S.servers[id]);
    const flow = (now / 90 | 0) % 3;
    for (let i = 1; i < pts.length; i++) line(g, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y, S.conn ? C.lime : C.green, 1, S.conn ? 3 - flow : 0);
    // Active trace: red runs from the target back toward you, hop by hop.
    const tr = S.conn && S.conn.trace;
    if (tr) {
      const n = pts.length - 1;
      for (let k = 0; k < n; k++) {
        const a = pts[n - k], b = pts[n - k - 1], f = Math.max(0, Math.min(1, tr.p - k));
        if (f > 0) { line(g, a.x, a.y, b.x, b.y, C.red, f); line(g, a.x, a.y + 1, b.x, b.y + 1, C.maroon, f); }
        if (f > 0 && f < 1 && (now / 120 | 0) % 2) { g.fillStyle = C.white; g.fillRect(Math.round(a.x + (b.x - a.x) * f) - 1, Math.round(a.y + (b.y - a.y) * f) - 1, 3, 3); }
      }
    }
    for (const s of Object.values(S.servers)) {
      if (!s.known) continue;
      const inChain = ids.includes(s.id), big = s.type !== 'relay' || inChain;
      if (s.id === 'gw') {
        if ((now / 400 | 0) % 2) { g.fillStyle = C.gold; g.fillRect(s.x - 1, s.y - 1, 3, 3); } else { g.fillStyle = C.white; g.fillRect(s.x, s.y, 1, 1); }
        continue;
      }
      g.fillStyle = inChain ? C.white : NODE[s.type] || C.lime;
      if (big) g.fillRect(s.x - 1, s.y - 1, 3, 3); else g.fillRect(s.x, s.y, 2, 2);
      if (s.id === picked) { g.fillStyle = C.gold; for (const [dx, dy] of [[-3, -3], [2, -3], [-3, 2], [2, 2]]) g.fillRect(s.x + dx, s.y + dy, 2, 1); }
    }
    g.fillStyle = C.black; g.fillRect(0, 53, 128, 11);
    const p = picked && S.servers[picked];
    const label = tr ? `TRACE ${Math.floor(tr.p)}/${pts.length - 1}` : p ? p.name : 'TAP A NODE';
    Pixel.text(g, label.toUpperCase().slice(0, 18), 1, 55, 1, tr ? ((now / 250 | 0) % 2 ? C.red : C.peach) : C.mint);
  }
  mapc.addEventListener('pointerdown', e => {
    if (S.conn) return;
    const r = mapc.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 128, y = (e.clientY - r.top) / r.height * 64;
    let best = null, bd = 49;
    for (const s of Object.values(S.servers)) {
      if (!s.known || s.id === 'gw') continue;
      const d = (s.x - x) ** 2 + (s.y - y) ** 2;
      if (d < bd) { bd = d; best = s.id; }
    }
    if (best) toggle(best);
  });
  function toggle(id) {
    picked = id;
    const i = chain.indexOf(id);
    if (i >= 0) chain.splice(i, 1); else if (chain.length < L.MAX_HOPS + 1) chain.push(id);
    Juice.sfx('key', { pitch: 1 + chain.length * 0.08 }); Juice.haptic('light');
    render();
  }

  // ---------- actions ----------
  $('wbody').addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const id = b.dataset.id;
    const act = ACTS[b.dataset.act];
    if (act) { act(id, b); save(); }
  });
  const ACTS = {
    pick: id => toggle(id),
    undo() { chain.pop(); blip(); render(); },
    clear() { chain = []; blip(); render(); },
    connect() {
      const res = L.connect(S, chain);
      if (!res.ok) { say(res.why); Juice.sfx('error'); return; }
      Juice.sfx('modem'); Juice.haptic('medium');
      say(res.found.length ? `Connected. ${res.found.length} new addresses listed` : 'Connected to ' + sname(S.conn.target));
      hostTab = 'sec'; app = 'host'; render();
    },
    disconnect() { doDisconnect(); },
    tab(_, b) { hostTab = b.dataset.tab; openRec = null; if (hostTab === 'logs') { const f = L.readLogs(S); if (f.length) { say(`Logs reveal ${f.length} new address${f.length > 1 ? 'es' : ''}`); Juice.sfx('coin'); } } blip(); render(); },
    tabj(_, b) { jobsTab = b.dataset.tab; openJob = null; blip(); render(); },
    mail(id) { openMail = id; const m = S.mail.find(x => x.id === id); m.read = true; blip(); render(); $('wbody').scrollTop = 0; },
    back() { openMail = null; blip(); render(); },
    job(id) { openJob = openJob === id ? null : id; blip(); render(); },
    accept(id) {
      const res = L.accept(S, id);
      if (!res.ok) { say(res.why); Juice.sfx('error'); return; }
      Juice.sfx('coin'); say('Accepted. Target added to your map');
      jobsTab = 'active'; openJob = id; render();
    },
    submit(id, b) {
      const res = L.submit(S, id);
      if (!res.ok) { say(res.why); Juice.sfx('error'); return; }
      const [x, y] = center(b);
      Juice.sfx('win'); Juice.haptic('success'); Juice.burst(x, y, { color: [C.gold, C.lime, C.white] }); Juice.floatText(x, y - 30, '+' + money(res.pay));
      Juice.punch($('money'));
      openJob = null; if (!S.active.length) jobsTab = 'board';
      if (res.mail.length) { Juice.sfx('pop'); say(`${res.mail.length} new mail`); }
      if (res.ending) ending(res.ending);
      else if (res.levelUp) overlay('Rating up', `You are now ${L.title(S.rating)}. Harder, better-paid contracts are on the board.`, 'Nice', null, 'green');
      render();
    },
    abandon(id) { L.abandon(S, id); Juice.sfx('error'); say('Dropped (-2 rating)'); openJob = null; render(); },
    crack(_, b) { startTool('crack', +b.dataset.i); },
    damp() { startTool('damp'); },
    dl(id) { startTool('dl', id); },
    ul(id) { startTool('ul', id); },
    scrub() { startTool('scrub'); },
    del(id, b) { act(L.deleteFile(S, id), b, 'File deleted'); },
    delrec(id, b) { openRec = null; act(L.deleteRecord(S, id), b, 'Record deleted'); },
    rec(id) { openRec = openRec === id ? null : id; blip(); render(); },
    alter(id, b) { act(L.alterRecord(S, id, b.dataset.k, b.dataset.v), b, `${b.dataset.k} set to ${b.dataset.v}`); },
    xfer(id, b) { act(L.transfer(S, id, b.dataset.to, +b.dataset.amt), b, 'Transfer sent'); },
    rmfile(id) { const r = L.deleteOwnFile(S, id); if (!r.ok) { say(r.why || 'Cannot delete'); Juice.sfx('error'); } else blip(); render(); },
    buyt(id, b) { buy(L.buyTool(S, id), b, D.TOOLS[id].name); },
    buyh(id, b) { buy(L.buyHardware(S, id), b, D.HARDWARE[id].name); },
    reset() {
      if (!confirmReset) { confirmReset = true; Juice.sfx('error'); render(); return; }
      S = L.newIdentity(S); chain = []; ff = false; app = 'mail'; save(); Juice.sfx('whoosh'); render();
    },
  };
  function act(res, b, okText) {
    if (!res.ok) { say(res.why); Juice.sfx('error'); return; }
    Juice.sfx('hit'); Juice.haptic('medium'); sparkle(b, [C.red, C.peach, C.white]); say(okText);
    render();
  }
  function buy(res, b, name) {
    if (!res.ok) { say(res.why); Juice.sfx('error'); return; }
    Juice.sfx('coin'); Juice.haptic('success'); sparkle(b, [C.gold, C.lime]); say(name + ' installed');
    render();
  }
  function startTool(kind, arg) {
    const res = L.start(S, kind, arg);
    if (!res.ok) { say(res.why); Juice.sfx('error'); return; }
    Juice.sfx('tap'); Juice.haptic('light');
    if (res.traceStarted) { say('Monitor tripped: ACTIVE TRACE'); Juice.sfx('beep'); document.body.classList.add('flash'); setTimeout(() => document.body.classList.remove('flash'), 600); }
    render();
  }
  function doDisconnect() {
    const res = L.disconnect(S);
    if (!res.ok) return;
    Juice.sfx('whoosh'); Juice.haptic('light');
    say(!res.passive ? 'Disconnected clean' : res.clean ? 'Disconnected. They will notice, but your log is wiped' : 'Disconnected. Your log entry is still there!');
    document.body.classList.remove('alarm');
    app = 'map'; chain = []; save(); render();
  }

  // ---------- overlays ----------
  function overlay(title, text, btn, cb, kind) {
    const ov = $('ov');
    ov.className = 'overlay' + (kind === 'red' ? ' red' : '');
    ov.innerHTML = `<h2>${esc(title)}</h2><p>${esc(text)}</p><button class="btn">${esc(btn)}</button>`;
    ov.hidden = false;
    ov.querySelector('button').onclick = () => { ov.hidden = true; blip(); if (cb) cb(); render(); };
  }
  function ending(kind) {
    const purge = kind === 'purge';
    Juice.sfx('win');
    for (let i = 0; i < 4; i++) setTimeout(() => Juice.burst(innerWidth * Math.random(), innerHeight * 0.4, { color: purge ? [C.lime, C.mint, C.white] : [C.red, C.gold, C.white] }), i * 250);
    overlay(purge ? 'Clean slate' : 'The great correction', purge ? 'LOCUST is gone, backups and all. The Quiet Hands owe you one. The board stays open: your career goes on.'
      : 'LOCUST is loose and Tessellate holds the pen. You are rich. The board stays open: your career goes on.', 'Continue', null, purge ? 'green' : 'red');
  }
  function caught(e) {
    ff = false;
    Juice.sfx('lose'); Juice.haptic('error'); Juice.shake(document.body, 14);
    document.body.classList.remove('alarm'); document.body.classList.add('flash'); setTimeout(() => document.body.classList.remove('flash'), 600);
    chain = []; if (app === 'host') app = 'map';
    if (e.arrested) {
      overlay('Arrested', `Three strikes. Agents seized your gateway. ${S.handle} is finished, but a new identity is waiting.`, 'New identity', () => { S = L.newIdentity(S); app = 'mail'; save(); }, 'red');
    } else {
      overlay('Traced', `${e.why === 'active' ? 'The active trace reached your gateway.' : 'Investigators followed your logs home.'} Fine ${money(e.fine)}, -12 rating. Strike ${e.strikes}/3.`, 'Lie low', null, 'red');
    }
  }
  function boot() {
    const has = S.stats.done || S.story.stage || S.mail.some(m => m.read);
    $('ov').className = 'overlay';
    $('ov').innerHTML = `<div id="logo">ROOT<br>ACCESS</div><p class="muted">Contract intrusion for hire. Bounce, crack, steal, scrub. Never get traced.</p>
      <button class="btn" id="bootb">${has ? 'Resume' : 'Boot'}</button><p class="muted blink">${I.play} ${has ? clock(S.time) + ' ' + money(S.money) : 'New operator'}</p>`;
    $('ov').hidden = false;
    $('bootb').onclick = () => { $('ov').hidden = true; Juice.sfx('modem'); Juice.haptic('medium'); render(); };
  }

  // ---------- loop ----------
  let mailCount = S.mail.length, last = performance.now(), saveAt = 0, beepAt = 0, codeAt = 0, lastTop = '';
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if ($('ov').hidden) {
      const ev = L.tick(S, dt, ff);
      handle(ev);
    }
    const c = S.conn;
    // Trace alarm: beeps speed up as the trace closes in; red frame in the last quarter.
    if (c && c.trace) {
      const f = c.trace.p / L.links(S);
      if (now > beepAt) { Juice.sfx('beep', { pitch: 1 + f * 0.6 }); beepAt = now + 1200 - f * 1050; if (f > 0.75) Juice.haptic('light'); }
      document.body.classList.toggle('alarm', f > 0.75);
    }
    if (app === 'map') drawMap(now);
    if (app === 'host' && hostTab === 'sec' && c && now > codeAt) {
      codeAt = now + 90;
      const t = L.target(S);
      let typing = false;
      document.querySelectorAll('[data-layer]').forEach(el => {
        const i = +el.dataset.layer, run = c.procs.find(p => p.layer === i);
        if (run) { el.innerHTML = layerCode(t.layers[i], run); typing = true; }
      });
      if (typing && Math.random() < 0.5) Juice.sfx('key', { volume: 0.5, pitch: 0.8 + Math.random() * 0.6 });
    }
    renderProcs(false);
    const top = clock(S.time) + S.money;
    if (top !== lastTop) { lastTop = top; renderTop(); }
    if (msg && now > msgUntil) { msg = ''; renderHint(); }
    if (now > saveAt) { saveAt = now + 4000; save(); }
    requestAnimationFrame(frame);
  }
  function handle(ev) {
    if (!ev.length) return;
    let redraw = false;
    for (const e of ev) {
      if (e.type === 'day') { if (S.story.stage >= 1) say('New day: the board refreshed'); redraw = true; continue; }
      redraw = true;
      if (e.type === 'broken') { Juice.sfx('coin'); Juice.haptic('medium'); const el = document.querySelector(`[data-layer="${e.layer}"]`); if (el) sparkle(el); say(L.LAYER_NAME[L.target(S).layers[e.layer].t] + ' broken'); }
      if (e.type === 'access') { Juice.sfx('win'); say('Access granted'); }
      if (e.type === 'copied') { Juice.sfx('pop'); say(e.file.name + ' copied'); }
      if (e.type === 'found') { if (e.ids.length) { Juice.sfx('coin'); say(`File holds ${e.ids.length} new address${e.ids.length > 1 ? 'es' : ''}`); } }
      if (e.type === 'installed') { Juice.sfx('win'); say(`${D.TOOLS[e.tool].name} v${e.v} installed`); }
      if (e.type === 'planted') { Juice.sfx('pop'); say(e.file.name + ' planted'); }
      if (e.type === 'scrubbed') { Juice.sfx('whoosh'); say(e.forged ? 'Log entries forged' : 'Your log entries are gone'); sparkle(null, [C.mint, C.white]); }
      if (e.type === 'hop') { Juice.sfx('error'); Juice.shake($('win'), 4); }
      if (e.type === 'caught') caught(e);
      if (e.type === 'passiveLost') Juice.haptic('success');
    }
    if (S.mail.length > mailCount) { ff = false; Juice.sfx('pop'); say('New mail'); }
    mailCount = S.mail.length;
    if (redraw) { save(); render(); }
  }

  render();
  boot();
  requestAnimationFrame(frame);
})();
