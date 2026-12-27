# Scavenger Protocol (ES: Protocolo Carroñero)

You live in a bunker under a dead surface. Each day you write a **Python** script for your drone, pick one of three
procedurally generated ruins and deploy. The drone runs the script on its own while you watch, line by line. It
keeps its loot only if the script ends with it back on the hatch. Food runs out, so you have to take risks; chips
from dangerous sites buy modules, and each module adds new functions to the drone's API. Starve and the run is over
(only your script survives). Odd things you find decorate the bunker.

## Controls (touch)
- Bunker: CODE (editor), WORKSHOP (upgrades), DEPLOY DRONE. Tap the room to place decor.
- Editor: a token bar with Python keywords and API calls (tap to insert; the keyboard stays open), ⇥ / ⇤ indent,
  ↵ newline with auto-indent. CHECK compiles the script; MANUAL lists the rules and the API you own.
- Run: watch at 1×, 3×, 10× or SKIP. The current line and the drone's `print` log are under the map.

## Rules
- Map 13×17, rooms + corridors + doors. Tiers: 0 quiet, 1 radiation rooms, 2 patrol bots + a locked vault,
  3 radiation + more bots + vault. Each day offers a tier-0 site and two riskier ones (danger grows every 2 days).
- Energy: move/pick/wait/lock/mine 1, radiation +3 (1 with shielding), scan 2, shoot 3, path_to 1. Every 150
  interpreted statements cost 1 energy and a tick, so infinite loops drain the battery instead of freezing.
- Bots step one tile per tick along a straight patrol, turn back at locked doors and die on mines. Touching one
  destroys the drone (cargo lost, 3 scrap repair).
- Results: home (loot banked), stranded (script ended away from the hatch), battery (ran flat outside), destroyed.
- End of day: eat 1 ration. Food below 0 = game over, new run (best day kept).
- Upgrades: battery 100→150→210→280, cargo 3→5→8, scanner `scan()`, nav `path_to(x, y)`, shielding,
  door actuator `lock(d)`/`unlock(d)`, mine layer `mine()`, pulse gun `shoot(d)`.

## Python subset (`web/py.js`)
Own interpreter (tokenizer with indentation → AST → tree walker). Supports int/float/str/bool/None, list, tuple,
dict, set, f-strings, if/elif/else, while, for, break/continue, def with defaults, return, global, lambda,
comprehensions, ternaries, chained comparisons, slices, common methods, `import random`/`math`. No classes, try,
generators or `*args`. Errors are real Python-style (`NameError: name 'x' is not defined`) with line numbers,
shown in the editor gutter.

## Code map
- `web/py.js`: the interpreter. `web/logic.js`: generator, simulation (runs the script, records one frame per
  tick), economy, starter script. `web/art.js`: tiles, sprites, decor, bunker room. `web/game.js`: screens, editor,
  replay, i18n (EN/ES).
- `tests/logic.test.js`: interpreter semantics and errors, generator validity over 600 maps, sim mechanics (bots,
  locks, mines, gun, scan, path_to, radiation, shield, battery/infinite loops), economy, sites.
- `tools/capture.py <out> [es]`: staged saves → poster and extra screenshots.

## Test
`tools/run_tests.sh` (GREEN), `tools/build.sh`, then
`~/cartridge/backend/.venv/bin/python ~/cartridge/tools/web_smoke.py games/scavenger/export/web $TMPDIR/scav`.

## Known limits / v2 ideas
- Bots patrol, they don't chase. Bunker residents, trading and quests are not in v1.
- No fog of war: the replay shows the whole map (the script still only sees what the API tells it).
- Ints and floats share JS numbers (`3.0` prints as `3`).
- No content licenses needed: all code, art and text are original.
