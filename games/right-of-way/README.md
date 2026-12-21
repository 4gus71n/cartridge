# Right of Way / Prioridad

A traffic sign flashes up on a roadside. Pick what to do (stop, give way, slow
down, no entry…) before the timer bar empties. It's a reflex game that doubles
as a road-sign trainer: every mistake shows what the sign means.

## Modes
- **Endless run**: 3 lives. The timer starts at 4.5 s and loses 0.125 s per
  streak step, down to 2.0 s (reached at streak 20). The first 5 questions have
  3 choices, after that 4. Score per correct answer = 100 base + up to 100 speed
  bonus, multiplied by the streak multiplier (+1 every 5 in a row, max ×5).
  A wrong answer or a timeout costs a life and shows the sign's meaning. The
  game-over screen offers a review of the signs you missed.
- **Learn the signs**: no timer. Browse all 227 signs by category with what each
  one means and what to do.

Best score is saved in `user://` (IndexedDB on the web). EN/ES toggle on the menu
(defaults to the device locale).

## Signs
**227 sign images from 26 countries** in `signs/<id>.webp`, taken from
`~/cartridge/traffic_signs/` (`traffic_signs.md` has names and descriptions,
`sources.csv` the origin of each file). Photos are cropped to the sign and
scaled to 640 px at most.

Many images mean the same thing, so the data has three levels: sign (image +
country) → kind (120: name + explanation) → action (the quiz answer). Wrong
answers come from the action's hand-picked pool, which leaves out actions that
would also be arguably right.

**Licences are not cleared.** The images were found through Google Images, most
from rhinocarhire.com, and some photos carry watermarks. Published anyway on
2026-12-21 at the owner's request (see the licensing rule in `games/AGENTS.md`).

## Code map
- `scripts/sign_catalog.gd`: signs, kinds, actions and distractor pools (texts in `i18n/strings.csv`)
- `scripts/sign_view.gd` / `sign_tile.gd`: drawing
- `scripts/sign_quiz.gd`: question generation (correct exactly once, no repeated action within N)
- `scripts/run_state.gd`: timer, score, streak, lives
- `scripts/road_scene.gd`, `timer_bar.gd`, `lives_view.gd`: scene pieces
- `scripts/main.gd`: screens (menu, run, pause, game over, guide)

## Tests
`tools/run_tests.sh` → `tests/signs_check.gd` (data integrity: every sign has an
image, action and EN/ES text), `quiz_check.gd`, `run_check.gd`,
`ui_check.gd` (bot plays the real scene). Web smoke: `smoke.json`, `smoke_es.json`.
`tools/contact_sheet.gd` renders every sign on one sheet (needs a display);
`tools/capture.gd` makes the poster.

## Ideas for v2
- Country packs (play only one country).
- Scenario rounds: sign plus a road situation.
- Sound effects.
