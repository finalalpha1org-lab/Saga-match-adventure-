const config = {
    "auth": {
        "moduleTimeoutMs": 8000,
        "firebase": {
            "apiKey": "AIzaSyBw-UG3vSIIaGjEMv4Nx1AklJbCrb9-ObM",
            "authDomain": "gen-lang-client-0838247178.firebaseapp.com",
            "projectId": "gen-lang-client-0838247178",
            "storageBucket": "gen-lang-client-0838247178.firebasestorage.app",
            "messagingSenderId": "812235489820",
            "appId": "1:812235489820:web:811bfcc6e0fbedb049d5d9"
        }
    },
    "autoFinish": {
        "moveDelay": 0.45,
        "startDelay": 0.6
    },
    "blockers": {
        "baseChance": 0.08,
        "chainLayers": 1,
        "chainUnlock": 26,
        "chocolateLayers": 1,
        "chocolateUnlock": 60,
        "darkChocolateLayers": 3,
        "icingMinLayers": 1,
        "icingMaxLayers": 5,
        "waffleMinLayers": 1,
        "waffleMaxLayers": 5,
        "toffeeMinLayers": 1,
        "toffeeMaxLayers": 5,
        "rainbowChainMinLayers": 1,
        "rainbowChainMaxLayers": 5,
        "cakeBombLayers": 8,
        "magicMixerLayers": 4,
        "liquoriceShellLayers": 3,
        "bonbonBlitzLayers": 3,
        "candyCobraLayers": 3,
        "jellyJarLayers": 3,
        "chocolateFountainLayers": 4,
        "licoriceLayers": 1,
        "licoriceUnlock": 80,
        "bubblegumLayers": 3,
        "bubblegumUnlock": 120,
        "icingUnlock": 140,
        "miniIcingUnlock": 180,
        "fondantUnlock": 220,
        "waffleUnlock": 260,
        "toffeeUnlock": 300,
        "marmaladeUnlock": 160,
        "sugarCoatUnlock": 340,
        "crystalCandyUnlock": 380,
        "darkChocolateUnlock": 360,
        "rainbowChainUnlock": 420,
        "cakeBombUnlock": 500,
        "magicMixerUnlock": 600,
        "liquoriceShellUnlock": 820,
        "bobberUnlock": 940,
        "bonbonBlitzUnlock": 1060,
        "candyCobraUnlock": 1180,
        "jellyJarUnlock": 1300,
        "chocolateFountainUnlock": 1420,
        "candyBombUnlock": 96,
        "candyBombTimerMoves": 12,
        "fenceUnlock": 700,
        "chancePerLevel": 0.004,
        "iceLayers": 1,
        "iceUnlock": 18,
        "jellyLayers": 1,
        "jellyUnlock": 10,
        "maxBoardShare": 0.35,
        "maxChance": 0.28,
        "startLevel": 10
    },
    "board": {
        "baseTileSize": 31,
        "boardInset": 0,
        "cascadeBonus": 0.5,
        "clearDuration": 0.28,
        "fallDuration": 0.32,
        "gridSize": 9,
        "matchScore": 10,
        "swapDuration": 0.22,
        "swipeThreshold": 20
    },
    "boosters": {
        "bombCost": 200,
        "bombRadius": 1,
        "colorBombCost": 250,
        "ufoCost": 350,
        "partyCost": 500,
        "hammerCost": 100,
        "gloveCost": 180,
        "stripedBrushCost": 220,
        "extraMovesCost": 250,
        "bombCoolerCost": 200,
        "sweetTeethCost": 300,
        "preColorbombCost": 250,
        "prePairCost": 280,
        "preFishCost": 180,
        "rocketCost": 150,
        "shuffleCost": 120
    },
    "dailyRewards": {
        "cycleLength": 30,
        "rewards": Array.from({ length: 30 }, function (_, index) {
            var day = index + 1;
            if (day === 30) return {
                "kind": "loginBundle", "label": "MEGA BUNDLE",
                "coins": 10000, "boosters": { "hammer": 3, "colorbomb": 3, "ufo": 2 },
                "unlimitedMinutes": 60, "iconKind": "colorbomb"
            };
            if (day % 7 === 0) {
                var week = day / 7;
                var weeklyBoosters = [
                    { "hammer": 1, "glove": 1 },
                    { "colorbomb": 1, "shuffle": 1 },
                    { "ufo": 1, "bomb": 1 },
                    { "party": 1, "hammer": 1 }
                ][week - 1];
                return {
                    "kind": "loginBundle", "label": "Weekly Chest",
                    "coins": 1000 + week * 500, "boosters": weeklyBoosters, "iconKind": "coins"
                };
            }
            var coins = 500 + day * 100;
            var boosters = day % 3 === 0 ? { "stripedBrush": 1 } : {};
            return {
                "kind": "loginBundle", "label": "Day " + day + " · " + coins + " coins" +
                    (boosters.stripedBrush ? " + Striped Brush" : ""),
                "coins": coins, "boosters": boosters, "iconKind": "coins"
            };
        })
    },
    "economy": {
        "movesLeftCoinBonus": 3,
        "startingCoins": 200,
        "winCoinBase": 40,
        "winCoinPerLevel": 2
    },
    "feedback": {
        "bigClearThreshold": 6,
        "comboBannerDuration": 1,
        "comboWords": [
            "Good!",
            "Great!",
            "Awesome!",
            "Amazing!",
            "Sugar Rush!",
            "Unstoppable!"
        ],
        "floatRise": 48,
        "floatTextLife": 0.9,
        "hintDelay": 5,
        "hintDuration": 2,
        "particleGravity": 340,
        "particleLife": 0.55,
        "particleSpeed": 150,
        "particlesPerPop": 8,
        "shakeDuration": 0.3,
        "shakeMagnitude": 7,
        "hitStopMs": 50,
        "hitStopThreshold": 15
    },
    "levels": {
        "baseMoves": 22,
        "baseTarget": 400,
        "fruitUnlockLevel": 51,
        "gemUnlockLevel": 9001,
        "minMoves": 12,
        "movesShrinkEvery": 40,
        "proceduralMixLevel": 900,
        "mainCampaignLevels": 20000,
        "bonusEventLevels": 200,
        "targetGrowth": 0.06,
        "targetCeiling": 2800,
        "lateCampaignMoves": 22,
        "lateBossMoves": 30,
        "totalLevels": 20200,
        "typesMax": 6,
        "typesStart": 5,
        "veggieUnlockLevel": 101
    },
    "lives": {
        "heartResetHour": 4,
        "lifeShopCost": 300,
        "maxLives": 5,
        "refillMs": 1800000
    },
    "mechanics": {
        "cannonUnlock": 110,
        "conveyorUnlock": 80,
        "teleporterUnlock": 45,
        "rainbowRiverUnlock": 200
    },
    "map": {
        "nodeSpacing": 86,
        "nodesPerView": 9,
        "pathAmplitude": 110
    },
    "objectives": {
        "blockerBase": 4,
        "blockerMax": 12,
        "collectBase": 1,
        "collectMax": 3,
        "collectPerLevel": 0.02,
        "collectStartLevel": 50,
        "crushBase": 12,
        "crushMax": 36,
        "crushPerLevel": 0.35,
        "earlyScoreEndLevel": 9,
        "easyCrushBase": 5,
        "easyCrushMax": 11,
        "easyCrushPerLevel": 0.3,
        "easyCrushStartLevel": 30,
        "mixedStartLevel": 10
    },
    "playerExp": {
        "expBase": 50,
        "expGrowth": 1.15,
        "perLevel": 1,
        "perMove": 2,
        "winBase": 20
    },
    "settings": {
        "audio": {
            "musicVolume": 0.45,
            "soundVolume": 0.8,
            "musicMuted": false,
            "soundMuted": false
        },
        "graphics": {
            "particlesEnabled": true,
            "screenShakeEnabled": true
        },
        "resolution": {
            "quality": "high",
            "qualityScales": {
                "low": 0.5,
                "medium": 0.75,
                "high": 1
            }
        }
    },
    "storageKey": "saga_match_adventure_save_v1",
    "sugarCrush": {
        "bannerDuration": 1.2,
        "bombBombAreaSize": 6,
        "moveDelay": 0.03,
        "rocketBombLaneWidth": 3,
        "speedFactor": 16,
        "startDelay": 0.5
    },
    "themeUnlock": {
        "candy": 1,
        "fruit": 51,
        "vegetable": 101,
        "flower": 151,
        "relic": 251,
        "cafe": 351,
        "wildlife": 451,
        "bubble": 601,
        "arcane": 751,
        "alphabet": 1501,
        "sports": 1601,
        "numbers": 1701,
        "gem": 9001
    },
    "tileThemes": {
        "candy": [
            {
                "asset": "candy_lollipop",
                "name": "Red Swirl Lollipop"
            },
            {
                "asset": "candy_blue_drop",
                "name": "Blue Jelly Drop"
            },
            {
                "asset": "candy_green_jelly",
                "name": "Green Gummy Square"
            },
            {
                "asset": "candy_yellow_star",
                "name": "Yellow Glossy Star"
            },
            {
                "asset": "candy_purple_donut",
                "name": "Purple Frosted Donut"
            },
            {
                "asset": "candy_orange_wrap",
                "name": "Orange Wrapped Candy"
            }
        ],
        "fruit": [
            {
                "asset": "fruit_apple",
                "name": "Apple"
            },
            {
                "asset": "fruit_banana",
                "name": "Banana"
            },
            {
                "asset": "fruit_grapes",
                "name": "Grapes"
            },
            {
                "asset": "fruit_watermelon",
                "name": "Watermelon"
            },
            {
                "asset": "fruit_strawberry",
                "name": "Strawberry"
            },
            {
                "asset": "fruit_orange",
                "name": "Orange"
            }
        ],
        "gem": [
            {
                "asset": "gem_ruby",
                "name": "Ruby"
            },
            {
                "asset": "gem_sapphire",
                "name": "Sapphire"
            },
            {
                "asset": "gem_emerald",
                "name": "Emerald"
            },
            {
                "asset": "gem_amethyst",
                "name": "Amethyst"
            },
            {
                "asset": "gem_diamond",
                "name": "Diamond"
            },
            {
                "asset": "gem_opal",
                "name": "Opal"
            }
        ],
        "vegetable": [
            {
                "asset": "vegetable_carrot",
                "name": "Carrot"
            },
            {
                "asset": "vegetable_broccoli",
                "name": "Broccoli"
            },
            {
                "asset": "vegetable_eggplant",
                "name": "Eggplant"
            },
            {
                "asset": "vegetable_tomato",
                "name": "Tomato"
            },
            {
                "asset": "vegetable_corn",
                "name": "Corn"
            },
            {
                "asset": "vegetable_pepper",
                "name": "Pepper"
            }
        ],
        "flower": [
            { "asset": "flower_rose", "name": "Rose" },
            { "asset": "flower_tulip", "name": "Tulip" },
            { "asset": "flower_daisy", "name": "Daisy" },
            { "asset": "flower_sunflower", "name": "Sunflower" },
            { "asset": "flower_lotus", "name": "Lily" },
            { "asset": "flower_bouquet", "name": "Bouquet" }
        ],
        "relic": [
            { "asset": "relic_teacup", "name": "Teacup" },
            { "asset": "relic_storybook", "name": "Storybook" },
            { "asset": "relic_books", "name": "Old Books" },
            { "asset": "relic_vase", "name": "Heirloom Vase" },
            { "asset": "relic_key", "name": "Guild Key" },
            { "asset": "relic_compass", "name": "Wayfinder Compass" }
        ],
        "cafe": [
            { "asset": "cafe_cupcake", "name": "Cupcake" },
            { "asset": "cafe_donut", "name": "Donut" },
            { "asset": "cafe_icecream", "name": "Ice Cream" },
            { "asset": "cafe_burger", "name": "Burger" },
            { "asset": "cafe_coffee", "name": "Coffee" },
            { "asset": "cafe_cookie", "name": "Cookie" }
        ],
        "wildlife": [
            { "asset": "wildlife_panda", "name": "Panda" },
            { "asset": "wildlife_cat", "name": "Cat" },
            { "asset": "wildlife_dog", "name": "Dog" },
            { "asset": "wildlife_bird", "name": "Songbird" },
            { "asset": "wildlife_fish", "name": "Fish" },
            { "asset": "wildlife_shell", "name": "Seashell" }
        ],
        "bubble": [
            { "asset": "bubble_rainbow", "name": "Rainbow Bubble" },
            { "asset": "bubble_ruby", "name": "Ruby Marble" },
            { "asset": "bubble_sapphire", "name": "Sapphire Marble" },
            { "asset": "bubble_emerald", "name": "Emerald Marble" },
            { "asset": "bubble_amethyst", "name": "Amethyst Marble" },
            { "asset": "bubble_sun", "name": "Sun Marble" }
        ],
        "arcane": [
            { "asset": "arcane_potion", "name": "Potion" },
            { "asset": "arcane_sword", "name": "Guild Sword" },
            { "asset": "arcane_shield", "name": "Star Shield" },
            { "asset": "arcane_skull", "name": "Moon Skull" },
            { "asset": "arcane_crystal", "name": "Mystic Crystal" },
            { "asset": "arcane_scroll", "name": "Spell Scroll" }
        ],
        "alphabet": [
            { "asset": "alphabet_a", "name": "Letter A" },
            { "asset": "alphabet_b", "name": "Letter B" },
            { "asset": "alphabet_c", "name": "Letter C" },
            { "asset": "alphabet_d", "name": "Letter D" }
        ],
        "sports": [
            { "asset": "sports_football", "name": "Football" },
            { "asset": "sports_basketball", "name": "Basketball" },
            { "asset": "sports_cricket", "name": "Cricket Ball" }
        ],
        "numbers": [
            { "asset": "number_0", "name": "Zero" },
            { "asset": "number_1", "name": "One" },
            { "asset": "number_2", "name": "Two" },
            { "asset": "number_3", "name": "Three" },
            { "asset": "number_4", "name": "Four" },
            { "asset": "number_5", "name": "Five" },
            { "asset": "number_6", "name": "Six" },
            { "asset": "number_7", "name": "Seven" },
            { "asset": "number_8", "name": "Eight" },
            { "asset": "number_9", "name": "Nine" }
        ]
    },
    "levelDesign": {
        "pacing": {
            "waveLength": 5,
            "reliefPhases": [1, 2, 5],
            "spikePhases": [4],
            "reliefExtraMoves": 2,
            "chapterMoveBonus": 6,
            "spikeMovePenalty": 2,
            "reliefTargetMultiplier": 0.92,
            "spikeTargetMultiplier": 1.1
        },
        "templates": [
            { "id": "open", "holes": [] },
            { "id": "paired-islands", "holes": [[2,2],[2,6],[6,2],[6,6]], "range": "islands" },
            { "id": "cross-channel", "holes": [[2,4],[4,2],[4,6],[6,4]], "range": "islands" },
            { "id": "bridge-pockets", "holes": [[3,3],[3,5],[5,3],[5,5]], "range": "islands" },
            { "id": "twin-gates", "holes": [[1,3],[1,5],[7,3],[7,5]], "range": "islands" },
            { "id": "heart", "range": "islands", "rows": [".##...##.", "#########", "#########", ".#######.", "..#####..", "...###...", "....#....", ".........", "........."] },
            { "id": "pyramid", "range": "islands", "rows": ["....#....", "...###...", "..#####..", ".#######.", "#########", "#########", "#########", "#########", "#########"] },
            { "id": "ring", "range": "islands", "rows": ["#########", "#########", "##.....##", "##.....##", "##.....##", "##.....##", "##.....##", "#########", "#########"] },
            { "id": "twin-island", "range": "split", "rows": ["#########", "#########", "#########", ".........", ".........", ".........", "#########", "#########", "#########"] },
            { "id": "split-flow", "range": "split", "rows": ["#########", "#########", "#########", "...###...", "...###...", "...###...", "#########", "#########", "#########"] },
            { "id": "asymmetric", "range": "mechanical", "rows": ["#########", "#########", "##...####", "##...####", "#########", "####...##", "####...##", "#########", "#########"] },
            { "id": "zig-zag", "range": "mechanical", "rows": ["#########", "#########", "...######", "...######", "#########", "######...", "######...", "#########", "#########"] },
            { "id": "stair-step", "range": "mechanical", "rows": ["..#######", "..#######", "....#####", "....#####", "......###", "......###", "........#", "........#", "#########"] },
            { "id": "crown", "range": "islands", "rows": ["#.......#", "##.....##", "#########", "#########", "#########", "#########", "#########", "#########", "#########"] },
            { "id": "butterfly", "range": "islands", "rows": ["##.....##", "###...###", "#########", "#########", "###...###", "##.....##", "###...###", "#########", "##.....##"] },
            { "id": "star", "range": "mechanical", "rows": ["....#....", "...###...", "..#####..", "#########", ".#######.", "..#####..", "...###...", "....#....", "........."] },
            { "id": "hourglass", "range": "mechanical", "rows": ["#########", "#########", ".#######.", "..#####..", "...###...", "..#####..", ".#######.", "#########", "#########"] },
            { "id": "wings", "range": "split", "rows": ["##.....##", "###...###", "#########", "#########", ".#######.", "#########", "#########", "###...###", "##.....##"] },
            { "id": "side-pocket-east-2x2", "range": "blueprint", "rows": ["######.##", "######.##", "######...", "#########", "#########", "#########", "#########", "#########", "#########"] },
            { "id": "side-pocket-west-2x2", "range": "blueprint", "rows": ["##.######", "##.######", "...######", "#########", "#########", "#########", "#########", "#########", "#########"] },
            { "id": "side-pocket-east-1x4", "range": "blueprint", "rows": ["########.", "#######..", "#######.#", "#######.#", "#######.#", "#######.#", "#######..", "#########", "#########"] },
            { "id": "side-pocket-west-1x4", "range": "blueprint", "rows": [".########", "..#######", "#.#######", "#.#######", "#.#######", "#.#######", "..#######", "#########", "#########"] },
            { "id": "side-conveyor-zone", "range": "blueprint", "rows": ["#########", "#########", "#########", "#########", "#########", "#########", "#########", "#########", "#########"] },
            { "id": "split-portal-zone", "range": "blueprint", "rows": ["#########", "#########", "#########", ".........", "#########", "#########", "#########", "#########", "#########"] },
            { "id": "center-diamond", "range": "blueprint", "rows": ["#########", "#########", "####.####", "###...###", "###...###", "###...###", "####.####", "#########", "#########"] }
        ],
        "blueprintStart": 120,
        "blueprintInterval": 12,
        "diagonalGravity": { "startLevel": 81, "chance": 0.06 },
        "mechanicBlueprints": [
            { "id": "key-pocket-east-2x2", "kind": "key-lock", "template": "side-pocket-east-2x2", "pocketCells": [[0,7],[0,8],[1,7],[1,8]], "specials": [[0,7,"color-bomb"],[0,8,"rocket-h"]], "blockerSwap": ["icing", "waffle"], "paletteDelta": 0 },
            { "id": "key-pocket-west-2x2", "kind": "key-lock", "template": "side-pocket-west-2x2", "pocketCells": [[0,0],[0,1],[1,0],[1,1]], "specials": [[0,0,"color-bomb"],[0,1,"rocket-h"]], "blockerSwap": ["fondant", "waffle"], "paletteDelta": -1 },
            { "id": "key-pocket-east-1x4", "kind": "key-lock", "template": "side-pocket-east-1x4", "pocketCells": [[2,8],[3,8],[4,8],[5,8]], "specials": [[3,8,"color-bomb"],[4,8,"rocket-v"]], "blockerSwap": ["icing", "toffee"], "paletteDelta": 0 },
            { "id": "key-pocket-west-1x4", "kind": "key-lock", "template": "side-pocket-west-1x4", "pocketCells": [[2,0],[3,0],[4,0],[5,0]], "specials": [[3,0,"color-bomb"],[4,0,"rocket-v"]], "blockerSwap": ["fondant", "miniIcing"], "paletteDelta": 1 },
            { "id": "conveyor-loop-clockwise", "kind": "conveyor-loop", "template": "ring", "direction": 1, "blockerSwap": ["waffle", "icing"], "paletteDelta": 0 },
            { "id": "conveyor-loop-counterclockwise", "kind": "conveyor-loop", "template": "hourglass", "direction": -1, "blockerSwap": ["toffee", "waffle"], "paletteDelta": 1 },
            { "id": "conveyor-delivery-loop", "kind": "conveyor-loop", "template": "ring", "direction": 1, "deliveryPair": ["rocket-h", "color-bomb"], "paletteDelta": -1 },
            { "id": "portal-zigzag-east", "kind": "portal-chain", "template": "zig-zag", "columns": [0,4,8], "blockerSwap": ["chocolate", "icing"], "paletteDelta": 0 },
            { "id": "portal-zigzag-west", "kind": "portal-chain", "template": "asymmetric", "columns": [8,4,0], "blockerSwap": ["licorice", "waffle"], "paletteDelta": 1 },
            { "id": "portal-hidden-supply", "kind": "portal-chain", "template": "stair-step", "columns": [1,5,8], "supplyLane": true, "blockerSwap": ["ice", "fondant"], "paletteDelta": -1 },
            { "id": "conveyor-portal-bridge", "kind": "conveyor-portal", "template": "clockwork-arches", "direction": -1, "columns": [0,4,8], "paletteDelta": 0 },
            { "id": "mirrored-hazard-mix", "kind": "mutated", "template": "asymmetric", "mirror": true, "blockerSwap": ["jelly", "bubblegum"], "paletteDelta": 1 },
            { "id": "conveyor-zone-left", "kind": "conveyor-zone", "template": "side-conveyor-zone", "zone": "left", "wall": true, "direction": 1 },
            { "id": "split-row-portals", "kind": "portal-row-split", "template": "split-portal-zone", "exitRow": 2, "entryRow": 4 },
            { "id": "center-diamond-left-slide", "kind": "diagonal-cascade", "template": "center-diamond", "diagonalGravity": true, "diagonalGravityBias": "left" },
            { "id": "mirrored-conveyor-zone", "kind": "conveyor-zone", "template": "side-conveyor-zone", "zone": "left", "mirror": true, "wall": true, "direction": -1 }
        ],
        "overrides": {
            "50": { "template": "paired-islands" },
            "80": {
                "moves": 15,
                "objectives": [
                    { "type": "crush", "typeIndex": 2, "remaining": 36 },
                    { "type": "collect", "remaining": 1 },
                    { "type": "blocker", "kind": "chocolate", "remaining": 8 }
                ]
            },
            "81": {
                "moves": 20,
                "objectives": [
                    { "type": "crush", "typeIndex": 2, "remaining": 36 },
                    { "type": "collect", "remaining": 1 },
                    { "type": "blocker", "kind": "chocolate", "remaining": 6 }
                ]
            },
            "51": { "template": "cross-channel" },
            "82": {
                "template": "open",
                "moves": 12,
                "collectibleColumns": [4],
                "disableRandomBlockers": true,
                "objectives": [
                    { "type": "crush", "typeIndex": 3, "remaining": 36 },
                    { "type": "blocker", "kind": "chocolate", "remaining": 7 },
                    { "type": "collect", "remaining": 1 }
                ]
            },
            "83": {
                "moves": 31,
                "objectives": [
                    { "type": "crush", "typeIndex": 4, "remaining": 36 },
                    { "type": "collect", "remaining": 1 },
                    { "type": "blocker", "kind": "chocolate", "remaining": 6 }
                ]
            },
            "84": {
                "moves": 25,
                "objectives": [
                    { "type": "crush", "typeIndex": 2, "remaining": 36 },
                    { "type": "collect", "remaining": 1 },
                    { "type": "blocker", "kind": "chocolate", "remaining": 6 }
                ]
            },
            "85": {
                "moves": 16,
                "objectives": [
                    { "type": "crush", "typeIndex": 3, "remaining": 36 },
                    { "type": "collect", "remaining": 1 },
                    { "type": "blocker", "kind": "chocolate", "remaining": 7 }
                ]
            },
            "86": { "moves": 19 },
            "87": { "moves": 18 },
            "88": { "moves": 22 },
            "89": {
                "moves": 31,
                "objectives": [
                    { "type": "crush", "typeIndex": 4, "remaining": 36 },
                    { "type": "collect", "remaining": 1 },
                    { "type": "blocker", "kind": "chocolate", "remaining": 6 }
                ]
            },
            "90": {
                "moves": 12,
                "objectives": [
                    { "type": "crush", "typeIndex": 0, "remaining": 36 },
                    { "type": "collect", "remaining": 1 },
                    { "type": "blocker", "kind": "chocolate", "remaining": 7 }
                ]
            },
            "91": {
                "moves": 16,
                "objectives": [
                    { "type": "crush", "typeIndex": 2, "remaining": 36 },
                    { "type": "collect", "remaining": 1 },
                    { "type": "blocker", "kind": "chocolate", "remaining": 8 }
                ]
            },
            "92": {
                "moves": 16,
                "objectives": [
                    { "type": "crush", "typeIndex": 0, "remaining": 36 },
                    { "type": "collect", "remaining": 1 },
                    { "type": "blocker", "kind": "chocolate", "remaining": 7 }
                ]
            },
            "95": {
                "moves": 12,
                "objectives": [
                    { "type": "crush", "typeIndex": 0, "remaining": 46 },
                    { "type": "collect", "remaining": 1 },
                    { "type": "blocker", "kind": "chocolate", "remaining": 11 }
                ]
            },
            "98": {
                "moves": 24,
                "objectives": [
                    { "type": "crush", "typeIndex": 1, "remaining": 36 },
                    { "type": "collect", "remaining": 1 },
                    { "type": "blocker", "kind": "chocolate", "remaining": 7 }
                ]
            },
            "93": {
                "template": "open",
                "moves": 17,
                "collectibleColumns": [4],
                "disableRandomBlockers": true,
                "objectives": [
                    { "type": "crush", "typeIndex": 3, "remaining": 36 },
                    { "type": "blocker", "kind": "chocolate", "remaining": 6 },
                    { "type": "collect", "remaining": 1 }
                ]
            },
            "94": {
                "template": "open",
                "moves": 22,
                "collectibleColumns": [4],
                "disableRandomBlockers": true,
                "objectives": [
                    { "type": "crush", "typeIndex": 3, "remaining": 36 },
                    { "type": "blocker", "kind": "chocolate", "remaining": 7 },
                    { "type": "collect", "remaining": 1 }
                ]
            },
            "96": { "moves": 14 },
            "97": {
                "template": "open",
                "moves": 13,
                "collectibleColumns": [4],
                "disableRandomBlockers": true,
                "objectives": [
                    { "type": "crush", "typeIndex": 0, "remaining": 36 },
                    { "type": "blocker", "kind": "chocolate", "remaining": 8 },
                    { "type": "collect", "remaining": 1 }
                ]
            },
            "99": {
                "template": "open",
                "moves": 22,
                "collectibleColumns": [4],
                "disableRandomBlockers": true,
                "objectives": [
                    { "type": "crush", "typeIndex": 4, "remaining": 36 },
                    { "type": "blocker", "kind": "chocolate", "remaining": 7 },
                    { "type": "collect", "remaining": 1 }
                ]
            },
            "100": {
                "template": "open",
                "moves": 12,
                "target": 1100,
                "objectives": [
                    { "type": "crush", "typeIndex": 1, "remaining": 32 },
                    { "type": "collect", "remaining": 2 },
                    { "type": "blocker", "kind": "jelly", "remaining": 12 }
                ]
            },
            "105": {
                "template": "open",
                "indestructiblePyramid": true,
                "disableRandomBlockers": true,
                "objectives": [
                    { "type": "crush", "typeIndex": 2, "remaining": 32 },
                    { "type": "collect", "remaining": 2 },
                    { "type": "blocker", "kind": "licorice", "remaining": 6 }
                ]
            },
            "512": {
                "objectives": [
                    { "type": "crush", "typeIndex": 2, "remaining": 36 },
                    { "type": "rainbow", "remaining": 2 },
                    { "type": "blocker", "kind": "licorice", "remaining": 10 }
                ]
            }
        },
        "validatedMoveBudgets": {
            "104": 32,
            "105": 16,
            "106": 18,
            "504": 40
        },
        "empiricalMoveBonuses": {
            "53": 4,
            "54": 16,
            "57": 11,
            "59": 10,
            "64": 12,
            "68": 4,
            "69": 12,
            "74": 16,
            "79": 9,
            "89": 9,
            "103": 8,
            "109": 14,
            "113": 12,
            "114": 14,
            "119": 3,
            "123": 10,
            "124": 14,
            "130": 12,
            "131": 18,
            "136": 16,
            "143": 11,
            "148": 6,
            "149": 21,
            "154": 12,
            "158": 4,
            "159": 14,
            "169": 8,
            "174": 14,
            "184": 12,
            "194": 4,
            "199": 5
        },
        "endlessStartCampaignLevel": 10001,
        "chapterLength": 50,
        "endlessBiomes": [
            { "name": "Sunken Clockwork", "theme": "bubble", "mechanic": "conveyors" },
            { "name": "Crystal Caverns", "theme": "gem", "mechanic": "portals" },
            { "name": "Astral Canopy", "theme": "flower", "mechanic": "mixed" },
            { "name": "Moonlit Orchard", "theme": "fruit", "mechanic": "conveyors" },
            { "name": "Emberglass Foundry", "theme": "arcane", "mechanic": "portals" },
            { "name": "Whispering Reef", "theme": "wildlife", "mechanic": "mixed" },
            { "name": "Starlit Menagerie", "theme": "wildlife", "mechanic": "conveyors" },
            { "name": "Prism Dunes", "theme": "gem", "mechanic": "portals" },
            { "name": "Cloudbound Library", "theme": "relic", "mechanic": "mixed" },
            { "name": "Starfall Garden", "theme": "vegetable", "mechanic": "conveyors" }
        ],
        "extendedTemplates": [
            { "id": "clockwork-arches", "holes": [[1,4],[4,1],[4,7],[7,4]] },
            { "id": "crystal-wells", "holes": [[2,3],[2,5],[6,3],[6,5]] },
            { "id": "canopy-branches", "holes": [[1,2],[1,6],[4,2],[7,2],[7,6]] },
            { "id": "tidal-crossing", "holes": [[1,4],[2,4],[6,4],[7,4]] },
            { "id": "starfall-rings", "holes": [[1,1],[1,7],[7,1],[7,7],[2,4],[6,4]] }
        ],
        "spawnNudge": { "failureThreshold": 5, "chancePerFailure": 0.03, "maxChance": 0.15 },
        "simulation": { "defaultTrials": 50, "zeroWinRateIsInvalid": true }
    },
    "timerLevels": {
        "chance": 0.3,
        "durations": [
            180,
            150,
            150,
            180,
            240,
            300
        ],
        "startLevel": 11
    },
    "wheel": {
        "segments": [
            {
                "amount": 50,
                "kind": "coins",
                "label": "50 Coins"
            },
            {
                "amount": 1,
                "kind": "rocket",
                "label": "Rocket"
            },
            {
                "amount": 150,
                "kind": "coins",
                "label": "150 Coins"
            },
            {
                "amount": 1,
                "kind": "bomb",
                "label": "Bomb"
            },
            {
                "amount": 1,
                "kind": "hammer",
                "label": "Lollipop Hammer"
            },
            {
                "amount": 1,
                "kind": "colorbomb",
                "label": "Color Bomb"
            },
            {
                "amount": 1,
                "kind": "preFish",
                "label": "Jelly Fish"
            },
            {
                "amount": 3,
                "kind": "jackpot",
                "label": "JACKPOT · 3 of every booster!"
            }
        ]
    }
};
window.SAGA_FIREBASE_CONFIG = config.auth.firebase;
