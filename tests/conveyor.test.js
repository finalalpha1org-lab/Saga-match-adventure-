const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const configSource = fs.readFileSync(path.join(root, "config.js"), "utf8");
const engineSource = fs.readFileSync(path.join(root, "game-engine.js"), "utf8");
const gameSource = fs.readFileSync(path.join(root, "main.js"), "utf8");

function createGame() {
  const storage = new Map();
  const context = vm.createContext({
    console, Date, Error, JSON, Map, Math, Number, Object, Promise, RegExp,
    Set, String, Array, Uint8Array,
    localStorage: {
      getItem(key) { return storage.has(key) ? storage.get(key) : null; },
      setItem(key, value) { storage.set(key, String(value)); }
    },
    window: { addEventListener() {}, navigator: {} },
    document: { hidden: false, getElementById() { return null; }, addEventListener() {} },
    requestAnimationFrame() { return 1; }, cancelAnimationFrame() {}, setTimeout, clearTimeout
  });
  vm.runInContext(configSource, context, { filename: "config.js" });
  vm.runInContext(engineSource, context, { filename: "game-engine.js" });
  vm.runInContext(gameSource, context, { filename: "main.js" });
  return context;
}

test("conveyor turns shift once, resolve post-belt cascades, then run end effects and tick bombs", () => {
  const game = createGame();
  vm.runInContext(`
    boardSize = 6;
    boardGeometry = Array.from({ length: boardSize }, function () { return Array(boardSize).fill(true); });
    board = Array.from({ length: boardSize }, function (_, row) {
      return Array.from({ length: boardSize }, function (_, col) { return makeTile(-1, row, col, false); });
    });
    [0, 0, 1, 2, 0, 0].forEach(function (type, col) { board[2][col] = makeTile(type, 2, col, false); });
    var turnOrder = [];
    movesLeft = 11;
    chocolateSpreadMoves = 12;
    boardMechanics = {
      conveyors: [{ row: 2, direction: 1, path: [18, 19, 20, 21, 22, 23], closed: true }],
      teleporters: [], pendingTurn: true, bombCheckPending: false
    };
    spreadChocolate = function () { turnOrder.push("post-belt effects"); };
    spawnFromMixers = function () {};
    spawnFromChocolateFountains = function () {};
    tickCandyBombTimers = function () { turnOrder.push("bomb timer"); return true; };
    processClearPhase = function () {
      turnOrder.push("post-belt cascade");
      if (!Object.keys(computeMatchInfo().matched).length) throw new Error("expected a post-belt match");
    };
    objectivesComplete = function () { return false; };
    resetIdleHint = updateBoosterArmed = function () {};
    hasPossibleMove = function () { return true; };
    developerOptionEnabled = function () { return false; };
    endResolution();
    var rowAfterShift = board[2].map(function (tile) { return tile ? tile.type : null; });
    board.forEach(function (row) { row.forEach(function (tile) { if (tile) { tile.x = tile.tx; tile.y = tile.ty; } }); });
    update(0);
    endResolution();
  `, game);
  assert.deepEqual(JSON.parse(vm.runInContext("JSON.stringify(rowAfterShift)", game)), [0, 0, 0, 1, 2, 0]);
  assert.deepEqual(JSON.parse(vm.runInContext("JSON.stringify(turnOrder)", game)), [
    "post-belt cascade", "post-belt effects", "bomb timer"
  ]);
  assert.equal(vm.runInContext("boardMechanics.bombCheckPending", game), false);
});

test("particle visuals are recycled through the object pool", () => {
  const game = createGame();
  vm.runInContext(`
    settings = { graphics: { particlesEnabled: true } };
    tileSize = 40;
    particles = [];
    spawnPopFx(1, 1, 0);
    var recycledParticle = particles[0];
    particles.forEach(function (particle) { particle.life = 0.01; });
    updateFx(0.1);
    spawnPopFx(1, 1, 0);
  `, game);
  assert.equal(vm.runInContext("particles[0] === recycledParticle", game), true);
});

test("a per-turn special-action flag can suppress belt movement", () => {
  const game = createGame();
  vm.runInContext(`
    boardSize = 6;
    boardGeometry = Array.from({ length: boardSize }, function () { return Array(boardSize).fill(true); });
    board = Array.from({ length: boardSize }, function (_, row) {
      return Array.from({ length: boardSize }, function (_, col) { return makeTile(col, row, col, false); });
    });
    boardMechanics = {
      conveyors: [{ row: 2, direction: 1, path: compileConveyorPath(2, 1), closed: true }],
      teleporters: [], pendingTurn: true, bombCheckPending: false, skipConveyorThisTurn: true
    };
    objectivesComplete = function () { return false; };
    resetIdleHint = updateBoosterArmed = function () {};
    hasPossibleMove = function () { return true; };
    developerOptionEnabled = function () { return false; };
    endResolution();
    var rowAfterTurn = board[2].map(function (tile) { return tile.type; });
  `, game);
  assert.deepEqual(JSON.parse(vm.runInContext("JSON.stringify(rowAfterTurn)", game)), [0, 1, 2, 3, 4, 5]);
  assert.equal(vm.runInContext("boardMechanics.skipConveyorThisTurn", game), false);
});

test("conveyor paths connect paired portals when both mechanics are present", () => {
  const game = createGame();
  vm.runInContext(`
    activeLevel = 315;
    boardSize = 9;
    boardGeometry = buildBoardGeometry(activeLevel, boardSize);
    levelConfig = { cannons: [] };
    setupBoardMechanics();
    var linkedBelt = boardMechanics.conveyors[0];
    var linkedPortals = boardMechanics.teleporters[0];
  `, game);
  assert.ok(vm.runInContext("linkedBelt.path.length >= 2", game));
  assert.equal(vm.runInContext("linkedPortals.beltPortal", game), true);
  assert.equal(vm.runInContext("keyOf(linkedPortals.a.row, linkedPortals.a.col) === keyOf(Math.floor(linkedBelt.path[linkedBelt.path.length - 1] / BOARD_WIDTH), linkedBelt.path[linkedBelt.path.length - 1] % BOARD_WIDTH)", game), true);
  assert.equal(vm.runInContext("keyOf(linkedPortals.b.row, linkedPortals.b.col) === keyOf(Math.floor(linkedBelt.path[0] / BOARD_WIDTH), linkedBelt.path[0] % BOARD_WIDTH)", game), true);
});

test("conveyor paths are compiled once and keep immovable blockers stationary", () => {
  const game = createGame();
  vm.runInContext(`
    boardSize = 6;
    boardGeometry = Array.from({ length: boardSize }, function () { return Array(boardSize).fill(true); });
    board = Array.from({ length: boardSize }, function (_, row) {
      return Array.from({ length: boardSize }, function (_, col) { return makeTile(col, row, col, false); });
    });
    board[2][2].blocker = { kind: "chocolate", hits: 2 };
    var fixedBlocker = board[2][2];
    boardMechanics = { conveyors: [{ row: 2, direction: 1, path: compileConveyorPath(2, 1), closed: true }], teleporters: [] };
    applyConveyorBelts();
  `, game);
  assert.equal(vm.runInContext("board[2][2] === fixedBlocker", game), true);
  assert.equal(vm.runInContext("board[2][0].type", game), 0, "a blocked full loop holds its upstream queue atomically");
  assert.equal(vm.runInContext("board[2][1].type", game), 1);
  assert.equal(vm.runInContext("board[2][3].type", game), 3);
  assert.equal(vm.runInContext("board[2][5].type", game), 5);
});
