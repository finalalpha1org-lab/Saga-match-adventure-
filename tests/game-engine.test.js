const assert = require("node:assert/strict");
const test = require("node:test");
const GameEngine = require("../game-engine.js");

test("the standalone board engine is headless and handles topology masks", () => {
  assert.equal(GameEngine.headless, true);
  const state = { size: 3, width: 3, topology: Uint8Array.from([1, 0, 1, 1, 1, 1, 1, 1, 1]) };
  assert.equal(GameEngine.isPlayableCell(state, 0, 0), true);
  assert.equal(GameEngine.isPlayableCell(state, 0, 1), false);
  assert.equal(GameEngine.isPlayableCell(state, -1, 0), false);
});

test("pure swap validation separates legal moves from generic remote tile swaps", () => {
  const board = [
    [{ type: 0, row: 0, col: 0 }, { type: 1, row: 0, col: 1 }],
    [{ type: 2, row: 1, col: 0 }, { type: 3, row: 1, col: 1 }]
  ];
  const opts = { size: 2, width: 2, canSwapTile: () => true };
  assert.equal(GameEngine.legalSwap(board, board[0][0], board[0][1], opts).valid, true);
  assert.equal(GameEngine.legalSwap(board, board[0][0], board[1][1], opts).reason, "not-adjacent");
  assert.equal(GameEngine.swapTiles(board, board[0][0], board[1][1]), true,
    "generic board transfers may be non-adjacent, e.g. linked portals");
  assert.equal(board[1][1].row, 1);
  assert.equal(board[1][1].col, 1);
  assert.equal(board[0][0].row, 0);
  assert.equal(board[0][0].col, 0);

  const matchBoard = [
    [0, 1, 0], [2, 0, 3], [1, 4, 5]
  ].map((row, r) => row.map((type, c) => ({ type, row: r, col: c })));
  const first = matchBoard[0][1];
  const second = matchBoard[1][1];
  assert.equal(GameEngine.wouldSwapMoveCreateMatch(matchBoard, first, second, null, { size: 3, width: 3 }), true);
  assert.equal(matchBoard[0][1], first, "hypothetical match checks restore the original board");
  assert.equal(matchBoard[1][1], second);
});

test("match runs stop at topology holes even if a stale tile object remains there", () => {
  const board = [
    [{ type: 1, row: 0, col: 0 }, { type: 2, row: 0, col: 1 }, { type: 1, row: 0, col: 2 }],
    [{ type: 0, row: 1, col: 0 }, { type: 0, row: 1, col: 1 }, { type: 0, row: 1, col: 2 }],
    [{ type: 3, row: 2, col: 0 }, { type: 2, row: 2, col: 1 }, { type: 3, row: 2, col: 2 }]
  ];
  const topology = new Uint8Array(9).fill(1);
  topology[4] = 0;
  const info = GameEngine.computeMatchGroups(board, { size: 3, width: 3, topology });
  assert.deepEqual(Object.keys(info.matched), [], "a tile cached inside a cutout is not part of a match run");
});

test("collectibles and blockers break normal match runs", () => {
  const board = [[
    { type: 1 }, { type: 1 }, { type: 1, blocker: { kind: "ice", hits: 1 } },
    { type: 1 }, { type: 1, collectible: true }, { type: 1 }
  ]];
  const info = GameEngine.computeMatchGroups(board, { size: 1, width: 6 });
  assert.deepEqual(Object.keys(info.matched), [], "blocked, collectible, and undersized segments cannot match");
});

