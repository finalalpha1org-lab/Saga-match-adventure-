const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const configSource = fs.readFileSync(path.join(root, "config.js"), "utf8");
const engineSource = fs.readFileSync(path.join(root, "game-engine.js"), "utf8");
const gameSource = fs.readFileSync(path.join(root, "main.js"), "utf8");

function createGame() {
  const storage = new Map();
  const game = vm.createContext({
    console, Date, Error, JSON, Map, Math, Number, Object, Promise, RegExp,
    Set, String, Array, Uint8Array, Int16Array,
    localStorage: {
      getItem(key) { return storage.has(key) ? storage.get(key) : null; },
      setItem(key, value) { storage.set(key, String(value)); }
    },
    window: { addEventListener() {}, navigator: {} },
    document: { hidden: false, getElementById() { return null; }, addEventListener() {} },
    requestAnimationFrame() { return 1; }, cancelAnimationFrame() {}, setTimeout, clearTimeout
  });
  vm.runInContext(configSource, game, { filename: "config.js" });
  vm.runInContext(engineSource, game, { filename: "game-engine.js" });
  vm.runInContext(gameSource, game, { filename: "main.js" });
  return game;
}

test("five-level difficulty beats alternate relief, build, and hard levels deterministically", () => {
  const game = createGame();
  const pacing = vm.runInContext(`[1, 2, 3, 4, 5, 6, 10, 11].map(function (level) {
    return getLevelPacing(level).kind;
  })`, game);
  assert.deepEqual(Array.from(pacing), ["relief", "relief", "build", "spike", "relief", "relief", "relief", "relief"]);
  const configs = vm.runInContext(`({
    relief: getLevelConfig(1),
    build: getLevelConfig(3),
    hard: getLevelConfig(4),
    specialRelief: getLevelConfig(5)
  })`, game);
  assert.ok(configs.relief.moves > configs.build.moves);
  assert.ok(configs.hard.target > configs.build.target);
  assert.equal(configs.hard.moves, configs.build.moves - 2);
  assert.equal(configs.relief.typeCount, 4);
  assert.equal(configs.hard.typeCount, 6);
  assert.equal(configs.specialRelief.typeCount, 4);
  assert.equal(configs.specialRelief.seedSpecials, true);
});

test("content overrides and reusable board templates are deterministic", () => {
  const game = createGame();
  const info = vm.runInContext(`({
    template50: getBoardTemplateId(50, 9),
    template51: getBoardTemplateId(51, 9),
    template100: getBoardTemplateId(100, 9),
    holes50: Array.from(buildBoardGeometry(50, 9)).filter(function (value) { return value === 0; }).length,
    holes51: Array.from(buildBoardGeometry(51, 9)).filter(function (value) { return value === 0; }).length,
    config: getLevelConfig(50),
    level100: getLevelConfig(100)
  })`, game);
  assert.equal(info.template50, "paired-islands");
  assert.equal(info.template51, "cross-channel");
  assert.equal(info.holes50, 4);
  assert.equal(info.holes51, 4);
  assert.equal(info.config.designId, "paired-islands");
  assert.equal(info.config.pacing.kind, "relief");
  assert.equal(info.template100, "open");
  assert.ok(info.level100.moves >= info.level100.minRequiredMovesEstimate);
  assert.equal(info.level100.objectives.find((objective) => objective.type === "collect").remaining, 2);
  assert.equal(info.level100.objectives.find((objective) => objective.type === "crush").remaining, 32);
  assert.equal(info.level100.objectives.find((objective) => objective.type === "blocker").remaining, 12);
});

test("the Letterlight Library, Starball Stadium, and Number Observatory add themed match pools and story beats", () => {
  const game = createGame();
  const worlds = vm.runInContext(`[
    { campaign: 1501, theme: "alphabet", story: "story-world-alphabet", expected: 4 },
    { campaign: 1601, theme: "sports", story: "story-world-sports", expected: 3 },
    { campaign: 1701, theme: "numbers", story: "story-world-numbers", expected: 10 }
  ].map(function (entry) {
    var stage = stageForCampaignLevel(entry.campaign);
    var level = getLevelConfig(stage);
    var story = getStoryForLevel(stage);
    return { campaign: level.campaignLevel, theme: level.theme, typeCount: level.typeCount,
      pool: CFG.tileThemes[level.theme].map(function (tile) { return tile.asset; }),
      storyId: story && story.id, storyText: story && story.text, storyTip: story && story.tip };
  })`, game);
  const decoded = JSON.parse(JSON.stringify(worlds));
  const expectedAssets = [
    ["alphabet_a", "alphabet_b", "alphabet_c", "alphabet_d"],
    ["sports_football", "sports_basketball", "sports_cricket"],
    Array.from({ length: 10 }, (_, digit) => "number_" + digit)
  ];
  decoded.forEach((world, index) => {
    const campaign = [1501, 1601, 1701][index];
    assert.equal(world.campaign, campaign);
    assert.equal(world.theme, ["alphabet", "sports", "numbers"][index]);
    assert.deepEqual(world.pool, expectedAssets[index]);
    assert.ok(world.typeCount <= world.pool.length, "every match type needs a unique visual identity");
    assert.equal(world.storyId, ["story-world-alphabet", "story-world-sports", "story-world-numbers"][index]);
    assert.ok(world.storyText.length > 40);
    assert.match(world.storyTip, /NEW MATCH SET/);
  });
});

