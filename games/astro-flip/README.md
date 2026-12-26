# Astro Flip

Retro space pinball on one screen: a neon dome, three pop-bumper planets, a C-O-M-E-T drop-target bank that
starts multiball, rollover lanes that raise the multiplier and a left orbit that loops over the dome. Pixel art
on a CRT-scanline canvas, our own table design (HTML/JS + the shared pixel/juice kit).

## Controls
- Tap/hold the **left half** = left flipper, **right half** = right flipper (two thumbs work at once).
- Ball in the plunger lane: **hold the right half** to pull the plunger, release to launch (longer = harder).
- **Shake the phone sideways** to nudge the table. Three nudges within 5 s = TILT (flippers die until the ball drains).
- Desktop: ←/Z left, →// right, Space/↓ plunger, N nudge.

## Rules and scoring
3 balls, 8 s ball save after each launch. Bumper 100, slingshot 10, lane 500, target 250, orbit 1000.
Light all three top lanes (each flip rotates the lit lanes) → multiplier +1 (up to ×5) + 2000.
Drop all five C-O-M-E-T targets → 5000 + multiball (second ball auto-launched, every score ×2 while two balls are up).
Best score saved in `localStorage` key `astro-flip.best` (the app mirrors it into its own save store).

## Motion (nudge) support
- **Android:** WebView fires `devicemotion` with no permission, so shake-to-nudge just works.
- **iOS:** WKWebView needs `DeviceMotionEvent.requestPermission()` from a tap. The menu shows a
  "Shake to nudge" button only where that API exists; the app's WKUIDelegate doesn't implement the motion
  permission callback, so WebKit falls back to its own permission alert. Not verified on a real iPhone yet.
  If it's denied or no events arrive, nudging simply does nothing.
- No app (composeApp/iosApp) changes were made for this.

## Code map
- `web/logic.js` — table geometry (capsule walls, bumpers, targets, flippers), physics (8 substeps per 1/60 s,
  ball vs capsule with moving-flipper surface velocity), rules, scoring, nudge/tilt. Pure, tested.
- `web/game.js` — renderer (prerendered table layer + sprites), input (pointer per side), motion, juice, HUD.
- `tools/poster.py` — captures `poster.png` from the real build with a staged multiball state.

## Test
`tools/run_tests.sh` (13 node tests: plunger, flipper shot, no tunnelling in 60 s of random play, lanes,
bank → multiball, drains/ball save/game over, nudge/tilt) → GREEN. Then `tools/build.sh` and
`backend/.venv/bin/python tools/web_smoke.py games/astro-flip/export/web $TMPDIR/af-smoke`.

## Known limitations / v2 ideas
No real ramps (2D table), no ball-to-ball collisions in multiball, no end-of-ball bonus count. Fractional
canvas scale on 9:16 phones (pixels can differ by one device px). Ideas: a ramp layer, skill shot, missions.
