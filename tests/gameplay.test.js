const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const configSource = fs.readFileSync(path.join(root, "config.js"), "utf8");
const gameSource = fs.readFileSync(path.join(root, "main.js"), "utf8");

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
});

test("conveyors safely rotate occupied segments around blast-created empty cells", () => {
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
  assert.deepEqual(types, [2, 0, 1, null, 5, 4]);
  const positionsValid = vm.runInContext(`board[2].every(function (tile, col) {
    return !tile || tile.row === 2 && tile.col === col && tile.tx === col * tileSize;
  })`, game);
  assert.equal(positionsValid, true);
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