test("reported 51–100 relief levels keep diagonal gravity off their easy open layouts", () => {
  const game = createGame();
  const result = vm.runInContext(`
    [82, 93, 94, 97, 99].map(function (level) {
      var config = getLevelConfig(level);
      return { level: level, template: getBoardTemplateId(level, 9), moves: config.moves,
        minimum: config.minRequiredMovesEstimate, diagonal: config.diagonalGravity, bias: config.diagonalGravityBias,
        columns: config.collectibleColumns, dropRow: config.collectibleStartRow || 0,
        blockersDisabled: getLevelDesign(level).disableRandomBlockers,
        objectiveTypes: config.objectives.map(function (objective) { return objective.type; }),
        crushAmount: config.objectives.find(function (objective) { return objective.type === "crush"; }).remaining,
        blockerAmount: config.objectives.find(function (objective) { return objective.type === "blocker"; }).remaining };
    });
  `, game);
  for (const level of result) {
    assert.equal(level.template, "open");
    assert.ok(level.moves >= level.minimum, `level ${level.level} moves must cover its estimated minimum`);
    assert.equal(level.diagonal, false);
    assert.ok(["left", "right"].includes(level.bias));
    assert.deepEqual(Array.from(level.columns), [4]);
    assert.equal(level.dropRow, 0, "collectibles should not be authored directly above the exit");
    assert.equal(level.blockersDisabled, true);
    assert.deepEqual(Array.from(level.objectiveTypes), ["crush", "blocker", "collect"]);
    assert.equal(level.crushAmount, 36);
    const expectedBlockers = { 82: 7, 93: 6, 94: 7, 97: 8, 99: 7 };
    assert.equal(level.blockerAmount, expectedBlockers[level.level]);
  }
});

test("levels 80–100 use tuned move budgets and added blocker objectives", () => {
  const game = createGame();
  const levels = vm.runInContext(`[80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 94, 95, 96, 97, 98, 99, 100].map(function (number) {
    var config = getLevelConfig(number);
    var blocker = config.objectives.find(function (objective) { return objective.type === "blocker"; });
    return { level: number, moves: config.moves, minimum: config.minRequiredMovesEstimate,
      blockerCount: blocker && blocker.remaining };
  })`, game);
  const expectedBlockers = [8, 6, 7, 6, 6, 7, 5, 5, 5, 6, 7, 8, 7, 7, 11, 6, 8, 7, 7, 12];
  assert.deepEqual(Array.from(levels, (level) => level.blockerCount), expectedBlockers);
  for (const level of levels) {
    assert.ok(level.moves >= level.minimum, `level ${level.level} needs at least its estimated move budget`);
    assert.ok(level.moves <= 40, `level ${level.level} move budget should remain bounded`);
  }
});

test("level validator repairs topology and keeps moves/objectives feasible across the campaign", () => {
  const game = createGame();
  const result = vm.runInContext(`(function () {
    var bad = { level: 82, campaignLevel: 82, moves: 1, objectives: [
      { type: "collect", remaining: 99 }, { type: "score", amount: 1000, remaining: 1000 }
    ], topology: new Uint8Array(81) };
    var repaired = validateLevel(bad);
    var sampleLevels = [1, 30, 80, 104, 1000, 10001, 20000];
    return { repaired: repaired, samples: sampleLevels.map(function (number) { return getLevelConfig(number); }) };
  })()`, game);
  assert.ok(result.repaired.playableCellCount >= 9);
  assert.ok(result.repaired.objectives.find((objective) => objective.type === "collect").remaining <= result.repaired.playableColumns);
  assert.ok(result.repaired.moves >= result.repaired.minRequiredMovesEstimate);
  for (const level of result.samples) {
    assert.ok(level.playableCellCount >= 9, `level ${level.level} needs enough playable cells`);
    assert.ok(level.moves >= level.minRequiredMovesEstimate, `level ${level.level} move budget is too low`);
    for (const objective of level.objectives.filter((item) => item.type === "collect" || item.type === "rainbow")) {
      assert.ok(objective.remaining <= level.playableColumns, `level ${level.level} basket count exceeds columns`);
    }
  }
});

test("100-trial tuning bonuses add deterministic move slack to empirically underwinning levels", () => {
  const game = createGame();
  const result = vm.runInContext(`[53, 54, 57, 69, 74, 89].map(function (number) {
    var level = getLevelConfig(number);
    return [number, level.validationMoveBonus, level.moves, level.minRequiredMovesEstimate];
  })`, game);
  assert.deepEqual(Array.from(result, (row) => Array.from(row)), [
    [53, 4, 23, 19], [54, 16, 37, 21], [57, 11, 32, 19], [69, 12, 32, 20],
    [74, 16, 37, 21], [89, 9, 31, 22]
  ]);
  const lateBonuses = vm.runInContext(`[103, 109, 113, 114, 119, 123, 124, 130, 131, 136, 143, 148, 149].map(function (number) {
    var level = getLevelConfig(number);
    return [number, level.validationMoveBonus, level.moves];
  })`, game);
  assert.deepEqual(Array.from(lateBonuses, (row) => Array.from(row)), [
    [103, 0, 25], [109, 0, 25], [113, 1, 26], [114, 0, 26], [119, 0, 26],
    [123, 0, 25], [124, 0, 25], [130, 0, 25], [131, 0, 25], [136, 0, 26],
    [143, 0, 27], [148, 0, 26], [149, 0, 26]
  ]);
  const validatedBudgets = vm.runInContext(`[104, 105, 106, 512].map(function (number) {
    var level = getLevelConfig(number);
    return [number, level.moves];
  })`, game);
  assert.deepEqual(Array.from(validatedBudgets, (row) => Array.from(row)), [
    [104, 32], [105, 16], [106, 18], [512, 40]
  ]);
  const nextChapterBonuses = vm.runInContext(`[154, 158, 159, 169, 174, 184, 194, 199].map(function (number) {
    var level = getLevelConfig(number);
    return [number, level.validationMoveBonus, level.moves];
  })`, game);
  assert.deepEqual(Array.from(nextChapterBonuses, (row) => Array.from(row)), [
    [154, 0, 26], [158, 1, 31], [159, 0, 30], [169, 0, 31],
    [174, 0, 30], [184, 0, 32], [194, 0, 32], [199, 0, 32]
  ]);
});

