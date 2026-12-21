const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const configSource = fs.readFileSync(path.join(root, "config.js"), "utf8");
const gameSource = fs.readFileSync(path.join(root, "main.js"), "utf8");
const assetsSource = fs.readFileSync(path.join(root, "assets.js"), "utf8");

function createGame() {
  const storage = new Map();
  const context = vm.createContext({
    console,
    Date,
    Error,
    JSON,
    Map,
    Math,
    Number,
    Object,
    Promise,
    RegExp,
    Set,
    String,
    Array,
    localStorage: {
      getItem(key) { return storage.has(key) ? storage.get(key) : null; },
      setItem(key, value) { storage.set(key, String(value)); }
    },
    window: { addEventListener() {}, navigator: {} },
    document: {
      hidden: false,
      getElementById() { return null; },
      addEventListener() {}
    },
    requestAnimationFrame() { return 1; },
    cancelAnimationFrame() {},
    setTimeout,
    clearTimeout
  });
  vm.runInContext(configSource, context, { filename: "config.js" });
  vm.runInContext(gameSource, context, { filename: "main.js" });
  return context;
}

function setBlankBoard(context) {
  vm.runInContext(`
    board = Array.from({ length: boardSize }, (_, row) =>
      Array.from({ length: boardSize }, (_, col) => makeTile(-1, row, col, false))
    );
    boardFences = {};
  `, context);
}

function setCandy(context, row, col, type = 0) {
  vm.runInContext(`board[${row}][${col}] = makeTile(${type}, ${row}, ${col}, false);`, context);
}

test("finds horizontal and vertical matches, but splits runs at fences", () => {
  const game = createGame();
  setBlankBoard(game);
  [2, 3, 4].forEach((col) => setCandy(game, 2, col));
  let matched = vm.runInContext("findMatches()", game);
  assert.equal(Object.keys(matched).length, 3);

  setBlankBoard(game);
  [2, 3, 4].forEach((row) => setCandy(game, row, 3));
  matched = vm.runInContext("findMatches()", game);
  assert.equal(Object.keys(matched).length, 3);

  setBlankBoard(game);
  [2, 3, 4].forEach((col) => setCandy(game, 2, col));
  vm.runInContext(`boardFences[fenceKey({ row: 2, col: 3 }, { row: 2, col: 4 })] = true;`, game);
  matched = vm.runInContext("findMatches()", game);
  assert.equal(Object.keys(matched).length, 0);
});

test("recognizes square and T matches and creates the intended specials", () => {
  const game = createGame();
  setBlankBoard(game);
  [[4, 4], [4, 5], [5, 4], [5, 5]].forEach(([row, col]) => setCandy(game, row, col));
  let info = vm.runInContext("computeMatchInfo()", game);
  assert.equal(Object.keys(info.matched).length, 4);
  assert.deepEqual(JSON.parse(JSON.stringify(Object.values(info.creations))), [{ kind: "jelly-fish" }]);

  setBlankBoard(game);
  [[5, 4], [5, 5], [5, 6], [4, 5], [6, 5]].forEach(([row, col]) => setCandy(game, row, col));
  info = vm.runInContext("computeMatchInfo()", game);
  assert.equal(Object.keys(info.matched).length, 5);
  assert.deepEqual(JSON.parse(JSON.stringify(Object.values(info.creations))), [{ kind: "wrapped" }]);
});

test("a swap only counts when it creates a new match touching one of its candies", () => {
  const game = createGame();
  setBlankBoard(game);
  [0, 1, 2].forEach((col) => setCandy(game, 0, col, 1));
  setCandy(game, 5, 3, 2);
  setCandy(game, 5, 4, 2);
  setCandy(game, 5, 5, 1);
  setCandy(game, 5, 6, 2);

  let touchesSwap = vm.runInContext(`
    var baselineMatches = findMatches();
    matchTouchesTiles(findMatches(), board[5][5], board[5][6], baselineMatches);
  `, game);
  assert.equal(touchesSwap, false, "an unrelated existing run must not validate this swap");

  // Swapping (5, 5) with (5, 6) completes the three candies at columns 3–5.
  vm.runInContext(`
    var swapType = board[5][5].type;
    board[5][5].type = board[5][6].type;
    board[5][6].type = swapType;
  `, game);
  touchesSwap = vm.runInContext(`
    matchTouchesTiles(findMatches(), board[5][5], board[5][6], baselineMatches);
  `, game);
  assert.equal(touchesSwap, true);
});

