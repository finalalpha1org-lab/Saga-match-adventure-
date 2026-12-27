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
  vm.runInContext(engineSource, context, { filename: "game-engine.js" });
  vm.runInContext(gameSource, context, { filename: "main.js" });
  return context;
}

test("cloud save reconciliation keeps highest progress and honors an explicit developer reset", () => {
  const game = createGame();
  const result = vm.runInContext(`
    var remoteSave = defaultSave();
    remoteSave.level = 18;
    remoteSave.coins = 45;
    remoteSave.boosters.rocket = 5;
    remoteSave.storySeen = { opening: true };
    var localSave = defaultSave();
    localSave.level = 22;
    localSave.coins = 60;
    localSave.boosters.rocket = 2;
    localSave.storySeen = { chapterTwo: true };
    var merged = mergeCloudSave(remoteSave, localSave);
    var newestLocal = Object.assign({}, localSave, { level: 18, updatedAtMs: 400, coins: 51,
      boosters: Object.assign({}, localSave.boosters, { rocket: 2 }) });
    var olderRemote = Object.assign({}, remoteSave, { level: 18, updatedAtMs: 300, coins: 74,
      boosters: Object.assign({}, remoteSave.boosters, { rocket: 8 }) });
    var latestSnapshot = mergeCloudSave(olderRemote, newestLocal);
    var laterCloud = mergeCloudSave(Object.assign({}, olderRemote, { updatedAtMs: 500 }), newestLocal);
    localSave.level = 1;
    localSave.progressResetAt = 200;
    remoteSave.level = 22;
    remoteSave.progressResetAt = 100;
    var reset = mergeCloudSave(remoteSave, localSave);
    ({ level: merged.level, coins: merged.coins, tools: merged.boosters.rocket,
      stories: Object.keys(merged.storySeen).sort(), latestCoins: latestSnapshot.coins,
      latestTools: latestSnapshot.boosters.rocket, laterCloudCoins: laterCloud.coins,
      laterCloudTools: laterCloud.boosters.rocket, resetLevel: reset.level });
  `, game);
  assert.equal(result.level, 22);
  assert.equal(result.coins, 60);
  assert.equal(result.tools, 2);
  assert.deepEqual(Array.from(result.stories), ["chapterTwo", "opening"]);
  assert.equal(result.latestCoins, 51);
  assert.equal(result.latestTools, 2);
  assert.equal(result.laterCloudCoins, 74);
  assert.equal(result.laterCloudTools, 8);
  assert.equal(result.resetLevel, 1, "an explicit reset takes precedence over stale cloud progress");
});

test("campaign reset is developer-only, confirmed, and returns to the map", () => {
  const game = createGame();
  const result = vm.runInContext(`
    save = defaultSave();
    save.level = 88;
    save.exp = 450;
    save.playerLevel = 9;
    save.levelFailures = { "87": 4 };
    developerAccount = false;
    var denied = developerResetAllLevels();
    var mapReturns = 0;
    var saved = 0;
    window.confirm = function () { return true; };
    backToMap = function () { mapReturns++; };
    persist = function () { saved++; };
    hideOverlay = function () {};
    showToast = function () {};
    developerAccount = true;
    var allowed = developerResetAllLevels();
    ({ denied: denied, allowed: allowed, level: save.level, exp: save.exp, playerLevel: save.playerLevel,
      failures: Object.keys(save.levelFailures).length, mapReturns: mapReturns, saved: saved });
  `, game);
  assert.equal(result.denied, false);
  assert.equal(result.allowed, true);
  assert.equal(result.level, 1);
  assert.equal(result.exp, 0);
  assert.equal(result.playerLevel, 1);
  assert.equal(result.failures, 0);
  assert.equal(result.mapReturns, 1);
  assert.equal(result.saved, 1);
});