test("levels 104–106 start with both visible vegetable baskets for their x2 objectives", () => {
  const game = createGame();
  const states = vm.runInContext(`[104, 105, 106].map(function (number) {
    activeLevel = number;
    levelRandom = createSeededRandom((Math.imul(number, 2654435761) ^ 0x51A7E) >>> 0);
    boardSize = boardSizeForLevel(number);
    levelConfig = getLevelConfig(number);
    boardStageIndex = 0;
    resetBoardLayers(levelConfig.topology || buildBoardGeometry(number, boardSize));
    movesLeft = levelConfig.moves;
    boardFences = {};
    setupBoardFences();
    setupBoardMechanics();
    initBoard();
    applyBlockers();
    seedBlueprintSpecials();
    seedLevelSpecialPair();
    ensureBlockerObjectives();
    spawnCollectibles();
    var pressurePlaced = surroundCollectiblesWithBreakableBlockers();
    ensureBlockerObjectives();
    applyPreLevelBoosters();
    reconcileCollectibleBaskets();
    var baskets = [];
    for (var row = 0; row < boardSize; row++) for (var col = 0; col < boardSize; col++) {
      var tile = board[row][col];
      if (tile && tile.collectible) {
        var adjacentBreakables = 0;
        for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          var neighbor = board[row + dr] && board[row + dr][col + dc];
          if (neighbor && neighbor.blocker && !neighbor.blocker.indestructible && neighbor.blocker.kind !== "bobber") {
            adjacentBreakables++;
          }
        }
        var lane = traceBasketLane(row, col);
        var pathGateCount = lane.blockers.filter(function (blocker) { return blocker.distance >= 1; }).length;
        baskets.push({ row: row, col: col, asset: tile.collectibleAsset,
          clearExit: lane.exits, adjacentBreakables: adjacentBreakables, pathGateCount: pathGateCount });
      }
    }
    var unbreakableCount = 0;
    for (var ur = 0; ur < boardSize; ur++) for (var uc = 0; uc < boardSize; uc++) {
      var obstacle = board[ur][uc];
      if (obstacle && obstacle.blocker && obstacle.blocker.indestructible) unbreakableCount++;
    }
    return { level: number, objective: levelConfig.objectives.filter(function (item) {
      return item.type === "collect";
    })[0].remaining, basketsOnBoard: basketsOnBoard, pending: basketsPendingSpawn,
    pressurePlaced: pressurePlaced, unbreakableCount: unbreakableCount, baskets: baskets };
  })`, game);
  const decoded = JSON.parse(JSON.stringify(states));
  for (const level of decoded) {
    assert.equal(level.objective, 2, `level ${level.level} should require two baskets`);
    assert.equal(level.basketsOnBoard, 2, `level ${level.level} should show both baskets`);
    assert.equal(level.pending, 0, `level ${level.level} must not hide a basket in the pending queue`);
    assert.deepEqual(level.baskets.map(({ asset, clearExit }) => ({ asset, clearExit })), [
      { asset: "basket_vegetable", clearExit: true },
      { asset: "basket_vegetable", clearExit: true }
    ]);
  }
  const hard104 = decoded.find((level) => level.level === 104);
  assert.ok(hard104.baskets.every((basket) => basket.pathGateCount > 0),
    "hard-level baskets need an early, clearable gate before the bottom exit");
  assert.equal(decoded.find((level) => level.level === 105).pressurePlaced, 0,
    "relief levels keep their easier basket access");
  assert.equal(decoded.find((level) => level.level === 105).unbreakableCount, 0,
    "procedural unbreakables stay disabled below Level 500");
  assert.equal(decoded.find((level) => level.level === 104).unbreakableCount, 0);
  assert.equal(decoded.find((level) => level.level === 106).unbreakableCount, 0);
});

test("procedural unbreakable patterns use a sparse deterministic 500+ cadence and safe symmetric shapes", () => {
  const game = createGame();
  const states = vm.runInContext(`[500, 501, 550, 551].map(function (number) {
    activeLevel = number;
    levelRandom = createSeededRandom((Math.imul(number, 2654435761) ^ 0x51A7E) >>> 0);
    boardSize = boardSizeForLevel(number);
    levelConfig = getLevelConfig(number);
    resetBoardLayers(levelConfig.topology || buildBoardGeometry(number, boardSize));
    boardFences = {};
    setupBoardFences();
    setupBoardMechanics();
    initBoard();
    applyBlockers();
    ensureBlockerObjectives();
    spawnCollectibles();
    surroundCollectiblesWithBreakableBlockers();
    ensureBlockerObjectives();
    sfx = function () {};
    seedProceduralUnbreakables();
    reconcileCollectibleBaskets();
    var walls = [];
    for (var row = 0; row < boardSize; row++) for (var col = 0; col < boardSize; col++) {
      var tile = board[row][col];
      if (tile && tile.blocker && tile.blocker.proceduralUnbreakable) walls.push([row, col]);
    }
    return { level: number, enabled: shouldUseUnbreakablePattern(number), walls: walls,
      kinds: walls.map(function (cell) { return board[cell[0]][cell[1]].blocker.kind; }),
      symmetric: walls.every(function (cell) { return walls.some(function (other) {
        return other[0] === cell[0] && other[1] === boardSize - 1 - cell[1];
      }); }), legal: hasPossibleMove(), safeLanes: hasUnbreakableSafeBasketRoutes() };
  })`, game);
  const decoded = JSON.parse(JSON.stringify(states));
  for (const state of decoded) {
    assert.equal(state.enabled, state.level === 500 || state.level === 550);
    if (state.enabled) {
      assert.ok(state.walls.length >= 3, `level ${state.level} should place a geometric pattern`);
      assert.ok(state.kinds.every((kind) => ["stone", "steel", "obsidian"].includes(kind)));
      assert.equal(state.symmetric, true, `level ${state.level} pattern should be mirrored`);
      assert.equal(state.legal, true);
      assert.equal(state.safeLanes, true, "pattern must preserve enough independent basket routes");
    } else assert.equal(state.walls.length, 0, `level ${state.level} is off cadence`);
  }
  assert.equal(vm.runInContext("shouldUseUnbreakablePattern(600)", game), true);
});

