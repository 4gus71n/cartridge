# Root Access (ES: Acceso Root)

A hacking-career sim on a phone-sized retro terminal. Take contracts from the Kestrel Exchange broker, bounce
your connection through relays, crack security layers with tools you buy and upgrade, do the job, scrub your
access logs and disconnect before the trace reaches you. A short story about LOCUST, a program that silently
edits any database, ends with a choice between two sides. Text is English only (store ES fields say "En inglés.").

All names, factions, story, tools and UI are original. Only the genre's mechanics are shared with classic hacking sims.

## Controls (touch)
- Dock: MAP, MAIL, JOBS, HOST (while connected), RIG, SHOP.
- MAP: tap nodes on the map or in the list to build the bounce chain; the last pick is the target. CONNECT.
- HOST: Security (RUN a tool on each layer), Files (COPY / DEL / PLANT), Records (edit fields, delete, bank transfers), Logs (RUN SCRUB).
- Running tools show in the strip above the dock (tap ✕ to stop). DISCONNECT is always there while connected.
- Tap the clock to fast-forward (60×) while offline; it stops on new mail.

## Rules
- **Rig:** CPU (tool speed), Memory (tools at once, 2 → 6), Modem (MB/s for copies; also slows traces 10 %/level), Storage (MB).
- **Security** by server level 0–5: password (Keysmith), encryption (Unravel), firewall (Breach) + proxy (Mirage). Layers open in that
  order (firewall and proxy together); the tool version must be ≥ the layer level, higher versions and CPU are faster. Layers re-arm on disconnect.
- **Active trace:** servers with a monitor (level ≥ 2) start tracing when you attack. Time = monitor seconds per link × links in the
  chain × modem factor (× Damper while it runs). It is drawn hopping back along your chain on the map, with beeps that speed up and a red frame at 75 %.
  If it arrives: fine (25 % of credits, min $200), −12 rating, strike.
- **Passive trace:** any noticed action (copy, delete, alter, plant, transfer) or a started active trace opens an investigation hours later. It
  walks back from the target one log at a time. A missing, forged or expired (per-server retention: relays 4–12 h, banks/government 5–10 days)
  entry ends it; reaching your gateway is a strike. Scrub v1 deletes your entries; audited servers (level ≥ 4) need Scrub v2, which forges them.
- **Strikes:** 3 = arrested → new identity (career restarts; endings and arrests carry over). A strike fades after 5 clean days.
- **Contracts:** steal, delete (file or record), alter record, wipe backup, plant file, trace an intruder (follow SUSPECT log entries back through
  relays to their gateway), bank transfer. Difficulty 1–8 tracks your rating level; pay = 250 + 300·d^1.45 × type factor. Deadlines 2–6 days,
  missing one or dropping a job costs rating. 3 jobs at once. The board refreshes at midnight.
- **Rating:** Ping, Lurker, Splicer, Ghost, Phantom, Wraith, Specter, Root (8 / 24 / 50 / 90 / 140 / 210 / 300 points; +2 + 2·d per job).
- **Story:** rating 8 → Ilk & Partners' first job (Halvane), then Mara Voss of the Quiet Hands; rating 24 → the Odalys Reyes job; then the route map
  that reveals Tessellate Core; rating 50 → choose: Purge (delete LOCUST.SRC on the core + wipe the vault, $15k) or Release (plant LOCUST.BIN on the
  Federal Audit Directorate, $60k). Two endings; the career continues after.
- Directories list servers in their region; some files reveal hidden addresses; reading logs reveals the servers they mention.
- Saves after every action, every 4 s and on pagehide (`root-access.save`). Closing mid-hack drops the line (an investigation may follow).

## Code map
- `web/data.js` world map, organisations, names, tools/hardware prices, story mail.
- `web/logic.js` pure rules: seeded world, chains, tools/processes, traces, logs, contracts, economy, story, tutorial steps, save/load.
- `web/game.js` terminal OS UI, map canvas, juice. `web/index.html` layout + CRT styling.
- `tests/logic.test.js` 23 `node --test` suites. `smoke.json` plays the tutorial contract end to end.
- `tools/capture.py` stages a mid-career save and screenshots it (`--poster` makes `poster.png`).

## Test
```
games/root-access/tools/run_tests.sh
games/root-access/tools/build.sh
backend/.venv/bin/python tools/web_smoke.py games/root-access/export/web $TMPDIR/root-access-smoke
```

## Known limits / v2 ideas
- English only. Spanish would need ~2k words of mail and UI.
- No tablet-specific layout (it stretches; the map scales to whole device pixels).
- Ideas: hardware sabotage jobs, rival operators, news feed of world events, more story branches.
