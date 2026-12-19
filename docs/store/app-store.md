# App Store listing: Cartridge (iOS)

Bundle id `app.cartridge` · version 1.0.0 (build 2) · iPhone only · iOS 16.4+ · team 83HPK2Q69V.
App Store Connect app id 6849408608. 2026-12-18: build 2 on TestFlight (group "Internal"), listing filled, App Privacy published, available everywhere except EU + China mainland; submitted for review 2026-12-19 (submission 9056fb70-08f0-4424-8403-b79a04749be0, auto-release on approval).
Age rating extras: Social Media Yes, weapons Infrequent (Delve).
Build + upload: `tools/ios_release.sh` (archive + sign + export) / `tools/ios_release.sh upload`.
Screenshots: `ios-screenshots/01..05-*.png`, 1320×2868 (6.9" iPhone, the only size App Store Connect requires),
taken in the iPhone 17 Pro Max Simulator on a debug build with a clean status bar.

## App information

| Field | Value |
|---|---|
| Name (≤30) | `Cartridge: Swipe & Play Games` (falls back to `Cartridge Games Feed` if taken) |
| Subtitle (≤30) | EN `Instant games. No ads.` · ES `Juegos al instante` |
| Primary language | English (U.S.); add Spanish (Mexico) localization |
| Category | Games → Puzzle (secondary: Games → Word) |
| Price | Free, no in-app purchases |
| Privacy Policy URL | https://4gus71n.github.io/cartridge-games/legal/privacy.html |
| Support URL | https://4gus71n.github.io/cartridge-games/legal/ (has "Contact & takedown requests") |
| Marketing URL | (none) |
| Copyright | `2026 Cartridge Studio` |
| Export compliance | `ITSAppUsesNonExemptEncryption = NO` is in Info.plist (only OS HTTPS), so no question per build |
| Content rights | "Does your app contain, show, or access third-party content?" **Yes**: creator-submitted games (licensed to us under the creator terms) and CC/PD photos and audio inside Pinpoint and Babel Ear, credited in-game |

## Version text

**Promotional text** (≤170, can change without review)

EN: `New daily crossword, sudoku and Pinpoint challenges every day. Swipe, tap play, done.`
ES: `Nuevos desafíos diarios de crucigrama, sudoku y Pinpoint. Desliza, toca jugar y listo.`

**Keywords** (≤100)

EN: `crossword,sudoku,puzzle,minesweeper,daily,word,trivia,board,viking,adventure,offline,brain,geography`
ES: `crucigrama,sudoku,puzzle,buscaminas,diario,palabras,trivia,tablero,aventura,sin conexion,mente`

**Description (EN)**

```
Cartridge is a feed of games you can play right away. Swipe up to see the next one and tap Play. Nothing to install, no ads, no sign-up needed.

Every game is complete, and many have a daily challenge:

• Mini Crossword: bite-size 5×5 and 7×7 crosswords with original clues, in English and Spanish
• Sudoku: 900 hand-graded puzzles with pencil marks, hints and a daily streak
• Pinpoint: a photo from somewhere on Earth. Drop a pin where you think it was taken
• Delve: a 12-floor roguelike. One ember heart, no second chances
• Right of Way: read the road sign and pick the right move before the timer runs out
• Colossal Cave: the original 1977 text adventure, with a touch-friendly command bar
• Tafl: the Viking board game, against the computer or a friend
• Minefield, Pentaprism, Trajectory, Babel Ear and more

Like the games you love, save them to collections and come back any time. Games you have opened keep working offline, and your progress stays on your device.

For creators: publish your own HTML5 game to the feed from the creator portal. Every submission is checked and reviewed by us before it appears.

No ads. No analytics. No tracking. An account is optional and is only used for likes, saves and comments. You can delete it from the app at any time.
```

**Description (ES)**

```
Cartridge es un feed de juegos que puedes jugar al instante. Desliza hacia arriba para ver el siguiente y toca Jugar. Sin instalar nada, sin anuncios y sin necesidad de registrarte.

Cada juego está completo y muchos tienen un desafío diario:

• Mini Crucigrama: crucigramas de 5×5 y 7×7 con pistas originales, en español e inglés
• Sudoku: 900 puzzles graduados a mano, con anotaciones, pistas y racha diaria
• Pinpoint: una foto de algún lugar del mundo. Marca en el mapa dónde crees que fue tomada
• Delve: un roguelike de 12 pisos. Un solo corazón de brasa y ninguna segunda oportunidad
• Right of Way: lee la señal de tránsito y elige la maniobra correcta antes de que se acabe el tiempo
• Colossal Cave: la aventura de texto original de 1977, con una barra de comandos táctil
• Tafl: el juego de tablero vikingo, contra la computadora o contra un amigo
• Minefield, Pentaprism, Trajectory, Babel Ear y más

Dale me gusta a tus favoritos, guárdalos en colecciones y vuelve cuando quieras. Los juegos que ya abriste funcionan sin conexión, y tu progreso queda en tu dispositivo.

Para creadores: publica tu propio juego HTML5 en el feed desde el portal de creadores. Revisamos cada envío antes de que aparezca.

Sin anuncios. Sin analíticas. Sin rastreo. La cuenta es opcional y solo se usa para me gusta, guardados y comentarios. Puedes borrarla desde la app cuando quieras.
```

**What's new (1.0.0)**: EN `First release.` · ES `Primera versión.`

## App Privacy (nutrition label)

Data used to track you: **none**. Data linked to you (all optional, only with an account, purpose **App Functionality**):

| Type | Notes |
|---|---|
| Contact Info → Email Address | sign-in |
| Identifiers → User ID | internal account id |
| User Content → Other User Content | comments, collections, report text |

Not collected: location, contacts, browsing, diagnostics, usage data, purchases. Game saves stay on the device
(NSUserDefaults). Matches `iosApp/iosApp/PrivacyInfo.xcprivacy`.

## Age rating (questionnaire)

- Cartoon or fantasy violence: **Infrequent/Mild** (Delve: abstract glyph monsters, no blood).
- Everything else (realistic violence, sexual content, profanity, horror, drugs, gambling, simulated gambling,
  medical, contests): **None**.
- User-generated content: **Yes** (comments; creator games after review). Messaging/chat: **No**.
  Unrestricted web access: **No** (games run in a sandboxed WKWebView that only loads the game itself).
- Age assurance / parental controls: none. Expected rating: **13+**.

## App Review information

- Sign-in required: **No**. Everything (feed, playing, offline) works without an account.
- Demo account: not needed; reviewers can create one in-app (Profile icon → Create account, any email, no
  verification). Provide one anyway if the owner prefers: create it in the app before submitting.
- Contact: owner's name, phone, email (fill in App Store Connect).

**Notes for the reviewer** (paste into App Review → Notes):

```
Cartridge is a vertical feed of HTML5 mini games (guideline 4.7). Tap Play on any card to start a game; tap ✕ to go back.

Where the games come from
- Every game in the feed is listed in our public catalog (https://4gus71n.github.io/cartridge-games/catalog.json). Each entry has title, author, license, description, age-appropriate tags and a SHA-256 of its package.
- Every game has a universal link, https://4gus71n.github.io/cartridge-games/<slug>/ (for example https://4gus71n.github.io/cartridge-games/tafl/), that opens its card in the app.
- The current catalog contains only games made by our own studio (Cartridge Studio). Third-party creators can submit HTML5 games through our creator portal; a submission only reaches the app after automatic checks (zip safety, license, offline headless boot) AND a manual approval by us. We can take any game down remotely; the app drops it on the next catalog refresh.
- Games are plain HTML5/JavaScript/WebAssembly. The app downloads a game's zip, verifies its SHA-256, and runs it in a WKWebView from the app's own container. Games cannot change the app's features, cannot reach native APIs (camera, location, contacts, etc.), and receive no user data. The only bridge is a per-game key/value store so a game can keep its own save progress.

Moderation (1.2 / 4.7.1)
- Report: every game has a Report button on its card (broken, poor quality, desktop-only, improper or adult content, other). Reported games are hidden for the reporter immediately and go to our review queue.
- Comments: each comment has a flag; flagging hides that author's comments for the user (block) and sends a report.
- Terms and comment rules are shown at sign-up. Contact: https://4gus71n.github.io/cartridge-games/legal/

Accounts
- Optional; only for likes, saves and comments. Delete account: Profile icon (top right) → "Delete account" at the bottom → enter password → Delete forever. This removes the account and all its data from our server.

Our server for likes/comments is sometimes offline; the feed and every game keep working without it (catalog and games are served from GitHub Pages).
```

## Guideline compliance

**4.7 (HTML5 mini apps and games)**
- *Offered software is HTML5*: games are HTML/JS/WASM web exports run by WebKit (WKWebView). No native code is
  downloaded. Every package is verified by SHA-256 before it runs.
- *Developer is responsible / content reviewed*: we publish nothing without review. Our own games are built
  in-house; third-party submissions go through automatic checks plus manual admin approval
  (backend `app/checks.py`, `/admin` queue), and we can take games down remotely.
- *4.7.1 privacy, filtering, reporting, blocking, 3.1*: games receive no user data or account tokens, and the
  WebView can't navigate away from the game; filtering = pre-publication review; reporting = Report on every card + comment flags,
  handled in the admin queue; blocking = flagging a comment hides that author's comments; no digital goods sold.
- *4.7.2 no native API exposure*: games get no native APIs. The one bridge (`window.cartridge.storage`, a
  per-game key/value store with quotas, `GameBridge.kt`) is app storage for save data, not a platform API. The
  WebView grants no camera/mic/location (no usage descriptions in Info.plist, no permission delegate).
- *4.7.3 no data or permission sharing*: games get no account data, tokens or permissions; each game's save
  store is namespaced to its slug.
- *4.7.4 index + universal links*: the feed and `catalog.json` index every game with its metadata, and each
  game has a public web page (`https://4gus71n.github.io/cartridge-games/<slug>/`). Those pages are universal
  links that open the game's card (`DeepLink.kt`; AASA in the public repo `4gus71n/4gus71n.github.io`).
- *4.7.5 software above the app's age rating*: every game is reviewed to fit the app's 13+ rating, so none
  exceeds it; nothing to label or age-gate today. If we ever accept mature games, they need a rating field in
  the catalog and a declared-age gate.

**2.5.2 (self-contained, no downloaded code that changes features)**: the app's features (feed, player,
social) ship in the binary. Downloaded content is HTML5 games run inside WebKit, which 4.7 explicitly allows;
they are sandboxed to the WebView, stored in the app's own container (Application Support, excluded from
backup), and can't change the app's behaviour.

**5.1.1(v) account deletion**: in-app (Profile → Delete account), calls `POST /auth/delete`. Verified on the
Simulator: the account and its rows are removed from the server.

**1.2 UGC**: terms accepted at sign-up, report + block in-app, published contact, admin moderation.

## Risks

1. **API offline during review.** Likes/comments/sign-up fail when the Mac or the quick tunnel is down. The
   reviewer then can't test sign-up or account deletion, which is a common 5.1.1(v) rejection. Keep
   `tools/run_server.sh` up during review, or use a fixed host.
2. **2.5.2 reading.** A reviewer may see "downloads games" as downloaded code. The notes above cite 4.7 and
   explain that only HTML5 runs in WebKit.
3. **4.2 minimum functionality** is low risk: 11 complete original games, offline play, social features.
4. **Name collision**: "Cartridge" may already be taken on the App Store; the full name above is distinct.