test("procedural unbreakables resist match damage, gravity, and hammer removal", () => {
  const game = createGame();
  const state = vm.runInContext(`(function () {
    activeLevel = 506; boardSize = 9;
    levelConfig = getLevelConfig(activeLevel);
    resetBoardLayers(buildBoardGeometry(activeLevel, boardSize));
    board = Array.from({ length: boardSize }, function (_, row) {
      return Array.from({ length: boardSize }, function (_, col) { return makeTile((row + col) % 5, row, col, false); });
    });
    var wall = board[4][4];
    wall.blocker = { kind: "obsidian", hits: 1, maxHits: 1, indestructible: true, proceduralUnbreakable: true };
    blockerDamageSeen = {}; blockerDamageMultiplierKeys = {}; blockerHitMultiplier = 1;
    specialBlastHitKeys = {};
    var clear = {}; clear[keyOf(4, 4)] = true;
    var damage = resolveBlockers(clear);
    showToast = function () {};
    var hammer = applyHammer(4, 4);
    return { hits: wall.blocker.hits, blocked: Boolean(damage.protectedKeys[keyOf(4, 4)]),
      hammer, immovable: isImmovable(wall), gravityBarrier: isGravityBarrier(wall, 4, 4) };
  })()`, game);
  assert.deepEqual(JSON.parse(JSON.stringify(state)), {
    hits: 1, blocked: true, hammer: false, immovable: true, gravityBarrier: true
  });
});

test("basket conservation preserves distinct collect and rainbow objectives", () => {
  const game = createGame();
  const counts = vm.runInContext(`(function () {
    activeLevel = 82;
    boardSize = 9;
    levelConfig = getLevelConfig(activeLevel);
    levelConfig.objectives = [
      { type: "collect", remaining: 1 }, { type: "rainbow", remaining: 2 }
    ];
    resetBoardLayers(buildBoardGeometry(activeLevel, boardSize));
    board = Array.from({ length: boardSize }, function (_, row) {
      return Array.from({ length: boardSize }, function (_, col) {
        return isPlayableCell(row, col) ? makeTile((row + col) % levelConfig.typeCount, row, col, false) : null;
      });
    });
    spawnCollectibles();
    var result = { collect: 0, rainbow: 0, board: countBasketsOnBoard(), pending: basketsPendingSpawn };
    for (var r = 0; r < boardSize; r++) for (var c = 0; c < boardSize; c++) {
      var tile = board[r][c];
      if (tile && tile.collectible) result[tile.itemType]++;
    }
    return result;
  })()`, game);
  assert.deepEqual(JSON.parse(JSON.stringify(counts)), { collect: 1, rainbow: 2, board: 3, pending: 0 });
});

test("basket conservation relocates drops whose gravity exit is blocked", () => {
  const game = createGame();
  const result = vm.runInContext(`(function () {
    activeLevel = 82;
    boardSize = 9;
    levelConfig = getLevelConfig(activeLevel);
    levelConfig.objectives = [{ type: "collect", remaining: 1 }];
    resetBoardLayers(buildBoardGeometry(activeLevel, boardSize));
    board = Array.from({ length: boardSize }, function (_, row) {
      return Array.from({ length: boardSize }, function (_, col) {
        return makeTile((row + col) % levelConfig.typeCount, row, col, false);
      });
    });
    board[3][4] = makeCollectible(3, 4, "collect");
    board[4][4].blocker = { kind: "chocolate", hits: 1 };
    reconcileCollectibleBaskets();
    var located = null;
    for (var r = 0; r < boardSize; r++) for (var c = 0; c < boardSize; c++) {
      if (board[r][c] && board[r][c].collectible) located = { row: r, col: c };
    }
    return { located: located, count: countBasketsOnBoard(), pending: basketsPendingSpawn,
      exits: located && basketLaneHasClearExit(located.row, located.col) };
  })()`, game);
  assert.equal(result.count, 1);
  assert.equal(result.pending, 0);
  assert.equal(result.exits, true);
  assert.deepEqual(JSON.parse(JSON.stringify(result.located)), { row: 3, col: 4 },
    "a collectible can wait above a clearable blocker instead of being relocated or disappearing");
});

test("collectibles route diagonally around an indestructible pyramid without removing blocker goals", () => {
  const game = createGame();
  const result = vm.runInContext(`(function () {
    activeLevel = 950;
    boardSize = 9;
    levelConfig = getLevelConfig(activeLevel);
    levelConfig.objectives = [
      { type: "collect", remaining: 1 }, { type: "blocker", kind: "bobber", remaining: 4 }
    ];
    var openTopology = new Uint8Array(BOARD_CELL_COUNT);
    openTopology.fill(1);
    resetBoardLayers(openTopology);
    board = Array.from({ length: boardSize }, function () {
      return Array.from({ length: boardSize }, function () { return null; });
    });
    board[2][4] = makeCollectible(2, 4, "collect");
    [[4,4],[5,3],[5,4],[5,5]].forEach(function (cell) {
      board[cell[0]][cell[1]] = makeTile(0, cell[0], cell[1], false);
      board[cell[0]][cell[1]].blocker = { kind: "bobber", hits: 1, indestructible: true };
    });
    levelConfig.moves = 11;
    movesLeft = 11;
    var beforeGoal = levelConfig.objectives[1].remaining;
    var route = traceBasketLane(2, 4);
    var diagonalPyramidBypass = route.path.some(function (cell, index) {
      var previous = index === 0 ? { row: 2, col: 4 } : route.path[index - 1];
      return Math.abs(cell.col - previous.col) === 1;
    });
    var gravity = GAME_ENGINE.applyGravityAndRefill(boardEngineState(), {
      isImmovable: isImmovable,
      isGravityBarrier: isGravityBarrier,
      collectibleGravityDestination: collectibleGravityDestination,
      spawnTile: function () { return null; }
    });
    var diagonalMove = gravity.moves.some(function (move) {
      return move.tile.collectible && Math.abs(move.col - move.fromCol) === 1 &&
        Math.abs(move.row - move.fromRow) === 1;
    });
    var remainingWalls = 0;
    for (var r = 0; r < boardSize; r++) for (var c = 0; c < boardSize; c++) {
      var tile = board[r][c];
      if (tile && tile.blocker && tile.blocker.indestructible) remainingWalls++;
    }
    auditAndRepairActiveObjectives(true);
    return { exits: route.exits, distance: route.distance, diagonalMove: diagonalMove,
      remainingWalls: remainingWalls, diagonalPyramidBypass: diagonalPyramidBypass,
      beforeGoal: beforeGoal, afterGoal: levelConfig.objectives[1].remaining, moves: levelConfig.moves };
  })()`, game);
  assert.equal(result.exits, true);
  assert.ok(result.distance >= 4);
  assert.equal(result.diagonalMove, true);
  assert.equal(result.remainingWalls, 4);
  assert.equal(result.diagonalPyramidBypass, true);
  assert.equal(result.afterGoal, result.beforeGoal);
  assert.equal(result.moves, 11, "runtime QA must not grant moves as a difficulty shortcut");
});

