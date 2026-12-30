const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const configSource = fs.readFileSync(path.join(root, "config.js"), "utf8");
const engineSource = fs.readFileSync(path.join(root, "game-engine.js"), "utf8");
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
  vm.runInContext(engineSource, context, { filename: "game-engine.js" });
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

test("drop collectibles use a dedicated asset, have type -1, and remain separate from crush tiles", () => {
  const game = createGame();
  vm.runInContext(assetsSource, game, { filename: "assets.js" });
  const result = vm.runInContext(`
    levelConfig = { theme: "vegetable", tilePool: CFG.tileThemes.vegetable };
    var carrotCrushIcon = objectiveIcon({ type: "crush", typeIndex: 0 });
    var vegetableDropIcon = objectiveIcon({ type: "collect" });
    var collectible = makeCollectible(2, 3, "collect");
    var rainbowCollectible = makeCollectible(1, 4, "rainbow");
    ({ carrotCrushIcon: carrotCrushIcon, vegetableDropIcon: vegetableDropIcon,
      collectibleType: collectible.type, collectibleFlag: collectible.collectible,
      collectibleAsset: collectible.collectibleAsset, collectibleEmoji: collectible.collectibleEmoji,
      rainbowType: rainbowCollectible.type, rainbowAsset: rainbowCollectible.collectibleAsset });
  `, game);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    carrotCrushIcon: "vegetable_carrot",
    vegetableDropIcon: "basket_vegetable",
    collectibleType: -1,
    collectibleFlag: true,
    collectibleAsset: "basket_vegetable",
    collectibleEmoji: "🧺",
    rainbowType: -1,
    rainbowAsset: "basket_vegetable"
  });

  const fruit = vm.runInContext(`
    levelConfig.theme = "fruit";
    ({ objectiveIcon: objectiveIcon({ type: "collect" }),
      tileAsset: makeCollectible(2, 3, "collect").collectibleAsset });
  `, game);
  assert.deepEqual(JSON.parse(JSON.stringify(fruit)), {
    objectiveIcon: "basket_fruit", tileAsset: "basket_fruit"
  });
});

test("collect and rainbow goals use dedicated collectible icons while crush goals use theme tiles", () => {
  const game = createGame();
  const icons = vm.runInContext(`
    levelConfig = { theme: "vegetable", tilePool: CFG.tileThemes.vegetable };
    var vegetableIcons = { crush: objectiveIcon({ type: "crush", typeIndex: 2 }),
      collect: objectiveIcon({ type: "collect" }), rainbow: objectiveIcon({ type: "rainbow" }) };
    var allThemeIcons = Object.keys(CFG.tileThemes).map(function (theme) {
      levelConfig = { theme: theme, tilePool: CFG.tileThemes[theme] };
      return { theme: theme, crush: objectiveIcon({ type: "crush", typeIndex: 0 }),
        collect: objectiveIcon({ type: "collect" }) };
    });
    ({ vegetable: vegetableIcons, allThemes: allThemeIcons });
  `, game);
  const decoded = JSON.parse(JSON.stringify(icons));
  assert.deepEqual(decoded.vegetable, {
    crush: "vegetable_eggplant", collect: "basket_vegetable", rainbow: "basket_vegetable"
  });
  decoded.allThemes.forEach(({ theme, crush, collect }) => {
    assert.equal(crush, vm.runInContext("CFG.tileThemes[" + JSON.stringify(theme) + "][0].asset", game));
    assert.equal(collect, vm.runInContext("BASKET_BY_THEME[" + JSON.stringify(theme) + "] ? BASKET_BY_THEME[" + JSON.stringify(theme) + "].asset : BASKET_BY_THEME.gem.asset", game),
      theme + " drop icon must come from its locked theme basket");
    assert.ok(!vm.runInContext("CFG.tileThemes[" + JSON.stringify(theme) + "].some(function (tile) { return tile.asset === " + JSON.stringify(collect) + "; })", game),
      theme + " drop icon must not duplicate a crush tile");
  });
});

test("top objectives pair crush tile art and dedicated drop art with the right xN counts", () => {
  const game = createGame();
  vm.runInContext(assetsSource, game, { filename: "assets.js" });
  const chips = vm.runInContext(`
    var objectiveBarMock = { children: [], innerHTML: "", appendChild: function (child) { this.children.push(child); } };
    $ = function (id) { return id === "objectiveBar" ? objectiveBarMock : null; };
    document.createElement = function (tag) {
      return { tagName: tag, children: [], attributes: {}, textContent: "", src: "",
        classList: { add: function () {} },
        appendChild: function (child) { this.children.push(child); },
        setAttribute: function (key, value) { this.attributes[key] = value; } };
    };
    images.vegetable_carrot = { src: assets.vegetable_carrot.url };
    images.basket_vegetable = { src: assets.basket_vegetable.url };
    levelConfig = { theme: "vegetable", tilePool: CFG.tileThemes.vegetable,
      objectives: [
        { type: "crush", typeIndex: 0, remaining: 2 },
        { type: "collect", remaining: 3 }
      ] };
    renderObjectives();
    objectiveBarMock.children.map(function (chip) {
      return { icon: chip.children[0].src, label: chip.children[1].textContent };
    });
  `, game);
  assert.deepEqual(JSON.parse(JSON.stringify(chips)), [
    { icon: vm.runInContext("assets.vegetable_carrot.url", game), label: "x2" },
    { icon: vm.runInContext("assets.basket_vegetable.url", game), label: "Vegetable Basket x3" }
  ]);
});

