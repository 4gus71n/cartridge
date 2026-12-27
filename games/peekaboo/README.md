# Peekaboo (ES: Cucú)

A tap-only game for toddlers (around 3). Each scene (garden, house, forest, pond) has 4–6 big
hiding spots: bushes, rocks, boxes, trees, doors and curtains. Tapping one makes a cute animal pop
out with a "peekaboo!" and a giggle. The first two rounds are free exploring: you finish a round
by finding everyone, and tapping a friend again tucks it back in. After that, every round shows one
animal in a card at the top ("find me!"). The child taps spots until finding it. Wrong spots still
show a friendly animal, and finding the right one sets off confetti and moves to the next scene.
There's nothing to read, no way to fail and no timers.

- **Controls:** single taps only. Spots are at least 250 px at the 720 px base width. Tapping the
  "find me" card plays the wanted animal's giggle again.
- **Progression:** `Settings.rounds` is saved through CartridgeStore. Rounds 0–1 are explore with 4 spots. From round 2
  on it's find mode, with 4, 5 and 6 spots in rotation. Scenes rotate garden → house → forest → pond.
- **Content:** all original. Every animal, hiding spot and scene is drawn in code (`scripts/art.gd`),
  and the sounds are synthesised (`scripts/sfx.gd`, a soft sine "voice" with a different giggle pitch per animal).
- **Code map:** `peek_round.gd` (pure rules + layout), `main.gd` (input, tweens, banner, round flow),
  `spot.gd` (one hiding spot), `confetti.gd`, `art.gd`, `sfx.gd`, `settings.gd`.
- **Tests:** `tools/run_tests.sh` runs `tests/round_check.gd` (rules, progression, no-fail, layout
  bounds/overlap) and `tests/scene_check.gd` (boots the main scene headless and plays 2 explore + 2 find
  rounds by tapping). Smoke: `smoke.json` (EN) / `smoke_es.json` (ES) with `tools/web_smoke.py`.
- **Limitations / v2:** no menu or language toggle (the title text follows the device locale and nothing needs reading); no
  recorded voice; there are 8 animals, so add more animals and scenes for variety.