test("blocker objective placement preserves every live basket drop path", () => {
  const game = createGame();
  const result = vm.runInContext(`(function () {
    activeLevel = 82;
    boardSize = 9;
    levelConfig = getLevelConfig(activeLevel);
    levelConfig.objectives = [
      { type: "collect", remaining: 1 }, { type: "blocker", kind: "chocolate", remaining: 1 }
    ];
    resetBoardLayers(buildBoardGeometry(activeLevel, boardSize));
    board = Array.from({ length: boardSize }, function (_, row) {
      return Array.from({ length: boardSize }, function (_, col) {
        return makeTile((row + col) % levelConfig.typeCount, row, col, false);
      });
    });
    board[5][4] = makeCollectible(5, 4, "collect");
    ensureBlockerObjectives();
    var pathBlockers = [];
    for (var row = 5; row < boardSize; row++) {
      var tile = board[row][4];
      if (tile && tile.blocker) pathBlockers.push(row);
    }
    return { pathBlockers: pathBlockers, clearExit: basketLaneHasClearExit(5, 4),
      blockers: countBlockerKind("chocolate") };
  })()`, game);
  assert.deepEqual(Array.from(result.pathBlockers), []);
  assert.equal(result.clearExit, true);
  assert.equal(result.blockers, 1);
});

test("collectibles start upstream and travel a meaningful distance before reaching the exit", () => {
  const game = createGame();
  vm.runInContext(`
    activeLevel = 82;
    boardSize = 9;
    levelConfig = getLevelConfig(activeLevel);
    resetBoardLayers(buildBoardGeometry(activeLevel, boardSize));
    board = Array.from({ length: boardSize }, function (_, row) {
      return Array.from({ length: boardSize }, function (_, col) {
        return makeTile((row + col) % levelConfig.typeCount, row, col, false);
      });
    });
    spawnCollectibles();
  `, game);
  const location = vm.runInContext(`(function () {
    for (var row = 0; row < boardSize; row++) for (var col = 0; col < boardSize; col++) {
      if (board[row][col] && board[row][col].collectible) {
        var basket = board[row][col];
        var lane = traceBasketLane(row, col);
        return { row: row, col: col, lane: lane, gateSeeded: basket.pathGateSeeded,
          gateCount: lane.blockers.filter(function (blocker) { return blocker.kind === "ice"; }).length,
          minDistance: minimumBasketDropDistance() };
      }
    }
    return null;
  })()`, game);
  assert.ok(location.row <= 1, "the drop should begin on an upper lane, not near the exit");
  assert.ok(location.lane.distance >= location.minDistance, "the drop needs several real gravity steps");
  assert.equal(location.lane.exits, true);
  assert.equal(location.gateSeeded, true, "a basket must be gated by a clearable path blocker");
  assert.ok(location.gateCount >= 1, "a first match must not carry the basket straight to the exit");
});

test("late rainbow targets spawn in distinct exit lanes instead of stacking at the board top", () => {
  const game = createGame();
  const result = vm.runInContext(`(function () {
    activeLevel = 512;
    levelRandom = createSeededRandom(512);
    boardSize = boardSizeForLevel(activeLevel);
    levelConfig = getLevelConfig(activeLevel);
    resetBoardLayers(levelConfig.topology);
    boardFences = {};
    setupBoardFences();
    setupBoardMechanics();
    board = Array.from({ length: boardSize }, function (_, row) {
      return Array.from({ length: boardSize }, function (_, col) {
        return isPlayableCell(row, col)
          ? makeTile((row + col) % levelConfig.typeCount, row, col, false) : null;
      });
    });
    spawnCollectibles();
    var baskets = [];
    for (var row = 0; row < boardSize; row++) for (var col = 0; col < boardSize; col++) {
      if (board[row][col] && board[row][col].collectible) {
        baskets.push({ row: row, col: col, clearExit: basketLaneHasClearExit(row, col) });
      }
    }
    return baskets;
  })()`, game);
  const baskets = JSON.parse(JSON.stringify(result));
  assert.equal(baskets.length, 2, "Level 512 uses two planned rainbow drops to keep the late challenge winnable");
  assert.equal(new Set(baskets.map((basket) => basket.col)).size, 2);
  assert.ok(baskets.every((basket) => basket.row <= 1 && basket.clearExit),
    "late drops should spawn upstream and traverse the board rather than start at the exit");
});