test("Sugar Crush runs at the configured 16x turbo speed", () => {
  const game = createGame();
  assert.equal(vm.runInContext("CFG.sugarCrush.speedFactor", game), 16);
});

test("16x Sugar Crush starts, advances, and completes the normal level-win transition", () => {
  const game = createGame();
  const result = vm.runInContext(`(function () {
    save = defaultSave();
    save.coins = 0;
    activeLevel = 512;
    levelConfig = { level: 512, objectives: [], target: 0, remixEvent: false, boss: false,
      boardStages: [], theme: "candy", difficulty: "HARD" };
    boardSize = 0;
    board = [];
    boardStageIndex = 0;
    movesLeft = 1;
    score = 0;
    goalsLeft = 0;
    gameState = "idle";
    boardMechanics = { pendingTurn: false, beltMovedThisTurn: false,
      postBeltResolutionPending: false, endTurnGrowthPending: false, bombCheckPending: false,
      skipConveyorThisTurn: false };
    resetIdleHint = updateBoosterArmed = playSugarCrushStartSfx = function () {};
    persist = sfx = addExp = renderResultStars = showOverlay = refreshHud = showToast = function () {};
    $ = function () { return { textContent: "", style: {}, classList: { add: function () {}, remove: function () {} } }; };
    endResolution();
    var started = autoFinish && sugarCrushActive && finaleTriggered;
    spawnSugarCrushSpecial = function () { movesLeft = 0; return true; };
    sugarDelay = 0;
    updateSugarCrush(1 / 60);
    var cadence = sugarDelay;
    updateSugarCrush(1 / 60);
    return { started: started, cadence: cadence, state: gameState, goalsLeft: goalsLeft,
      coins: save.coins, sugarCrushActive: sugarCrushActive };
  })()`, game);
  assert.equal(result.started, true);
  assert.ok(Math.abs(result.cadence - 1 / 16) < 1e-10);
  assert.equal(result.state, "over");
  assert.equal(result.goalsLeft, 0);
  assert.ok(result.coins > 0);
  assert.equal(result.sugarCrushActive, false);
});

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