test("pure match detection returns clear groups and special creation without a DOM", () => {
  const board = [
    [{ type: 0, row: 0, col: 0 }, { type: 0, row: 0, col: 1 }, { type: 0, row: 0, col: 2 }],
    [{ type: 1, row: 1, col: 0 }, { type: 2, row: 1, col: 1 }, { type: 3, row: 1, col: 2 }],
    [{ type: 2, row: 2, col: 0 }, { type: 3, row: 2, col: 1 }, { type: 1, row: 2, col: 2 }]
  ];
  const info = GameEngine.computeMatchGroups(board, { size: 3, width: 3 });
  assert.deepEqual(Object.keys(info.matched).sort(), ["0_0", "0_1", "0_2"]);
  assert.equal(info.groups[0].specialKind, null);

  const fourWide = [
    [0, 0, 0, 0].map((type, col) => ({ type, row: 0, col })),
    [1, 2, 3, 1].map((type, col) => ({ type, row: 1, col })),
    [2, 3, 1, 2].map((type, col) => ({ type, row: 2, col })),
    [3, 1, 2, 3].map((type, col) => ({ type, row: 3, col }))
  ];
  const special = GameEngine.computeMatchGroups(fourWide, { size: 4, width: 4, swapAxis: "h" });
  assert.equal(special.creations["0_2"].kind, "rocket-h");
});

test("gravity compacts across playable empty cells but stops at an active solid blocker", () => {
  const topology = new Uint8Array(9).fill(1);
  const falling = { type: 2, row: 0, col: 1 };
  const board = [
    [null, falling, null],
    [null, null, null],
    [null, null, null]
  ];
  GameEngine.applyGravityAndRefill({
    board, size: 3, width: 3, topology, gravity: new Uint8Array(9)
  }, { spawnTile: () => null });
  assert.equal(board[2][1], falling, "empty playable cells are traversed instead of treated as holes");
  assert.equal(board[0][1], null);

  const blocked = { type: 1, row: 2, col: 1, blocker: { kind: "chain", hits: 1 } };
  const blockedCandy = { type: 3, row: 0, col: 1 };
  const blockedBoard = [[null, blockedCandy, null], [null, null, null], [null, blocked, null]];
  GameEngine.applyGravityAndRefill({
    board: blockedBoard, size: 3, width: 3, topology, gravity: new Uint8Array(9)
  }, { spawnTile: () => null });
  assert.equal(blockedBoard[1][1], blockedCandy, "the candy falls into the empty playable cell above a blocker");
  assert.equal(blockedBoard[0][1], null);
});

test("gravity moves only through void-defined cutouts and never sidesteps a blocker", () => {
  const topology = new Uint8Array(9).fill(1);
  topology[6 + 1] = 0; // below the source
  topology[3 + 2] = 0; // directly upstream of the diagonal landing cell
  const falling = { type: 2, row: 1, col: 1 };
  const board = [
    [null, null, null],
    [null, falling, null],
    [null, null, null]
  ];
  const result = GameEngine.applyGravityAndRefill({
    board, size: 3, width: 3, topology, diagonalGravity: true,
    diagonalGravityBias: "right", gravity: new Uint8Array(9)
  }, { spawnTile: () => null });
  assert.equal(board[2][2], falling);
  assert.ok(result.moves.some((move) => move.diagonal));

  const unassignedBiasBoard = [
    [null, null, null],
    [null, { type: 1, row: 1, col: 1 }, null],
    [null, null, null]
  ];
  const unassignedBiasTile = unassignedBiasBoard[1][1];
  const noBiasTopology = new Uint8Array(9).fill(1);
  noBiasTopology[7] = 0;
  noBiasTopology[5] = 0;
  GameEngine.applyGravityAndRefill({
    board: unassignedBiasBoard, size: 3, width: 3, topology: noBiasTopology,
    diagonalGravity: true, gravity: new Uint8Array(9)
  }, { spawnTile: () => null });
  assert.equal(unassignedBiasBoard[1][1], unassignedBiasTile,
    "diagonal flow is disabled unless the level explicitly assigns left or right");

  const blockedBoard = [
    [null, { type: 1, row: 0, col: 1 }, null],
    [null, { type: 0, row: 1, col: 1, blocker: { kind: "chocolate", hits: 2 } }, null],
    [null, null, null]
  ];
  const fullShape = new Uint8Array(9).fill(1);
  const blockedTile = blockedBoard[0][1];
  GameEngine.applyGravityAndRefill({
    board: blockedBoard, size: 3, width: 3, topology: fullShape, diagonalGravity: true,
    diagonalGravityBias: "right", gravity: new Uint8Array(9)
  }, { spawnTile: () => null });
  assert.equal(blockedBoard[0][1], blockedTile);
  assert.equal(blockedBoard[2][1], null);
});