test("hints and dead-board checks ignore matches already present elsewhere", () => {
  const game = createGame();
  setBlankBoard(game);
  [0, 1, 2].forEach((col) => setCandy(game, 0, col, 1));
  assert.equal(vm.runInContext("hasPossibleMove()", game), false);
  assert.equal(vm.runInContext("findHintMove()", game), null);
});

test("an invalid swap does not spend a move because of an unrelated match", () => {
  const game = createGame();
  setBlankBoard(game);
  [0, 1, 2].forEach((col) => setCandy(game, 0, col, 1));
  setCandy(game, 5, 5, 2);
  setCandy(game, 5, 6, 3);
  vm.runInContext(`
    resetIdleHint = function () {};
    playPlayerMoveSfx = function () {};
    updateHudStats = function () {};
    sfx = function () {};
    movesLeft = 12;
    attemptSwap(board[5][5], board[5][6]);
    board.forEach(function (row) { row.forEach(function (tile) { tile.x = tile.tx; tile.y = tile.ty; }); });
    phaseTimer = CFG.board.swapDuration;
    update(0);
  `, game);
  assert.equal(vm.runInContext("movesLeft", game), 12);
  assert.equal(vm.runInContext("gameState", game), "swapback");
  assert.equal(vm.runInContext("boardMechanics.pendingTurn", game), false);
});

test("a valid player swap schedules one conveyor turn", () => {
  const game = createGame();
  setBlankBoard(game);
  setCandy(game, 5, 3, 2);
  setCandy(game, 5, 4, 2);
  setCandy(game, 5, 5, 1);
  setCandy(game, 5, 6, 2);
  vm.runInContext(`
    resetIdleHint = playPlayerMoveSfx = updateHudStats = sfx = function () {};
    startResolve = function () { gameState = "clear"; };
    movesLeft = 12;
    attemptSwap(board[5][5], board[5][6]);
    board.forEach(function (row) { row.forEach(function (tile) { tile.x = tile.tx; tile.y = tile.ty; }); });
    phaseTimer = CFG.board.swapDuration;
    update(0);
  `, game);
  assert.equal(vm.runInContext("boardMechanics.pendingTurn", game), true);
  assert.equal(vm.runInContext("movesLeft", game), 11);
});

test("conveyors carry blast-created empty cells without crashing", () => {
  const game = createGame();
  vm.runInContext(`boardSize = 6;`, game);
  setBlankBoard(game);
  [0, 1, 2, 3, 4, 5].forEach((type, col) => setCandy(game, 2, col, type));
  vm.runInContext(`
    board[2][3] = null;
    boardMechanics = { conveyors: [{ row: 2, direction: 1 }], teleporters: [] };
    applyConveyorBelts();
  `, game);
  const types = JSON.parse(vm.runInContext(`JSON.stringify(board[2].map(function (tile) { return tile ? tile.type : null; }))`, game));
  assert.deepEqual(types, [5, 0, 1, 2, null, 4]);
  const positionsValid = vm.runInContext(`board[2].every(function (tile, col) {
    return !tile || tile.row === 2 && tile.col === col && tile.tx === col * tileSize;
  })`, game);
  assert.equal(positionsValid, true);
});

test("a custom clear schedules conveyor movement without consuming another move", () => {
  const game = createGame();
  vm.runInContext(`boardSize = 6; levelConfig = { typeCount: 6 };`, game);
  setBlankBoard(game);
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 6; col++) {
      if (row !== 2) vm.runInContext(`board[${row}][${col}].blocker = { kind: "chain", hits: 1, maxHits: 1 };`, game);
    }
  }
  for (let col = 0; col < 6; col++) setCandy(game, 2, col, col);
  vm.runInContext(`
    boardMechanics = { conveyors: [{ row: 2, direction: 1 }], teleporters: [], pendingTurn: false };
    movesLeft = 12;
    resolveBlockers = function () { return { protectedKeys: {}, damaged: [] }; };
    expandCakeBombBoard = function () {};
    expandSpecials = function () {};
    mergeBlockerResults = function () {};
    spawnClearFx = function () {};
    addShake = function () {};
    updateObjectiveProgress = function () {};
    playSynthChime = function () {};
    updateHudStats = function () {};
    spreadChocolate = function () {};
    spawnFromMixers = function () {};
    spawnFromChocolateFountains = function () {};
    applyTeleporterPairs = function () {};
    clearCustom({ "2_3": true });
    finishClearAndDrop();
    endResolution();
  `, game);
  const row = JSON.parse(vm.runInContext(`JSON.stringify(board[2].map(function (tile) { return tile ? tile.type : null; }))`, game));
  assert.deepEqual(row, [5, 0, 1, 2, null, 4]);
  assert.equal(vm.runInContext("boardMechanics.pendingTurn", game), false);
  assert.equal(vm.runInContext("movesLeft", game), 12, "a booster-triggered belt shift does not consume a move");
});

