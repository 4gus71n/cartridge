# Drop Shift (ES: Turno de Entrega)

Fly a delivery drone through a 3D wireframe city, chase camera behind it. Pick up a package on a rooftop
depot, then dock at the blinking window before its timer runs out. Fast and gentle deliveries earn tips; hard hits
dent the package or wreck the drone. An endless shift that gets harder with every drop. Reference game for the
**vector style** (`games/DESIGN.md`, `_shared/vector.js`).

## Controls
A floating stick: put a finger down anywhere and the drone flies forward. Drag sideways to turn (a full sideways
drag spins in place), drag up/down to climb or dive (a full vertical drag goes straight up/down). Let go to brake
to a hover. Hover still (< 14 u/s) inside the dashed dock box for 0.6 s to deliver (yellow ring). A dashed line
drops from the drone to the surface below so you can read your height; a magenta beam marks the target window.

## Rules and scoring
- Land on a depot pad (yellow ring + H on a low roof) to pick up a package and recharge. The timer is paused while
  you sit on the pad.
- Pay = (base + speed tip + soft tip) × package condition. Base = 50 + route / 8. Speed tip is up to 60 % of base
  (share of time left). Soft tip is up to 40 for a dead-still hover. Condition drops with bumps (floor 30 %).
- Wall hits under 28 u/s slide, 28–95 bounce and dent the package, 95+ crash (top speed is 110: head-on = crash).
- You lose one of 3 drones on a crash, a missed deadline, or a dead battery (rotors stop and it drops).
- Difficulty by deliveries made: targets farther away, less time per unit of route, wind gusts from the 2nd drop
  (streak lines, push you off your hover), birds from the 3rd. Laundry lines hang across some streets (springy,
  small dent). Best score saved as `drop-shift.best`.

## Physics (tuning in `web/logic.js` → `P`)
3D city: 4×6 grid of box towers (100–400 tall) with streets between. Finger down: velocity eases toward
heading × 110 u/s at 1.6/s, so the drone drifts wide through turns and needs braking room. Finger up: brakes at
2.2/s (≈ 50 units from top speed) and holds altitude, no gravity. Climb ±70 u/s, yaw 2.4 rad/s. Gravity (160)
only applies with a dead battery. Battery: 1.6 %/s flying, 0.7 %/s hovering, +30 %/s on a pad. 120 Hz fixed steps.
Timers checked with a street-following autopilot built only from the stick (tests): it makes the first 3
deliveries on time on 3 cities, and it is slower than a person.

## Rendering
Wireframe 3D through `_shared/vector.js` (`cam3`, `seg3`, `lines3`, `face3`, `box3`). Towers are drawn far to near;
each fills its visible faces black first, so nearer towers hide what is behind (hidden-line removal). Off-screen
towers are culled. Dim layers (street grid, windows, stars) skip the glow halo. If frames run slow, the canvas
drops resolution step by step (never below 1.25 device px per CSS px).

## Code map
- `web/logic.js` pure rules: city generator (seeded), flight, collisions, docking, pay, battery, hazards, `level(d)`.
- `web/game.js` 3D renderer (vector kit), chase camera, floating stick, juice, rotor hum. `?seed=N` replays a city and exposes `window.DS`.
- `tests/logic.test.js` 17 node tests incl. the autopilot timer check.

## Test
`tools/run_tests.sh` (GREEN), `tools/build.sh`, then from the repo root
`backend/.venv/bin/python tools/web_smoke.py games/drop-shift/export/web $TMPDIR/drop-shift-smoke`
(add `games/drop-shift/smoke-es.json` as 3rd arg for Spanish).

## Ideas for v2
Radar/minimap, night/day palette shifts, multi-drop packages, a fragile-package type, rooftop rain zones, daily seeded shift.
