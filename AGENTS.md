# Cartridge — agent checkpoint

Cold-start file for any agent session. Read this first, then `roadmap.md`
(product/engineering decisions), `games/BACKLOG.md` (game ideas) and
`games/AGENTS.md` (rules for building a game).

## Repo map
- `composeApp/` — KMP + Compose Multiplatform app (Android + iOS).
- `iosApp/` — Xcode wrapper (bundle `app.cartridge`). iOS runtime (2026-12-17): games unzip to
  Application Support/games and are served from `cartridge://games/<slug>/` by a WKURLSchemeHandler; the save
  bridge is synchronous through `prompt()` (`GameHost.ios.kt`). Run: open `iosApp/iosApp.xcodeproj`, or
  `xcodebuild -project iosApp/iosApp.xcodeproj -scheme iosApp -destination 'platform=iOS Simulator,name=…' build`.
  Simulator taps: `idb ui tap/swipe` (Compose has no accessibility tree there). Debug builds also try the
  backend on 127.0.0.1:8123. Store release: `tools/release.sh android|ios|all` (bumps build number, uploads, commits; never submits for review), listing in `docs/store/app-store.md`.
- `backend/` — FastAPI + SQLite (`backend/cartridge.db`, git-ignored). **Public run: `tools/run_server.sh`**
  (API on :8123 plus a free Cloudflare quick tunnel; it writes the tunnel URL to Pages `config.json`,
  which the app reads on start).
  Run: `cd backend && .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8123`
  (loopback only, so the Wi-Fi can't reach it: emulators work as is, a USB phone needs
  `adb reverse tcp:8123 tcp:8123`, otherwise the app uses the tunnel).
- `games/<slug>/` — our own games (Godot 4.7.2, web no-threads export).
  `games/AGENTS.md` = build rules + verification loop for each game.
- `tools/publish_game.py <slug> [--push]` — test gate → web export (Godot, or
  `tools/build.sh`/`web/` for plain HTML games) → copy to `~/cartridge-games/<slug>/`
  (+ `poster.png` → `thumbnail_url`) → deterministic zip in `packages/` →
  upsert `index.json`. Then `backend/.venv/bin/python backend/scripts/import_hosted.py`
  loads it into the DB.
- `tools/web_smoke.py <export_dir> <out_dir> [steps.json]` — headless Chromium at
  phone size, runs `games/<slug>/smoke.json` tap script, screenshots, fails on JS errors.
- `tools/open_game.sh <Title> [serial]` — on the Android emulator/phone: relaunch
  the app, scroll the feed to `<Title>`, tap Play.
- Hosting: `~/cartridge-games` = public repo `4gus71n/cartridge-games` on GitHub
  Pages (`https://4gus71n.github.io/cartridge-games/`).
- Git: `4gus71n/cartridge` (private), commit on `main`, repo-local email
  agustin.tomas.larghi@gmail.com.

## Code navigation
- CodeGraph index in `.codegraph/` (git-ignored, auto-syncs). Use the
  `codegraph_explore` MCP tool first for Kotlin (`composeApp/`) and Python
  (`backend/`, `tools/`) questions. GDScript isn't indexed (unsupported
  language), so for `games/*` read files directly.

## Current state (2026-10-19) — 10 originals live, portal + hosting + release done
Catalog (`status=verified`): 2048, Black Hole Square, Neon Flap, Dot Dodge, Tap Rush
(local packages) + 10 Cartridge originals on GitHub Pages, each verified in the
Android app on the emulator (feed poster renders, game boots, real play works):

