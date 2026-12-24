# Brainsword / Espada Mental

A fantasy trivia quest. Walk a map through four realms (Pixel Forest, Neon City, Frost Peaks, Shadow Keep)
and beat monsters by answering modern trivia (2000s onward) fast. A run ends when you die or when you beat
the fourth boss.

## How to play

- **GO** walks to the next node: a fight, an inn, a treasure chest or the realm boss.
- **Fights:** first pick one of two category doors. Each door shows its monster. Then answer 4-choice
  questions against the timer bar:
  - A right answer makes you strike. Faster answers hit harder, and answering in the first quarter of the
    time is a crit (×1.5).
  - A wrong answer or a timeout makes the monster strike you.
  - After each question the right answer turns green (and your pick red if it was wrong).
- **Bosses** mix all categories and have more HP, shorter timers and harder questions.
- **Items:** potion (+30 HP), 50/50 scroll (removes two wrong answers), skip feather (swaps the question).
  Treasure chests give gold and an item. The inn sells items and a full rest.
- **Leveling:** kills give XP. Each level adds +10 max HP and +3 attack.
- **Score per right answer:** 50 + 50 × difficulty + up to 100 for speed, plus 50 on a crit. Bosses also
  give 500 × the realm number, and winning the run adds 2000 + 10 × the HP you have left.
- **Daily quest:** a run seeded from the UTC date, the same for everyone, with its own best score.
- The game saves after every answer, so a run resumes after the app is killed. It keeps your best score and
  furthest realm. EN/ES follows the device locale and has a toggle in the menu. There is a mute button.

## Content

`web/questions.js` holds 759 original questions, each written in EN and ES. Format:
`[cat, difficulty 1-3, "q|right|wrong|wrong|wrong", "ES ..."]`.

| category | total | d1 | d2 | d3 |
|---|---|---|---|---|
| tech | 102 | 48 | 37 | 17 |
| movies & series | 107 | 63 | 39 | 5 |
| music | 95 | 52 | 36 | 7 |
| video games | 92 | 44 | 37 | 11 |
| sports | 98 | 49 | 41 | 8 |
| science | 81 | 37 | 31 | 13 |
| geography | 92 | 46 | 33 | 13 |
| food | 92 | 44 | 33 | 15 |

All questions are written from scratch; no third-party question sets are used. Questions whose answer
changes over time carry a date. A second fact-check pass dropped doubtful items and reworded ambiguous ones.
The ES text uses neutral Latin American wording (palta, maní, básquet).

The game avoids repeats within a run. Outside the daily quest it also prefers questions you haven't seen
yet: it stores the last 450 seen question ids in `brainsword.seen`.

## Code

- `web/logic.js`: pure rules. Map generation, question picking, combat math, items, the inn, treasure,
  save/load and records. Seeded with mulberry32.
- `web/game.js`: DOM, canvas sprites (`Pixel.sprite`, 2 frames), the scrolling map, fights, juice and i18n.
- `web/questions.js`: the question bank.
- `tests/logic.test.js`: tests for bank integrity (glyphs, lengths, ¿, uniqueness), map generation, combat,
  items, daily determinism, repeat avoidance and save/resume.
- `tools/shots.py`: injects saves to screenshot specific scenes (boss, inn, defeat, victory, poster).
  `tools/smoke_es.json` runs the smoke test in Spanish.

## Testing

```
games/brainsword/tools/run_tests.sh
games/brainsword/tools/build.sh
backend/.venv/bin/python tools/web_smoke.py games/brainsword/export/web $TMPDIR/brainsword-smoke
```

## Limitations

- Few difficulty-3 questions in movies (5) and music (7). In late realms those doors often fall back to difficulty-2 questions (bosses draw from all categories).
- Some sports and pop questions are pinned to a year, so they stay correct but will feel dated over time.