test("home-screen install manifest and worker stay within this GitHub Pages app path", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.webmanifest"), "utf8"));
  const worker = fs.readFileSync(path.join(root, "service-worker.js"), "utf8");
  const registration = fs.readFileSync(path.join(root, "pwa-register.js"), "utf8");
  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  assert.equal(manifest.display, "standalone");
  manifest.icons.forEach((icon) => assert.ok(fs.existsSync(path.join(root, icon.src.replace(/^\.\//, "")))));
  assert.match(worker, /saga-match-shell-v36/);
  assert.match(worker, /level-qa-overrides\.js\?v=3/);
  assert.match(worker, /main\.js\?v=102/);
  assert.match(worker, /game-engine-contrast-v2\.js/);
  assert.match(worker, /config\.js\?v=28/);
  assert.match(worker, /assets\.js\?v=20/);
  assert.match(worker, /firebase-auth\.bundle\.js\?v=5/);
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.match(html, /config\.js\?v=28/);
  assert.match(html, /assets\.js\?v=20/);
  assert.match(html, /game-engine-contrast-v2\.js/);
  assert.match(html, /main\.js\?v=102/);
  assert.match(html, /\.coin-pile-icon img\s*\{[^}]*width:12px;height:12px/,
    "coin art in the daily stamp summary must be constrained to its icon size outside the HUD pills");
  assert.match(registration, /register\("\.\/service-worker\.js", \{ scope: "\.\/" \}\)/);
  const authSource = fs.readFileSync(path.join(root, "firebase-auth.js"), "utf8");
  assert.match(authSource, /browserLocalPersistence/);
  assert.match(authSource, /getFirestore\(app,\s*"ai-studio-wiyadamguide-9c375a47-f83a-412b-95ef-4546d2877919"\)/);
  assert.match(fs.readFileSync(path.join(root, "firebase-auth.bundle.js"), "utf8"),
    /ai-studio-wiyadamguide-9c375a47-f83a-412b-95ef-4546d2877919/);
});

test("Pages deployment stages every local runtime script and PWA file referenced by index", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const workflow = fs.readFileSync(path.join(root, ".github", "workflows", "pages.yml"), "utf8");
  const copyLine = workflow.split("\n").find((line) => line.includes("cp index.html")) || "";
  for (const file of ["config.js", "assets.js", "palette-contrast-v1.js", "game-engine-contrast-v2.js", "level-qa-overrides.js",
    "main.js", "manifest.webmanifest", "service-worker.js", "pwa-register.js"]) {
    if (file !== "service-worker.js") assert.ok(html.includes(file), "index must reference " + file);
    assert.ok(copyLine.includes(file), "Pages artifact must include " + file);
  }
  assert.ok(copyLine.includes("firebase-auth.bundle.js"),
    "Pages artifact must include the locally imported Firebase bundle");
});

test("cloud save listeners pull newer progress into a separately installed app", () => {
  const game = createGame();
  const result = vm.runInContext(`(function () {
    save = defaultSave();
    save.coins = 12;
    save.updatedAtMs = 100;
    firebaseAuthUid = "same-google-user";
    cloudSaveReady = true;
    refreshHud = updateAccountUI = function () {};
    var deliver;
    firebaseAuthApi = {
      db: {},
      doc: function () { return {}; },
      onSnapshot: function (reference, next) { deliver = next; return function () {}; }
    };
    listenToCloudSave(firebaseAuthUid);
    var remote = defaultSave();
    remote.coins = 9876;
    remote.level = 12;
    remote.updatedAtMs = 200;
    deliver({ exists: function () { return true; }, data: function () {
      return { save: remote, updatedAtMs: 200 };
    } });
    return { coins: save.coins, level: save.level, listeningUid: cloudSaveListenerUid };
  })()`, game);
  assert.equal(result.coins, 9876);
  assert.equal(result.level, 12);
  assert.equal(result.listeningUid, "same-google-user");
});

test("cloud sync reports success only after an atomic remote write completes", async () => {
  const game = createGame();
  const result = await vm.runInContext(`(async function () {
    var timerCallback;
    setTimeout = function (callback) { timerCallback = callback; return 1; };
    clearTimeout = function () {};
    save = defaultSave();
    save.coins = 321;
    save.updatedAtMs = 10;
    firebaseAuthUid = "developer-user";
    developerAccount = true;
    developerOptions = { unlockAllLevels: true, unlimitedMoney: false, unlimitedTools: false,
      unlimitedHearts: false, autoMoveToWin: false };
    developerOptionsUpdatedAtMs = 20;
    cloudSaveReady = true;
    cloudSaveWriteReady = false;
    updateAccountUI = refreshHud = refreshDeveloperPanelStatus = function () {};
    var payload;
    firebaseAuthApi = {
      db: {},
      doc: function () { return {}; },
      runTransaction: function (db, update) {
        var transaction = {
          get: function () { return Promise.resolve({ exists: function () { return false; }, data: function () { return null; } }); },
          set: function (reference, value) { payload = value; }
        };
        return update(transaction);
      }
    };
    scheduleCloudSaveWrite();
    var statusWhilePending = cloudSaveStatusText();
    timerCallback();
    await cloudSaveWritePromise;
    return { statusWhilePending: statusWhilePending, statusAfterWrite: cloudSaveStatusText(),
      savedCoins: payload.save.coins, savedDeveloperOption: payload.developerOptions.unlockAllLevels };
  })()`, game);
  assert.match(result.statusWhilePending, /Syncing/);
  assert.match(result.statusAfterWrite, /Progress synced/);
  assert.equal(result.savedCoins, 321);
  assert.equal(result.savedDeveloperOption, true);
});

test("developer options are cloud-eligible only for the verified developer account", () => {
  const game = createGame();
  const result = vm.runInContext(`(function () {
    developerOptions = { unlockAllLevels: false, unlimitedMoney: false, unlimitedTools: false,
      unlimitedHearts: false, autoMoveToWin: false };
    developerOptionsUpdatedAtMs = 10;
    developerAccount = false;
    var rejected = applyCloudDeveloperOptions({ developerOptions: { unlimitedMoney: true },
      developerOptionsUpdatedAtMs: 20 });
    developerAccount = true;
    refreshDeveloperPanelStatus = function () {};
    refreshHud = function () {};
    var applied = applyCloudDeveloperOptions({ developerOptions: { unlimitedMoney: true },
      developerOptionsUpdatedAtMs: 20 });
    return { rejected: rejected, applied: applied, enabled: developerOptions.unlimitedMoney,
      updatedAt: developerOptionsUpdatedAtMs };
  })()`, game);
  assert.equal(result.rejected, false);
  assert.equal(result.applied, true);
  assert.equal(result.enabled, true);
  assert.equal(result.updatedAt, 20);
});

test("cloud sync status identifies missing Firestore setup and actionable permission errors", () => {
  const game = createGame();
  const missingDb = vm.runInContext(`(function () {
    firebaseAuthUid = "user-1";
    cloudSaveError = "firestore/failed-precondition";
    return cloudSaveStatusText();
  })()`, game);
  assert.match(missingDb, /failed-precondition/);
  assert.match(missingDb, /Create the configured Firestore database/);
  const denied = vm.runInContext(`(function () {
    cloudSaveError = "firestore/permission-denied";
    return cloudSaveStatusText();
  })()`, game);
  assert.match(denied, /Publish firestore\.rules/);
});

test("first Google sign-in tap waits for the Firebase module instead of requiring a second tap", async () => {
  const game = createGame();
  const result = await vm.runInContext(`(async function () {
    var popupCalls = 0;
    firebaseAuthReady = false;
    firebaseAuthLoading = false;
    firebaseAuthApi = null;
    firebaseAuthError = "";
    showToast = function () {};
    loadFirebaseAuthModule = function () {
      firebaseAuthApi = {
        auth: {}, googleProvider: {}, authPersistenceReady: Promise.resolve(),
        signInWithPopup: function () { popupCalls++; return Promise.resolve(); }
      };
      firebaseAuthReady = true;
      return Promise.resolve(firebaseAuthApi);
    };
    await signInWithGoogle();
    return popupCalls;
  })()`, game);
  assert.equal(result, 1);
});

test("pause menu exposes profile and standard retry/map controls", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const pausePanel = html.match(/<div id="pauseLayer"[\s\S]*?<\/div>\s*<\/div>/);
  assert.ok(pausePanel);
  assert.match(pausePanel[0], /id="btnResume"/);
  assert.match(pausePanel[0], /id="btnRestart">Try Again<\/button>/);
  assert.match(pausePanel[0], /id="btnPauseProfile">Player Profile<\/button>/);
  assert.match(pausePanel[0], /id="btnQuit2">Quit to Map<\/button>/);
});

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

test("relief levels seed a deterministic adjacent special-candy combo", () => {
  const game = createGame();
  vm.runInContext(`
    boardSize = 4;
    boardFences = {};
    tileSize = 30;
    levelConfig = { seedSpecials: true };
    board = Array.from({ length: boardSize }, function (_, row) {
      return Array.from({ length: boardSize }, function (_, col) { return makeTile((row + col) % 4, row, col, false); });
    });
    addSpecialBirthFx = function () {};
    seedResult = seedLevelSpecialPair();
  `, game);
  assert.equal(vm.runInContext("seedResult", game), true);
  assert.deepEqual(Array.from(vm.runInContext("[board[1][1].special.kind, board[1][2].special.kind]", game)), ["rocket-h", "wrapped"]);
});

test("portal and conveyor mechanics arrive with the level 41–80 grid chapter", () => {
  const game = createGame();
  vm.runInContext(`
    activeLevel = 77;
    boardSize = boardSizeForLevel(activeLevel);
    levelConfig = { cannons: [] };
    resetBoardLayers(buildBoardGeometry(activeLevel, boardSize));
    setupBoardMechanics();
  `, game);
  assert.equal(vm.runInContext("boardMechanics.teleporters.length", game), 1);
  assert.equal(vm.runInContext("boardMechanics.conveyors.length", game), 0);
  vm.runInContext(`
    activeLevel = 80;
    boardSize = boardSizeForLevel(activeLevel);
    levelConfig = { cannons: [] };
    resetBoardLayers(buildBoardGeometry(activeLevel, boardSize));
    setupBoardMechanics();
  `, game);
  assert.equal(vm.runInContext("boardMechanics.conveyors.length", game), 1);
});

test("ordinary mechanical-chapter levels keep straight-down gravity", () => {
  const game = createGame();
  vm.runInContext(`
    activeLevel = 85;
    boardSize = boardSizeForLevel(activeLevel);
    levelConfig = { cannons: [], diagonalGravity: false };
    resetBoardLayers(buildBoardGeometry(activeLevel, boardSize));
    setupBoardMechanics();
  `, game);
  assert.equal(vm.runInContext("boardMechanics.gravityArrows.length", game), 0);
  assert.equal(vm.runInContext("boardMechanics.diagonalGravity", game), false);
  assert.equal(vm.runInContext("Array.from(boardLayers.gravity).every(function (direction) { return direction === GRAVITY_DOWN; })", game), true);
});

test("diagonal gravity is deterministic, rare, and limited to challenging grid shapes", () => {
  const game = createGame();
  const result = vm.runInContext(`
    var early = [];
    for (var earlyLevel = 1; earlyLevel <= 80; earlyLevel++) {
      if (getLevelConfig(stageForCampaignLevel(earlyLevel)).diagonalGravity) early.push(earlyLevel);
    }
    var selected = [];
    for (var campaignLevel = 81; campaignLevel <= 500; campaignLevel++) {
      var stage = stageForCampaignLevel(campaignLevel);
      var levelSettings = getLevelConfig(stage);
      if (levelSettings.diagonalGravity) selected.push({ level: campaignLevel,
        template: getBoardTemplateId(stage, boardSizeForLevel(stage)), bias: levelSettings.diagonalGravityBias });
    }
    ({ early: early.length, selected: selected,
      stable: selected.every(function (selection) {
        var levelSettings = getLevelConfig(stageForCampaignLevel(selection.level));
        return levelSettings.diagonalGravity && levelSettings.diagonalGravityBias === selection.bias;
      }) });
  `, game);
  assert.equal(result.early, 0, "beginner levels never enable diagonal gravity");
  assert.ok(result.selected.length > 0 && result.selected.length < 60,
    "only a small subset gets the special gravity mechanic");
  assert.ok(result.selected.every(function (selection) {
    return ["asymmetric", "zig-zag", "stair-step", "hourglass", "star", "butterfly", "wings", "center-diamond"]
      .includes(selection.template) && ["left", "right"].includes(selection.bias);
  }), "gravity is limited to complex masks and picks exactly one slide direction");
  assert.equal(result.stable, true, "the selection and its one-sided bias are seeded and repeatable");
});

test("key-lock blueprints reserve a detached pocket for a guaranteed color-bomb/rocket key", () => {
  const game = createGame();
  vm.runInContext(`
    activeLevel = 120;
    boardSize = 9;
    levelConfig = getLevelConfig(activeLevel);
    resetBoardLayers(buildBoardGeometry(activeLevel, boardSize));
    board = Array.from({ length: boardSize }, function (_, row) {
      return Array.from({ length: boardSize }, function (_, col) {
        return isPlayableCell(row, col) ? makeTile((row + col) % 5, row, col, false) : null;
      });
    });
    boardMechanics = { conveyors: [], teleporters: [] };
    addSpecialBirthFx = function () {};
    seedBlueprintSpecials();
    spawnCollectibles();
  `, game);
  assert.equal(vm.runInContext("levelConfig.blueprint.kind", game), "key-lock");
  assert.equal(vm.runInContext("getBoardTemplateId(120, 9)", game), "side-pocket-east-2x2");
  assert.equal(vm.runInContext("board[0][7].special.kind", game), "color-bomb");
  assert.equal(vm.runInContext("board[0][8].special.kind", game), "rocket-h");
  assert.equal(vm.runInContext("isPlayableCell(1, 8) && !isPlayableCell(2, 8) && !isPlayableCell(0, 6)", game), true);
});

test("16 procedural blueprints mutate side pockets, conveyor loops, portals, zones, blockers, and palettes", () => {
  const game = createGame();
  const result = vm.runInContext(`({
    count: CFG.levelDesign.mechanicBlueprints.length,
    sequence: [120, 132, 144, 156, 168, 180, 192, 204, 216, 228, 240, 252, 264, 276, 288, 492].map(function (level) {
      var blueprint = getMechanicBlueprint(stageForCampaignLevel(level));
      return blueprint && blueprint.id;
    }),
    mutated: getLevelConfig(stageForCampaignLevel(252)).blueprint.mirror,
    mirroredTemplate: getBoardTemplateId(stageForCampaignLevel(252), 9),
    mirroredGeometry: Array.from(buildBoardGeometry(stageForCampaignLevel(252), 9)),
    palette: getLevelConfig(stageForCampaignLevel(132)).typeCount
  })`, game);
  assert.equal(result.count, 16);
  assert.deepEqual(Array.from(result.sequence), [
    "key-pocket-east-2x2", "key-pocket-west-2x2", "key-pocket-east-1x4", "key-pocket-west-1x4",
    "conveyor-loop-clockwise", "conveyor-loop-counterclockwise", "conveyor-delivery-loop",
    "portal-zigzag-east", "portal-zigzag-west", "portal-hidden-supply",
    "conveyor-portal-bridge", "mirrored-hazard-mix", "conveyor-zone-left", "split-row-portals",
    "center-diamond-left-slide", "mirrored-conveyor-zone"
  ]);
  assert.equal(result.mutated, true);
  assert.equal(result.mirroredTemplate, "asymmetric");
  assert.equal(result.mirroredGeometry[2 * 9 + 2], 1);
  assert.equal(result.mirroredGeometry[2 * 9 + 6], 0);
  assert.ok(result.palette >= 3 && result.palette <= 6);
});

test("zone blueprints create a side-only conveyor, row-split portals, diagonal center mask, and mirror", () => {
  const game = createGame();
  const result = vm.runInContext(`
    function prepareBlueprintLevel(campaign) {
      activeLevel = stageForCampaignLevel(campaign);
      boardSize = 9;
      levelConfig = getLevelConfig(activeLevel);
      boardFences = {};
      resetBoardLayers(buildBoardGeometry(activeLevel, boardSize));
      setupBoardMechanics();
    }
    prepareBlueprintLevel(264);
    var left = boardMechanics.conveyors[0];
    var leftCols = left.path.map(function (index) { return index % BOARD_WIDTH; });
    var wallCount = Object.keys(boardFences).length;
    prepareBlueprintLevel(276);
    var splitRoutes = boardMechanics.teleporters.length;
    var splitRoute = boardLayers.portalRoutes[boardIndex(2, 4)];
    prepareBlueprintLevel(288);
    var diamond = { diagonal: levelConfig.diagonalGravity, bias: levelConfig.diagonalGravityBias,
      centerVoid: !isPlayableCell(4, 4) };
    prepareBlueprintLevel(492);
    var mirrorPath = boardMechanics.conveyors[0].path.map(function (index) { return index % BOARD_WIDTH; });
    ({ leftZone: left.zone, leftPath: left.path.length, leftMin: Math.min.apply(null, leftCols),
      leftMax: Math.max.apply(null, leftCols), wallCount: wallCount,
      splitRoutes: splitRoutes, splitRoute: splitRoute, diamond: diamond,
      mirrorZone: boardMechanics.conveyors[0].zone,
      mirrorMin: Math.min.apply(null, mirrorPath), mirrorMax: Math.max.apply(null, mirrorPath) });
  `, game);
  assert.equal(result.leftZone, "left");
  assert.equal(result.leftPath, 20);
  assert.equal(result.leftMin, 0);
  assert.equal(result.leftMax, 2);
  assert.equal(result.wallCount, 9);
  assert.equal(result.splitRoutes, 9);
  assert.equal(result.splitRoute, boardIndexShim(4, 4));
  assert.deepEqual(JSON.parse(JSON.stringify(result.diamond)), { diagonal: true, bias: "left", centerVoid: true });
  assert.equal(result.mirrorZone, "right");
  assert.equal(result.mirrorMin, 6);
  assert.equal(result.mirrorMax, 8);
});

test("conveyor loops animate a three-turn delivery of combo candies to an adjacent dock", () => {
  const game = createGame();
  vm.runInContext(`
    activeLevel = stageForCampaignLevel(192);
    boardSize = 9;
    levelConfig = getLevelConfig(activeLevel);
    resetBoardLayers(buildBoardGeometry(activeLevel, boardSize));
    board = Array.from({ length: boardSize }, function (_, row) {
      return Array.from({ length: boardSize }, function (_, col) {
        return isPlayableCell(row, col) ? makeTile((row + col) % 5, row, col, false) : null;
      });
    });
    tileSize = 32;
    addSpecialBirthFx = function () {};
    showToast = function () {};
    setupBoardMechanics();
    seedBlueprintSpecials();
    applyConveyorBelts();
    applyConveyorBelts();
    applyConveyorBelts();
  `, game);
  assert.equal(vm.runInContext("boardMechanics.conveyors[0].loop", game), true);
  assert.equal(vm.runInContext("boardMechanics.conveyorTurns", game), 3);
  assert.equal(vm.runInContext("boardMechanics.conveyors[0].delivery.complete", game), true);
  assert.equal(vm.runInContext("board[Math.floor(boardMechanics.conveyors[0].delivery.dock[0] / BOARD_WIDTH)][boardMechanics.conveyors[0].delivery.dock[0] % BOARD_WIDTH].special.kind", game), "rocket-h");
  assert.equal(vm.runInContext("board[Math.floor(boardMechanics.conveyors[0].delivery.dock[1] / BOARD_WIDTH)][boardMechanics.conveyors[0].delivery.dock[1] % BOARD_WIDTH].special.kind", game), "color-bomb");
});

test("portal-chain blueprints link three gravity lanes and preserve hidden supply routing", () => {
  const game = createGame();
  vm.runInContext(`
    activeLevel = stageForCampaignLevel(204);
    boardSize = 9;
    levelConfig = getLevelConfig(activeLevel);
    resetBoardLayers(buildBoardGeometry(activeLevel, boardSize));
    setupBoardMechanics();
  `, game);
  assert.equal(vm.runInContext("boardMechanics.teleporters.length", game), 2);
  assert.equal(vm.runInContext("boardMechanics.teleporters.every(function (pair) { return pair.gravityRoute; })", game), true);
  assert.equal(vm.runInContext("boardLayers.portalRoutes[boardIndex(8, 0)]", game), boardIndexShim(0, 4));
  assert.equal(vm.runInContext("boardLayers.portalRoutes[boardIndex(8, 4)]", game), boardIndexShim(0, 8));
  vm.runInContext(`
    activeLevel = stageForCampaignLevel(228);
    boardSize = 9;
    levelConfig = getLevelConfig(activeLevel);
    resetBoardLayers(buildBoardGeometry(activeLevel, boardSize));
    setupBoardMechanics();
  `, game);
  assert.equal(vm.runInContext("levelConfig.blueprint.supplyLane", game), true);
  assert.equal(vm.runInContext("boardMechanics.teleporters.length", game), 2);
  vm.runInContext(`
    activeLevel = stageForCampaignLevel(240);
    boardSize = 9;
    levelConfig = getLevelConfig(activeLevel);
    resetBoardLayers(buildBoardGeometry(activeLevel, boardSize));
    setupBoardMechanics();
  `, game);
  assert.equal(vm.runInContext("boardMechanics.conveyors.length", game), 1);
  assert.equal(vm.runInContext("boardMechanics.teleporters.some(function (pair) { return pair.beltPortal; })", game), true);
  assert.ok(vm.runInContext("boardMechanics.conveyors[0].portalEntry", game) >= 0);
});

function boardIndexShim(row, col) { return row * 9 + col; }

test("conveyor snapshot moves atomically and a frozen blocker halts the upstream chain", () => {
  const game = createGame();
  vm.runInContext(`
    boardSize = 3;
    board = Array.from({ length: 3 }, function (_, row) {
      return Array.from({ length: 3 }, function (_, col) { return null; });
    });
    var beltPath = [0, 1, 2, 5, 8];
    beltPath.forEach(function (index, order) {
      board[Math.floor(index / BOARD_WIDTH)][index % BOARD_WIDTH] = makeTile(order, Math.floor(index / BOARD_WIDTH), index % BOARD_WIDTH, false);
    });
    var frozen = board[0][2];
    frozen.blocker = { kind: "chain", hits: 1 };
    var downstream = board[1][2];
    board[2][2] = null;
    boardMechanics = { conveyors: [{ path: beltPath, closed: true }], conveyorTurns: 0 };
    applyConveyorBelts();
  `, game);
  assert.equal(vm.runInContext("board[0][2].blocker.kind", game), "chain");
  assert.equal(vm.runInContext("board[1][2]", game), null);
  assert.equal(vm.runInContext("board[2][2] === downstream", game), true);
  assert.equal(vm.runInContext("board[0][0].type", game), 0, "candies behind the frozen cell do not overwrite each other");
  assert.equal(vm.runInContext("board[0][1].type", game), 1);
});

test("conveyor portal handoff is an atomic one-cell step and waits for a blocked exit", () => {
  const game = createGame();
  vm.runInContext(`
    boardSize = 3;
    tileSize = 32;
    board = Array.from({ length: 3 }, function (_, row) {
      return Array.from({ length: 3 }, function (_, col) { return null; });
    });
    var transferPath = [0, 1, 2];
    transferPath.forEach(function (index, order) {
      board[Math.floor(index / BOARD_WIDTH)][index % BOARD_WIDTH] = makeTile(order, Math.floor(index / BOARD_WIDTH), index % BOARD_WIDTH, false);
    });
    var exitingCandy = board[0][2];
    boardMechanics = { conveyors: [{ path: transferPath, closed: true, portalTransfer: true, portalEntry: 2, portalExit: 18 }], conveyorTurns: 0 };
    addBlastRing = function () {};
    applyConveyorBelts();
    var firstStep = [board[0][0], board[0][1], board[0][2], board[2][0]];
    applyConveyorBelts();
    var blockedStep = [board[0][0], board[0][1], board[0][2], board[2][0]];
  `, game);
  assert.equal(vm.runInContext("firstStep[0]", game), null);
  assert.equal(vm.runInContext("firstStep[1].type", game), 0);
  assert.equal(vm.runInContext("firstStep[2].type", game), 1);
  assert.equal(vm.runInContext("firstStep[3] === exitingCandy", game), true);
  assert.equal(vm.runInContext("firstStep[3].portalArrival", game), true);
  assert.equal(vm.runInContext("blockedStep[1] === firstStep[1] && blockedStep[2] === firstStep[2]", game), true);
  assert.equal(vm.runInContext("blockedStep[3] === exitingCandy", game), true, "an occupied portal exit is not overwritten");
});

test("gravity follows a linked portal when the next cell is a topology void", () => {
  const game = createGame();
  vm.runInContext(`
    boardSize = 3;
    var topology = new Uint8Array(BOARD_CELL_COUNT);
    for (var r = 0; r < boardSize; r++) for (var c = 0; c < boardSize; c++) topology[boardIndex(r, c)] = 1;
    topology[boardIndex(2, 1)] = 0;
    resetBoardLayers(topology);
    setPortalRoute(1, 1, 2, 0, false);
    levelConfig = { typeCount: 4, cannons: [] };
    boardMechanics = { conveyors: [], cannons: [], teleporters: [] };
    cannonSpawnCounts = {};
    tileSize = 32;
    addBlastRing = function () {};
    board = Array.from({ length: boardSize }, function (_, row) {
      return Array.from({ length: boardSize }, function (_, col) { return null; });
    });
    var routedCandy = makeTile(2, 1, 1, false);
    board[1][1] = routedCandy;
    applyGravityAndRefill();
  `, game);
  assert.equal(vm.runInContext("board[2][0] === routedCandy", game), true);
  assert.notEqual(vm.runInContext("board[1][1] === routedCandy", game), true, "the source lane may refill after the teleport");
  assert.equal(vm.runInContext("routedCandy.portalArrival && routedCandy.teleportTimer > 0", game), true);
});

test("end-of-turn pipeline moves belts once, resolves post-belt cascades, then grows blockers", () => {
  const game = createGame();
  const result = vm.runInContext(`
    movesLeft = 9;
    chocolateSpreadMoves = 10;
    boardMechanics = {
      conveyors: [{}], pendingTurn: true, beltMovedThisTurn: false,
      postBeltResolutionPending: false, endTurnGrowthPending: false,
      skipConveyorThisTurn: false, bombCheckPending: false
    };
    var calls = { belt: 0, chocolate: 0, mixer: 0, fountain: 0 };
    applyConveyorBelts = function () { calls.belt++; };
    applyTeleporterPairs = function () {};
    applyGravityAndRefill = function () {};
    spreadChocolate = function () { calls.chocolate++; };
    spawnFromMixers = function () { calls.mixer++; };
    spawnFromChocolateFountains = function () { calls.fountain++; };
    tickCandyBombTimers = function () { return true; };
    objectivesComplete = function () { return false; };
    hasPossibleMove = function () { return true; };
    updateBoosterArmed = function () {};
    endResolution();
    var firstPhase = { belt: calls.belt, growth: calls.chocolate, state: gameState };
    boardMechanics.pendingTurn = true; // a match created by post-belt gravity
    endResolution();
    ({ calls: calls, firstPhase: firstPhase, finalState: gameState,
       moved: boardMechanics.beltMovedThisTurn });
  `, game);
  assert.equal(result.firstPhase.belt, 1);
  assert.equal(result.firstPhase.growth, 0);
  assert.equal(result.firstPhase.state, "fall");
  assert.equal(result.calls.belt, 1, "post-belt cascades never advance the belt twice in the same move");
  assert.deepEqual([result.calls.chocolate, result.calls.mixer, result.calls.fountain], [1, 1, 1]);
  assert.equal(result.finalState, "idle");
  assert.equal(result.moved, false, "the per-turn guard resets only after the full pipeline completes");
});

test("gravity never sidesteps a solid blocker, even on diagonal-gravity levels", () => {
  const game = createGame();
  vm.runInContext(`
    boardSize = 3;
    var topology = new Uint8Array(BOARD_CELL_COUNT);
    for (var r = 0; r < boardSize; r++) for (var c = 0; c < boardSize; c++) topology[boardIndex(r, c)] = 1;
    resetBoardLayers(topology);
    levelConfig = { typeCount: 4, diagonalGravity: true, diagonalGravityBias: "right" };
    boardMechanics = { conveyors: [], cannons: [] };
    cannonSpawnCounts = {};
    tileSize = 40;
    board = Array.from({ length: boardSize }, function () {
      return Array.from({ length: boardSize }, function () { return null; });
    });
    var fallingCandy = makeTile(1, 0, 1, false);
    board[0][1] = fallingCandy;
    board[1][1] = makeTile(0, 1, 1, false);
    board[1][1].blocker = { kind: "chocolate", hits: 2 };
    applyGravityAndRefill();
  `, game);
  assert.equal(vm.runInContext("board[0][1] === fallingCandy", game), true);
  assert.ok(vm.runInContext("board[2][1] && board[2][1] !== fallingCandy", game),\n    "a separate downstream supply refills the lane without moving the candy through the blocker");
});

test("diagonal gravity flows only through genuine cutouts with a void above the destination", () => {
  const game = createGame();
  vm.runInContext(`
    boardSize = 3;
    var topology = new Uint8Array(BOARD_CELL_COUNT);
    for (var r = 0; r < boardSize; r++) for (var c = 0; c < boardSize; c++) topology[boardIndex(r, c)] = 1;
    topology[boardIndex(2, 1)] = 0; // straight-down cell
    topology[boardIndex(1, 2)] = 0; // void above the diagonal destination
    resetBoardLayers(topology);
    levelConfig = { typeCount: 4, diagonalGravity: true, diagonalGravityBias: "right" };
    boardMechanics = { conveyors: [], cannons: [] };
    cannonSpawnCounts = {};
    tileSize = 40;
    board = Array.from({ length: boardSize }, function () {
      return Array.from({ length: boardSize }, function () { return null; });
    });
    var fallingCandy = makeTile(1, 1, 1, false);
    board[1][1] = fallingCandy;
    applyGravityAndRefill();
  `, game);
  assert.equal(vm.runInContext("board[2][2] === fallingCandy", game), true);
});

test("one-sided diagonal gravity never falls back when only the opposite cutout is open", () => {
  const game = createGame();
  vm.runInContext(`
    boardSize = 3;
    var topology = new Uint8Array(BOARD_CELL_COUNT);
    for (var r = 0; r < boardSize; r++) for (var c = 0; c < boardSize; c++) topology[boardIndex(r, c)] = 1;
    topology[boardIndex(2, 1)] = 0;
    topology[boardIndex(1, 0)] = 0;
    resetBoardLayers(topology);
    levelConfig = { typeCount: 4, diagonalGravity: true, diagonalGravityBias: "right" };
    boardMechanics = { conveyors: [], cannons: [] };
    cannonSpawnCounts = {};
    tileSize = 40;
    board = Array.from({ length: boardSize }, function () {
      return Array.from({ length: boardSize }, function () { return null; });
    });
    board[1][1] = makeTile(1, 1, 1, false);
    var oneSidedCandy = board[1][1];
    applyGravityAndRefill();
  `, game);
  assert.equal(vm.runInContext("board[1][1] === oneSidedCandy", game), true);
  assert.notEqual(vm.runInContext("board[2][0]", game), vm.runInContext("oneSidedCandy", game));
});

test("regular levels never sidestep a blocked straight-down gravity path", () => {
  const game = createGame();
  vm.runInContext(`
    boardSize = 3;
    var topology = new Uint8Array(BOARD_CELL_COUNT);
    for (var r = 0; r < boardSize; r++) for (var c = 0; c < boardSize; c++) topology[boardIndex(r, c)] = 1;
    topology[boardIndex(2, 1)] = 0;
    resetBoardLayers(topology);
    levelConfig = { typeCount: 4, diagonalGravity: false };
    boardMechanics = { conveyors: [], cannons: [] };
    cannonSpawnCounts = {};
    tileSize = 40;
    board = Array.from({ length: boardSize }, function () {
      return Array.from({ length: boardSize }, function () { return null; });
    });
    var straightCandy = makeTile(1, 1, 1, false);
    board[1][1] = straightCandy;
    applyGravityAndRefill();
  `, game);
  assert.equal(vm.runInContext("board[1][1] === straightCandy", game), true);
  assert.notEqual(vm.runInContext("board[2][2] === straightCandy", game), true);
});

test("gravity slides around unbreakable walls diagonally and rejects corner cuts", () => {
  const game = createGame();
  const result = vm.runInContext(`(function () {
    var size = 5, topology = new Uint8Array(25).fill(1), gravity = new Uint8Array(25);
    var state = { size: size, width: size, topology: topology, gravity: gravity, fences: {} };
    var tile = { type: 2, row: 1, col: 2 };
    var board = Array.from({ length: size }, function () { return Array(size).fill(null); });
    board[1][2] = tile;
    board[2][2] = { type: -1, row: 2, col: 2,
      blocker: { kind: "obsidian", hits: 1, maxHits: 1, indestructible: true } };
    var moved = SagaGameEngine.applyGravityAndRefill(stateWithBoard(state, board), {
      spawnTile: function () { return null; }
    });
    var aroundWall = moved.moves.some(function (move) {
      return move.tile === tile && move.fromRow === 1 && move.fromCol === 2 &&
        move.row === 2 && move.col === 3 && move.diagonal;
    });
    var blockedBoard = Array.from({ length: size }, function () { return Array(size).fill(null); });
    var trapped = { type: 1, row: 1, col: 2 };
    blockedBoard[1][2] = trapped;
    blockedBoard[2][2] = { type: -1, row: 2, col: 2, blocker: { kind: "stone", hits: 1, indestructible: true } };
    blockedBoard[1][1] = { type: -1, row: 1, col: 1, blocker: { kind: "steel", hits: 1, indestructible: true } };
    blockedBoard[1][3] = { type: -1, row: 1, col: 3, blocker: { kind: "obsidian", hits: 1, indestructible: true } };
    var blocked = SagaGameEngine.applyGravityAndRefill(stateWithBoard(state, blockedBoard), {
      spawnTile: function () { return null; }
    });
    return { aroundWall: aroundWall, trappedStayed: blockedBoard[1][2] === trapped,
      noDiagonal: !blocked.moves.some(function (move) { return move.tile === trapped && move.diagonal; }),
      wallImmovable: SagaGameEngine.isImmovable(board[2][2]),
      wallGravityBarrier: SagaGameEngine.isGravityBarrier(board[2][2]) };
    function stateWithBoard(base, current) {
      return { size: base.size, width: base.width, topology: base.topology, gravity: base.gravity,
        fences: base.fences, board: current };
    }
  })()`, game);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    aroundWall: true, trappedStayed: true, noDiagonal: true,
    wallImmovable: true, wallGravityBarrier: true
  });
});