| slug | game | engine | notes |
|---|---|---|---|
| `minefield` | Minefield (v2) | Godot | no-guess minesweeper |
| `trajectory` | Trajectory | Godot | 30 levels, rocket follows y=p(x) |
| `colossal-cave` | Colossal Cave | HTML/JS + wasm | Open Adventure 1.22 (BSD-2), touch shell |
| `right-of-way` | Right of Way | Godot | v3: 227 sign images from 26 countries (`traffic_signs/`); image licences not cleared |
| `sudoku` | Sudoku | Godot | 900 graded unique puzzles, daily |
| `crossword` | Classic Crossword (ES: Minicrucigrama) | Godot | 109 EN classics (9×9 to 19×29) + 42 ES minis |
| `delve` | Delve | Godot | roguelike, 12 floors, 17 monsters |
| `pinpoint` | Pinpoint | Godot | 194 CC0/PD/CC-BY Wikimedia photos, 24 MB package |
| `babel-ear` | Babel Ear | Godot | 23 languages, 225 LibriVox PD clips |
| `tafl` | Tafl | Godot | Brandubh 7×7 + Tablut 9×9, either side vs 3-level AI or 2 players; unarmed king chosen by self-play balance |
| `wrenfield` | Wrenfield House (ES: La casa Wrenfield) | Godot 3D | 2026-12-26: fixed-camera survival horror, 7 rooms, 4 moods (sneak/kick/jump/search), 3 creatures, 1 ending; low-res render, cut-away walls; `tools/capture.gd` makes the poster |
| `astro-flip` | Astro Flip | HTML/JS (pixel kit) | retro space pinball (2026-12-26): own table, C-O-M-E-T bank → multiball, lanes → ×5, orbit; shake-to-nudge + TILT via `devicemotion` (Android: works, verified on emulator; iOS: opt-in button → WebKit permission alert, unverified on device; no app changes) |
| `hunch` | Hunch (ES: Corazonada) | HTML/JS (pixel kit) | 2026-12-26: daily 5-letter word guess (6 tries) + practice, stats/streak/distribution; EN words (SCOWL, 1,964 answers), EN/ES UI |
| `bloom` | Bloom | HTML/JS (pixel kit) | 2026-12-26: daily 7-letter word flower (centre letter, pangram +7), ranks, bonus words, hint grid; SCOWL; EN words, EN/ES UI |
| `seek` | Seek (ES: Busca) | HTML/JS (pixel kit) | 2026-12-26: daily themed word search 10×10, 8 directions, drag or tap-tap; 32 own themes per language (EN + ES content) |
| `patchwork` | Patchwork (ES: Retazos) | HTML/JS (pixel kit) | 2026-12-26: daily pixel-art jigsaw (20 pcs) + 12/20/48 practice; 7 procedural scene kinds, real knob cuts, peek/spread |
| `scavenger` | Scavenger Protocol (ES: Protocolo Carroñero) | HTML/JS (pixel kit) | 2026-12-27: bunker survival programming game; own Python-subset interpreter (`web/py.js`), procedural dungeons (4 tiers: rad, patrol bots, locked vaults), modules unlock API functions, decor, starve = full restart (script kept) |
| `hide-and-sneak` | Hide & Sneak (ES: Ladrón Escondido) | HTML/JS (pixel kit) | 2026-12-29: endless cop-and-robber hide and seek in an 80s top-down house (user's reference map, portrait); tap to walk, robber hides in furniture (eyes only), flushed when the cop stands next to him; `tools/bot.py` plays 5 rounds |
| `quiet-town` | Quiet Town (ES: Pueblo Callado) | HTML/JS (pixel kit) | 2026-12-29: chill open-town survival, alone; water off ~day 7, power ~day 14 (fridge food spoils), scavenge 9 houses + supermarket + hardware store, books unlock recipes, 5 skills by doing, campfire/rod/plot/crate/rain barrel, night lighting, rain, death restarts; `tools/bot.py` plays it |

Each game's README lists features, tests and open review points. Common gaps:
no sound effects (except Babel Ear audio), no tablet screenshots.

**Crossword v4 (2026-12-19):** renamed Classic Crossword. English ships only
the 109 hand-made classics (`data/classic_en.json`); the Mini/Midi packs and
tier code are gone. Spanish still ships its 42 minis. Touch scrolling of the
list is custom (`_touch_scroll` in `main.gd`): Godot's own runs at double speed
on the web, and Buttons need `MOUSE_FILTER_PASS` to let a drag through.

**NY-Post-style daily set (2026-12-26):** `hunch`, `bloom`, `seek`, `patchwork` share `_shared/daily.js` (date seeds,
streaks, localStorage JSON; build.sh copies it) and the opt-in `.crt` scanline class in `pixel.css`. Word data
for Hunch/Bloom is generated from SCOWL by each game's `tools/build_words.py` (licence in `web/LICENSE-SCOWL.txt`).

Pipeline notes:
- **The feed comes from Pages `catalog.json`** (written and pushed by `backend/app/catalog.py`; the
  backend re-syncs originals from `index.json` every 10 min, or on `POST /admin/catalog/sync`).
  So `import_hosted.py` is no longer needed. The app works with the backend off; the API only
  adds live likes/comments. Installed games with a changed sha update in the background.
- **Product plan `docs/plans/portal-and-hosting.md`: all 4 phases DONE (2026-10-19).**
  - Creator portal v2: `/portal` (stable link to share: https://4gus71n.github.io/cartridge-games/portal/, forwards to the current tunnel) (signup → terms → submit play URL + package zip URL),
    automatic checks (`app/checks.py`: zip safety, license, headless Chromium boot,
    offline), admin queue `/admin` (approve/reject/recheck/takedown) → auto-publish to Pages.
    Agustin's account is admin (`ADMIN_EMAILS` in `backend/.env`).
  - Hosting: `tools/run_server.sh` (Mac + free Cloudflare quick tunnel) or
    `docker compose up -d` (api + tunnel + nightly SQLite backup); guide in `docs/hosting.md`.
    The app finds the API through Pages `config.json` (`api_base_url`).
  - Legal: `docs/legal/*.md` → `tools/build_legal.py --push` → Pages `/legal/`, linked from
    Profile. In-app Delete account (`POST /auth/delete`).
  - Release: signed APK (`./gradlew :composeApp:assembleRelease`), key + passwords in
    `~/.cartridge/` (outside the repo, never commit). HTTPS-only except loopback/dev hosts
    (`res/xml/network_security_config.xml`). The S25 still has the *debug* build (different
    signature: switching to release needs an uninstall, which wipes local saves).
  - Open: takedown contact (`TAKEDOWN_CONTACT`, now the GitHub issues page), Play Console
    listing ($25 one-time, Agustin's call), fixed domain for the API (optional).
- `tools/ui.py`: adb UI driver (tap by text/content-desc, type, shot, dump) for emulator QA.
- App shows `thumbnail_url` posters (Coil 3, `ContentScale.Crop` → keep key art
  in the central ~80 % width) and re-downloads a game when its catalog sha changes.
- Backend `config.py` resolves sqlite paths against `backend/` (cwd-independent).
- `tools/open_game.sh` scan length follows the catalog size.
- Agent capacity: Hermes uses the personal subscription OAuth `anthropic-oauth-3`
  (priority 0; `hermes auth priority anthropic anthropic-oauth-3 0` after any
  refresh). It rate-limits (429, multi-hour lockouts) with >2 parallel builders.

**Prototypes (2026-12-22), HTML/JS + juice kit, NOT published yet:** `tubes` (ball sort),
`circuit` (rotate wires to light lamps), `orbital` (one-tap orbit hopper), `fuse` (bomb maze vs
critters), `fizz` (bubble shooter), `drop-shift` (delivery drone, 2026-12-24; first game in the vector style, `_shared/vector.js`), `root-access` (hacking career sim, 2026-12-25; CRT terminal OS, EN only, `tools/capture.py` stages saves for screenshots). Each has tests + smoke + poster; needs a playtest on a phone
before `tools/publish_game.py`. Pentaprism removed 2026-12-22 (taken down in the catalog, source deleted).

## Next steps / ideas
- Babel Ear: re-run `tools/verify_lang.py` + `curate.py build` to restore Arabic,
  Tagalog, Hindi, Esperanto (cut but failed QA in the last run).
- Sound effects pass across games; tablet layout screenshots.
- Shared Godot engine `.wasm` across cartridges (each game re-downloads ~9 MB).
- iOS: universal links (App Review 4.7.4), offline mirror for URL-only games. SQLDelight local state (see `roadmap.md`).

## Pitfalls learned
- **Game saves (2026-12-25):** the app's store is the source of truth: Android SharedPreferences
  `gamesave.<slug>`, iOS NSUserDefaults suite `cartridge.gamesave.<slug>`. Keys: `kv:` (window.cartridge.storage,
  Godot `CartridgeStore`), `ls:` (localStorage mirror), `idb:<db name>` (IndexedDB snapshot, JSON + base64).
  `GAME_BRIDGE_JS` restores all of them over the WebView's copy at document start, because every game shares
  one origin and the WebView copy can be another game's, stale (port 47123 → 47124 and back), or wiped.
  Package updates, takedowns and Delete account never touch it; only uninstalling the app does.
  Tests: `backend/.venv/bin/python tools/test_game_bridge.py` (headless Chromium) and
  `./gradlew :composeApp:iosSimulatorArm64Test` (NSUserDefaults). On the emulator, `run-as com.cartridge.app
  rm -rf app_webview` simulates a WebView reset; `adb shell nc -l -p 47123 -s 127.0.0.1` forces the port fallback.
- After a package update (new sha) the first Godot boot on the 2.5 GB emulator can take 1.5–2.5 min.
- The shell runs under Rosetta: start `idb_companion` with `arch -arm64` (an x86 companion fails on SimulatorKit).
- To try an unpublished game in the real app: open a catalog game once, then overwrite `files/games/<slug>/` with `run-as` (the sha marker stays, so it plays the local copy). Clearing the WebView cache makes the next boot slow (~90 s seen).
- Emulator WebView wasm is slow: time-budget any heavy work per frame.
- Emulator `Pixel_7_Pro` ran with 2 GB RAM and gave ANRs ("isn't responding" for every app)
  after days of uptime; now 4 GB + `hw.gpu.mode=host`. Cold boot
  (`emulator -avd Pixel_7_Pro -no-snapshot-load`) when the system UI freezes. Another session's
  `Medium_Phone` emulator may be on :5556, so leave it alone.
- `adb shell input text` drops characters on long strings: type in chunks of about 8 chars with short sleeps.
- Restart uvicorn after backend changes (`tools/run_server.sh` reuses a running :8123 process).
- The "Viewing full screen" Android system dialog covers the top of the first
  game launch; dismiss with "Got it" (≈ 1234,806 on the 1440×3120 emulator).
- Feed order isn't stable between launches; `open_game.sh` scrolls both ways.
- A stray backend can already be bound to :8123 (`lsof -iTCP:8123 -sTCP:LISTEN`).