test("the state watchdog force-resolves a stalled clear phase after 1.2 seconds", () => {
  const game = createGame();
  setBlankBoard(game);
  vm.runInContext(`
    board = Array.from({ length: boardSize }, function () {
      return Array.from({ length: boardSize }, function () { return null; });
    });
    gameState = "clear";
    phaseTimer = 0;
    CFG.board.clearDuration = Infinity;
    var watchdogResolveCount = 0;
    finishClearAndDrop = function () { watchdogResolveCount++; gameState = "fall"; phaseTimer = 0; };
    for (var tick = 0; tick < 30 && watchdogResolveCount === 0; tick++) update(0.05);
  `, game);
  assert.equal(vm.runInContext("watchdogResolveCount", game), 1);
  assert.equal(vm.runInContext("gameState", game), "fall");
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

test("the watchdog returns a stalled swapback phase to idle", () => {
  const game = createGame();
  setBlankBoard(game);
  vm.runInContext(`
    gameState = "swapback";
    phaseTimer = 0;
    boardClickedA = boardClickedB = null;
    for (var idleFrame = 0; idleFrame < 30 && gameState !== "idle"; idleFrame++) update(0.05);
  `, game);
  assert.equal(vm.runInContext("gameState", game), "idle");
});

test("an invalid collectible swap bounces back without spending a move or dropping the item", () => {
  const game = createGame();
  setBlankBoard(game);
  setCandy(game, 5, 6, 2);
  vm.runInContext(`
    board[5][5] = makeCollectible(5, 5, "fruit");
    resetIdleHint = playPlayerMoveSfx = updateHudStats = sfx = function () {};
    movesLeft = 12;
    var basket = board[5][5];
    var candy = board[5][6];
    attemptSwap(basket, candy);
    board.forEach(function (row) { row.forEach(function (tile) { if (tile) { tile.x = tile.tx; tile.y = tile.ty; } }); });
    phaseTimer = CFG.board.swapDuration;
    update(0);
  `, game);
  assert.equal(vm.runInContext("movesLeft", game), 12);
  assert.equal(vm.runInContext("gameState", game), "swapback");
  assert.equal(vm.runInContext("board[5][5].collectible", game), true);
  assert.equal(vm.runInContext("board[5][6].type", game), 2);
  assert.equal(vm.runInContext("boardMechanics.pendingTurn", game), false);
});

test("a collectible swap is accepted only when the candy forms a new match", () => {
  const game = createGame();
  setBlankBoard(game);
  setCandy(game, 5, 3, 2);
  setCandy(game, 5, 4, 2);
  setCandy(game, 5, 6, 2);
  vm.runInContext(`
    board[5][5] = makeCollectible(5, 5, "fruit");
    resetIdleHint = playPlayerMoveSfx = updateHudStats = sfx = function () {};
    startResolve = function () { gameState = "clear"; };
    movesLeft = 12;
    var basket = board[5][5];
    var candy = board[5][6];
    attemptSwap(basket, candy);
    board.forEach(function (row) { row.forEach(function (tile) { if (tile) { tile.x = tile.tx; tile.y = tile.ty; } }); });
    phaseTimer = CFG.board.swapDuration;
    update(0);
  `, game);
  assert.equal(vm.runInContext("movesLeft", game), 11);
  assert.equal(vm.runInContext("gameState", game), "clear");
  assert.equal(vm.runInContext("board[5][6].collectible", game), true);
  assert.equal(vm.runInContext("board[5][5].type", game), 2);
});

test("hint search can find a match-making side-step swap for a collectible", () => {
  const game = createGame();
  setBlankBoard(game);
  setCandy(game, 5, 3, 2);
  setCandy(game, 5, 4, 2);
  setCandy(game, 5, 6, 2);
  vm.runInContext(`board[5][5] = makeCollectible(5, 5, "fruit");`, game);
  assert.equal(vm.runInContext("Boolean(findHintMove())", game), true);
  assert.equal(vm.runInContext("board[5][5].collectible && board[5][6].type === 2", game), true,
    "testing a hint must leave the board unchanged");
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
    var swapResolvePreference = null;
    finishClearAndDrop = function () { gameState = "idle"; phaseTimer = 0; };
    startResolve = function (preferred) { swapResolvePreference = preferred; gameState = "clear"; };
    movesLeft = 12;
    attemptSwap(board[5][5], board[5][6]);
    board.forEach(function (row) { row.forEach(function (tile) { tile.x = tile.tx; tile.y = tile.ty; }); });
    phaseTimer = CFG.board.swapDuration;
    update(0);
  `, game);
  assert.equal(vm.runInContext("boardMechanics.pendingTurn", game), true);
  assert.equal(vm.runInContext("movesLeft", game), 11);
  assert.equal(vm.runInContext("swapResolvePreference", game), true,
    "post-swap full-board match information is passed into resolution");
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
    "basket_candy", "basket_fruit", "basket_vegetable", "basket_gem",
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

test("only the requested theme assets use emoji fallbacks; other historical art still loads", () => {
  const game = createGame();
  vm.runInContext(assetsSource, game, { filename: "assets.js" });
  const loadedIds = JSON.parse(vm.runInContext("JSON.stringify(registeredImageAssetIds())", game));
  const registeredIds = JSON.parse(vm.runInContext("JSON.stringify(Object.keys(assets).filter(function (id) { return assets[id].type === 'image'; }))", game));
  const emojiOnlyIds = JSON.parse(vm.runInContext("JSON.stringify(Object.keys(assets).filter(function (id) { return assets[id].type === 'image' && shouldUseEmojiFallbackOnly(id); }))", game));
  assert.deepEqual([...loadedIds, ...emojiOnlyIds].sort(), [...registeredIds].sort());
  for (const id of ["flower_rose", "relic_books", "cafe_cupcake", "wildlife_panda", "arcane_potion", "gem_opal", "special_wrapped"]) {
    assert.ok(emojiOnlyIds.includes(id), id + " should use its emoji fallback only");
    assert.ok(!loadedIds.includes(id), id + " image should not override the requested emoji");
  }
  for (const id of ["bubble_rainbow", "collectible_basket", "basket_candy", "basket_fruit",
    "basket_vegetable", "basket_gem", "booster_glove", "booster_party", "booster_ufo",
    "booster_jelly_fish", "level_node", "lucky_wheel", "avatar_guest", "character_poppy", "ui_map_pin"]) {
    assert.ok(loadedIds.includes(id), id + " should retain its historical image");
  }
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

test("developer-only story reset clears seen stories without changing level progress", () => {
  const game = createGame();
  const result = vm.runInContext(`
    save = { level: 42, storySeen: { intro: true, chapter: true } };
    persistedSave = "";
    persist = function () { persistedSave = JSON.stringify(save); };
    showToast = function () {};
    developerAccount = false;
    var guestReset = developerResetStoryProgress();
    developerAccount = true;
    var developerReset = developerResetStoryProgress();
    ({ guestReset: guestReset, developerReset: developerReset, level: save.level,
      stories: Object.keys(save.storySeen).length, persisted: persistedSave.length > 0 });
  `, game);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    guestReset: false, developerReset: true, level: 42, stories: 0, persisted: true
  });
});

test("unlimited hearts are developer-gated and prevent life depletion", () => {
  const game = createGame();
  const result = vm.runInContext(`
    save = { lives: 0, refillAt: 0 };
    developerOptions.unlimitedHearts = true;
    developerAccount = false;
    var guestSpent = spendLife();
    var guestLives = save.lives;
    developerAccount = true;
    var devSpent = spendLife();
    ({ guestSpent: guestSpent, guestLives: guestLives, devSpent: devSpent, devLives: save.lives });
  `, game);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    guestSpent: false, guestLives: 0, devSpent: true, devLives: 5
  });
});

test("saved 24-hour life timers migrate to the new 30-minute interval", () => {
  const game = createGame();
  const result = vm.runInContext(`
    var now = Date.now();
    localStorage.setItem(SAVE_KEY, JSON.stringify({ lives: 4, refillAt: now + 24 * 60 * 60 * 1000 }));
    ensureDailyStampState = ensureChocolateBoxState = recoverPendingWheelPrize = claimDailyTreatOnLogin = function () {};
    loadSave();
    ({ lives: save.lives, regenMs: save.lifeRegenMs, refillIn: save.refillAt - Date.now() });
  `, game);
  assert.equal(result.lives, 4);
  assert.equal(result.regenMs, 30 * 60 * 1000);
  assert.ok(result.refillIn > 30 * 60 * 1000 - 100 && result.refillIn <= 30 * 60 * 1000);
});

test("offline heart regeneration restores elapsed lives and preserves the partial interval", () => {
  const game = createGame();
  const result = vm.runInContext(`
    var interval = CFG.lives.refillMs;
    var now = Date.now();
    save = Object.assign(defaultSave(), { lives: 1, refillAt: now - interval * 1.5 });
    persist = function () {};
    applyLifeRefill();
    var partial = { lives: save.lives, refillAt: save.refillAt, expectedAt: now + interval * 0.5 };
    save.lives = 2;
    save.refillAt = Date.now() - interval * 4;
    applyLifeRefill();
    ({ interval: interval, partial: partial, cappedLives: save.lives, cappedRefillAt: save.refillAt });
  `, game);
  assert.equal(result.interval, 30 * 60 * 1000);
  assert.equal(result.partial.lives, 3);
  assert.ok(Math.abs(result.partial.refillAt - result.partial.expectedAt) < 100);
  assert.equal(result.cappedLives, 5);
  assert.equal(result.cappedRefillAt, 0);
});

test("starting a level keeps its heart; quitting before any move does not charge", () => {
  const game = createGame();
  const result = vm.runInContext(`
    save = defaultSave();
    persist = function () {};
    startedLevel = 0;
    showLevelLoading = function (level) { startedLevel = level; };
    startLevel(6, true);
    var afterStart = { lives: save.lives, started: startedLevel, attempt: save.pendingAttempt };
    refreshHud = showScreen = buildMap = scrollMapToCurrentLevel = function () {};
    backToMap();
    ({ afterStart: afterStart, afterQuit: save.lives, pending: save.pendingAttempt });
  `, game);
  assert.equal(result.afterStart.lives, 5);
  assert.equal(result.afterStart.started, 6);
  assert.equal(result.afterStart.attempt.movesUsed, 0);
  assert.equal(result.afterQuit, 5);
  assert.equal(result.pending, null);
});

test("a real level loss charges once, and quitting after a move charges once", () => {
  const game = createGame();
  const result = vm.runInContext(`
    save = defaultSave();
    persist = function () {};
    showLevelLoading = function () {};
    startLevel(6, true);
    gameState = "playing";
    spendGameMove();
    sfx = renderResultStars = showOverlay = refreshHud = function () {};
    $ = function () { return { textContent: "", style: {} }; };
    levelConfig = { boss: false };
    activeLevel = 6;
    movesLeft = 0;
    loseReason = "";
    levelLose();
    var afterLoss = { lives: save.lives, pending: save.pendingAttempt, refillAt: save.refillAt };
    levelLose();
    save.lives = 5;
    startLevel(7, true);
    spendGameMove();
    refreshHud = showScreen = buildMap = scrollMapToCurrentLevel = function () {};
    backToMap();
    ({ afterLoss: afterLoss, afterSecondFail: afterLoss.lives, afterAbandon: save.lives,
      pendingAfterAbandon: save.pendingAttempt });
  `, game);
  assert.equal(result.afterLoss.lives, 4);
  assert.equal(result.afterLoss.pending, null);
  assert.ok(result.afterLoss.refillAt > Date.now());
  assert.equal(result.afterSecondFail, 4);
  assert.equal(result.afterAbandon, 4);
  assert.equal(result.pendingAfterAbandon, null);
});

test("winning an attempt never consumes or refunds a heart", () => {
  const game = createGame();
  const result = vm.runInContext(`
    save = defaultSave();
    persist = function () {};
    showLevelLoading = function () {};
    startLevel(6, true);
    activeLevel = 6;
    movesLeft = 5;
    score = 100;
    gameState = "playing";
    levelConfig = { boss: false, remixEvent: false, target: 100 };
    updateDailyTaskProgress = updateChocolateBoxProgress = addExp = persist = sfx =
      renderResultStars = showOverlay = refreshHud = function () {};
    $ = function () { return { textContent: "", style: {} }; };
    levelWin();
    ({ lives: save.lives, refillAt: save.refillAt, pending: save.pendingAttempt });
  `, game);
  assert.equal(result.lives, 5);
  assert.equal(result.refillAt, 0);
  assert.equal(result.pending, null);
});

test("timed unlimited lives allow level starts without consuming a heart", () => {
  const game = createGame();
  const result = vm.runInContext(`
    save = Object.assign(defaultSave(), { lives: 0 });
    persist = function () {};
    var now = Date.now();
    var granted = grantTimedUnlimitedLives(15 * 60 * 1000);
    var expiry = save.unlimitedUntil;
    showLevelLoading = function (level) { started = level; };
    startLevel(7, true);
    ({ granted: granted, expiresIn: expiry - now, lives: save.lives,
      started: started, timerText: formatLifeClock(expiry - now), active: hasTimedUnlimitedLives() });
  `, game);
  assert.equal(result.granted, true);
  assert.ok(result.expiresIn >= 15 * 60 * 1000 && result.expiresIn <= 15 * 60 * 1000 + 50);
  assert.equal(result.lives, 0);
  assert.equal(result.started, 7);
  assert.match(result.timerText, /^15:0[01]$/, "countdown may cross a second boundary during the assertion");
  assert.equal(result.active, true);
});

test("developer skip advances and starts the next level without awarding a win", () => {
  const game = createGame();
  const result = vm.runInContext(`
    save = { level: 8 };
    activeLevel = 12;
    developerAccount = false;
    var guestSkip = developerSkipToNextLevel();
    developerAccount = true;
    persist = function () {};
    hideOverlay = function () {};
    startLevel = function (level, story, bypass) { started = [level, story, bypass]; };
    var devSkip = developerSkipToNextLevel();
    ({ guestSkip: guestSkip, devSkip: devSkip, savedLevel: save.level, started: started });
  `, game);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    guestSkip: false, devSkip: true, savedLevel: 13, started: [13, true, true]
  });
});

test("daily login rewards advance consecutive streaks and reset after a missed day", () => {
  const game = createGame();
  const result = vm.runInContext(`
    save = defaultSave();
    fakeToday = "day-five";
    todayStr = function () { return fakeToday; };
    dateOffsetString = function () { return fakeToday === "day-five" ? "day-four" : "not-yesterday"; };
    save.dailyTreatDate = "day-four";
    save.dailyTreatStreak = 4;
    var coinsBeforeClaim = save.coins;
    claimDailyTreatOnLogin();
    var consecutive = { day: save.dailyTreatStreak,
      rewardApplied: save.coins - coinsBeforeClaim === dailyTreatReward(5).coins };
    fakeToday = "day-seven";
    claimDailyTreatOnLogin();
    ({ consecutive: consecutive, afterGap: save.dailyTreatStreak });
  `, game);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    consecutive: { day: 5, rewardApplied: true }, afterGap: 1
  });
});

test("the 30-day login reward streak has distinct days, a day-30 jackpot, and one claim per date", () => {
  const game = createGame();
  const result = vm.runInContext(`
    save = defaultSave();
    var rewardKeys = CFG.dailyRewards.rewards.map(function (reward) { return JSON.stringify(reward); });
    fakeToday = "day-30";
    todayStr = function () { return fakeToday; };
    dateOffsetString = function () { return fakeToday === "day-30" ? "day-29" : "day-30"; };
    save.dailyTreatDate = "day-29";
    save.dailyTreatStreak = 29;
    var beforeCoins = save.coins;
    var beforeBoosters = save.boosters.hammer;
    var beforeColorbombs = save.boosters.colorbomb;
    var beforeUfos = save.boosters.ufo;
    claimDailyTreatOnLogin();
    var day30 = { streak: save.dailyTreatStreak, coins: save.coins - beforeCoins,
      hammers: save.boosters.hammer - beforeBoosters,
      colorbombs: save.boosters.colorbomb - beforeColorbombs, ufos: save.boosters.ufo - beforeUfos,
      timedLives: save.unlimitedUntil > Date.now() + 59 * 60000,
      sameClaimRecord: save.lastDaily === fakeToday && save.dailyStreak === 30,
      reward: dailyTreatReward(30).label };
    claimDailyTreatOnLogin();
    var duplicateIgnored = save.coins === beforeCoins + day30.coins;
    fakeToday = "day-31";
    claimDailyTreatOnLogin();
    ({ rewardCount: rewardKeys.length, uniqueRewardCount: new Set(rewardKeys).size,
      day30: day30, afterCycle: save.dailyTreatStreak, coinsAfterDay31: save.coins,
      duplicateIgnored: duplicateIgnored });
  `, game);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    rewardCount: 30, uniqueRewardCount: 30,
    day30: { streak: 30, coins: 10000, hammers: 3, colorbombs: 3, ufos: 2,
      timedLives: true, sameClaimRecord: true, reward: "MEGA BUNDLE" },
    afterCycle: 1, coinsAfterDay31: 10800, duplicateIgnored: true
  });
});

test("daily Booster Wheel previews all prizes and awards the slice aligned under its pointer", () => {
  const game = createGame();
  const result = vm.runInContext(`
    save = defaultSave();
    todayStr = function () { return "wheel-day"; };
    randInt = function (n) { return n - 1; };
    var button = { disabled: false }, labels = [], arcCount = 0;
    var ctx = {
      clearRect: function () {}, beginPath: function () {}, moveTo: function () {},
      arc: function () { arcCount++; }, closePath: function () {}, fill: function () {},
      stroke: function () {}, save: function () {}, restore: function () {},
      fillText: function (text) { labels.push(String(text)); }, strokeText: function () {}
    };
    var canvas = { width: 520, height: 520, style: {}, getContext: function () { return ctx; } };
    $ = function (id) { return id === "wheelImg" ? canvas : button; };
    setTimeout = function (fn) { fn(); };
    sfx = showToast = refreshHud = function () {};
    rewardEmoji = function () { return "★"; };
    var previewRendered = renderWheelPreview();
    var everyLabelVisible = CFG.wheel.segments.every(function (prize) {
      var expected = prize.kind === "coins" ? Number(prize.amount).toLocaleString() + " coins"
        : ({ rocket: "Rocket", bomb: "Bomb", hammer: "Hammer", colorbomb: "Color Bomb",
          preFish: "Jelly Fish", jackpot: "JACKPOT" })[prize.kind];
      return labels.indexOf(expected) >= 0;
    });
    spinWheel();
    var prizeIndex = CFG.wheel.segments.length - 1;
    var landedIndex = wheelPrizeAtPointer(wheelAngle, CFG.wheel.segments.length);
    var afterFirst = save.boosters.rocket;
    spinWheel();
    ({ previewRendered: previewRendered, arcCount: arcCount, expectedArcs: (CFG.wheel.segments.length + 1) * 2,
      everyLabelVisible: everyLabelVisible, landedIndex: landedIndex, prizeIndex: prizeIndex,
      jackpotRocketCount: afterFirst - defaultSave().boosters.rocket,
      secondSpinChanged: save.boosters.rocket !== afterFirst, alreadyUsed: save.lastWheel,
      spinEnabled: button.disabled, pending: save.pendingWheelPrize });
  `, game);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    previewRendered: true, arcCount: 18, expectedArcs: 18, everyLabelVisible: true,
    landedIndex: 7, prizeIndex: 7, jackpotRocketCount: 3,
    secondSpinChanged: false, alreadyUsed: "wheel-day", spinEnabled: true, pending: null
  });
});

test("timed boosters remain usable without consuming inventory and jackpot grants three of each", () => {
  const game = createGame();
  const result = vm.runInContext(`
    save = defaultSave();
    save.boosters.colorbomb = 0;
    grantReward({ kind: "timed", booster: "colorbomb", durationMinutes: 15 });
    var timedAvailable = hasBooster("colorbomb");
    consumeBooster("colorbomb");
    var inventoryAfterUse = save.boosters.colorbomb;
    var before = save.boosters.rocket;
    grantReward({ kind: "jackpot", amount: 3 });
    ({ timedAvailable: timedAvailable, inventoryAfterUse: inventoryAfterUse,
      rocketJackpot: save.boosters.rocket - before, jellyFishJackpot: save.boosters.preFish });
  `, game);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    timedAvailable: true, inventoryAfterUse: 0, rocketJackpot: 3, jellyFishJackpot: 3
  });
});

test("daily stamp chest and shared Chocolate Box award permanent, claimable rewards", () => {
  const game = createGame();
  const result = vm.runInContext(`
    save = defaultSave();
    todayStr = function () { return "test-day"; };
    showToast = refreshHud = renderDailyGiftProgress = function () {};
    updateDailyTaskProgress("clear", 30);
    updateDailyTaskProgress("special", 2);
    updateDailyTaskProgress("win", 1);
    var chestClaimed = claimDailyStampChest();
    var chest = { coins: save.coins, stampsClaimed: save.dailyStamps.claimed,
      hammers: save.boosters.hammer, fish: save.boosters.preFish,
      noGoldBars: !Object.prototype.hasOwnProperty.call(save, "goldBars") };
    ensureChocolateBoxState();
    var challenge = getTodayGlobalChocolateChallenge();
    var sameChallenge = getTodayGlobalChocolateChallenge();
    var setterRejected = setChocolateBoxTask("striped") === false;
    var task = challenge.task;
    var beforeChocolateCoins = save.coins;
    var beforeColorbombs = save.boosters.colorbomb;
    updateChocolateBoxProgress(task.progress === "winStreak" ? "wins" : task.progress, task.goal);
    var chocolateClaimed = claimChocolateBox();
    var duplicateClaimRejected = !claimChocolateBox();
    ({ chestClaimed: chestClaimed, chest: chest, challengeSame: challenge.id === sameChallenge.id &&
        challenge.date === sameChallenge.date, taskId: save.chocolateBox.taskId,
      chocolateClaimed: chocolateClaimed, duplicateClaimRejected: duplicateClaimRejected,
      setterRejected: setterRejected,
      coinsAfterChocolate: save.coins - beforeChocolateCoins,
      colorbombsAfterChocolate: save.boosters.colorbomb - beforeColorbombs,
      unlimitedLivesAwarded: hasTimedUnlimitedLives(), chocolateMarkedClaimed: save.chocolateBox.claimed });
  `, game);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    chestClaimed: true,
    chest: { coins: 2700, stampsClaimed: true, hammers: 2, fish: 1, noGoldBars: true },
    challengeSame: true, taskId: result.taskId,
    chocolateClaimed: true, duplicateClaimRejected: true, setterRejected: true,
    coinsAfterChocolate: 3000, colorbombsAfterChocolate: 1,
    unlimitedLivesAwarded: true, chocolateMarkedClaimed: true
  });
  assert.ok(["striped_15", "colorbomb_5", "clear_120", "win_streak_3"].includes(result.taskId));
});

test("15-level episode completion grants its 100,000-coin bonus only once", () => {
  const game = createGame();
  const result = vm.runInContext(`
    save = defaultSave();
    activeLevel = 15;
    movesLeft = 0;
    score = 100;
    levelConfig = { remixEvent: false, boss: false, target: 0 };
    gameState = "idle";
    var ui = {};
    $ = function (id) { return ui[id] || (ui[id] = { textContent: "", style: {}, classList: { contains: function () { return false; } } }); };
    addExp = sfx = renderResultStars = showOverlay = refreshHud = showToast = persist = function () {};
    var before = save.coins;
    levelWin();
    var firstReward = save.coins - before;
    var msg = ui.resultMsg.textContent;
    gameState = "idle";
    levelWin();
    ({ firstReward: firstReward, secondBalance: save.coins - before, rewarded: save.episodeRewards["15"],
      bonusOnlyOnce: save.coins - before === 100140, message: msg.indexOf("100,000 coins") >= 0 });
  `, game);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    firstReward: 100070, secondBalance: 100140, rewarded: true, bonusOnlyOnce: true, message: true
  });
});

test("developer auto-move swaps the live tiles rather than detached coordinate objects", () => {
  const game = createGame();
  const result = vm.runInContext(`
    developerAccount = true;
    developerOptions.autoMoveToWin = true;
    levelConfig = { objectives: [] };
    gameState = "idle";
    board = [[{ row: 0, col: 0 }, { row: 0, col: 1 }]];
    boardFences = {};
    $ = function () { return { classList: { contains: function () { return true; } } }; };
    objectivesComplete = function () { return false; };
    findHintMove = function () { return { a: board[0][0], b: board[0][1] }; };
    shuffleCalls = 0;
    shuffleBoard = function () { shuffleCalls++; };
    attemptSwap = function (a, b) {
      receivedLiveTiles = board[a.row][a.col] === a && board[b.row][b.col] === b;
      gameState = "swap";
    };
    updateDeveloperAutoMove(0.3);
    ({ receivedLiveTiles: receivedLiveTiles, state: gameState, shuffleCalls: shuffleCalls });
  `, game);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    receivedLiveTiles: true, state: "swap", shuffleCalls: 0
  });
});

test("developer auto-move passes live board tiles to swaps and recovers from errors", () => {
  const game = createGame();
  const result = vm.runInContext(`
    developerAccount = true;
    developerOptions.autoMoveToWin = true;
    levelConfig = { objectives: [] };
    gameState = "idle";
    $ = function () { return { classList: { contains: function () { return true; } } }; };
    objectivesComplete = function () { return false; };
    findHintMove = function () { return null; };
    shuffleCalls = 0;
    shuffleBoard = function () { shuffleCalls++; };
    updateDeveloperAutoMove(0.3);
    var noMoveShuffleCalls = shuffleCalls;
    board = [[{ row: 0, col: 0 }, { row: 0, col: 1 }]];
    findHintMove = function () { return { a: board[0][0], b: board[0][1] }; };
    attemptSwap = function () { throw new Error("simulated swap failure"); };
    updateDeveloperAutoMove(0.3);
    ({ noMoveShuffleCalls: noMoveShuffleCalls, totalShuffleCalls: shuffleCalls, state: gameState });
  `, game);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    noMoveShuffleCalls: 1, totalShuffleCalls: 2, state: "idle"
  });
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

test("missing board art falls back to themed emojis rather than drawn placeholder shapes", () => {
  const game = createGame();
  vm.runInContext(assetsSource, game, { filename: "assets.js" });
  const mappings = vm.runInContext(`({
    defaultBlockerRegistered: assets.blocker_default.url === "images/blocker_default.svg",
    unknownBlockerUsesDefaultArt: (images.blocker_default = { marker: "fallback" }, blockerImageFor("futureBlocker").marker),
    candy: emojiForAsset("candy_purple_donut"),
    fruit: emojiForAsset("fruit_apple"),
    blocker: emojiForAsset("blocker_ice"),
    collectible: collectibleThemeData("wildlife").emoji,
    letterFallbacks: ["alphabet_a", "alphabet_b", "alphabet_c", "alphabet_d"].map(emojiForAsset),
    ballFallbacks: ["sports_football", "sports_basketball", "sports_cricket"].map(emojiForAsset),
    digitFallbacks: ["number_0", "number_1", "number_2", "number_3", "number_4", "number_5", "number_6", "number_7", "number_8", "number_9"].map(emojiForAsset),
    categorized: assets.categories.coreTilesAndSpecials.includes("candy_purple_donut") &&
      assets.categories.coreTilesAndSpecials.includes("alphabet_a") &&
      assets.categories.coreTilesAndSpecials.includes("sports_cricket") &&
      assets.categories.coreTilesAndSpecials.includes("number_9") &&
      assets.categories.blockersAndGrid.includes("blocker_ice") &&
      assets.categories.collectibles.includes("basket_vegetable")
  })`, game);
  assert.deepEqual(JSON.parse(JSON.stringify(mappings)), {
    defaultBlockerRegistered: true, unknownBlockerUsesDefaultArt: "fallback",
    candy: "🍩", fruit: "🍎", blocker: "🧊", collectible: "🧺",
    letterFallbacks: ["A", "B", "C", "D"], ballFallbacks: ["⚽", "🏀", "🏏"],
    digitFallbacks: ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"], categorized: true
  });
  const ungroupedImageIds = vm.runInContext(`Object.keys(assets).filter(function (id) {
    return assets[id] && assets[id].type === "image" &&
      !Object.keys(assets.categories).some(function (category) { return assets.categories[category].indexOf(id) >= 0; });
  })`, game);
  assert.deepEqual(JSON.parse(JSON.stringify(ungroupedImageIds)), []);
  vm.runInContext(`
    images.ui_map_pin = { src: "images/ui_map_pin.svg" };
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
    { text: "", image: "images/ui_map_pin.svg" },
    { text: "🐟", image: null }
  ]);
});

