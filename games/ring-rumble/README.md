# Ring Rumble

Top-down pixel battle royale for one thumb each side. You and 11 bots drop on an island with
houses, trees, rocks and crates. Loot better guns, vests and heals, break crates for more, and stay
inside the ring as it closes in six phases. Last one standing wins. EN + ES.

## Controls
- Left half: drag to move (the stick appears where you touch). WASD/arrows on desktop.
- Right half: drag to aim, fire while held. Aim assist snaps to a visible enemy within ~20° of the stick;
  a plain tap fires at the nearest visible enemy in range.
- **Take** appears when you stand on loot you didn't auto-pick (e.g. a same-tier gun). **Heart** button heals
  (medkit first: 3 s, +60 up to 100; bandage: 1.4 s, +15 up to 75). You walk at half speed while healing; firing cancels it.

## Rules
- Guns: pistol (start), SMG, shotgun (7 pellets), rifle. Magazines reload automatically, reserve ammo is unlimited.
- Better tier guns and higher vests (lv 1–3: 25/40/55 % less bullet damage) are picked up automatically.
- Ring: 6 phases of wait + shrink; outside it you take 2→25 damage/s (armor doesn't help). Dashed white = next circle.
- Bots loot first (no fights in the first 10 s, short sight until 40 s), fire in bursts, go for the ring in time,
  and fight back whoever shoots them. Each bot has its own skill (aim error, burst length).
- Stats saved in `localStorage['ring-rumble.stats']`: games, wins, best place, total kills.

## Code map
- `web/logic.js` — pure simulation: seeded world (10 houses, trees, rocks, crates, loot), weapons, ring phases,
  collisions, bullets, bot AI, `step(state, dt, input)`.
- `web/game.js` — pixel rendering (prerendered ground, dithered ring overlay, minimap), twin-stick input,
  HUD, juice. The menu runs a live bots-only match behind it.
- `web/index.html` — DOM HUD and overlays.
- `#poster` hash: a bot plays "you" until a fight is on screen, then freezes (poster capture).

## Tests
`tools/run_tests.sh` (GREEN): world determinism, ring geometry, armor/ring damage, walls, guns/reload/pickups,
healing caps, three bots-only matches to a single winner with places 1–12, idle player gets a place.
Smoke: `backend/.venv/bin/python tools/web_smoke.py games/ring-rumble/export/web $TMPDIR/rr-smoke`.

## Ideas for v2
Grenades, scopes, roofs that hide house interiors, a drop plane, daily seed, sound per gun.