test("all blockers, character portraits, and UI markers have dedicated art assets", () => {
  const manifest = vm.createContext({ window: {} });
  vm.runInContext(configSource, manifest);
  vm.runInContext(assetsSource, manifest);
  const ids = [
    "blocker_jelly", "blocker_ice", "blocker_chain", "blocker_chocolate", "blocker_licorice",
    "blocker_bubblegum", "blocker_darkChocolate", "blocker_icing", "blocker_miniIcing",
    "blocker_fondant", "blocker_waffle", "blocker_toffee", "blocker_marmalade", "blocker_sugarCoat",
    "blocker_crystalCandy", "blocker_rainbowChain", "blocker_cakeBomb", "blocker_magicMixer",
    "blocker_licoriceShell", "blocker_bobber", "blocker_bonbonBlitz", "blocker_candyCobra",
    "blocker_jellyJar", "blocker_chocolateFountain", "blocker_candyBomb", "special_wrapped",
    "character_poppy", "character_mira", "character_pip", "avatar_guest", "ui_sound_on",
    "ui_sound_off", "ui_map_pin", "ui_crown", "ui_timer", "ui_star", "ui_heart_broken"
  ];
  ids.forEach((assetId) => {
    const asset = JSON.parse(vm.runInContext("JSON.stringify(assets[" + JSON.stringify(assetId) + "])" , manifest));
    assert.ok(asset, assetId + " must be in the asset manifest");
    assert.ok(asset.url.startsWith("images/"), assetId + " should use local art, not an emoji or remote fallback");
    assert.ok(fs.existsSync(path.join(root, asset.url)), assetId + " local art file must exist");
  });
});