test("newly created specials survive their creation clear and gravity and can activate on a later swap", () => {
  const shapes = [
    { kind: "rocket-h", cells: [[4,2],[4,3],[4,4],[4,5]] },
    { kind: "rocket-v", cells: [[2,4],[3,4],[4,4],[5,4]] },
    { kind: "wrapped", cells: [[5,4],[5,5],[5,6],[4,5],[6,5]] },
    { kind: "color-bomb", cells: [[4,2],[4,3],[4,4],[4,5],[4,6]] },
    { kind: "jelly-fish", cells: [[4,4],[4,5],[5,4],[5,5]] }
  ];
  shapes.forEach(({kind, cells}) => {
    const game = createGame();
    game.testCells = cells;
    game.testKind = kind;
    const result = vm.runInContext(`(function() {
      HEADLESS_MODE = true;
      resetBoardLayers(); boardGeometry.fill(1); boardFences = {};
      board = Array.from({length: boardSize}, (_, r) =>
        Array.from({length: boardSize}, (_, c) => makeTile((r + 2*c) % 5, r, c, false)));
      levelConfig = {typeCount: 5}; boardMechanics = {};
      testCells.forEach(([r,c]) => board[r][c] = makeTile(0,r,c,false));
      updateDailyTaskProgress = updateChocolateBoxProgress = spawnClearFx = triggerComboBanner =
        updateObjectiveProgress = addSpecialBirthFx = playMatchClearSfx = syncBoardLayers =
        updateHudStats = function() {};
      resolveBlockers = function() { return {protectedKeys: {}, damaged: []}; };
      expandCakeBombBoard = function() {};
      var info = computeMatchInfo();
      var key = Object.keys(info.creations).find(k => info.creations[k].kind === testKind);
      if (!key) throw Error("expected creation " + testKind);
      processClearPhase(false);
      var p = splitKey(key), tile = board[p.row][p.col];
      finishClearAndDrop();
      var retained = board[tile.row][tile.col] === tile && !tile.dying &&
        tile.special && tile.special.kind === testKind;
      var afterGravity = gameState;
      addShake = playSynthChime = addRocketTrail = addBlastRing = addFloatText = spawnPopFx =
        spendGameMove = addColorBombBeams = playColorBombSfx = addJellyFishTargets = function() {};
      var neighbor = board[tile.row][tile.col + 1] || board[tile.row][tile.col - 1];
      if (testKind === "color-bomb") activateColorBomb(tile, neighbor, true);
      else activateSpecialSwap(tile, neighbor);
      return {retained: Boolean(retained), afterGravity, activated: Boolean(tile.dying),
        afterSwap: gameState};
    })()`, game);
    assert.equal(result.retained, true, kind + " must remain after creation and gravity");
    assert.equal(result.afterGravity, "fall", kind + " must continue to gravity, not auto-fire");
    assert.equal(result.activated, true, kind + " must activate on a later swap");
    assert.equal(result.afterSwap, "clear");
  });
});