test("gravity carries candies and collectibles across disconnected vertical grid sections", () => {
  const game = createGame();
  vm.runInContext(`
    boardSize = 9;
    var topology = new Uint8Array(BOARD_CELL_COUNT);
    [0, 4, 5, 6].forEach(function (row) {
      topology[boardIndex(row, 1)] = 1;
      topology[boardIndex(row, 3)] = 1;
    });
    resetBoardLayers(topology);
    levelConfig = { typeCount: 4, objectives: [{ type: "collect", remaining: 1 }] };
    boardMechanics = { conveyors: [], cannons: [] };
    cannonSpawnCounts = {};
    tileSize = 40;
    board = Array.from({ length: boardSize }, function () {
      return Array.from({ length: boardSize }, function () { return null; });
    });
    var fallingCollectible = makeCollectible(0, 1, "gift");
    var fallingCandy = makeTile(2, 0, 3, false);
    board[0][1] = fallingCollectible;
    board[0][3] = fallingCandy;
    applyGravityAndRefill();
    addBlastRing = addFloatText = sfx = renderObjectives = function () {};
  `, game);
  assert.equal(vm.runInContext("board[6][1] === fallingCollectible", game), true,
    "collectibles cross topology gaps and follow the original tile from the upper section");
  assert.equal(vm.runInContext("board[6][3] === fallingCandy", game), true,
    "ordinary candies use the same vertical connection between sections");
  assert.equal(vm.runInContext("collectBottomItems()", game), true,
    "the shaped board's actual gravity exit counts as the bottom collection point");
  assert.equal(vm.runInContext("levelConfig.objectives[0].remaining", game), 0);
});

