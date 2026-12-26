# Saga Match Adventure

A story-driven match-three adventure game. The game is a static site built from `index.html`, `config.js`, `assets.js`, `main.js`, and the `images/` directory.

## Publish on the internet with GitHub Pages

This repository includes a GitHub Actions workflow at `.github/workflows/pages.yml`.

1. Merge the deployment workflow into `main`.
2. In GitHub, open **Settings → Pages** and select **GitHub Actions** as the build and deployment source if it is not already selected.
3. Open **Actions → Deploy game to GitHub Pages**. The workflow deploys automatically on pushes to `main`; you can also run it manually with **Run workflow**.
4. After a successful deployment, GitHub shows the live URL in the workflow run and in **Settings → Pages**. The expected project-site URL is `https://finalalpha1org-lab.github.io/Saga-match-adventure-/`.

The repository is public, so the deployed site can be viewed publicly. The workflow does not change repository visibility. The site is not live until the workflow has been merged to `main`, Pages is enabled, and a deployment succeeds.

## Performance on slower devices

The canvas dynamically resizes with the board viewport and uses the display's full native device-pixel ratio; performance presets never downscale pixel resolution. On constrained devices the game caps rendering to about 30 FPS, limits simultaneous visual effects, and only creates nearby map-level nodes while scrolling. High quality enables pooled full particle bursts and brief 50 ms hit-stops on large clears; Low caps particles and reduces shake while preserving full pixel resolution. The animation loop runs only while the game screen is active. The map renders a window of nearby levels and includes a chapter/realm jump selector. Level transitions show a short, spoiler-free character message while the board is prepared.

## Google account and developer profile

Google Sign-In uses Firebase Authentication's Google provider via the Firebase modular web SDK, bundled locally so the sign-in flow does not depend on loading the SDK from a third-party CDN at runtime. Module loading has an 8-second UI timeout and retry path, so offline or blocked auth does not leave profile/settings status stuck on a permanent connecting message. The Firebase web app configuration is in `config.auth.firebase` in `config.js`. In Firebase Console, enable **Authentication → Sign-in method → Google** and add the deployed host (`finalalpha1org-lab.github.io`) plus your local preview host to **Authentication → Settings → Authorized domains**. Rebuild the bundle with `npm ci && npm run build:auth`; GitHub Pages does this during deployment.

Signed-in player saves are synced to the Firebase **Cloud Firestore** document `playerSaves/{uid}` in the named database `ai-studio-wiyadamguide-9c375a47-f83a-412b-95ef-4546d2877919` (configured via `getFirestore(app, databaseId)`). To enable cross-device/reinstall progress recovery, create that database ID under the Firebase project configured in `config.auth.firebase.projectId` and publish the access rules from `firestore.rules` in **Firestore Database → Rules**. The database ID belongs to that Firebase project; it is not a project ID. The rules limit each player to their own authenticated document. After sign-in, the game reconciles cloud and device saves, retaining the highest unlocked level and merging progression/story records. The latest complete save snapshot carries the exact coin and booster/tool counts, lives, timed boosters, settings, daily state, and other saved game data; Firestore also stores current level, coins, and booster counts as explicit summary fields. Authenticated clients listen for live updates to the same user document, and writes use Firestore transactions to reconcile concurrent web/PWA changes. Verified developer accounts also sync developer-option toggles in that document. The Player Profile shows the currently saved coin and tool totals. If Firestore is not configured or unavailable, the profile shows that cloud sync is unavailable and local play continues; a local-only save cannot survive uninstalling browser storage. The app is installable from HTTPS with `manifest.webmanifest` and a same-path service worker; its `start_url` and scope are relative so GitHub Pages project URLs stay on the same origin/path. Firebase Auth explicitly uses browser-local persistence to avoid prompting at every launch. Chrome/Android normally shares the origin's storage with the installed app; Safari/iOS may isolate home-screen storage, so it can require a one-time sign-in inside the installed app. After that, the session persists there and the same Google account restores the cloud save. If an old home-screen shortcut still opens the previous shell, remove it and add the updated app again.