test("levels 104–106 and 512 keep live goal counters aligned and coins nonnegative", () => {
  const game = createGame();
  const states = vm.runInContext(`[104, 105, 106, 512].map(function (number) {
    save = defaultSave();
    save.coins = 0;
    activeLevel = number;
    levelRandom = createSeededRandom((Math.imul(number, 2654435761) ^ 0x51A7E) >>> 0);
    boardSize = boardSizeForLevel(number);
    levelConfig = getLevelConfig(number);
    boardStageIndex = 0;
    var stage = levelConfig.boardStages && levelConfig.boardStages[0];
    if (stage && stage.objectives) levelConfig.objectives = cloneStageObjectives(stage.objectives);
    resetBoardLayers(stage ? stage.topology.slice() : levelConfig.topology || buildBoardGeometry(number, boardSize));
    movesLeft = levelConfig.moves;
    timeLeft = levelConfig.timerSecs || 0;
    boardFences = {};
    setupBoardFences();
    setupBoardMechanics();
    initBoard();
    applyBlockers();
    seedBlueprintSpecials();
    seedLevelSpecialPair();
    spawnCollectibles();
    surroundCollectiblesWithBreakableBlockers();
    ensureBlockerObjectives();
    applyPreLevelBoosters();
    reconcileCollectibleBaskets();
    auditAndRepairActiveObjectives(true);
    recalculateGoalsLeft();
    var expectedGoals = levelConfig.objectives.filter(function (objective) {
      return objective.type === "score" ? score < objective.amount : Number(objective.remaining) > 0;
    }).length;
    return { level: number, goalsLeft: goalsLeft, expectedGoals: expectedGoals, coins: save.coins,
      hasPossibleMove: hasPossibleMove(), baskets: countBasketsOnBoard() };
  })`, game);
  for (const state of states) {
    assert.equal(state.goalsLeft, state.expectedGoals, `level ${state.level} goal HUD must match active objectives`);
    assert.ok(state.coins >= 0, `level ${state.level} must not begin with a negative coin balance`);
    assert.equal(state.hasPossibleMove, true, `level ${state.level} must start with a legal move`);
  }
  assert.equal(states[0].baskets, 2);
  assert.equal(states[1].baskets, 2);
  assert.equal(states[2].baskets, 2);
  assert.equal(states[3].baskets, 2);
});

test("late boss chapters expand into three scrolling expedition sections", () => {
  const game = createGame();
  const stages = vm.runInContext(`({
    level50: getLevelConfig(stageForCampaignLevel(50)),
    level1000: getLevelConfig(stageForCampaignLevel(1000))
  })`, game);
  assert.equal(stages.level50.boardStages.length, 2);
  assert.equal(stages.level1000.boardStages.length, 3);
  assert.equal(stages.level1000.boardExpedition, true);
  assert.deepEqual(Array.from(stages.level1000.boardStages, (stage) => stage.name), [
    "Guardian's Gate", "Gravity Rift", "Clockwork Crown"
  ]);
  assert.equal(stages.level1000.boardStages[2].gravity[36], 3);
});

test("campaign shape families progress from silhouettes to split-flow and mechanical masks", () => {
  const game = createGame();
  const families = vm.runInContext(`(function () {
    function ids(start, end) {
      var found = {};
      for (var level = start; level <= end; level++) found[getBoardTemplateId(level, boardSizeForLevel(level))] = true;
      return Object.keys(found);
    }
    return {
      early: ids(16, 40),
      split: ids(41, 80),
      mechanical: ids(81, 150),
      heartCells: Array.from(buildBoardGeometry(16, 6)).filter(function (cell) { return cell; }).length,
      maxCells: Array.from(buildBoardGeometry(85, 9)).filter(function (cell) { return cell; }).length
    };
  })()`, game);
  assert.ok(families.early.some((id) => ["heart", "pyramid", "ring", "crown", "butterfly", "paired-islands"].includes(id)));
  assert.ok(families.split.some((id) => ["twin-island", "split-flow", "wings"].includes(id)));
  assert.ok(families.mechanical.some((id) => ["asymmetric", "zig-zag", "stair-step", "star", "hourglass"].includes(id)));
  assert.ok(families.heartCells > 0 && families.heartCells < 36);
  assert.ok(families.maxCells > 0 && families.maxCells < 81);
  [16, 41, 81, 150].forEach((level) => {
    const mask = vm.runInContext(`Array.from(buildBoardGeometry(${level}, boardSizeForLevel(${level})))`, game);
    assert.equal(mask.length, 81);
    assert.ok(mask.some((cell) => cell === 0));
    assert.ok(mask.some((cell) => cell === 1));
  });
});

test("iconic heart, crown, butterfly, star, and hourglass masks preserve bilateral symmetry", () => {
  const game = createGame();
  const masks = vm.runInContext(`(function () {
    var samples = [
      { level: 31, id: "heart" }, { level: 32, id: "crown" },
      { level: 33, id: "butterfly" }, { level: 82, id: "star" },
      { level: 83, id: "hourglass" }
    ];
    return samples.map(function (sample) {
      CFG.levelDesign.overrides[String(sample.level)] = { template: sample.id };
      var size = boardSizeForLevel(sample.level);
      var mask = buildBoardGeometry(sample.level, size);
      var symmetric = true;
      for (var row = 0; row < size; row++) for (var col = 0; col < size; col++) {
        if (mask[boardIndex(row, col)] !== mask[boardIndex(row, size - 1 - col)]) symmetric = false;
      }
      return { id: sample.id, symmetric: symmetric, playable: Array.from(mask).filter(Boolean).length };
    });
  })()`, game);
  assert.ok(Array.from(masks).every((mask) => mask.symmetric && mask.playable > 0));
});

