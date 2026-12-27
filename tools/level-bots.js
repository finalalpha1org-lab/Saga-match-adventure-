#!/usr/bin/env node
// Multi-bot audit against the repository's real level generator and board setup.
// Run: node tools/level-bots.js --from=1 --to=20200
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..");
function parseArgs(argv) {
  const options = {
    from: 1,
    to: 20200,
    trials: 1,
    trialStart: 0,
    issueLog: null,
    useRuntimeOverrides: false,
    out: path.join(ROOT, "reports", "level-qa-audit.json"),
    patchOut: path.join(ROOT, "level-qa-overrides.json"),
    jsOut: path.join(ROOT, "level-qa-overrides.js")
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--use-runtime-overrides") { options.useRuntimeOverrides = true; continue; }
    const pair = arg.match(/^--(from|to|trials|trial-start|issue-log|out|patch-out|js-out)=(.*)$/);
    const key = pair ? pair[1] : /^--(from|to|trials|trial-start|issue-log|out|patch-out|js-out)$/.test(arg) ? arg.slice(2) : "";
    const value = pair ? pair[2] : key ? argv[++i] : "";
    if (!key || value == null) continue;
    if (key === "from" || key === "to" || key === "trials") options[key] = Math.floor(Number(value));
    else if (key === "trial-start") options.trialStart = Number(value);
    else if (key === "issue-log") options.issueLog = path.resolve(ROOT, value);
    else if (key === "patch-out") options.patchOut = path.resolve(ROOT, value);
    else if (key === "js-out") options.jsOut = path.resolve(ROOT, value);
    else options.out = path.resolve(ROOT, value);
  }
  if (!Number.isInteger(options.from) || !Number.isInteger(options.to) ||
      options.from < 1 || options.to < options.from || !Number.isInteger(options.trials) || options.trials < 1 ||
      !Number.isInteger(options.trialStart) || options.trialStart < 0 || options.trialStart + options.trials > 4294967296) {
    throw new Error("Invalid level range or trial count");
  }
  return options;
}
function createGameSandbox(useRuntimeOverrides = false) {
  const context = vm.createContext({
    console, Date, Error, JSON, Map, Math, Number, Object, Promise, RegExp, Set, String, Array,
    Uint8Array, Int16Array,
    localStorage: { getItem() { return null; }, setItem() {} },
    window: { SAGA_HEADLESS: true, addEventListener() {}, navigator: {} },
    document: { hidden: false, getElementById() { return null; }, addEventListener() {} },
    requestAnimationFrame() { return 1; }, cancelAnimationFrame() {}, setTimeout, clearTimeout
  });
  const files = ["config.js", "game-engine.js"];
  if (useRuntimeOverrides) files.push("level-qa-overrides.js");
  files.push("main.js");
  for (const file of files) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, file), "utf8"), context, { filename: file });
  }
  vm.runInContext("addSpecialBirthFx = function () {}; addBlastRing = function () {}; addFloatText = function () {}; sfx = function () {};", context);
  return context;
}
function objectivesSnapshot(game) {
  return vm.runInContext("JSON.parse(JSON.stringify(levelConfig.objectives || []))", game);
}
function configureBoard(game, level, stageIndex, trialIndex) {
  const trialSeed = Math.imul(trialIndex || 0, 2246822519) >>> 0;
  return vm.runInContext(`(function () {
    activeLevel = ${level};
    levelRandom = createSeededRandom((Math.imul(${level}, 2654435761) ^ 0x51A7E ^ ${trialSeed}) >>> 0);
    boardSize = boardSizeForLevel(${level});
    levelConfig = getLevelConfig(${level});
    boardStageIndex = ${stageIndex};
    var stage = levelConfig.boardStages && levelConfig.boardStages[${stageIndex}];
    if (stage && stage.objectives) levelConfig.objectives = cloneStageObjectives(stage.objectives);
    resetBoardLayers(stage ? stage.topology.slice() : levelConfig.topology || buildBoardGeometry(${level}, boardSize));
    movesLeft = levelConfig.moves;
    timeLeft = levelConfig.timerSecs || 0;
    boardFences = {};
    setupBoardFences();
    setupBoardMechanics();
    initBoard();
    applyBlockers();
    seedBlueprintSpecials();
    seedLevelSpecialPair();
    ensureBlockerObjectives();
    spawnCollectibles();
    surroundCollectiblesWithBreakableBlockers();
    ensureBlockerObjectives();
    seedProceduralUnbreakables();
    reconcileCollectibleBaskets();
    var shuffleRepaired = !hasPossibleMove();
    if (shuffleRepaired) shuffleBoard();
    return { stageCount: levelConfig.boardStages ? levelConfig.boardStages.length : 0,
      shuffleRepaired: shuffleRepaired,
      beforeRuntimeAudit: JSON.parse(JSON.stringify(levelConfig.objectives || [])) };
  })()`, game);
}
function bot1ObjectiveGridAudit(game) {
  const before = objectivesSnapshot(game);
  const fixes = vm.runInContext("auditAndRepairActiveObjectives(true)", game);
  const after = objectivesSnapshot(game);
  const checks = vm.runInContext(`(function () {
    var result = { missingCrushTypes: [], missingBlockerLayers: [], basketMismatch: false,
      blockedBasketExits: [], shallowBaskets: [], missingBasketGates: [], badTimer: false,
      unbreakablePatternMismatch: false, unbreakableExitSealed: false };
    var proceduralWalls = 0;
    for (var ur = 0; ur < boardSize; ur++) for (var uc = 0; uc < boardSize; uc++) {
      var wallTile = board[ur] && board[ur][uc];
      if (wallTile && wallTile.blocker && wallTile.blocker.proceduralUnbreakable) proceduralWalls++;
    }
    result.unbreakablePatternMismatch = proceduralWalls > 0
      ? !shouldUseUnbreakablePattern(activeLevel)
      : Boolean(shouldUseUnbreakablePattern(activeLevel)) && !proceduralUnbreakablePatternSkipped;
    result.unbreakableExitSealed = Boolean(shouldUseUnbreakablePattern(activeLevel)) && !hasUnbreakableSafeBasketRoutes();
    (levelConfig.objectives || []).forEach(function (objective) {
      if (objective.type === "crush" && objective.remaining > 0 &&
          countAvailableCrushTiles(objective.typeIndex) === 0) result.missingCrushTypes.push(objective.typeIndex);
      if (objective.type === "blocker" && objective.remaining > 0) {
        var found = 0;
        for (var r = 0; r < boardSize; r++) for (var c = 0; c < boardSize; c++) {
          var tile = board[r] && board[r][c];
          if (tile && tile.blocker && tile.blocker.kind === objective.kind) found += Math.max(1, Number(tile.blocker.hits) || 1);
        }
        if (found + (blockersPendingSpawn[objective.kind] || 0) < objective.remaining) {
          result.missingBlockerLayers.push({ kind: objective.kind, found: found, pending: blockersPendingSpawn[objective.kind] || 0,
            need: objective.remaining });
        }
      }
    });
    var expectedBaskets = getRemainingBasketObjective();
    if (countBasketsOnBoard() + (basketsPendingSpawn || 0) !== expectedBaskets) result.basketMismatch = true;
    for (var br = 0; br < boardSize; br++) for (var bc = 0; bc < boardSize; bc++) {
      var basket = board[br] && board[br][bc];
      if (basket && basket.collectible) {
        var lane = traceBasketLane(br, bc);
        if (!lane.exits) result.blockedBasketExits.push([br, bc]);
        var dropCells = lane.path.filter(function (cell) { return isPlayableCell(cell.row, cell.col); }).length;
        if (dropCells < minimumBasketDropDistance()) result.shallowBaskets.push([br, bc, dropCells]);
        var usefulGate = dropCells >= minimumBasketDropDistance() &&
          lane.blockers.some(function (blocker) { return blocker.distance >= 1; });
        if (!basket.pathGateSeeded || !usefulGate) result.missingBasketGates.push([br, bc]);
      }
    }
    if (levelConfig.event && !(Number(levelConfig.timerSecs) > 0)) result.badTimer = true;
    return result;
  })()`, game);
  return { before, after, fixes: Array.from(fixes || []), checks: JSON.parse(JSON.stringify(checks)) };
}
function bot2DeadlockReachability(game) {
  return JSON.parse(JSON.stringify(vm.runInContext(`(function () {
    var topology = boardGeometry || new Uint8Array(BOARD_CELL_COUNT);
    var matchWindow = false;
    var exits = 0;
    var playable = 0;
    for (var r = 0; r < boardSize; r++) for (var c = 0; c < boardSize; c++) {
      if (!isPlayableCell(r, c)) continue;
      playable++;
      if (c + 2 < boardSize && isPlayableCell(r, c + 1) && isPlayableCell(r, c + 2)) matchWindow = true;
      if (r + 2 < boardSize && isPlayableCell(r + 1, c) && isPlayableCell(r + 2, c)) matchWindow = true;
      if (basketLaneHasClearExit(r, c)) exits++;
    }
    return { playableCells: playable, matchWindow: matchWindow, exitCells: exits,
      hasLegalMove: hasPossibleMove(), blockedRatio: countActiveBoardBlockers() / Math.max(1, playable) };
  })()`, game)));
}
function bot3MoveBalance(game) {
  return JSON.parse(JSON.stringify(vm.runInContext(`(function () {
    var minimum = estimateRequiredMoves(levelConfig.objectives, levelConfig.playableCellCount,
      levelConfig.playableColumns, levelConfig.seedSpecials, boardSize * boardSize,
      levelConfig.campaignLevel || activeLevel);
    var campaignLevel = levelConfig.campaignLevel || activeLevel;
    var adjusted = tuneLevelMoveBudget(levelConfig.moves, minimum, levelConfig.difficultyTier,
      Boolean(getLevelDesign(activeLevel).moves), levelConfig.pacing && levelConfig.pacing.kind,
      campaignLevel);
    var validated = Math.floor(Number((CFG.levelDesign.validatedMoveBudgets || {})[String(campaignLevel)]) || 0);
    var safeMoves = validated > 0 ? validated : Math.max(minimum, adjusted);
    return { tier: levelConfig.difficultyTier, oldMoves: levelConfig.moves,
      safeMinimum: safeMoves, newMoves: safeMoves, pacing: levelConfig.pacing && levelConfig.pacing.kind };
  })()`, game)));
}
function run(options) {
  const game = createGameSandbox(options.useRuntimeOverrides);
  const patchPath = options.patchOut;
  let overrides = {};
  if (fs.existsSync(patchPath)) {
    try { overrides = JSON.parse(fs.readFileSync(patchPath, "utf8")); } catch (_) { overrides = {}; }
  }
  for (let level = options.from; level <= options.to; level++) delete overrides[String(level)];
  const summary = {
    range: [options.from, options.to], totalLevels: options.to - options.from + 1,
    requestedTrials: options.trials, trialStart: options.trialStart, runtimeOverrides: options.useRuntimeOverrides, trialsCompleted: 0,
    checkedSamples: 0, checkedStages: 0, configRepairs: 0, objectiveAdjustments: 0,
    runtimeRepairs: 0, objectiveGridIssues: 0,
    deadlockIssues: 0, deadlockRepairs: 0, moveAdjustments: 0, overrides: 0,
    byTier: {}, issueSamples: []
  };
  const started = Date.now();
  if (options.issueLog) {
    fs.mkdirSync(path.dirname(options.issueLog), { recursive: true });
    fs.writeFileSync(options.issueLog, "");
  }
  function recordIssue(issue) {
    if (summary.issueSamples.length < 20) summary.issueSamples.push(issue);
    if (options.issueLog) fs.appendFileSync(options.issueLog, JSON.stringify(issue) + "\n");
  }
  function persist(status) {
    summary.status = status;
    summary.elapsedMs = Date.now() - started;
    summary.overrides = Object.keys(overrides).length;
    fs.mkdirSync(path.dirname(options.out), { recursive: true });
    fs.writeFileSync(options.out, JSON.stringify(summary, null, 2) + "\n");
    fs.writeFileSync(patchPath, JSON.stringify(overrides, null, 2) + "\n");
    const js = "// Generated by `npm run levels:audit`; do not edit by hand.\nvar SAGA_LEVEL_QA_OVERRIDES = " +
      JSON.stringify(overrides) + ";\n";
    fs.writeFileSync(options.jsOut, js);
  }
  for (let trial = 0; trial < options.trials; trial++) {
  for (let level = options.from; level <= options.to; level++) {
    const setup = configureBoard(game, level, 0, options.trialStart + trial);
    summary.checkedSamples++;
    const generated = vm.runInContext("levelConfig", game);
    const originalObjectives = objectivesSnapshot(game);
    const bot1 = bot1ObjectiveGridAudit(game);
    const bot2 = bot2DeadlockReachability(game);
    const bot3 = bot3MoveBalance(game);
    const tier = bot3.tier || "unknown";
    summary.byTier[tier] = (summary.byTier[tier] || 0) + 1;
    summary.checkedStages++;
    if (setup.shuffleRepaired) summary.deadlockRepairs++;
    if (bot1.fixes.length) summary.runtimeRepairs += bot1.fixes.length;
    const unresolved = bot1.checks.missingCrushTypes.length + bot1.checks.missingBlockerLayers.length +
      Number(bot1.checks.basketMismatch) + bot1.checks.blockedBasketExits.length +
      bot1.checks.shallowBaskets.length + bot1.checks.missingBasketGates.length + Number(bot1.checks.badTimer) +
      Number(bot1.checks.unbreakablePatternMismatch) + Number(bot1.checks.unbreakableExitSealed);
    summary.objectiveGridIssues += unresolved;
    if (!bot2.matchWindow || !bot2.exitCells || !bot2.hasLegalMove) summary.deadlockIssues++;
    const safeMoves = Math.max(bot3.safeMinimum, bot3.newMoves);
    const patch = {};
    if (JSON.stringify(originalObjectives) !== JSON.stringify(bot1.after)) {
      // Objective reductions/substitutions can silently trivialize a level.
      // Report them for design review rather than exporting an easier objective override.
      summary.configRepairs++;
      summary.objectiveAdjustments++;
      recordIssue({ level, trial: options.trialStart + trial + 1,
        campaignLevel: generated.campaignLevel, originalObjectives, auditedObjectives: bot1.after,
        fixes: bot1.fixes, issue: "runtime audit changed configured objectives" });
    }
    if (trial === 0 && safeMoves !== generated.moves) {
      patch.moves = safeMoves;
      summary.moveAdjustments++;
    }
    if (Object.keys(patch).length) {
      overrides[String(level)] = patch;
      summary.overrides++;
    }
    if (unresolved || !bot2.matchWindow || !bot2.exitCells || !bot2.hasLegalMove) {
      recordIssue({ level, trial: options.trialStart + trial + 1, campaignLevel: generated.campaignLevel,
        theme: generated.theme, fixes: bot1.fixes, objectives: bot1.after,
        objectiveChecks: bot1.checks, grid: bot2 });
    }
    if (setup.stageCount > 1) {
      for (let stageIndex = 1; stageIndex < setup.stageCount; stageIndex++) {
        const stageSetup = configureBoard(game, level, stageIndex, options.trialStart + trial);
        summary.checkedStages++;
        if (stageSetup.shuffleRepaired) summary.deadlockRepairs++;
        const stageAudit = bot1ObjectiveGridAudit(game);
        const stageGrid = bot2DeadlockReachability(game);
        summary.runtimeRepairs += stageAudit.fixes.length;
        if (JSON.stringify(stageAudit.before) !== JSON.stringify(stageAudit.after)) {
          summary.configRepairs++;
          summary.objectiveAdjustments++;
          recordIssue({ level, stageIndex, trial: options.trialStart + trial + 1,
            campaignLevel: generated.campaignLevel, originalObjectives: stageAudit.before,
            auditedObjectives: stageAudit.after, fixes: stageAudit.fixes,
            issue: "runtime audit changed configured stage objectives" });
        }
        const stageUnresolved = stageAudit.checks.missingCrushTypes.length + stageAudit.checks.missingBlockerLayers.length +
          Number(stageAudit.checks.basketMismatch) + stageAudit.checks.blockedBasketExits.length +
          stageAudit.checks.shallowBaskets.length + stageAudit.checks.missingBasketGates.length + Number(stageAudit.checks.badTimer) +
          Number(stageAudit.checks.unbreakablePatternMismatch) + Number(stageAudit.checks.unbreakableExitSealed);
        summary.objectiveGridIssues += stageUnresolved;
        if (!stageGrid.matchWindow || !stageGrid.exitCells || !stageGrid.hasLegalMove) summary.deadlockIssues++;
        if (stageUnresolved || !stageGrid.matchWindow || !stageGrid.exitCells || !stageGrid.hasLegalMove) {
          recordIssue({ level, stageIndex, trial: options.trialStart + trial + 1,
            campaignLevel: generated.campaignLevel, theme: generated.theme, fixes: stageAudit.fixes,
            objectives: stageAudit.after, objectiveChecks: stageAudit.checks, grid: stageGrid });
        }
      }
    }
  }
    summary.trialsCompleted++;
    persist(trial + 1 < options.trials ? "running" : "complete");
    console.log(`Trial ${summary.trialsCompleted}/${options.trials} complete: ${summary.checkedSamples} samples, ` +
      `${summary.objectiveGridIssues} objective-grid issues, ${summary.deadlockIssues} deadlock issues, ` +
      `${summary.elapsedMs} ms elapsed`);
  }
  persist("complete");
  console.log(JSON.stringify({ checked: summary.totalLevels, stages: summary.checkedStages,
    runtimeRepairs: summary.runtimeRepairs, objectiveAdjustments: summary.objectiveAdjustments,
    objectiveGridIssues: summary.objectiveGridIssues,
    deadlockIssues: summary.deadlockIssues, deadlockRepairs: summary.deadlockRepairs,
    moveAdjustments: summary.moveAdjustments,
    overrides: summary.overrides, elapsedMs: summary.elapsedMs, report: path.relative(ROOT, options.out) }, null, 2));
  if (summary.objectiveAdjustments || summary.objectiveGridIssues || summary.deadlockIssues) process.exitCode = 1;
}
try { run(parseArgs(process.argv.slice(2))); }
catch (error) { console.error(error.stack || error); process.exitCode = 1; }