The pause panel includes Resume, Try Again, Player Profile, and Quit to Map. Developer-only options are gated in the game client to the verified Google account `finalalpha1org@gmail.com`; **Reset all levels to 1** resets campaign/story progression after confirmation and syncs that reset to the account. This is a client-side single-player feature gate, not server-side authorization; it must not be used to protect server data or paid/live-service features.

## Local preview

Serve the repository root with any static HTTP server, then open `index.html`. For example:

```sh
python3 -m http.server 8000
```

## Campaign and obstacle progression

The campaign map currently has 20,200 sequentially numbered stages: 20,000 generated main-story levels plus 200 Surprise Remix event levels inserted through the journey. The original first 10,100 stage IDs and their event placements remain stable for existing saves. Stages after campaign Level 10,000 continue through repeating 50-level biome arcs, while the seed-driven generator can produce deterministic configurations beyond the currently published cap. The first five Remix stages fall between Levels 125 and 150; the rest are distributed across the campaign. Their mixed tile sets are chosen deterministically from worlds already unlocked, so the early events combine candy, fruit, and vegetables, and later events can include newer worlds without changing after a reload. The main story introduces Flowers at campaign Level 151, Guild Relics at 251, Cafe Treats at 351, Wildlife at 451, Bubbles and Marbles at 601, and Arcane Relics at 751. Previously unlocked worlds rotate in later 100-level regions, and the Gem Realm is reserved for campaign Levels 9,001–10,000, after which repeating biome arcs reuse unlocked themes and mechanics without extending raw score or move scaling indefinitely. The playable grid is capped at 9×9. Level boards are procedurally configured rather than stored as twenty thousand separate board files. Reusable zone blueprints can put a conveyor loop on only one side, connect split board rows with per-column portal routes, or mirror the same layout; one-sided diagonal gravity is reserved for selected challenging grid masks and chooses a single left or right slide direction. A diagonal move requires a genuine topology cutout (a Void immediately upstream of the candidate destination); blockers never trigger diagonal flow, and cleared spaces beneath blockers remain empty until the blocker is removed. The obstacle set grows through the campaign: jelly, ice and chain; chocolate and dark chocolate that spread if left untouched; licorice swirls; multi-layer bubblegum that pops a 3×3 area; frosting, mini-icing, fondant, waffles, toffee swirls, marmalade, sugar coat and crystal candy; linked rainbow chains; 2×2 eight-slice Cake Bombs; Magic Mixers that spawn obstacles every few moves; and Candy Cane/Licorice Fences that block swaps and match lines. Layer counts and unlock bands are level-configured. Fixed blockers such as bubblegum, chocolate, icing, chains, and ice hold their grid cells so gravity cannot pass through them; empty spaces in a lower gravity segment stay blocked instead of pulling candies through a blocker; only the open top entry spawns replacement candies. Only Jelly tiles fall with gravity; every other active blocker layer holds its grid cell as a gravity barrier. Jelly-covered candies can be swapped and matched; matching a jelly tile damages its jelly layer while preserving the candy underneath. Other layer blockers are hit from adjacent matches or blasts rather than matched as candies. Trapped candies under chains, ice, marmalade, and sugar coat remain matchable. Striped beams stop when they hit Licorice or Crystal Candy, and fences also split their paths. Cake Bomb clears the board when its linked 2×2 cake is fully destroyed; Bubblegum Pop bursts in a 3×3 area; Magic Mixer triggers a double wrapped blast when destroyed; and Liquorice Shell awards a Color Bomb. A Bobber hit by a special launches a Jelly Fish attack, Bonbon Blitz activates its pictured special, Candy Cobra clears a column trail, and Jelly Jar damages nearby blockers while spreading jelly. Chocolate Fountains periodically spawn chocolate when chocolate is an objective. Collectible baskets and other objective items can be swapped with an adjacent tile and still fall toward the bottom exit. Special blocker objectives are shown with their own icon and label.

