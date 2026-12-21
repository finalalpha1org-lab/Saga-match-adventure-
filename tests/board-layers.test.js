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
  vm.runInContext(configSource, context, { filename: "config.js" });
  vm.runInContext(gameSource, context, { filename: "main.js" });
  return context;
}

test("flat typed-array layers encode topology, underlay, foreground, and locks", () => {
  const game = createGame();
  vm.runInContext(`
    boardSize = 3;
    var topology = new Uint8Array(81);
    for (var r = 0; r < boardSize; r++) for (var c = 0; c < boardSize; c++) topology[boardIndex(r, c)] = 1;
    topology[boardIndex(1, 2)] = 0;
    resetBoardLayers(topology);
    board = Array.from({ length: boardSize }, function (_, row) {
      return Array.from({ length: boardSize }, function (_, col) { return makeTile(-1, row, col, false); });
    });
    board[1][1].type = 2;
    board[1][1].special = { kind: "rocket-v" };
    board[1][1].blocker = { kind: "chain", hits: 2 };
    boardMechanics = { conveyors: [{ direction: -1, path: [boardIndex(1, 1)] }] };
    syncBoardLayers();
  `, game);
  assert.equal(vm.runInContext("boardLayers.topology instanceof Uint8Array && boardLayers.underlay instanceof Uint8Array && boardLayers.foreground instanceof Uint8Array && boardLayers.overlays instanceof Uint8Array", game), true);
  assert.equal(vm.runInContext("boardLayers.topology.length", game), 81);
  assert.equal(vm.runInContext("boardLayers.topology[boardIndex(1, 2)]", game), 0);
  assert.equal(vm.runInContext("boardLayers.foreground[boardIndex(1, 1)]", game), 35, "color 3 packed with vertical-rocket code 2");
  assert.equal(vm.runInContext("boardLayers.overlays[boardIndex(1, 1)]", game), 26, "chain type 3 with two lock hits");
  assert.equal(vm.runInContext("boardLayers.underlay[boardIndex(1, 1)]", game), 12, "left belt direction stored beneath the tile");
});

test("gravity diagonally routes around voids and immovable blockers", () => {
  const game = createGame();
  vm.runInContext(`
    boardSize = 3;
    var topology = new Uint8Array(81);
    for (var r = 0; r < boardSize; r++) for (var c = 0; c < boardSize; c++) topology[boardIndex(r, c)] = 1;
    topology[boardIndex(2, 1)] = 0;
    resetBoardLayers(topology);
    levelConfig = { typeCount: 4 };
    boardMechanics = { conveyors: [], cannons: [] };
    cannonSpawnCounts = {};
    tileSize = 40;
    board = Array.from({ length: boardSize }, function (_, row) {
      return Array.from({ length: boardSize }, function (_, col) { return null; });
    });
    board[1][1] = makeTile(1, 1, 1, false);
    var fallingCandy = board[1][1];
    board[2][0] = makeTile(0, 2, 0, false);
    board[2][0].blocker = { kind: "chocolate", hits: 2 };
    finishClearAndDrop();
  `, game);
  assert.equal(vm.runInContext("board[2][2] === fallingCandy", game), true);
  assert.equal(vm.runInContext("board[2][1] === null", game), true);
});

test("multi-stage bosses transition with a short board scroll and preserve specials", () => {
  const game = createGame();
  vm.runInContext(`
    activeLevel = 50;
    boardSize = boardSizeForLevel(activeLevel);
    levelConfig = getLevelConfig(activeLevel);
    boardStageIndex = 0;
    boardPixel = 360;
    tileSize = 40;
    resetBoardLayers(levelConfig.boardStages[0].topology.slice());
    board = Array.from({ length: boardSize }, function (_, row) {
      return Array.from({ length: boardSize }, function (_, col) {
        return isPlayableCell(row, col) ? makeTile((row + col) % 6, row, col, false) : null;
      });
    });
    var preservedSpecial = board[0][0];
    preservedSpecial.special = { kind: "wrapped" };
    refreshHud = renderObjectives = showToast = function () {};
    transitionBoardStage();
  `, game);
  assert.equal(vm.runInContext("levelConfig.boardStages.length", game), 2);
  assert.equal(vm.runInContext("boardStageIndex", game), 1);
  assert.equal(vm.runInContext("board[0][0].special.kind", game), "wrapped");
  assert.equal(vm.runInContext("board[0][0].x", game), 360);
  assert.equal(vm.runInContext("board[0][0].tx", game), 0);
  assert.equal(vm.runInContext("boardLayers.gravity[boardIndex(0, 6)]", game), 1);
  assert.equal(vm.runInContext("boardLayers.portalRoutes[boardIndex(8, 0)]", game), 4);
  assert.equal(vm.runInContext("gameState", game), "stage-transition");
});

test("gravity vectors and linked portal columns are applied during refill", () => {
  const game = createGame();
  vm.runInContext(`
    boardSize = 9;
    resetBoardLayers(buildBoardGeometry(1, boardSize));
    levelConfig = { typeCount: 4 };
    boardMechanics = { conveyors: [], cannons: [] };
    cannonSpawnCounts = {};
    tileSize = 40;
    board = Array.from({ length: boardSize }, function (_, row) {
      return Array.from({ length: boardSize }, function (_, col) {
        var tile = makeTile(0, row, col, false);
        tile.blocker = { kind: "chocolate", hits: 2 };
        return tile;
      });
    });
    var routedCandy = makeTile(3, 8, 0, false);
    board[8][0] = routedCandy;
    board[0][4] = null;
    board[1][4].blocker = { kind: "chocolate", hits: 2 };
    setPortalRoute(8, 0, 0, 4, false);
    setGravityDirection(8, 0, "down");
    applyGravityAndRefill();
  `, game);
  assert.equal(vm.runInContext("board[0][4] === routedCandy", game), true);

  vm.runInContext(`
    boardSize = 4;
    resetBoardLayers(buildBoardGeometry(1, boardSize));
    levelConfig = { typeCount: 4 };
    boardMechanics = { conveyors: [], cannons: [] };
    cannonSpawnCounts = {};
    board = Array.from({ length: boardSize }, function () {
      return Array.from({ length: boardSize }, function () { return null; });
    });
    var upCandy = makeTile(2, 2, 1, false);
    board[2][1] = upCandy;
    for (var gr = 0; gr < boardSize; gr++) setGravityDirection(gr, 1, "up");
    applyGravityAndRefill();
  `, game);
  assert.equal(vm.runInContext("board[0][1] === upCandy", game), true);
});