test("campaign now extends to 20,000 generated levels with repeatable biome arcs", () => {
  const game = createGame();
  const result = vm.runInContext(`(function () {
    var campaigns = [10001, 10050, 10051, 15000, 20000];
    return {
      total: CFG.levels.totalLevels,
      eventTotal: REMIX_EVENT_LEVELS.length,
      oldEventTotal: buildLegacyRemixEventLevels().length,
      legacyBoundaryCampaign: campaignLevelForStage(10100),
      firstExpansionStage: stageForCampaignLevel(10001),
      legacyEventsStable: JSON.stringify(REMIX_EVENT_LEVELS.slice(0, 100)) === JSON.stringify(buildLegacyRemixEventLevels()),
      newEventsAfterLegacy: REMIX_EVENT_LEVELS.slice(100).every(function (stage) { return stage > 10100; }),
      campaignTotal: CFG.levels.mainCampaignLevels,
      stages: campaigns.map(stageForCampaignLevel),
      roundTrips: campaigns.map(function (campaign) {
        return campaignLevelForStage(stageForCampaignLevel(campaign));
      }),
      arcs: [10001, 10011, 10036, 10050, 10051].map(function (campaign) {
        return getEndlessArcData(campaign);
      }),
      lateConfigs: [15000, 20000].map(function (campaign) {
        var stage = stageForCampaignLevel(campaign);
        var first = getLevelConfig(stage);
        var again = getLevelConfig(stage);
        return {
          campaign: first.campaignLevel,
          theme: first.theme,
          realm: first.realmName,
          focus: first.mechanicFocus,
          moves: first.moves,
          target: first.target,
          ceiling: CFG.levels.targetCeiling,
          same: JSON.stringify(first) === JSON.stringify(again),
          template: getBoardTemplateId(stage, boardSizeForLevel(stage))
        };
      })
    };
  })()`, game);
  assert.equal(result.total, 20200);
  assert.equal(result.eventTotal, 200);
  assert.equal(result.oldEventTotal, 100);
  assert.equal(result.legacyBoundaryCampaign, 10000);
  assert.equal(result.firstExpansionStage, 10101);
  assert.equal(result.legacyEventsStable, true);
  assert.equal(result.newEventsAfterLegacy, true);
  assert.equal(result.campaignTotal, 20000);
  assert.deepEqual(Array.from(result.roundTrips), [10001, 10050, 10051, 15000, 20000]);
  assert.ok(Array.from(result.stages).every((stage) => stage >= 1 && stage <= 20200));
  assert.equal(result.arcs[0].name, "Sunken Clockwork");
  assert.equal(result.arcs[0].chapterLevel, 1);
  assert.equal(result.arcs[1].chapterLevel, 11);
  assert.equal(result.arcs[2].chapterLevel, 36);
  assert.equal(result.arcs[3].chapterLevel, 50);
  assert.equal(result.arcs[4].number, result.arcs[0].number + 1);
  assert.ok(result.lateConfigs.every((level) => level.same && level.campaign > 10000));
  assert.ok(result.lateConfigs.every((level) => level.target <= level.ceiling));
  assert.ok(result.lateConfigs.every((level) => level.moves >= 20));
  assert.ok(result.lateConfigs.every((level) => level.realm && level.focus));
});

test("endless arcs provide discovery, escalation, climax, and restoration dialogue", () => {
  const game = createGame();
  const beats = vm.runInContext(`[10001, 10011, 10036, 10050].map(function (campaign) {
    var stage = stageForCampaignLevel(campaign);
    return getStoryForLevel(stage);
  })`, game);
  assert.deepEqual(Array.from(beats, (beat) => beat.id.split("-").slice(-2).join("-")), [
    "beat-1", "beat-11", "beat-36", "beat-50"
  ]);
  assert.match(beats[0].text, /Sunken Clockwork/);
  assert.match(beats[3].title, /Guardian/);
});

test("level seed reproduces initial candies, blockers, collectibles, and mechanics", () => {
  const game = createGame();
  const boards = vm.runInContext(`(function () {
    function generate() {
      var level = stageForCampaignLevel(10025);
      activeLevel = level;
      levelRandom = createSeededRandom((Math.imul(level, 2654435761) ^ 0x51A7E) >>> 0);
      boardSize = boardSizeForLevel(level);
      levelConfig = getLevelConfig(level);
      resetBoardLayers(buildBoardGeometry(level, boardSize));
      boardFences = {};
      setupBoardFences(); setupBoardMechanics(); initBoard();
      applyBlockers(); spawnCollectibles(); ensureBlockerObjectives(); seedProceduralUnbreakables();
      reconcileCollectibleBaskets(); syncBoardLayers();
      return JSON.stringify({
        board: board.map(function (row) { return row.map(function (tile) {
          return tile && { type: tile.type, blocker: tile.blocker && tile.blocker.kind,
            special: tile.special && tile.special.kind, collectible: tile.collectible };
        }); }),
        conveyors: boardMechanics.conveyors.map(function (belt) { return belt.row; }),
        portals: boardMechanics.teleporters.length
      });
    }
    return [generate(), generate()];
  })()`, game);
  assert.equal(boards[0], boards[1]);
});

test("shuffle recovery can restore a legal move in a sparse but playable board", () => {
  const game = createGame();
  vm.runInContext(`
    boardSize = 5;
    var topology = new Uint8Array(81);
    for (var row = 0; row < boardSize; row++) for (var col = 0; col < boardSize; col++) topology[boardIndex(row, col)] = 1;
    resetBoardLayers(topology);
    board = Array.from({ length: boardSize }, function () { return Array(boardSize).fill(null); });
    boardFences = {};
    levelConfig = { typeCount: 4 };
    tileSize = 40;
    [[0,0,0],[0,4,1],[4,0,2],[4,4,3]].forEach(function (entry) {
      board[entry[0]][entry[1]] = makeTile(entry[2], entry[0], entry[1], false);
    });
    var rescued = forcePlayableCluster();
  `, game);
  assert.equal(vm.runInContext("rescued", game), true);
  assert.equal(vm.runInContext("Object.keys(computeMatchInfo().matched).length", game), 0);
  assert.equal(vm.runInContext("hasPossibleMove()", game), true);
});