test("every themed tile asset is registered with a resolvable image URL", () => {
  const manifest = vm.createContext({ window: {} });
  vm.runInContext(configSource, manifest);
  vm.runInContext(assetsSource, manifest);
  const themeAssets = JSON.parse(vm.runInContext(
    "JSON.stringify(Object.values(config.tileThemes).flat().map(function (tile) { return tile.asset; }))",
    manifest
  ));
  themeAssets.forEach((assetId) => {
    const asset = JSON.parse(vm.runInContext("JSON.stringify(assets[" + JSON.stringify(assetId) + "])" , manifest));
    assert.ok(asset, assetId + " must be in the runtime manifest");
    if (asset.url.startsWith("images/")) {
      assert.ok(fs.existsSync(path.join(root, asset.url)), assetId + " image file must exist");
    } else {
      assert.match(asset.url, /^https:\/\//, assetId + " must use a valid external image URL");
    }
  });
});

test("a failed animation frame can be restarted by Retry or level navigation", () => {
  const game = createGame();
  vm.runInContext(`
    document.getElementById = function (id) {
      return { classList: { contains: function () { return id === "gameScreen"; } } };
    };
    requestAnimationFrame = function () { return 42; };
    targetFrameInterval = function () { return 1 / 60; };
    updateFx = updateTileAnimations = updateHint = updateTimer = updateSugarCrush = function () {};
    update = function () { throw new Error("simulated frame failure"); };
    rafId = 99;
    lastTs = 1;
    frameAccumulator = 0;
    try { loop(20); } catch (error) {}
    rafIdAfterFailedFrame = rafId;
    ensureGameLoop();
  `, game);
  assert.equal(vm.runInContext("rafIdAfterFailedFrame", game), 0);
  assert.equal(vm.runInContext("rafId", game), 42);
});

test("developer auto-move wins immediately when objectives complete", () => {
  const game = createGame();
  vm.runInContext(`
    developerAccount = true;
    developerOptions.autoMoveToWin = true;
    levelConfig = { objectives: [] };
    movesLeft = 20;
    chocolateSpreadMoves = 20;
    resetIdleHint = function () {};
    updateBoosterArmed = function () {};
    playSugarCrushStartSfx = function () {};
    levelWinCalls = 0;
    levelWin = function () { levelWinCalls++; gameState = "over"; };
    endResolution();
  `, game);
  assert.equal(vm.runInContext("levelWinCalls", game), 1);
  assert.equal(vm.runInContext("gameState", game), "over");
  assert.equal(vm.runInContext("autoFinish", game), false);
  assert.equal(vm.runInContext("sugarCrushActive", game), false);
});

test("developer level search rejects guests and invalid levels, and opens valid levels directly", () => {
  const game = createGame();
  vm.runInContext(`
    developerSearchInput = { value: "285" };
    $ = function (id) { return id === "devLevelSearch" ? developerSearchInput : null; };
    showToast = function () {};
    startedLevel = null;
    startLevel = function (level, skipStory) { startedLevel = [level, skipStory]; };
    developerAccount = false;
    guestSearchResult = developerSearchLevel();
    developerAccount = true;
    developerSearchInput.value = "50000";
    outOfRangeSearchResult = developerSearchLevel();
    developerSearchInput.value = "285";
    validSearchResult = developerSearchLevel();
  `, game);
  assert.equal(vm.runInContext("guestSearchResult", game), false);
  assert.equal(vm.runInContext("outOfRangeSearchResult", game), false);
  assert.equal(vm.runInContext("validSearchResult", game), true);
  assert.deepEqual(JSON.parse(vm.runInContext("JSON.stringify(startedLevel)", game)), [285, true]);
});

test("developer tools stay gated to the verified developer account", () => {
  const game = createGame();
  const enabledForGuest = vm.runInContext(`
    developerOptions.unlimitedMoney = true;
    developerAccount = false;
    developerOptionEnabled("unlimitedMoney");
  `, game);
  assert.equal(enabledForGuest, false);
  const enabledForDeveloper = vm.runInContext(`
    developerAccount = true;
    developerOptionEnabled("unlimitedMoney");
  `, game);
  assert.equal(enabledForDeveloper, true);
});

test("hammer fires a struck special through the normal clear pipeline", () => {
  const game = createGame();
  setBlankBoard(game);
  for (let row = 0; row < 9; row++) for (let col = 0; col < 9; col++) setCandy(game, row, col, (row + col) % 5);
  vm.runInContext(`
    sfx = function () {};
    updateHudStats = function () {};
    board[4][4].special = { kind: "color-bomb" };
    board[4][4].type = 2;
    gameState = "idle";
    var hammerSucceeded = applyHammer(4, 4);
  `, game);
  assert.equal(vm.runInContext("hammerSucceeded", game), true);
  assert.equal(vm.runInContext("board[4][4].dying", game), true);
  assert.equal(vm.runInContext("board[4][4].special", game), null);
  assert.equal(vm.runInContext("gameState", game), "clear");
});

test("striped brush installs a stripe without immediately detonating it", () => {
  const game = createGame();
  setBlankBoard(game);
  setCandy(game, 3, 3, 1);
  vm.runInContext(`
    stripedBrushDirection = "h";
    gameState = "idle";
    var brushSucceeded = applyStripedBrush(board[3][3]);
  `, game);
  assert.equal(vm.runInContext("brushSucceeded", game), true);
  assert.equal(vm.runInContext("board[3][3].special.kind", game), "rocket-h");
  assert.equal(vm.runInContext("board[3][3].dying", game), false);
  assert.equal(vm.runInContext("gameState", game), "idle");
});

test("fish target objective candies before blockers, specials, and fallback candies", () => {
  const game = createGame();
  setBlankBoard(game);
  setCandy(game, 1, 1, 0);
  setCandy(game, 2, 2, 2);
  vm.runInContext(`
    board[3][3].blocker = { kind: "ice", hits: 1 };
    levelConfig = { objectives: [{ type: "crush", typeIndex: 2, remaining: 3 }] };
    var fishTarget = chooseJellyTarget({ row: 0, col: 0 }, {});
  `, game);
  assert.deepEqual(JSON.parse(JSON.stringify(vm.runInContext("({ row: fishTarget.row, col: fishTarget.col })", game))), { row: 2, col: 2 });
});

test("chapter jump is hidden and disabled for non-developer accounts", () => {
  const game = createGame();
  const result = vm.runInContext(`
    developerAccount = false;
    var jumpControl = { hidden: false };
    var chapterSelect = { innerHTML: "populated spoilers", value: "3" };
    document.getElementById = function (id) {
      return id === "mapChapterJump" ? jumpControl : id === "mapChapterSelect" ? chapterSelect : null;
    };
    updateDeveloperMapControls();
    populateChapterSelector();
    jumpMapToChapter("3");
    var guest = { hidden: jumpControl.hidden, options: chapterSelect.innerHTML };
    developerAccount = true;
    updateDeveloperMapControls();
    ({ guest: guest, developerVisible: !jumpControl.hidden });
  `, game);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    guest: { hidden: true, options: "" }, developerVisible: true
  });
});

