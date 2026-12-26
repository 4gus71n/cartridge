# Bloom

Daily word flower on the "8-bit console" look: 7 pixel petals, the gold centre letter must be in every word.
Make as many English words (4+ letters) as you can; letters can repeat.

## Controls and rules
- Tap petals to spell, ENTER to submit, DEL to erase, ↻ to shuffle the petals. Hardware keyboard works too.
- Score: 4-letter word = 1, longer = 1 per letter, pangram (all 7 letters) +7.
- Ranks by share of the max score: Seed, Sprout, Shoot, Bud, **Bloom** (32 %, the daily goal), Blossom, Garden.
  Reaching Bloom on the daily extends the streak (`Daily.record`).
- Rarer real words (SCOWL size 40–50) are accepted as **bonus** points but don't count toward the N/M total.
- The found-words strip opens a list plus a hint grid (unfound words by first two letters).
- **Daily** (same flower for everyone, local date) and **Practice** (random flower, resumable). English words only.

## Content
`web/words.js` from SCOWL via `tools/build_words.py` (see `CREDITS.md`): 13,414 counted words (size ≤ 35, no S,
≤ 7 distinct letters), 5,467 bonus words, 1,500 puzzles (each a 7-letter set from a common pangram, centre chosen so
there are 20–60 answers), shuffled once.

## Code map
- `web/logic.js`: pure rules (fit, check with reasons, points, ranks, hints, solve).
- `web/game.js`: DOM flower, HUD, toasts, juice, saves, i18n.
- Saves: `bloom.daily` `{date, p, found}`, `bloom.practice`, `bloom.stats`. Test hook `window.__bloom()`.

## Test
```
games/bloom/tools/run_tests.sh && games/bloom/tools/build.sh
backend/.venv/bin/python tools/web_smoke.py games/bloom/export/web $TMPDIR/bloom-smoke
backend/.venv/bin/python games/bloom/tools/bot.py $TMPDIR/bloom-bot [--poster]   # reach Bloom, pangram, all words, ES
```

## Ideas for v2
Yesterday's answers screen, Spanish flower pack, genius/queen rank for 100 %.
