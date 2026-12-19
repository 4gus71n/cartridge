# Mini Crossword / Minicrucigrama

Bite-size crosswords for the Cartridge feed: English ships two difficulty
tiers (40 Mini 5×5 + 7 Midi 7×7, 47 puzzles total, original grids/clues, no
repeated answer in the pack) plus 109 hand-made Classic puzzles (9×9 to 19×29). Spanish ships 42 original 5×5-mostly minis
(v1, single tier — the Midi/Big tier rebuild is still in progress, see
`tools/wip/README.md`). Daily puzzle, custom on-screen keyboard (the phone's
soft keyboard never pops up). The pack follows the language setting. Every
grid and clue was made by Cartridge Studio for this game.

## Controls
- **Tap a square** to select it. **Tap it again** to switch Across ↔ Down.
- **Clue bar** under the grid: ‹ / › jump to the previous / next clue
  (skipping filled clues). Tapping the clue text also switches direction.
- **Keyboard**: QWERTY (plus **Ñ** in Spanish) and backspace. Typing
  auto-advances to the next empty square, then on to the next clue.
  Backspace clears the square, or steps back when it is already empty.
- **Bulb button**: check letter / check word (wrong letters get a red slash)
  or reveal letter / reveal word (blue corner, locked).

## Rules and scoring
Fill every square so each row and column spells the answer to its clue. The
timer runs while the puzzle is open. Checks and reveals are counted. A solve
with no reveals records a **best time**. A solve with reveals still gets a
checkmark but no time. A full but wrong grid shows "Not quite". Solving plays a
green wave across the grid and opens the result card (time, best, counters,
Next puzzle).

**Daily puzzle**: `(day * 17 + 5) % pack_size` on the local calendar day, so
the daily pick goes through the whole pack before it repeats. **Progress**
(letters, marks, cursor, time, counters) is saved per puzzle in `user://`
(IndexedDB on the web), 1.2 s after the last edit and on leaving. The menu
offers **Continue**. The list shows checkmarks, best times and puzzles in
progress.

**Spanish**: accents are ignored in the grid (CAMIÓN → CAMION) and Ñ is its
own letter. The how-to explains this.

## Content
- English (rebuilt, v2 tiered pipeline — see `tools/wip/README.md` for how it
  works): `tools/content/vocab/en_<tier>_*.txt` (`ANSWER = clue` lines, hand
  written, split by tier), `tools/build.py en` fills symmetric templates
  (`tools/content/templates.json`) under a per-puzzle time budget, dedupes
  answers across the whole pack, and writes `data/puzzles_en.json`. Rerun
  with `tools/build.py en --report` to check vocabulary supply vs. template
  demand, and `--reset` to discard cached fills and start over.
- English Classic tier: `data/classic_en.json`, 109 hand-made puzzles by
  Agustin, imported from his PDF (ids keep the PDF numbering). Kept apart from
  `puzzles_en.json` because `tools/build.py` rewrites that file. Not imported:
  4 (no printed solution), 87 (Pieceword has no Down clues) and the unnumbered
  cover puzzle (no solution). Classic puzzles are never the daily.
- Spanish (v1, still the hand-built single-tier pipeline):
  `tools/content/words_es.txt` / `ban_es.txt` (fill word lists), `tools/fill.py`
  (offline filler → `fills_es.json`), `tools/content/clues_es.txt`
  (hand-written clues), `tools/build_packs.py` (merges into
  `data/puzzles_es.json`; fails on a missing clue, a clue containing its
  answer, or a duplicate answer). Spanish `vocab/es_<tier>_*.txt` files exist
  (midi/big vocabulary already hand-written) but the v2 build for Spanish
  doesn't yet reach the Mini target (25/30) and produces 0 Midi grids —
  needs either more crossing-friendly vocab or more Mini/Midi templates
  before it can replace the shipped v1 pack.

No third-party content is bundled. The font is Godot's default.

## Code map
- `scripts/puzzle.gd`: `Puzzle`: grid, standard numbering, entries and clues.
- `scripts/board.gd`: `Board`: play state: select/toggle, auto-advance,
  backspace, clue navigation, check/reveal, solved, save/load dict.
- `scripts/pack.gd`: `Pack`: loads packs, daily index, time format.
- `scripts/settings.gd`: autoload: language, best times, in-progress boards.
- `scripts/grid_view.gd`: draws the grid and handles cell taps (also the
  menu logo).
- `scripts/icon_button.gd`: vector glyph buttons (back, arrows, backspace,
  bulb, check).
- `scripts/main.gd`: all screens: menu, list, play screen, assist sheet,
  how-to, completion card.

## Testing
- `tools/run_tests.sh` is the gate. It runs:
  - `tests/data_check.gd`: every pack: counts and sizes, letters, crossings,
    clues, duplicates, daily cycle.
  - `tests/board_check.gd`: cursor and direction logic, auto-advance,
    backspace, navigation, check/reveal, completion, save/load, records.
  - `tests/ui_check.gd`: a UI bot that plays the real scene: it solves the
    daily puzzle on the keyboard, then covers the list checkmarks, resume from
    disk, the assist sheet, an assisted solve, the how-to and the ES keyboard
    with Ñ.
- `godot --path . --script tools/capture.gd -- <dir> [en|es] [height] [poster]`
  takes screenshots of every screen. `poster` writes `poster.png`.
- `smoke.json` / `smoke_es.json`: browser smoke tests that solve puzzle 1
  with taps on the custom keyboard.

## Limitations / v2 ideas
- Classic cells are about 52 px wide (36 px on the 19×29). The three grids
  taller than 15 rows scroll with the cursor; there is no drag or zoom.
- Keyboard keys are 98 px tall but only about 62 px wide (10 per row on a
  720 px screen).
- One clue per answer word. An answer used in several puzzles gets the same
  clue each time.
- Ideas: a streak counter for daily puzzles, a pencil mode, a "clear
  puzzle" button, and more 7×7 grids.