test("headless validator CLI returns deterministic machine-readable trials", () => {
  const args = ["tools/validate-levels.js", "--from", "1", "--to", "1", "--trials", "2", "--max-turns", "20", "--json"];
  const first = spawnSync(process.execPath, args, { cwd: root, encoding: "utf8" });
  const second = spawnSync(process.execPath, args, { cwd: root, encoding: "utf8" });
  assert.equal(first.status, 0, first.stderr);
  assert.equal(second.status, 0, second.stderr);
  const result = JSON.parse(first.stdout);
  assert.deepEqual(result, JSON.parse(second.stdout));
  assert.equal(result.length, 1);
  assert.equal(result[0].level, 1);
  assert.equal(result[0].trials, 2);
  assert.equal(result[0].deadlocksOrCrashes, 0);
  assert.equal(result[0].deadlocks, 0);
  assert.ok(result[0].averageMovesLeft > 0);
  assert.ok(result[0].averageMovesUsed > 0);
  assert.equal(result[0].shuffleRecoveries, 0);
  assert.match(result[0].balanceHint, /very easy/);
});

test("failure streak nudging is capped and resets after a win", () => {
  const game = createGame();
  vm.runInContext(`
    save = defaultSave();
    save.levelFailures["42"] = 4;
    var belowThreshold = spawnNudgeChance(42);
    save.levelFailures["42"] = 5;
    var atThreshold = spawnNudgeChance(42);
    save.levelFailures["42"] = 99;
    var capped = spawnNudgeChance(42);
    levelConfig = { objectives: [], target: 1, remixEvent: false, boss: false };
    activeLevel = 42; score = 0; movesLeft = 0;
    CFG.economy.winCoinBase = 0; CFG.economy.winCoinPerLevel = 0; CFG.economy.movesLeftCoinBonus = 0;
    CFG.playerExp.winBase = 0; CFG.playerExp.perMove = 0; CFG.playerExp.perLevel = 0;
    CFG.levels.totalLevels = 0;
  `, game);
  assert.equal(vm.runInContext("belowThreshold", game), 0);
  assert.equal(vm.runInContext("atThreshold", game), 0.03);
  assert.equal(vm.runInContext("capped", game), 0.15);
  vm.runInContext(`
    document.getElementById = function () {
      return { textContent: "", style: {}, classList: { add() {}, remove() {} }, setAttribute() {}, appendChild() {} };
    };
    renderResultStars = function () {};
    sfx = function () {};
    showOverlay = function () {};
    refreshHud = function () {};
    addExp = function () {};
    levelWin();
  `, game);
  assert.equal(vm.runInContext("save.levelFailures[\"42\"] == null", game), true);
});

test("runtime objective repair restores a missing crush target on the active board", () => {
  const game = createGame();
  const result = vm.runInContext(`(function () {
    activeLevel = 500;
    boardSize = 9;
    levelConfig = getLevelConfig(activeLevel);
    resetBoardLayers(levelConfig.topology);
    board = Array.from({ length: boardSize }, function (_, row) {
      return Array.from({ length: boardSize }, function (_, col) {
        return isPlayableCell(row, col) ? makeTile(0, row, col, false) : null;
      });
    });
    levelConfig.objectives = [{ type: "crush", typeIndex: levelConfig.typeCount + 5, remaining: 3 }];
    var fixes = auditAndRepairActiveObjectives();
    var objective = levelConfig.objectives[0];
    return { typeIndex: objective.typeIndex, typeCount: levelConfig.typeCount,
      available: countAvailableCrushTiles(objective.typeIndex), fixes: fixes };
  })()`, game);
  assert.ok(result.typeIndex >= 0 && result.typeIndex < result.typeCount);
  assert.ok(result.available > 0);
  assert.ok(Array.from(result.fixes).some((fix) => String(fix).startsWith("seed-crush:")));
});

test("level QA overrides are applied by the real level loader", () => {
  const game = createGame();
  vm.runInContext(`SAGA_LEVEL_QA_OVERRIDES = { "500": { moves: 60, objectives: [
    { type: "crush", typeIndex: 1, remaining: 4 }
  ] } };`, game);
  const level = vm.runInContext("getLevelConfig(500)", game);
  assert.equal(level.qaOverrideApplied, true);
  assert.equal(level.moves, 60, "safe move overrides must survive the standard difficulty cap");
  assert.deepEqual(JSON.parse(JSON.stringify(level.objectives)), [
    { type: "crush", typeIndex: 1, remaining: 4 }
  ]);
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.ok(html.indexOf("level-qa-overrides.js") < html.indexOf("main.js"),
    "the compact override registry must load before the level loader");
});

test("three-bot QA CLI audits real generated levels and exports compact overrides", () => {
  const temp = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "saga-level-bots-"));
  const reportPath = path.join(temp, "audit.json");
  const patchPath = path.join(temp, "overrides.json");
  const jsPath = path.join(temp, "overrides.js");
  const result = spawnSync(process.execPath, [path.join(root, "tools", "level-bots.js"),
    "--from=500", "--to=501", `--out=${reportPath}`, `--patch-out=${patchPath}`, `--js-out=${jsPath}`],
  { cwd: root, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const summary = JSON.parse(fs.readFileSync(reportPath, "utf8"));
  assert.equal(summary.totalLevels, 2);
  assert.equal(summary.checkedStages, 2);
  assert.equal(summary.configRepairs, 0);
  assert.equal(summary.objectiveAdjustments, 0);
  assert.equal(summary.objectiveGridIssues, 0);
  assert.equal(summary.deadlockIssues, 0);
  assert.deepEqual(JSON.parse(fs.readFileSync(patchPath, "utf8")), {});
  assert.ok(fs.readFileSync(jsPath, "utf8").includes("var SAGA_LEVEL_QA_OVERRIDES = {};") );
  fs.rmSync(temp, { recursive: true, force: true });
});
