#!/usr/bin/env node
/* Headless deterministic/Monte Carlo level validator using the shipped game rules. */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const configSource = fs.readFileSync(path.join(root, "config.js"), "utf8");
const gameSource = fs.readFileSync(path.join(root, "main.js"), "utf8");

function parseArgs(argv) {
  const options = { from: 1, to: 30, trials: null, maxTurns: 60, json: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--from") options.from = Number(argv[++i]);
    else if (arg === "--to") options.to = Number(argv[++i]);
    else if (arg === "--trials") options.trials = Number(argv[++i]);
    else if (arg === "--max-turns") options.maxTurns = Number(argv[++i]);
    else if (arg === "--json") options.json = true;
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
    window: { addEventListener() {}, navigator: {} },
    document: { hidden: false, getElementById() { return null; }, addEventListener() {} },
    requestAnimationFrame() { return 1; }, cancelAnimationFrame() {}, setTimeout, clearTimeout
  });
  vm.runInContext(configSource, sandbox, { filename: "config.js" });
  vm.runInContext(gameSource, sandbox, { filename: "main.js" });
  vm.runInContext(`
    var simFailure = "";
    var simFault = "";
    var simCascadeGuard = 0;
    var simTurnCount = 0;
    var simShuffleCount = 0;
    var simNoMoveState = false;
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
        var a = board[r][c];
        if (!canSwapTile(a) || isBlockedSpecial(a)) continue;
        for (var d = 0; d < directions.length; d++) {
          var nr = r + directions[d][0], nc = c + directions[d][1];
          if (nr >= boardSize || nc >= boardSize || hasFenceBetween({ row: r, col: c }, { row: nr, col: nc })) continue;
          var b = board[nr][nc];
          if (!canSwapTile(b) || isBlockedSpecial(b)) continue;
          var hasSpecial = isColorBomb(a) || isColorBomb(b) || isRocketOrBomb(a) || isRocketOrBomb(b);
          var collectibleMove = isCollectible(a) || isCollectible(b);
          var valid = hasSpecial || collectibleMove;
          var rating = hasSpecial ? 120 : collectibleMove ? 80 : 0;
          if (!valid) {
            var oldType = a.type; a.type = b.type; b.type = oldType;
            valid = wouldSwapCreateMatch(a, b, previous);
            oldType = a.type; a.type = b.type; b.type = oldType;
          }
          if (!valid) continue;
          if (!hasSpecial && !collectibleMove) {
            swapTiles(a, b);
            var info = computeMatchInfo();
            var keys = Object.keys(info.matched);
            rating = keys.length * 10 + Object.keys(info.creations).length * 45;
            keys.forEach(function (key) {
              var pos = splitKey(key), tile = board[pos.row] && board[pos.row][pos.col];
              if (!tile) return;
              if (tile.blocker) rating += 12;
              if (levelConfig.objectives.some(function (objective) {
                return objective.type === "crush" && objective.typeIndex === tile.type && objective.remaining > 0;
              })) rating += 8;
              [[-1,0],[1,0],[0,-1],[0,1]].forEach(function (step) {
                var neighbor = tileAt(pos.row + step[0], pos.col + step[1]);
                if (neighbor && neighbor.blocker) {
                  rating += 8;
                  if (neighbor.blocker.kind === "candyBomb") {
                    rating += 80 + Math.max(0, 12 - (neighbor.blocker.timerMoves || 0)) * 18;
                  }
                }
              });
            });
            swapTiles(a, b);
          }
          moves.push({ row: r, col: c, nextRow: nr, nextCol: nc, rating: rating });
        }
      }
      return moves;
    }
    function simBoardSummary() {
      var movable = 0, fixed = 0, fences = Object.keys(boardFences || {}).length;
      var rows = [];
      for (var r = 0; r < boardSize; r++) {
        var row = "";
        for (var c = 0; c < boardSize; c++) {
          var tile = board[r] && board[r][c];
          if (!isPlayableCell(r, c)) { row += "#"; continue; }
          if (!tile) { row += "_"; continue; }
          if (canSwapTile(tile) && !isBlockedSpecial(tile) && !tile.collectible) movable++;
          else fixed++;
          row += tile.blocker ? "B" : String(Math.max(0, tile.type));
        }
        rows.push(row);
      }
      return { movableCells: movable, fixedCells: fixed, fences: fences, rows: rows };
    }
    function simTakeTurn(move) {
      var a = board[move.row][move.col], b = board[move.nextRow][move.nextCol];
      lastSwapBaselineMatches = computeMatchInfo().matched;
      lastSwapKeys = null; lastSwapAxis = null;
      if (isColorBomb(a) || isColorBomb(b)) {
        activateColorBomb(a, b, true);
      } else if (isRocketOrBomb(a) || isRocketOrBomb(b)) {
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
      simFailure = ""; simFault = ""; simTurnCount = 0; simShuffleCount = 0;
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
      initBoard(); applyBlockers(); spawnCollectibles(); ensureBlockerObjectives(); syncBoardLayers();
      if (!hasPossibleMove()) { shuffleBoard(); simShuffleCount++; }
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
          return { won: true, turns: simTurnCount, score: score, stage: boardStageIndex, shuffles: simShuffleCount };
        }
        var candidates = simMoveCandidates();
        if (!candidates.length) {
          if (hasPossibleMove()) {
            simFailure = "bot move finder disagreed with engine move finder";
            simFault = simFailure;
            resolved = false; break;
          }
          shuffleBoard(); simShuffleCount++;
          if (!hasPossibleMove()) { simFailure = "shuffle did not restore a legal move"; simFault = simFailure; resolved = false; break; }
          candidates = simMoveCandidates();
        }
        candidates.sort(function (a, b) { return b.rating - a.rating; });
        var choicePool = candidates.slice(0, Math.min(3, candidates.length));
        var move = choicePool[Math.floor(Math.random() * choicePool.length)];
        var beforeMoves = movesLeft;
        if (!simTakeTurn(move)) { resolved = false; break; }
        if (movesLeft === beforeMoves) movesLeft--;
        if (simFailure) { resolved = false; break; }
      }
      if (objectivesComplete() && !transitionBoardStage()) {
        return { won: true, turns: simTurnCount, score: score, stage: boardStageIndex, shuffles: simShuffleCount };
      }
      return { won: false, turns: simTurnCount, score: score, stage: boardStageIndex,
        shuffles: simShuffleCount, crash: simFault,
        failure: simFailure || (resolved ? "out of moves" : "simulation stopped"),
        objectivesRemaining: (levelConfig.objectives || []).map(function (objective) {
          return { type: objective.type, kind: objective.kind || "", remaining: objective.remaining };
        }),
        diagnostic: simFault ? simBoardSummary() : null };
    }
  `, sandbox, { filename: "headless-sim.js" });
  return sandbox;
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log("Usage: node tools/validate-levels.js [--from N] [--to N] [--trials N] [--max-turns N] [--json]");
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
    for (let trial = 0; trial < options.trials; trial++) {
      const seed = (Math.imul(level, 73856093) ^ Math.imul(trial + 1, 19349663)) >>> 0;
      trials.push(vm.runInContext("runLevelTrial(" + level + "," + seed + "," + options.maxTurns + ")", game));
    }
    const wins = trials.filter((trial) => trial.won).length;
    const crashes = trials.filter((trial) => Boolean(trial.crash)).length;
    rows.push({ level, trials: options.trials, winRate: wins / options.trials,
      wins, perfectWinRate: wins === options.trials, deadlocksOrCrashes: crashes,
      averageTurns: Number((trials.reduce((sum, trial) => sum + trial.turns, 0) / options.trials).toFixed(2)),
      failures: trials.filter((trial) => !trial.won).slice(0, 3).map((trial) => trial.failure || trial.crash || "out of moves"),
      diagnostics: trials.filter((trial) => trial.diagnostic).slice(0, 3).map((trial) => trial.diagnostic),
      objectiveRemainders: trials.filter((trial) => !trial.won).slice(0, 3).map((trial) => trial.objectivesRemaining || []) });
  }
  if (options.json) console.log(JSON.stringify(rows, null, 2));
  else {
    console.log("Level validation · heuristic Monte Carlo");
    rows.forEach((row) => {
      const flags = [];
      if (row.deadlocksOrCrashes) flags.push("BUG " + row.deadlocksOrCrashes);
      if (row.winRate === 0) flags.push("0% wins");
      if (row.perfectWinRate) flags.push("100% wins · check triviality");
      console.log(String(row.level).padStart(5), (row.winRate * 100).toFixed(0).padStart(3) + "% win",
        row.deadlocksOrCrashes + " faults", row.averageTurns + " avg turns", flags.join(" · "));
    });
  }
  const invalid = rows.filter((row) => row.deadlocksOrCrashes || (zeroWinRateIsInvalid && row.winRate === 0));
  if (invalid.length) process.exitCode = 1;
}

try { main(); } catch (error) { console.error(error.stack || error); process.exitCode = 1; }
