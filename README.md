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

The canvas dynamically resizes with the board viewport and uses the display's full native device-pixel ratio; performance presets never downscale pixel resolution. On constrained devices the game caps rendering to about 30 FPS, limits simultaneous visual effects, and only creates nearby map-level nodes while scrolling. The animation loop runs only while the game screen is active, rather than waking continuously on the map or other menus. For an extra boost, use **Settings → Performance → Low** to reduce effects while preserving full pixel resolution. Level transitions show a short, spoiler-free character message while the board is prepared.

## Local preview

Serve the repository root with any static HTTP server, then open `index.html`. For example:

```sh
python3 -m http.server 8000
```

## Campaign and obstacle progression

The campaign map supports 10,000 procedurally configured levels while keeping the playable grid within its configured 10×10 maximum. Levels rotate objectives and world-themed blockers rather than storing ten thousand separate board files. The obstacle set grows through the campaign: jelly, ice and chain; chocolate and dark chocolate that spread if left untouched; licorice swirls; multi-layer bubblegum that pops a 3×3 area; frosting, mini-icing, fondant, waffles, toffee swirls, marmalade, sugar coat and crystal candy; linked rainbow chains; 2×2 eight-slice Cake Bombs; Magic Mixers that spawn obstacles every few moves; and Candy Cane/Licorice Fences that block swaps and match lines. Layer counts and unlock bands are level-configured. Special blocker objectives are shown with their own icon and label.

Advanced play includes row conveyor belts and paired teleporters on selected later levels, plus Rainbow River objectives. A 2×2 candy match creates a Jelly Fish; fish specials prioritize blockers and other useful targets, with animated combo payloads. Striped, Wrapped, Color Bomb and Jelly Fish swaps have dedicated combo effects. In-level tools are Starheart Artificer Guild relics, introduced as a side-story to restoring the Saga Lands. They unlock at milestones: Starburst Rocket (10), Comet Bonbon (15), Lollipop Mallet (20), Prism Sweet (25), Wayfinder Whirl (30), Star-Skipper (35), Festival Sparkler (40), Pairing Mitt (45), Starlight Stripe Brush (55), Time-Taffy (60), and Crunch-Crown (65). The map's optional Opening Prism, Twin-Star Recipe, and Guide-Fish Charm unlock at levels 70, 75, and 80. The Frosted Heart Charm unlocks at level 96 for Candy Bomb boards. The toolbar keeps the familiar, recognizable booster icons and names while the story introduces the Guild-themed names as in-world nicknames. Levels with Candy Bombs show their countdown; the cooler adds five turns to each timer. The map offers optional Color Bomb, Striped + Wrapped, and Jelly Fish starting boosters. The Help button cycles through optional strategy tips on cascades, blockers, objectives, and Jelly Fish combos. Tips never move or play the board for the player. Boosters follow the staged unlock/tutorial progression and direct players to the shop when their inventory is empty.

This is an original match-three adventure using familiar genre conventions, not a reproduction of another game's levels or artwork.
