# Seek (ES: Busca)

Daily themed word search on a chunky pixel canvas. Nine hidden words on a 10×10 grid, any of 8 directions
(including backwards). Fully bilingual: Spanish players get Spanish themes (accents dropped, Ñ kept).

## Controls and rules
- Drag across a word, or tap its first letter then its last. The drag snaps to the nearest of 8 directions.
- Found words get a coloured pixel capsule and are struck from the list. Wrong lines blink red.
- HINT blinks the first letter of a random unfound word (+20 s).
- **Daily**: themes cycle by date, word choice and layout come from the date seed (same for everyone with the same
  language). Finishing records streak and best time. **Practice**: random theme, resumable.

## Content
`web/themes.js`: 32 original themes per language, 15 words each (our own lists). The generator places the longest
words first, lets them cross on shared letters, fills with letter-frequency filler and rejects grids where a word
appears twice.

## Code map
- `web/logic.js`: clean, generate, occurrences, snap, match, daily/random puzzle.
- `web/game.js`: `Pixel.screen` canvas render, input (drag + tap-tap), timer, juice, saves, i18n.
- Saves: `seek.daily` `{date, lang, grid, placed, found, elapsed}`, `seek.practice`, `seek.stats`. Hook `window.__seek()`.

## Test
```
games/seek/tools/run_tests.sh && games/seek/tools/build.sh
backend/.venv/bin/python tools/web_smoke.py games/seek/export/web $TMPDIR/seek-smoke
backend/.venv/bin/python games/seek/tools/bot.py $TMPDIR/seek-bot [--poster]   # all words, backwards, tap-tap, reload, ES
```

## Ideas for v2
Bigger grids (12×12) for practice, more themes, a timed mode.
