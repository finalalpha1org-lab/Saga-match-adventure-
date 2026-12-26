#!/usr/bin/env node
/* Headless deterministic/Monte Carlo level validator using the shipped game rules. */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const configSource = fs.readFileSync(path.join(root, "config.js"), "utf8");
const engineSource = fs.readFileSync(path.join(root, "game-engine.js"), "utf8");
const overrideSource = fs.readFileSync(path.join(root, "level-qa-overrides.js"), "utf8");
const gameSource = fs.readFileSync(path.join(root, "main.js"), "utf8");

function parseArgs(argv) {
  const options = { from: 1, to: 30, trials: null, maxTurns: 60, json: false, timing: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--from") options.from = Number(argv[++i]);
    else if (arg === "--to") options.to = Number(argv[++i]);
    else if (arg === "--trials") options.trials = Number(argv[++i]);
    else if (arg === "--max-turns") options.maxTurns = Number(argv[++i]);
    else if (arg === "--json") options.json = true;
    else if (arg === "--timing") options.timing = true;
    else if (arg === "--help" || arg === "-h") options.help = true;
    else throw new Error("Unknown option: " + arg);
  }
  return options;
}

function createSandbox() {
  const storage = new Map();
  const sandbox = vm.createContext({
    console, Date, Error, JSON, Map, Math, Number, Object, Promise, RegExp,
    Set, String, Array, Uint8Array, Int16Array,
    localStorage: {
      getItem(key) { return storage.has(key) ? storage.get(key) : null; },
      setItem(key, value) { storage.set(key, String(value)); }
    },
    window: { SAGA_HEADLESS: true, addEventListener() {}, navigator: {} },
    document: { hidden: false, getElementById() { return null; }, addEventListener() {} },
    requestAnimationFrame() { return 1; }, cancelAnimationFrame() {}, setTimeout, clearTimeout
  });
  vm.runInContext(configSource, sandbox, { filename: "config.js" });
  vm.runInContext(engineSource, sandbox, { filename: "game-engine.js" });
  vm.runInContext(overrideSource, sandbox, { filename: "level-qa-overrides.js" });
  vm.runInContext(gameSource, sandbox, { filename: "main.js" });
  vm.runInContext(`
    var simFailure = "";
    var simFault = "";
    var simCascadeGuard = 0;
    var simTurnCount = 0;
    var simShuffleCount = 0;
    var simNoMoveState = false;
    var simDeadlock = false;
    var simEffects = [
      "addBlastBeam", "addBlastRing", "addBlockerHitFx", "addCobraSlitherFx",
      "addColorBombBeams", "addDelayedBlastRing", "addFloatText", "addJellyFishFlight",
      "addProjectileFx", "addShake", "addSpecialBirthFx", "addVortexFx",
      "playComboPraiseSfx", "playMatchClearSfx", "playPlayerMoveSfx",
      "playSugarCrushClearSfx", "playSynthChime", "resetIdleHint", "renderObjectives",
      "setComboBannerVisible", "showToast", "sfx", "spawnClearFx", "spawnPopFx",
      "updateBoosterArmed", "updateHudStats", "refreshHud", "persist"
    ];
    simEffects.forEach(function (name) { this[name] = function () {}; }, globalThis);
    levelLose = function () { simFailure = loseReason || "simulated loss"; };

    function simSeed(seed) {
      var state = seed >>> 0;
      Math.random = function () {
        state = (state + 0x6D2B79F5) >>> 0;
        var value = state;
        value = Math.imul(value ^ (value >>> 15), value | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
      };
    }
    function simSettleCascades() {
      simCascadeGuard = 0;
      while (simCascadeGuard++ < boardSize * boardSize + 2) {
        for (var r = 0; r < boardSize; r++) for (var c = 0; c < boardSize; c++) {
          var tile = board[r] && board[r][c];
          if (tile) { tile.x = tile.tx; tile.y = tile.ty; }
        }
        if (collectBottomItems()) {
          finishClearAndDrop();
          continue;
        }
        var matched = computeMatchInfo().matched;
        if (!Object.keys(matched).length) return true;
        processClearPhase(false);
        finishClearAndDrop();
      }
      simFailure = "cascade limit exceeded";
      simFault = simFailure;
      return false;
    }
    function simMoveCandidates() {
      var moves = [];
      var previous = computeMatchInfo().matched;
      var directions = [[0, 1], [1, 0]];
      for (var r = 0; r < boardSize; r++) for (var c = 0; c < boardSize; c++) {
        for (var d = 0; d < directions.length; d++) {
          var nr = r + directions[d][0], nc = c + directions[d][1];
          var swapRule = SagaGameEngine.legalSwap(board, { row: r, col: c }, { row: nr, col: nc }, {
            size: boardSize, width: BOARD_WIDTH, topology: boardGeometry, fences: boardFences,
            canSwapTile: canSwapTile, isBlockedSpecial: isBlockedSpecial
          });
          if (!swapRule.valid) continue;
          var a = swapRule.first, b = swapRule.second;
          var collectibleMove = isCollectible(a) || isCollectible(b);
          var aSpecial = isColorBomb(a) || isRocketOrBomb(a);
          var bSpecial = isColorBomb(b) || isRocketOrBomb(b);
          var hasSpecial = !collectibleMove && (aSpecial || bSpecial);
          var valid = hasSpecial || wouldSwapMoveCreateMatch(a, b, previous);
          if (!valid) continue;
          var rating = hasSpecial ? (aSpecial && bSpecial ? 1000 : 250) : 0;
          swapTiles(a, b);
          var info = computeMatchInfo();
          var keys = Object.keys(info.matched);
          rating += Object.keys(info.creations).length * 150;
          if (collectibleMove) {
            var movedIngredient = isCollectible(board[nr][nc]) ? board[nr][nc] : board[r][c];
            rating += 50;
            var dropMatch = keys.some(function (key) {
              var pos = splitKey(key);
              return pos.col === movedIngredient.col && pos.row > movedIngredient.row;
            });
            if (dropMatch) rating += 200;
          }
          keys.forEach(function (key) {
            var pos = splitKey(key), tile = board[pos.row] && board[pos.row][pos.col];
            if (!tile) return;
            if (isBasketDropPathCell(pos.row, pos.col)) {
              rating += 250 + gravityDownstreamRank(pos.row, pos.col) * 40;
            }
            if (tile.blocker) {
              rating += tile.blocker.kind === "jelly" ? 200 : 100;
              if (isBasketDropPathCell(pos.row, pos.col)) rating += 350;
              if (levelConfig.objectives.some(function (objective) {
                return objective.type === "blocker" && objective.kind === tile.blocker.kind && objective.remaining > 0;
              })) rating += 200;
            }
            if (levelConfig.objectives.some(function (objective) {
              return objective.type === "crush" && objective.typeIndex === tile.type && objective.remaining > 0;
            })) rating += 200;
            if (pos.row >= boardSize - 2) rating += 10;
            [[-1,0],[1,0],[0,-1],[0,1]].forEach(function (step) {
              var neighbor = tileAt(pos.row + step[0], pos.col + step[1]);
              if (neighbor && neighbor.blocker) {
                rating += neighbor.blocker.kind === "candyBomb" ?
                  100 + Math.max(0, 12 - (neighbor.blocker.timerMoves || 0)) * 18 : 100;
              }
            });
          });
          swapTiles(a, b);
          moves.push({ row: r, col: c, nextRow: nr, nextCol: nc, rating: rating });
        }
      }
      return moves;
    }
    function simBoardSummary() {
      var movable = 0, fixed = 0, fences = Object.keys(boardFences || {}).length;
      var rows = [], baskets = [], blockers = [];
      for (var r = 0; r < boardSize; r++) {
        var row = "";
        for (var c = 0; c < boardSize; c++) {
          var tile = board[r] && board[r][c];
          if (!isPlayableCell(r, c)) { row += "#"; continue; }
          if (!tile) { row += "_"; continue; }
          if (canSwapTile(tile) && !isBlockedSpecial(tile) && !tile.collectible) movable++;
          else fixed++;
          if (tile.collectible) baskets.push({ row: r, col: c, itemType: tile.itemType || "collect",
            pathGateSeeded: Boolean(tile.pathGateSeeded), lane: traceBasketLane(r, c) });
          if (tile.blocker) blockers.push({ row: r, col: c, kind: tile.blocker.kind,
            hits: tile.blocker.hits, indestructible: Boolean(tile.blocker.indestructible) });
          row += tile.blocker ? "B" : tile.collectible ? "C" : String(Math.max(0, tile.type));
        }
        rows.push(row);
      }
      return { movableCells: movable, fixedCells: fixed, fences: fences, rows: rows,
        blockers: blockers, basketsOnBoard: countBasketsOnBoard(), basketsPendingSpawn: basketsPendingSpawn,
        remainingBasketObjective: getRemainingBasketObjective(), baskets: baskets,
        basketObjectives: (levelConfig.objectives || []).filter(function (objective) {
          return objective.type === "collect" || objective.type === "rainbow";
        }).map(function (objective) {
          return { type: objective.type, remaining: objective.remaining };
        }) };
    }
    function simTakeTurn(move) {
      var a = board[move.row][move.col], b = board[move.nextRow][move.nextCol];
      lastSwapBaselineMatches = computeMatchInfo().matched;
      lastSwapKeys = null; lastSwapAxis = null;
      var collectibleSwap = isCollectible(a) || isCollectible(b);
      if (!collectibleSwap && (isColorBomb(a) || isColorBomb(b))) {
        activateColorBomb(a, b, true);
      } else if (!collectibleSwap && (isRocketOrBomb(a) || isRocketOrBomb(b))) {
        activateSpecialSwap(a, b);
      } else {
        swapTiles(a, b);
        lastSwapKeys = {};
        lastSwapKeys[keyOf(a.row, a.col)] = true;
        lastSwapKeys[keyOf(b.row, b.col)] = true;
        lastSwapAxis = a.row === b.row ? "h" : "v";
        spendGameMove();
        boardMechanics.pendingTurn = true;
        startResolve(true);
      }
      freeSwitchAction = false;
      boardMechanics.pendingTurn = true;
      simTurnCount++;
      if (!simSettleCascades()) return false;

      boardMechanics.pendingTurn = false;
      spreadChocolate();
      spawnFromMixers();
      spawnFromChocolateFountains();
      var skipBelt = Boolean(boardMechanics.skipConveyorThisTurn);
      boardMechanics.skipConveyorThisTurn = false;
      if (!skipBelt) applyConveyorBelts();
      applyTeleporterPairs();
      if (!simSettleCascades()) return false;
      for (var r = 0; r < boardSize; r++) for (var c = 0; c < boardSize; c++) {
        var tile = board[r] && board[r][c];
        if (tile && tile.blocker && tile.blocker.kind === "candyBomb") {
          tile.blocker.timerMoves--;
          if (tile.blocker.timerMoves <= 0) { simFailure = "Candy Bomb expired"; return false; }
        }
      }
      return true;
    }
    function runLevelTrial(levelNumber, seed, maxTurns) {
      simSeed(seed);
      simFailure = ""; simFault = ""; simDeadlock = false; simTurnCount = 0; simShuffleCount = 0;
      activeLevel = levelNumber;
      boardSize = boardSizeForLevel(levelNumber);
      levelConfig = getLevelConfig(levelNumber);
      boardStageIndex = 0;
      var stage = levelConfig.boardStages && levelConfig.boardStages[0];
      resetBoardLayers(stage ? stage.topology.slice() : buildBoardGeometry(levelNumber, boardSize));
      movesLeft = levelConfig.moves; chocolateSpreadMoves = movesLeft; score = 0;
      timeLeft = levelConfig.timerSecs || 0; cascadeCount = 0;
      chocolateClearedThisTurn = false; cakeBoardClearPending = false;
      boardFences = {}; setupBoardFences(); setupBoardMechanics();
      initBoard(); applyBlockers(); ensureBlockerObjectives(); spawnCollectibles();
      surroundCollectiblesWithBreakableBlockers(); ensureBlockerObjectives();
      seedProceduralUnbreakables();
      applyPreLevelBoosters(); reconcileCollectibleBaskets(); syncBoardLayers();
      if (!hasPossibleMove()) { shuffleBoard(); simShuffleCount++; }
      var basketIssues = [];
      function auditBasketConservation(phase) {
        var expected = { collect: 0, rainbow: 0 }, visible = { collect: 0, rainbow: 0 }, positions = [];
        (levelConfig.objectives || []).forEach(function (objective) {
          if (objective.type === "collect" || objective.type === "rainbow") {
            expected[objective.type] += Math.max(0, Math.floor(Number(objective.remaining) || 0));
          }
        });
        for (var br = 0; br < boardSize; br++) for (var bc = 0; bc < boardSize; bc++) {
          var basket = board[br] && board[br][bc];
          if (!basket || !basket.collectible) continue;
          var itemType = basket.itemType === "rainbow" ? "rainbow" : "collect";
          visible[itemType]++;
          var lane = traceBasketLane(br, bc);
          positions.push({ row: br, col: bc, itemType: itemType,
            clearExit: lane.exits, travelDistance: lane.distance, gateSeeded: Boolean(basket.pathGateSeeded) });
          if (phase === "initial" && (!lane.exits || lane.distance < minimumBasketDropDistance() || !basket.pathGateSeeded)) {
            basketIssues.push({ phase: phase, turn: simTurnCount, row: br, col: bc,
              clearExit: lane.exits, travelDistance: lane.distance,
              minimumDistance: minimumBasketDropDistance(), gateSeeded: Boolean(basket.pathGateSeeded) });
          }
        }
        var pendingByType = { collect: expected.collect - visible.collect,
          rainbow: expected.rainbow - visible.rainbow };
        if (pendingByType.collect !== 0 || pendingByType.rainbow !== 0) {
          basketIssues.push({ phase: phase, turn: simTurnCount, expected: expected,
            visible: visible, pendingByType: pendingByType,
            pendingTotal: basketsPendingSpawn, positions: positions });
        }
      }
      auditBasketConservation("initial");
      var resolved = true;
      for (var turn = 0; turn < maxTurns && movesLeft > 0; turn++) {
        if (objectivesComplete()) {
          if (transitionBoardStage()) {
            for (var ar = 0; ar < boardSize; ar++) for (var ac = 0; ac < boardSize; ac++) {
              var stageTile = board[ar] && board[ar][ac];
              if (stageTile) { stageTile.x = stageTile.tx; stageTile.y = stageTile.ty; }
            }
            if (!simSettleCascades()) { resolved = false; break; }
            continue;
          }
          return { won: true, turns: simTurnCount, movesLeft: movesLeft, movesUsed: levelConfig.moves - movesLeft,
            score: score, stage: boardStageIndex, shuffles: simShuffleCount, deadlock: simDeadlock };
        }
        var candidates = simMoveCandidates();
        if (!candidates.length) {
          if (hasPossibleMove()) {
            simFailure = "bot move finder disagreed with engine move finder";
            simFault = simFailure;
            resolved = false; break;
          }
          shuffleBoard(); simShuffleCount++;
          if (!hasPossibleMove()) {
            simFailure = "shuffle did not restore a legal move";
            simFault = simFailure;
            simDeadlock = true;
            resolved = false;
            break;
          }
          candidates = simMoveCandidates();
        }
        candidates.sort(function (a, b) { return b.rating - a.rating; });
        var bestRating = candidates[0].rating;
        var bestMoves = candidates.filter(function (candidate) { return candidate.rating === bestRating; });
        var move = bestMoves[Math.floor(Math.random() * bestMoves.length)];
        var beforeMoves = movesLeft;
        var turnResolved = simTakeTurn(move);
        auditBasketConservation("after-turn");
        if (!turnResolved) { resolved = false; break; }
        if (movesLeft === beforeMoves) movesLeft--;
        if (simFailure) { resolved = false; break; }
      }
      if (objectivesComplete() && !transitionBoardStage()) {
        return { won: true, turns: simTurnCount, movesLeft: movesLeft, movesUsed: levelConfig.moves - movesLeft,
          score: score, stage: boardStageIndex, shuffles: simShuffleCount, deadlock: simDeadlock };
      }
      return { won: false, turns: simTurnCount, movesLeft: movesLeft, movesUsed: levelConfig.moves - movesLeft,
        score: score, stage: boardStageIndex, shuffles: simShuffleCount, deadlock: simDeadlock, crash: simFault,
        failure: simFailure || (resolved ? "out of moves" : "simulation stopped"),
        objectivesRemaining: (levelConfig.objectives || []).map(function (objective) {
          return { type: objective.type, kind: objective.kind || "", remaining: objective.remaining };
        }),
        diagnostic: simBoardSummary(), basketIssues: basketIssues };
    }
  `, sandbox, { filename: "headless-sim.js" });
  return sandbox;
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log("Usage: node tools/validate-levels.js [--from N] [--to N] [--trials N] [--max-turns N] [--json] [--timing]");
    return;
  }
  if (![options.from, options.to, options.maxTurns].every(Number.isFinite) ||
      !Number.isInteger(options.from) || !Number.isInteger(options.to) || !Number.isInteger(options.maxTurns) ||
      options.from < 1 || options.to < options.from || options.maxTurns < 1 ||
      (options.trials !== null && (!Number.isInteger(options.trials) || options.trials < 1))) {
    throw new Error("Invalid level/trial range.");
  }
  const game = createSandbox();
  if (options.trials === null) options.trials = vm.runInContext("CFG.levelDesign.simulation.defaultTrials", game);
  const zeroWinRateIsInvalid = vm.runInContext("CFG.levelDesign.simulation.zeroWinRateIsInvalid", game);
  const rows = [];
  for (let level = options.from; level <= options.to; level++) {
    const trials = [];
    let simulationMs = 0;
    for (let trial = 0; trial < options.trials; trial++) {
      const seed = (Math.imul(level, 73856093) ^ Math.imul(trial + 1, 19349663)) >>> 0;
      const trialStart = process.hrtime.bigint();
      trials.push(vm.runInContext("runLevelTrial(" + level + "," + seed + "," + options.maxTurns + ")", game));
      simulationMs += Number(process.hrtime.bigint() - trialStart) / 1e6;
    }
    const winningTrials = trials.filter((trial) => trial.won);
    const wins = winningTrials.length;
    const crashes = trials.filter((trial) => Boolean(trial.crash)).length;
    const deadlocks = trials.filter((trial) => trial.deadlock).length;
    const averageMovesLeft = wins
      ? Number((winningTrials.reduce((sum, trial) => sum + trial.movesLeft, 0) / wins).toFixed(2))
      : null;
    const winRate = wins / options.trials;
    let balanceHint = "outside target bands; review with more trials";
    if (winRate === 0) balanceHint = "investigate impossible board, bug, or insufficient moves";
    else if (winRate >= 0.70 && winRate <= 0.90) balanceHint = "normal-level target band";
    else if (winRate >= 0.25 && winRate <= 0.45) balanceHint = "hard-level target band";
    else if (winRate === 1 && averageMovesLeft >= 5) balanceHint = "very easy; review move reduction (beginner levels may stay easy)";
    else if (winRate > 0.90) balanceHint = "high win rate; review only if not a beginner/relief level";
    else if (winRate < 0.25) balanceHint = "very low win rate; inspect objective access and move budget";
    rows.push({ level, trials: options.trials, winRate, balanceHint,
      wins, perfectWinRate: wins === options.trials, deadlocks, crashes,
      deadlocksOrCrashes: deadlocks + crashes,
      averageTurns: Number((trials.reduce((sum, trial) => sum + trial.turns, 0) / options.trials).toFixed(2)),
      averageMovesLeft,
      averageMovesUsed: wins
        ? Number((winningTrials.reduce((sum, trial) => sum + trial.movesUsed, 0) / wins).toFixed(2))
        : null,
      shuffleRecoveries: trials.reduce((sum, trial) => sum + trial.shuffles, 0),
      failures: trials.filter((trial) => !trial.won).slice(0, 3).map((trial) => trial.failure || trial.crash || "out of moves"),
      diagnostics: trials.filter((trial) => trial.diagnostic).slice(0, 3).map((trial) => trial.diagnostic),
      objectiveRemainders: trials.filter((trial) => !trial.won).slice(0, 3).map((trial) => trial.objectivesRemaining || []),
      basketIssueCount: trials.reduce((sum, trial) => sum + (trial.basketIssues || []).length, 0),
      basketIssues: trials.flatMap((trial) => trial.basketIssues || []).slice(0, 5) });
    if (options.timing) {
      rows[rows.length - 1].simulationMs = Number(simulationMs.toFixed(2));
      rows[rows.length - 1].averageTrialMs = Number((simulationMs / options.trials).toFixed(3));
    }
  }
  if (options.json) console.log(JSON.stringify(rows, null, 2));
  else {
    console.log("Level validation · heuristic Monte Carlo");
    rows.forEach((row) => {
      const flags = [];
      if (row.deadlocksOrCrashes) flags.push("BUG " + row.deadlocksOrCrashes);
      if (row.winRate === 0) flags.push("0% wins");
      if (row.perfectWinRate && row.averageMovesLeft >= 5) flags.push("100% wins · check triviality");
      console.log(String(row.level).padStart(5), (row.winRate * 100).toFixed(0).padStart(3) + "% win",
        row.deadlocks + " deadlocks / " + row.crashes + " crashes",
        row.averageTurns + " avg turns", (row.averageMovesLeft === null ? "—" : row.averageMovesLeft) + " avg moves left",
        row.shuffleRecoveries + " shuffles", flags.join(" · "));
    });
  }
  const invalid = rows.filter((row) => row.deadlocksOrCrashes || (zeroWinRateIsInvalid && row.winRate === 0));
  if (invalid.length) process.exitCode = 1;
}

try { main(); } catch (error) { console.error(error.stack || error); process.exitCode = 1; }