test("current-level button updates only its label, not the pin icon", () => {
  const game = createGame();
  const result = vm.runInContext(`
    save = { level: 11 };
    var pinIcon = { textContent: "📍" };
    var currentLabel = { textContent: "Current · LV 1" };
    var button = { querySelector: function (selector) {
      return selector === ".map-current-label" ? currentLabel : null;
    } };
    document.getElementById = function (id) { return id === "btnMapCurrent" ? button : null; };
    updateMapCurrentButtonLabel();
    ({ label: currentLabel.textContent, pin: pinIcon.textContent });
  `, game);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    label: "Current · LV 11", pin: "📍"
  });
});

test("booster UI prefers registry images and preserves emoji fallbacks when unavailable", () => {
  const game = createGame();
  vm.runInContext(assetsSource, game, { filename: "assets.js" });
  const output = vm.runInContext(`
    document.createElement = function (tagName) {
      return { tagName: tagName, setAttribute: function (key, value) { this[key] = value; } };
    };
    var singleIcon = { children: [], appendChild: function (child) { this.children.push(child); } };
    var pairIcon = { children: [], appendChild: function (child) { this.children.push(child); } };
    var missingIcon = { children: [], appendChild: function (child) { this.children.push(child); } };
    images.booster_hammer = { src: ["images", "booster_hammer" + ".png"].join("/") };
    images.booster_rocket = { src: ["images", "booster_rocket" + ".png"].join("/") };
    images.special_wrapped = { src: ["images", "special_wrapped" + ".svg"].join("/") };
    appendRewardIcon(singleIcon, "hammer");
    appendRewardIcon(pairIcon, "prePair");
    appendRewardIcon(missingIcon, "unknown");
    ({
      single: singleIcon.children.map(function (child) { return child.src || child.textContent; }),
      pair: pairIcon.children.map(function (child) { return child.src || child.textContent; }),
      fallback: missingIcon.children.map(function (child) { return child.textContent; })
    });
  `, game);
  assert.deepEqual(JSON.parse(JSON.stringify(output)), {
    single: [["images", "booster_hammer" + ".png"].join("/")],
    pair: [["images", "booster_rocket" + ".png"].join("/"), ["images", "special_wrapped" + ".svg"].join("/")],
    fallback: ["✨"]
  });
});

test("secondary themes use local open-source SVG art with emoji fallbacks", () => {
  const game = createGame();
  vm.runInContext(assetsSource, game, { filename: "assets.js" });
  const themes = vm.runInContext(`
    ["flower_daisy", "relic_teacup", "cafe_cookie", "wildlife_panda", "bubble_ruby", "arcane_sword"].map(function (id) {
      return { id: id, type: assets[id].type, url: assets[id].url, emoji: emojiForAsset(id) };
    });
  `, game);
  const mapped = JSON.parse(JSON.stringify(themes));
  assert.ok(mapped.every(function (entry) {
    return entry.type === "image" && entry.url.indexOf("images/openmoji/") === 0 && entry.emoji;
  }));
  for (const entry of mapped) {
    assert.ok(fs.existsSync(path.join(root, entry.url)), entry.id + " SVG is missing");
  }
});

