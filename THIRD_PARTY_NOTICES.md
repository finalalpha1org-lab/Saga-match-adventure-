# Third-party asset notices

## OpenMoji color SVGs

The color SVG artwork in `images/openmoji/` and the corresponding source masters in `third_party/openmoji/color/svg/` are unmodified OpenMoji files, from an open-source project of HfG Schwäbisch Gmünd and its contributors. No artificial bevel, gloss, or filter treatment is applied.

- Project: <https://openmoji.org/>
- Source repository: <https://github.com/hfg-gmuend/openmoji>
- Source revision: `122132b88b586f31f75e50794908a81c9718314e` (2026-12-14)
- License: Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)
- License text: [`third_party/openmoji/LICENSE.txt`](third_party/openmoji/LICENSE.txt)

OpenMoji artwork is used for the core candy, fruit, vegetable, and gem tiles; blockers; flower, relic, cafe, wildlife, bubble, and arcane collectibles; boosters; guest and character portraits; and matching UI/map symbols. Poppy, Mira, and Pip now use the closest available OpenMoji character symbols, while the dedicated map-scene backgrounds remain unchanged to preserve their existing artwork. The basket collectible continues to use the project's `images/fruit_basket_icon.png`.

The source masters are kept separately for provenance; `assets.js` maps game asset IDs to the bundled OpenMoji files. Redistributors must retain this notice and comply with CC BY-SA 4.0 when sharing the artwork.