## Asset registry and art consistency

`assets.js` is the canonical registry for image URLs and is grouped into **Core Tiles & Specials**, **Blockers & Grid Elements**, **Helper Tools**, and **UI & Map Icons**. Emoji fallbacks live in the same registry by category; gameplay and markup refer to IDs instead of hard-coding emoji characters. Prefer SVG for crisp, scalable single icons. Use a PNG/WebP texture atlas only when many related frames belong together, and keep its image and frame metadata together. New art should follow the existing reference set's palette, outline weight, highlights, shadows, and transparent padding; add the asset ID and its category/fallback in `assets.js`, then run the scanner.

```sh
node extract-assets.js
# or
npm run assets:scan
# human-readable inventory plus asset-inventory.json
npm run assets:scan -- --json
# choose another JSON output path
node extract-assets.js --json /tmp/asset-inventory.json
# include emoji-reference owners and file:line locations in the terminal
node extract-assets.js --emoji-locations
```

The inventory groups used emoji fallbacks and image references by category, lists source locations, and flags local image references that are missing or image files that are not referenced. Keep this report clean when adding or replacing assets.

## Lives and offline regeneration

Lives are capped at five and regenerate every 30 minutes using the persisted absolute `refillAt` timestamp. Catch-up calculation runs on load, on resume, and once per second while open; it restores all elapsed lives up to the cap and preserves the fractional time toward the next one. Starting a level does not spend a life: an attempt is charged only when it is lost or abandoned after at least one move. Winning, starting, and exiting before a move do not spend a life. Timed unlimited-life grants use `grantTimedUnlimitedLives(durationMs)` and persist as `unlimitedUntil`; the HUD shows the active countdown. Local timestamps keep the timer working offline, and the existing cloud save carries the same fields across signed-in devices. Client-side timestamps are not tamper-proof: preventing deliberate device-clock changes requires server-authoritative validation (for example, a trusted backend), not just a Firestore timestamp written by the client.

Daily login rewards progress through 30 distinct bundles, with the largest bundle on day 30 and one claim per calendar day. The daily stamp chest grants 2,500 coins plus boosters. The Chocolate Box uses one UTC-date-seeded challenge shared by all players and grants coins, a Color Bomb, and timed unlimited lives when claimed. The Lucky Wheel renders all prize segments before a spin and resolves its reward from the slice under the fixed pointer.

## Level content and headless QA

Level rules remain generated for the campaign, while reusable board templates and hand-authored exceptions live in `config.js` under `levelDesign`. Template overrides can specify a template id; per-level overrides can also tune `theme`, `typeCount`, `moves`, `target`, or replace `objectives`. The default 15-level pacing wave cycles through relief, build, and spike phases. After campaign Level 2,000, score targets are capped and the move budget stops shrinking (22 moves for regular levels and 30 for guardian levels, before any wave modifier). After five consecutive losses on one stage, a small persistent spawn nudge begins (3% per additional failure, capped at 15%) and resets when that level is won. Campaign levels after 10,000 use deterministic 50-level biome arcs with procedural discovery, escalation, climax, and guardian/restoration dialogue; the biome themes and conveyor/portal focus rotate without storing per-level JSON.

Run the headless auto-play bot against the shipped game rules without opening a browser. It loads the real board, swap, match, gravity, blocker, and objective logic in a Node VM and stubs visual effects. The bot enumerates legal swaps, scores special combos, objective progress, collectible drops, blockers, and lower-row cascades, then plays the highest-scoring move. Boards use deterministic per-level/per-trial seeds.

```sh
# Monte Carlo sample for balancing a level or chapter
npm run levels:validate -- --from 1 --to 100 --trials 50

# Broad campaign sweep: one reproducible run for each level (the current campaign has 20,000)
npm run levels:validate -- --from 1 --to 10000 --trials 1
npm run levels:validate -- --from 1 --to 20000 --trials 1
```