test("core tiles, boosters, and map UI use the same bundled OpenMoji SVG style", () => {
  const game = createGame();
  vm.runInContext(assetsSource, game, { filename: "assets.js" });
  const groups = vm.runInContext(`({
    candy: ["candy_blue_drop", "candy_green_jelly", "candy_lollipop", "candy_orange_wrap", "candy_purple_donut", "candy_tile", "candy_yellow_star"],
    fruit: ["fruit_apple", "fruit_banana", "fruit_grapes", "fruit_orange", "fruit_strawberry", "fruit_tile", "fruit_watermelon"],
    gems: ["gem_amethyst", "gem_diamond", "gem_emerald", "gem_gold_coin", "gem_ruby", "gem_sapphire", "gem_tile", "gem_opal"],
    vegetables: ["vegetable_broccoli", "vegetable_carrot", "vegetable_corn", "vegetable_eggplant", "vegetable_pepper", "vegetable_tomato", "veggie_tile"],
    boosters: ["booster_bomb", "booster_color_bomb", "booster_hammer", "booster_rocket", "booster_shuffle", "booster_glove", "booster_striped_brush", "booster_sweet_teeth", "booster_extra_moves", "booster_bomb_cooler", "booster_ufo", "booster_party", "booster_jelly_fish"],
    uiMap: ["coin_icon", "collectible_gift", "daily_calendar", "heart_icon", "objective_score", "player_marker", "saga_map_bg", "settings_gear", "character_poppy", "character_mira", "character_pip", "avatar_guest"]
  })`, game);
  const mapped = JSON.parse(JSON.stringify(groups));
  assert.equal(mapped.candy.length, 7);
  assert.equal(mapped.fruit.length, 7);
  assert.equal(mapped.gems.length, 8);
  assert.equal(mapped.vegetables.length, 7);
  assert.equal(mapped.boosters.length, 13);
  for (const id of Object.values(mapped).flat()) {
    const entry = vm.runInContext(`assets[${JSON.stringify(id)}]`, game);
    assert.equal(entry.type, "image", id + " must be image art");
    assert.ok(entry.url.startsWith("images/openmoji/"), id + " should use OpenMoji art");
    assert.ok(fs.existsSync(path.join(root, entry.url)), id + " SVG is missing");
  }
  const originalLevelNode = vm.runInContext('assets.level_node', game);
  assert.equal(originalLevelNode.url, "https://aicdn.the9bit.com/assets/images/f0df6a70-9e1e-4a7b-805e-4564da7c9b77_1797708405.webp");
  assert.equal(originalLevelNode.width, 256);
  assert.equal(originalLevelNode.height, 256);
  const originalLuckyWheel = vm.runInContext('assets.lucky_wheel', game);
  assert.equal(originalLuckyWheel.url, "https://aicdn.the9bit.com/assets/images/cd2c7bea-a601-4c2d-9c2b-8f0527626a99_1797708407.webp");
  assert.equal(originalLuckyWheel.width, 512);
  assert.equal(originalLuckyWheel.height, 512);
});

