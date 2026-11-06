# Tafl

Hnefatafl, the Viking "king's table": an asymmetric siege where a small band of
defenders tries to get its king off the board while twice as many attackers try
to trap him. Play either side against the AI, or pass the phone between two
players.

## Controls
Tap a piece, then a dot; or drag it. Red dots capture. **Undo** takes back your
move and the AI's. **Hint** marks a suggested move. Games resume after closing.

## Rules
- Attackers move first. Every piece moves like a rook, no jumping.
- Only the king may stop on the throne (and on Brandubh's corners). Others may
  pass over the empty throne.
- Capture by sandwiching an enemy on a line, by moving to complete the pair.
  Moving between two enemies is safe. Corners and the empty throne act as an enemy.
- The king is unarmed: he neither captures nor helps capture.
- **Brandubh 7×7:** king wins on a corner. He falls to a sandwich (or one attacker
  against a corner), but needs all four sides while on the throne.
- **Tablut 9×9:** king wins on any edge square. He always needs all four sides;
  the empty throne stands in for one.
- A side with no legal moves loses. Threefold repetition, or 40 moves each with
  no capture, is a draw.

These are period-plausible modern rule choices: original tafl rules did not
survive intact. The unarmed king was picked by measurement, see below.

## Balance
`tools/balance.gd` plays the AI against itself. With an armed king, attackers
won at most 1 game in 14 on Brandubh at Hard, and Tablut went almost entirely to
one side or the other depending on how the king is caught. Results of the shipped rules (400 ms per move on desktop, small samples):

| Attackers vs defenders | Attackers | Defenders | Draws |
|---|---|---|---|
| Brandubh Hard vs Hard | 2 | 9 | 1 |
| Tablut Hard vs Hard | 3 | 6 | 1 |
| Brandubh Hard vs Medium | 5 | 3 | 0 |
| Brandubh Medium vs Hard | 0 | 6 | 2 |
| Tablut Hard vs Medium | 3 | 2 | 1 |
| Tablut Medium vs Hard | 0 | 3 | 3 |

Defenders keep an edge between equal AIs. Attackers need more foresight than a
few plies of search gives, so a human attacker should do better than these rows.

## Code map
- `scripts/tafl.gd`: rules, no scene dependency. `make/unmake` for search, `play/undo` for the game.
- `scripts/tafl_ai.gd`: time-sliced iterative-deepening negamax (one root move per slice).
- `scripts/board_view.gd`: board drawing, tap and drag input, animation.
- `scripts/main.gd`: menu, game screen, overlays. `scripts/settings.gd`: settings, record, saved game.
- `tools/poster.gd`: poster and end-screen capture (needs a display).
- `tools/balance.gd`: self-play report.

## Testing
`tools/run_tests.sh` (rules, AI, UI suites). Browser: `tools/web_smoke.py` with
`smoke.json` / `smoke_es.json`. Poster: `godot --path . --script tools/poster.gd -- poster.png`.

## Known limitations / ideas for v2
- No sound effects. No tablet screenshots.
- Tablut cells are 74 px, under the 88 px target; taps snap to the nearest dot.
- AI has no transposition table, which limits Hard's depth. Its attackers are the
  weakest part.
- Tested in the Android app on an emulator only (Apple-silicon host), not on a real
  phone. There Hard used its full 1.6 s, reaching depth 4-5 on Brandubh and 3-4 on
  Tablut, at about 60-90k nodes/s, yielding to the UI 23-35 times per turn.
- Larger boards (11×11 Hnefatafl) would need pinch zoom and a stronger search.