test("gravity refills playable lanes whose upstream edge borders a topology void", () => {
  const game = createGame();
  vm.runInContext(`
    boardSize = 3;
    var topology = new Uint8Array(81);
    for (var r = 0; r < boardSize; r++) for (var c = 0; c < boardSize; c++) topology[boardIndex(r, c)] = 1;
    topology[boardIndex(0, 1)] = 0;
    resetBoardLayers(topology);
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
    board[1][1] = null;
    applyGravityAndRefill();
  `, game);
  assert.ok(vm.runInContext("board[1][1]", game), "empty playable cell refills from its void-facing upstream edge");
  assert.equal(vm.runInContext("isPlayableCell(0, 1)", game), false);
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

test("late expedition sections slide through three distinct gravity/topology layouts", () => {
  const game = createGame();
  vm.runInContext(`
    activeLevel = stageForCampaignLevel(1000);
    boardSize = boardSizeForLevel(activeLevel);
    levelConfig = getLevelConfig(activeLevel);
    boardStageIndex = 0;
    boardPixel = 360;
    tileSize = 40;
    resetBoardLayers(levelConfig.boardStages[0].topology.slice());
    board = Array.from({ length: boardSize }, function (_, row) {
      return Array.from({ length: boardSize }, function (_, col) {
        return isPlayableCell(row, col) ? makeTile((row + col) % 5, row, col, false) : null;
      });
    });
    refreshHud = renderObjectives = showToast = function () {};
    transitionBoardStage();
    transitionBoardStage();
  `, game);
  assert.equal(vm.runInContext("levelConfig.boardStages.length", game), 3);
  assert.equal(vm.runInContext("boardStageIndex", game), 2);
  assert.equal(vm.runInContext("boardLayers.gravity[boardIndex(4, 0)]", game), 3);
  assert.equal(vm.runInContext("boardMechanics.gravityArrows.length > 0 && boardMechanics.gravityArrows.every(function (arrow) { return arrow.direction === 'right'; })", game), true);
  assert.equal(vm.runInContext("gameState", game), "stage-transition");
  assert.equal(vm.runInContext("levelConfig.objectives.length", game), 3);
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