test("requested blocker, collectible, and UI art IDs resolve to local registered images", () => {
  const game = createGame();
  vm.runInContext(assetsSource, game, { filename: "assets.js" });
  const inventory = vm.runInContext(`({
    blockers: ["chain", "ice", "jelly", "sugarCoat", "crystalCandy", "rainbowChain", "chocolate", "darkChocolate", "licorice", "licoriceShell", "bubblegum", "icing", "miniIcing", "fondant", "waffle", "toffee", "marmalade", "cakeBomb", "magicMixer", "bobber", "bonbonBlitz", "candyCobra", "jellyJar", "chocolateFountain", "candyBomb"].map(function (id) { return "blocker_" + id; }),
    collectibles: ["flower_rose", "flower_tulip", "flower_daisy", "flower_sunflower", "flower_lotus", "flower_bouquet", "relic_teacup", "relic_storybook", "relic_books", "relic_vase", "relic_key", "relic_compass", "cafe_cupcake", "cafe_donut", "cafe_icecream", "cafe_burger", "cafe_coffee", "cafe_cookie", "wildlife_panda", "wildlife_cat", "wildlife_dog", "wildlife_bird", "wildlife_fish", "wildlife_shell", "bubble_rainbow", "bubble_ruby", "bubble_sapphire", "bubble_emerald", "bubble_amethyst", "bubble_sun", "arcane_potion", "arcane_sword", "arcane_shield", "arcane_skull", "arcane_crystal", "arcane_scroll", "gem_opal", "special_wrapped", "collectible_basket"],
    ui: ["ui_sound_on", "ui_sound_off", "ui_map_pin", "ui_crown", "ui_timer", "ui_star", "ui_heart_broken", "ui_gear", "avatar_guest", "character_poppy", "character_mira", "character_pip"]
  })`, game);
  const ids = [...inventory.blockers, ...inventory.collectibles, ...inventory.ui];
  assert.equal(inventory.blockers.length, 25);
  assert.equal(inventory.collectibles.length, 39);
  assert.equal(inventory.ui.length, 12);
  for (const id of ids) {
    const entry = vm.runInContext(`assets[${JSON.stringify(id)}]`, game);
    assert.equal(entry.type, "image", id + " must be registered as image art");
    assert.ok(entry.url.startsWith("images/"), id + " must use a bundled local image");
    assert.ok(fs.existsSync(path.join(root, entry.url)), id + " image is missing: " + entry.url);
  }
  for (const id of [...inventory.blockers, ...inventory.collectibles.filter(id => id !== "collectible_basket"), ...inventory.ui]) {
    const entry = vm.runInContext(`assets[${JSON.stringify(id)}]`, game);
    assert.ok(entry.url.startsWith("images/openmoji/"), id + " should use licensed OpenMoji SVG art");
  }
  assert.equal(vm.runInContext('assets.collectible_basket.url', game), "images/fruit_basket_icon.png");
});

test("missing board art falls back to themed emojis rather than drawn placeholder shapes", () => {
  const game = createGame();
  vm.runInContext(assetsSource, game, { filename: "assets.js" });
  const mappings = vm.runInContext(`({
    defaultBlockerRegistered: assets.blocker_default.url === "images/openmoji/1F9F1.svg",
    unknownBlockerUsesDefaultArt: (images.blocker_default = { marker: "fallback" }, blockerImageFor("futureBlocker").marker),
    candy: emojiForAsset("candy_purple_donut"),
    fruit: emojiForAsset("fruit_apple"),
    blocker: emojiForAsset("blocker_ice"),
    collectible: collectibleThemeData("wildlife").emoji,
    categorized: assets.categories.coreTilesAndSpecials.includes("candy_purple_donut") &&
      assets.categories.blockersAndGrid.includes("blocker_ice")
  })`, game);
  assert.deepEqual(JSON.parse(JSON.stringify(mappings)), {
    defaultBlockerRegistered: true, unknownBlockerUsesDefaultArt: "fallback",
    candy: "🍩", fruit: "🍎", blocker: "🧊", collectible: "🐼", categorized: true
  });
  const ungroupedImageIds = vm.runInContext(`Object.keys(assets).filter(function (id) {
    return assets[id] && assets[id].type === "image" &&
      !Object.keys(assets.categories).some(function (category) { return assets.categories[category].indexOf(id) >= 0; });
  })`, game);
  assert.deepEqual(JSON.parse(JSON.stringify(ungroupedImageIds)), []);
  vm.runInContext(`
    images.ui_map_pin = { src: "images/openmoji/1F4CD.svg" };
    var testEmojiElements = [
      { key: "mapPin", asset: "ui_map_pin", textContent: "", appendChild: function (child) { this.child = child; },
        getAttribute: function (name) { return name === "data-asset" ? this.asset : this.key; } },
      { key: "preFish", asset: "missing_fish_art", textContent: "", appendChild: function (child) { this.child = child; },
        getAttribute: function (name) { return name === "data-asset" ? this.asset : this.key; } }
    ];
    document.querySelectorAll = function () { return testEmojiElements; };
    document.createElement = function (tagName) { return { tagName: tagName, setAttribute: function (key, value) { this[key] = value; } }; };
    assignAssetIcons();
  `, game);
  assert.deepEqual(JSON.parse(vm.runInContext(`JSON.stringify(testEmojiElements.map(function (item) {
    return { text: item.textContent, image: item.child && item.child.src || null };
  }))`, game)), [
    { text: "", image: "images/openmoji/1F4CD.svg" },
    { text: "🐟", image: null }
  ]);
});
