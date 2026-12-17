# Google Play listing: Cartridge

Package `com.cartridge.app` · version 0.8.0 (versionCode 3) · targetSdk 36 · minSdk 26.
Build: `./gradlew :composeApp:bundleRelease` → `composeApp/build/outputs/bundle/release/composeApp-release.aab`
(signed with the upload key in `~/.cartridge/`; enrol in Play App Signing when creating the app).

Assets in this folder:
- `art/icon-512.png`: app icon, 512×512 (source `art/icon.svg`, from the launcher vectors)
- `art/feature-1024x500.png`: feature graphic (source `art/feature.svg`)
- `screenshots/01..05-*.png`: phone screenshots, 1080×1920 (9:16, Play's required ratio; 1080×2160 captures from the release build on `medium_phone`, scaled and padded)

## App details

| Field | Value |
|---|---|
| App name | Cartridge |
| Default language | English (United States), en-US |
| Second language | Spanish (Latin America), es-419 |
| App or game | Game |
| Category | Puzzle |
| Tags (up to 5) | Puzzle, Casual, Word, Board, Trivia |
| Free or paid | Free |
| Contact email | (owner's support email) |
| Website | https://4gus71n.github.io/cartridge-games/ |
| Privacy policy | https://4gus71n.github.io/cartridge-games/legal/privacy.html |

### English (en-US)

**Title** (≤30): `Cartridge: Swipe & Play Games`

**Short description** (≤80):
`Swipe through a feed of instant games. Tap play: no installs, no ads.`

**Full description** (≤4000):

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

For creators: publish your own HTML5 game to the feed from the creator portal. Every submission is checked and reviewed before it appears.

No ads. No analytics. No tracking. An account is optional and is only used for likes, saves and comments. You can delete it from the app at any time.
```

### Español (es-419)

**Título** (≤30): `Cartridge: juegos al instante`

**Descripción breve** (≤80):
`Desliza un feed de juegos y toca jugar. Sin instalar nada y sin anuncios.`

**Descripción completa**:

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

Para creadores: publica tu propio juego HTML5 en el feed desde el portal de creadores. Cada envío se revisa antes de aparecer.

Sin anuncios. Sin analíticas. Sin rastreo. La cuenta es opcional y solo se usa para me gusta, guardados y comentarios. Puedes borrarla desde la app cuando quieras.
```

(The app UI is English; individual games offer Spanish. Drop the es-419 listing if you'd rather not promise Spanish.)

## App content (Policy → App content)

| Section | Answer |
|---|---|
| Privacy policy | https://4gus71n.github.io/cartridge-games/legal/privacy.html |
| Ads | No, the app contains no ads |
| App access | All functionality is available without special access. Accounts are optional, and reviewers can sign up in-app (Profile → Create account) with any email and no verification. Comments/likes need the API, which must be online during review. |
| Content rating | See below |
| Target audience | 13–15, 16–17, 18+ (not designed for children; privacy policy says not directed at under-13s). "Appeals to children": No |
| News app | No |
| COVID-19 apps | No |
| Data safety | See below |
| Government app | No |
| Financial features | None |
| Health | None |
| Account deletion | In-app: Profile → Delete account. Web URL: https://4gus71n.github.io/cartridge-games/legal/privacy.html ("Deleting your data" section) |

### Data safety

- **Does your app collect or share any of the required user data types?** Yes (collects; does not share).
- **Is all collected data encrypted in transit?** Yes (HTTPS only; cleartext is limited to on-device loopback).
- **Do you provide a way for users to request that their data is deleted?** Yes (in-app Delete account + contact page).
- **Is collection required?** No. All of it is optional (only with an account).

| Data type | Collected | Shared | Optional | Purposes |
|---|---|---|---|---|
| Personal info → Email address | Yes | No | Optional | Account management |
| Personal info → User IDs | Yes (internal account id) | No | Optional | Account management, App functionality |
| App activity → App interactions (likes, saves, collections) | Yes | No | Optional | App functionality |
| App activity → Other user-generated content (comments, report text, creator submissions) | Yes | No | Optional | App functionality |
| Location, Financial, Health, Messages, Photos/videos, Audio, Files, Calendar, Contacts, Web browsing, Device or other IDs, Crash logs, Diagnostics | No | No | n/a | n/a |

Not counted as collected: game save data, settings and seen-game history stay on the device. No analytics or ads SDKs are present (dependencies: Compose, Ktor/OkHttp, kotlinx-serialization, Coil, AndroidX).

### Content rating (IARC questionnaire)

- Category: **Game** (all other types of games)
- Violence: **Yes, fantasy/cartoon only**. Delve shows abstract monsters (letters/glyphs) fighting a hero. No blood, no realistic violence, no violence against humans.
- Fear/horror: No. Sexuality/nudity: No. Profanity/crude humour: No (comment rules forbid it; user comments are covered under interaction). Drugs/alcohol/tobacco: No. Gambling/simulated gambling: No.
- **Users can interact or exchange content: Yes** (public comments on games; user-submitted games appear in the feed after review).
- Shares user's current physical location: No. Digital purchases: No. Unrestricted internet access/web browser: No (games run in a sandboxed WebView; the "open in browser" button only opens the current game's page).
- Expected result: roughly ESRB Teen / PEGI 12 because of user interaction. The "Users interact" descriptor shows in every region.

### UGC compliance (user-generated content policy)

- Terms must be accepted before posting: the signup sheet says "By signing up you agree to the Terms (including the comment rules)…" with links. Creators accept the creator terms in the portal.
- Objectionable content is defined in the Terms ("Comments and reports").
- In-app reporting: games via the feed's Report button; comments via the flag on each comment.
- Blocking: flagging a comment hides every comment from that author for this user (stored on device).
- Moderation: admin queue `/admin` (approve/reject/takedown games, resolve reports). Submitted games go through automatic checks and manual approval.

## Release notes (0.8.0)

en-US: `First release on Google Play: a swipeable feed of instant games with daily puzzles.`
es-419: `Primera versión en Google Play: un feed de juegos al instante con desafíos diarios.`
