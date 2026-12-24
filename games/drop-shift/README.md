# Drop Shift (ES: Turno de Entrega)

Fly a delivery drone through a side-view city of towers several screens wide. Pick up a package on a rooftop
depot, then dock at the blinking window before its timer runs out. Fast and gentle deliveries earn tips; hard hits
dent the package or wreck the drone. An endless shift that gets harder with every drop. Reference game for the
**vector style** (`games/DESIGN.md`, `_shared/vector.js`).

## Controls
Hold and drag anywhere. The thumb's offset from the drone on screen is the stick: sideways tilts the drone toward
it, higher means more thrust. A thumb about 50 units **below** the drone hovers, so your finger doesn't cover it.
Let go and the rotors stop. Hover still (< 40 u/s) in the dashed dock zone for 0.6 s to deliver (yellow ring).

## Rules and scoring
- Land on a depot pad (yellow H) to pick up a package and recharge. The timer is paused while you sit on the pad,
  so charging costs nothing but you have to choose to wait.
- Pay = (base + speed tip + soft tip) × package condition. Base = 50 + route length / 10. Speed tip is up to 60 % of
  base (share of time left). Soft tip is up to 40 for a dead-still hover. Condition drops with bumps (floor 30 %).
- Wall hits under 60 u/s slide, 60–250 bounce and dent the package, 250+ crash. Landings under 120 u/s are safe.
- You lose one of 3 drones on a crash, a missed deadline, or a dead battery (rotors stop; stranded off-pad = lost).
- Difficulty by deliveries made: targets farther away, less time per unit of route, wind gusts from the 2nd drop
  (streak lines, push sideways), birds from the 3rd, more and faster birds later. Laundry lines hang across some
  alleys (springy, small dent); windows under a line are never targets. Best score saved as `drop-shift.best`.

## Physics (tuning in `web/logic.js` → `P`)
Gravity 340 u/s². Thrust spools toward its target at 10/s and is tilt-compensated, so a level thumb flies level.
Tilt is rate-limited to 6 rad/s, max 43°. Drag is light at low speed (0.35/s, so the drone drifts and needs active
braking) and firm at top speed (quadratic, top speed ~270 u/s sideways, ~255 climbing, free fall ~280).
Numbers checked with a sim: full sideways reaches 100 u/s in 0.5 s; coasting from top speed drifts ~260 units;
a full reverse stops from top speed in ~90 units. Battery: 1.8 %/s at hover (≈ 55 s), more when climbing; +30 %/s
on a pad. Simulation runs at 120 Hz fixed steps.

## Code map
- `web/logic.js` pure rules: city generator (seeded), flight, collisions, docking, pay, battery, hazards, `level(d)`.
- `web/game.js` renderer (vector kit), input, camera, juice, rotor hum. `?seed=N` replays a city and exposes `window.DS`.
- `tests/logic.test.js` 19 node tests incl. an autopilot that must make the first deliveries on time on 3 seeds.

## Test
`tools/run_tests.sh` (GREEN), `tools/build.sh`, then from the repo root
`backend/.venv/bin/python tools/web_smoke.py games/drop-shift/export/web $TMPDIR/drop-shift-smoke`
(add `games/drop-shift/smoke-es.json` as 3rd arg for Spanish).

## Ideas for v2
Night/day palette shifts, multi-drop packages, a fragile-package type, rooftop rain zones, daily seeded shift.