The report includes win rate, average turns, average moves left/used on wins, shuffle recoveries, deadlocks, and crashes; JSON mode also includes failure reasons and remaining objectives. A shuffle recovery is counted separately from an unrecoverable deadlock. It exits nonzero for engine faults/deadlocks or a zero-win level. Use `--json` for machine-readable output, `--max-turns N` to cap each run, and `--help` for options. Use multiple trials for any level that needs a reliable win-rate estimate; the single-trial campaign sweep is a fast screening pass, not a difficulty verdict. These results are a balancing signal from a greedy bot, not a guarantee of human completion difficulty.

### Three-bot generated-level QA and override drift

The zero-dependency Node audit in `tools/level-bots.js` uses the shipped level generator and board setup to audit objectives, blocker/collectible availability, gravity exits, board deadlocks, timers, and tiered move budgets. It writes the compact per-level JSON overrides to `level-qa-overrides.json`, the browser registry to `level-qa-overrides.js`, and a summary to `reports/level-qa-audit.json`. The app loads the JS registry before `main.js`; include it in static-site deployment bundles.

```sh
# Regenerate and review all campaign overrides after changing config.js or level generation
npm run levels:audit -- --from=1 --to=20200
```

The `Level QA drift guard` GitHub Actions workflow runs the full audit on relevant pull requests and on `main`, then fails if the checked-in JSON/JS registries are stale or generated files exceed their size budgets. For a quick partial audit, pass a smaller `--from` / `--to` range; commit the regenerated registries whenever the full audit reports drift. QA may restore a missing target tile or blocker placement, but it must not remove blockers, replace collectible goals, or add extra moves as an automatic fix. Collectible drops spawn upstream rather than beside exits, and use a one-cell diagonal bypass around indestructible bobbers; Level 105 introduces a fixed four-bobber pyramid to exercise that route.

## Animation feedback

Swaps glide and rejected moves shake back; matches flash and sparkle, falling candies squash on landing, and idle suggestions pulse. Special candies use striped laser beams, crackling Color Bomb lightning, arcing Jelly Fish, delayed wrapped-candy shockwaves, and a double-Color-Bomb vortex. Blocker hits crack and scatter fragments; chocolate and mixer spawns arc onto the board, the Candy Cobra slithers down its lane, and portals swirl while teleporting tiles fade. Conveyor arrows scroll continuously, cascade praise and Sugar Crush effects animate, and the map avatar hops while the guide bobs and cheers. Reduced-motion preferences disable the map's repeating character and marker animations.

Advanced play includes row conveyor belts and paired teleporters on selected later levels, plus Rainbow River objectives. A 2×2 candy match creates a Jelly Fish; fish specials prioritize blockers and other useful targets, with animated combo payloads. Striped, Wrapped, Color Bomb and Jelly Fish swaps have dedicated combo effects. In-level tools are Starheart Artificer Guild relics, introduced as a side-story to restoring the Saga Lands. They unlock at milestones: Rocket (10), Bomb (15), Lollipop Hammer (20), Color Bomb (25), Shuffle (30), UFO (35), Party Popper (40), Free Switch Glove (45), Striped Brush (55), Five Extra Moves (60), and Sweet Teeth (65). The map's optional starting Color Bomb, Striped + Wrapped pair, and Jelly Fish unlock at levels 70, 75, and 80. The Bomb Cooler unlocks at level 96 for Candy Bomb boards. The Gem Realm is the final main-story arc; the familiar booster icons and names remain visible while the side-story explains their Guild origins. Levels with Candy Bombs show their countdown; the cooler adds five turns to each timer. The map offers optional Color Bomb, Striped + Wrapped, and Jelly Fish starting boosters. The Help button cycles through optional strategy tips on cascades, blockers, objectives, and Jelly Fish combos. Tips never move or play the board for the player. Boosters follow the staged unlock/tutorial progression and direct players to the shop when their inventory is empty.

This is an original match-three adventure using familiar genre conventions, not a reproduction of another game's levels or artwork.
