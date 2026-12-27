/* ============================================================
   Saga Match Adventure - main.js
   ============================================================ */

var CFG = config;
var GAME_ENGINE = typeof SagaGameEngine !== "undefined" ? SagaGameEngine : null;
var HEADLESS_MODE = Boolean(typeof window !== "undefined" && window.SAGA_HEADLESS);
var SAVE_KEY = CFG.storageKey;
var GOOGLE_DEVELOPER_EMAIL = "finalalpha1org@gmail.com";
var DEVELOPER_OPTIONS_KEY = SAVE_KEY + "_developer_options";
var developerProfile = null;
var developerAccount = false;
var developerOptionsUpdatedAtMs = 0;
var developerOptions = loadDeveloperOptions();
var firebaseAuthApi = null;
var firebaseAuthReady = false;
var firebaseAuthListenerAttached = false;
var firebaseAuthLoading = false;
var firebaseAuthPromise = null;
var firebaseAuthError = "";
var firebaseAuthUid = "";
var cloudSaveReady = false;
var cloudSaveWriteReady = false;
var cloudSaveListenerUid = "";
var cloudSaveListenerUnsubscribe = null;
var cloudSaveSyncPromise = null;
var cloudSaveWritePromise = Promise.resolve();
var cloudSaveWriteTimer = 0;
var cloudSaveError = "";
var developerAutoMoveTimer = 0;
var TILE_BG_COLORS = ["#ffe1e8", "#dff0ff", "#dcf8df", "#fff3c4", "#efe1ff", "#ffe8d6"];
var BOOSTER_UNLOCK_LEVELS = {
  rocket: 10, bomb: 15, hammer: 20, colorbomb: 25, shuffle: 30, ufo: 35, party: 40,
  glove: 45, stripedBrush: 55, extraMoves: 60, sweetTeeth: 65,
  preColorbomb: 70, prePair: 75, preFish: 80, bombCooler: 96
};
var BLOCKER_RING_COLORS = {
  jelly: "#ffb74d", ice: "#96d7ff", chain: "#8a94a6", chocolate: "#7a4328",
  licorice: "#373044", bubblegum: "#ff78bd", darkChocolate: "#382116",
  icing: "#e9f3ff", miniIcing: "#dce8ff", fondant: "#f4c5ed", waffle: "#c98745",
  toffee: "#ad672f", marmalade: "#fa7b4d", sugarCoat: "#ff91cf",
  crystalCandy: "#8de8ff", rainbowChain: "#c460de", cakeBomb: "#ffb5ca", magicMixer: "#73d6b2",
  licoriceShell: "#3d344d", bobber: "#48d9cf", bonbonBlitz: "#ff86cf", candyCobra: "#6fcf65",
  jellyJar: "#ff83bd", chocolateFountain: "#9d6543", candyBomb: "#ff5964",
  stone: "#7f8797", steel: "#8ea2b7", obsidian: "#75608f"
};
var BLOCKER_NAMES = {
  jelly: "Jelly", ice: "Ice", chain: "Chain", chocolate: "Chocolate", licorice: "Licorice Swirl",
  bubblegum: "Bubblegum Pop", darkChocolate: "Dark Chocolate", icing: "Frosting",
  miniIcing: "Mini Icing", fondant: "Fondant", waffle: "Waffle", toffee: "Toffee Swirl",
  marmalade: "Marmalade", sugarCoat: "Sugar Coat", crystalCandy: "Crystal Candy",
  rainbowChain: "Rainbow Chain", cakeBomb: "Cake Bomb", magicMixer: "Magic Mixer",
  licoriceShell: "Liquorice Shell", bobber: "Bobber", bonbonBlitz: "Bonbon Blitz",
  candyCobra: "Candy Cobra", jellyJar: "Jelly Jar", chocolateFountain: "Chocolate Fountain",
  candyBomb: "Candy Bomb", stone: "Stone", steel: "Steel", obsidian: "Obsidian"
};
var chocolateClearedThisTurn = false;
var chocolateSpreadMoves = -1;
var cakeBoardClearPending = false;
var bubblegumBurstKeys = {};
var blockerDamageSeen = {};
var blockerHitMultiplier = 1;
var blockerDamageMultiplierKeys = {};
var specialBlastHitKeys = {};

var levelRandom = null;
var $ = function (id) { return document.getElementById(id); };
var dom = {};
var canvas, ctx, dpr = 1;

var save = null;
var settings = null;
var isLoadingSave = false;
var images = {};
var musicAudio = null;
var audioContext = null;
var musicGain = null;
var musicBuffer = null;
var musicSource = null;
var musicLoadStarted = false;
var activeSoundAudio = [];
var lastSugarCrushSfxTime = 0;
var sugarCrushSoundStep = 0;
var playerMoveSoundStep = 0;
var board = [];
var boardMechanics = { conveyors: [], teleporters: [], cannons: [], pendingTurn: false };
var cannonSpawnCounts = {};
var boardFences = {};
var boardSize = CFG.board.gridSize;
var BOARD_WIDTH = 9;
var BOARD_CELL_COUNT = BOARD_WIDTH * BOARD_WIDTH;
var GRAVITY_DOWN = 0, GRAVITY_UP = 1, GRAVITY_LEFT = 2, GRAVITY_RIGHT = 3;
var SPECIAL_LAYER_CODES = { "rocket-h": 1, "rocket-v": 2, wrapped: 3, bomb: 4, "jelly-fish": 5, "color-bomb": 6 };
var BLOCKER_LAYER_CODES = {
  jelly: 1, ice: 2, chain: 3, chocolate: 4, licorice: 5, bubblegum: 6, darkChocolate: 7,
  icing: 8, miniIcing: 9, fondant: 10, waffle: 11, toffee: 12, marmalade: 13, sugarCoat: 14,
  crystalCandy: 15, rainbowChain: 16, cakeBomb: 17, magicMixer: 18, candyBomb: 19,
  licoriceShell: 20, bobber: 21, bonbonBlitz: 22, candyCobra: 23, jellyJar: 24, chocolateFountain: 25,
  stone: 26, steel: 27, obsidian: 28
};
var boardLayers = null;
var boardGeometry = null;
var proceduralUnbreakablePatternSkipped = false;
var boardStageIndex = 0;
var stageTransitionSnapshot = null;
var stageTransitionTimer = 0;
var stageTransitionDuration = 0.55;
var tileSize = 40;
var boardPixel = 0;
var levelConfig = null;
var goalsLeft = 0;
var remainingBasketObjective = 0;
var basketsOnBoard = 0;
var basketsPendingSpawn = 0;
var blockersPendingSpawn = {};
var gameState = "idle";
var phaseTimer = 0;
var stalledBoardState = "";
var stalledBoardStateTimer = 0;
var loseReason = "";
var pendingResolve = false;
var armedBooster = null;
var freeSwitchFirst = null;
var freeSwitchAction = false;
var stripedBrushDirection = "h";
var pendingPreBoosters = { preColorbomb: false, prePair: false, preFish: false };
var activeLevel = 1;
var movesLeft = 0;
var score = 0;
var timeLeft = 0;
var cascadeCount = 0;
var rafId = 0;
var lastTs = 0;
var frameAccumulator = 0;
var hitStopRemaining = 0;
var resizeObserver = null;
var mapNodeLayer = null;
var mapRenderedStart = 0;
var mapRenderedEnd = 0;
var wheelAngle = 0;
var toastTimer = 0;
var selectedTile = null;
var boardClickedA = null, boardClickedB = null;
var touchStart = null;
var touchStartRow = -1;
var touchStartCol = -1;
var swipeTriggered = false;
var particles = [];
var particlePool = (function () {
  var pool = [];
  for (var i = 0; i < 360; i++) pool.push({});
  return pool;
})();
var floatTexts = [];
var blastBeams = [];
var fishFlightFx = [];
var blastRings = [];
var delayedBlastRings = [];
var blockerHitFx = [];
var projectileFx = [];
var cobraSlitherFx = [];
var vortexFx = [];
var visualTime = 0;
var shakeTime = 0;
var shakeMag = 0;
var comboBanner = null;
var activeStory = null;
var storyContinuation = null;
var idleTime = 0;
var hintPair = null;
var hintTimer = 0;
var lastSwapKeys = null;
var lastSwapAxis = null;
var lastSwapBaselineMatches = null;
var autoFinish = false;
var autoDelay = 0;
var finaleTriggered = false;
var sugarCrushActive = false;
var sugarDelay = 0;
var sugarBannerTimer = 0;
var dailyTreatNotice = "";
var wheelSpinInProgress = false;

function defaultSave() {
  return {
    level: 1,
    updatedAtMs: 0,
    progressResetAt: 0,
    coins: CFG.economy.startingCoins,
    lives: CFG.lives.maxLives,
    refillAt: 0,
    lifeRegenMs: CFG.lives.refillMs,
    unlimitedUntil: 0,
    pendingAttempt: null,
    boosters: {
      rocket: 1, bomb: 1, colorbomb: 1, hammer: 1, shuffle: 1, ufo: 0, party: 0,
      glove: 0, stripedBrush: 0, extraMoves: 0, bombCooler: 0, sweetTeeth: 0,
      preColorbomb: 0, prePair: 0, preFish: 0
    },
    lastDaily: "",
    dailyStreak: 0,
    dailyTreatDate: "",
    dailyTreatStreak: 0,
    lastWheel: "",
    pendingWheelPrize: null,
    lastHeartReset: 0,
    timedBoosters: {},
    dailyStamps: { date: "", progress: { clear: 0, special: 0, win: 0 }, claimed: false },
    chocolateBox: { date: "", taskId: "", progress: 0, claimed: false },
    episodeRewards: {},
    milestones: {},
    storySeen: {},
    levelFailures: {},
    exp: 0,
    playerLevel: 1,
    settings: JSON.parse(JSON.stringify(CFG.settings))
  };
}
function loadSave() {
  isLoadingSave = true;
  try {
    var raw = localStorage.getItem(SAVE_KEY);
    save = raw ? JSON.parse(raw) : defaultSave();
  } catch (e) { save = defaultSave(); }
  var d = defaultSave();
  if (!save.boosters) save.boosters = d.boosters;
  ["rocket", "bomb", "colorbomb", "hammer", "shuffle", "ufo", "party", "glove", "stripedBrush",
    "extraMoves", "bombCooler", "sweetTeeth", "preColorbomb", "prePair", "preFish"].forEach(function (k) {
    if (typeof save.boosters[k] !== "number") save.boosters[k] = d.boosters[k];
  });
  if (typeof save.lives !== "number" || !Number.isFinite(save.lives)) save.lives = d.lives;
  save.lives = clamp(Math.floor(save.lives), 0, CFG.lives.maxLives);
  if (typeof save.refillAt !== "number" || !Number.isFinite(save.refillAt)) save.refillAt = 0;
  if (typeof save.unlimitedUntil !== "number" || !Number.isFinite(save.unlimitedUntil)) save.unlimitedUntil = 0;
  if (!save.pendingAttempt || typeof save.pendingAttempt !== "object" ||
      !Number.isFinite(Number(save.pendingAttempt.level))) save.pendingAttempt = null;
  else save.pendingAttempt = {
    level: Math.max(1, Math.floor(Number(save.pendingAttempt.level))),
    movesUsed: Math.max(0, Math.floor(Number(save.pendingAttempt.movesUsed) || 0)),
    chargeable: save.pendingAttempt.chargeable !== false
  };
  if (typeof save.lifeRegenMs !== "number" || save.lifeRegenMs !== CFG.lives.refillMs) {
    if (save.lives < CFG.lives.maxLives) save.refillAt = Date.now() + CFG.lives.refillMs;
    else save.refillAt = 0;
    save.lifeRegenMs = CFG.lives.refillMs;
  }
  if (typeof save.coins !== "number") save.coins = d.coins;
  delete save.goldBars;
  if (typeof save.level !== "number") save.level = d.level;
  if (typeof save.updatedAtMs !== "number") save.updatedAtMs = 0;
  if (typeof save.progressResetAt !== "number") save.progressResetAt = 0;
  if (typeof save.exp !== "number") save.exp = d.exp;
  if (typeof save.playerLevel !== "number") save.playerLevel = d.playerLevel;
  if (typeof save.lastHeartReset !== "number") save.lastHeartReset = 0;
  if (typeof save.dailyTreatDate !== "string") save.dailyTreatDate = "";
  if (typeof save.dailyTreatStreak !== "number") save.dailyTreatStreak = 0;
  if (!save.timedBoosters || typeof save.timedBoosters !== "object") save.timedBoosters = {};
  if (!save.dailyStamps || typeof save.dailyStamps !== "object") save.dailyStamps = d.dailyStamps;
  if (!save.episodeRewards || typeof save.episodeRewards !== "object") save.episodeRewards = {};
  if (!save.chocolateBox || typeof save.chocolateBox !== "object") save.chocolateBox = d.chocolateBox;
  if (!save.milestones || typeof save.milestones !== "object") save.milestones = {};
  if (!save.dailyStamps.progress || typeof save.dailyStamps.progress !== "object") {
    save.dailyStamps.progress = { clear: 0, special: 0, win: 0 };
  }
  ["clear", "special", "win"].forEach(function (kind) {
    if (typeof save.dailyStamps.progress[kind] !== "number") save.dailyStamps.progress[kind] = 0;
  });
  if (typeof save.dailyStamps.claimed !== "boolean") save.dailyStamps.claimed = false;
  if (typeof save.chocolateBox.date !== "string") save.chocolateBox.date = "";
  if (typeof save.chocolateBox.taskId !== "string") save.chocolateBox.taskId = "";
  if (typeof save.chocolateBox.progress !== "number") save.chocolateBox.progress = 0;
  if (typeof save.chocolateBox.claimed !== "boolean") save.chocolateBox.claimed = false;
  if (!save.storySeen || typeof save.storySeen !== "object") save.storySeen = {};
  if (!save.settings) {
    save.settings = d.settings;
  } else {
    save.settings.audio = Object.assign({}, d.settings.audio, save.settings.audio || {});
    save.settings.graphics = Object.assign({}, d.settings.graphics, save.settings.graphics || {});
    save.settings.resolution = Object.assign({}, d.settings.resolution, save.settings.resolution || {});
    save.settings.resolution.qualityScales = Object.assign(
      {},
      d.settings.resolution.qualityScales,
      (save.settings.resolution.qualityScales || {})
    );
  }
  settings = save.settings;
  applyLifeRefill();
  settlePendingAttempt(false);
  ensureDailyStampState();
  ensureChocolateBoxState();
  recoverPendingWheelPrize();
  claimDailyTreatOnLogin();
  persist();
  isLoadingSave = false;
}
function persist() {
  if (save && !isLoadingSave) save.updatedAtMs = Date.now();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
  scheduleCloudSaveWrite();
}
function cloneSaveData(value) {
  try { return JSON.parse(JSON.stringify(value)); } catch (e) { return null; }
}
function cloudSaveLevel(value) {
  var level = Number(value && value.level);
  return Number.isFinite(level) ? clamp(Math.floor(level), 1, CFG.levels.totalLevels) : 1;
}
function mergeCloudSave(remoteData, localData) {
  var remote = remoteData && typeof remoteData === "object" ? cloneSaveData(remoteData) : null;
  var local = localData && typeof localData === "object" ? cloneSaveData(localData) : defaultSave();
  if (!remote) return local || defaultSave();
  var remoteResetAt = Number(remote.progressResetAt) || 0;
  var localResetAt = Number(local.progressResetAt) || 0;
  var explicitResetWins = localResetAt !== remoteResetAt;
  var localTime = Number(local.updatedAtMs) || 0;
  var remoteTime = Number(remote.updatedAtMs) || 0;
  var localLevel = cloudSaveLevel(local), remoteLevel = cloudSaveLevel(remote);
  var localWins = explicitResetWins ? localResetAt > remoteResetAt :
    (localTime === 0 && localLevel > remoteLevel ? true :
      (localTime !== remoteTime ? localTime > remoteTime : localLevel > remoteLevel));
  var merged = Object.assign(defaultSave(), localWins ? local : remote);
  if (!explicitResetWins) {
    // The unlocked campaign position is monotonic, while consumable balances
    // and settings come from the most recently changed complete save snapshot.
    merged.level = Math.max(cloudSaveLevel(local), cloudSaveLevel(remote));
    merged.exp = Math.max(Number(local.exp) || 0, Number(remote.exp) || 0);
    merged.playerLevel = Math.max(Number(local.playerLevel) || 1, Number(remote.playerLevel) || 1);
    merged.storySeen = Object.assign({}, remote.storySeen || {}, local.storySeen || {});
    merged.levelFailures = Object.assign({}, remote.levelFailures || {});
    Object.keys(local.levelFailures || {}).forEach(function (key) {
      merged.levelFailures[key] = Math.max(Number(merged.levelFailures[key]) || 0,
        Number(local.levelFailures[key]) || 0);
    });
    merged.episodeRewards = Object.assign({}, remote.episodeRewards || {}, local.episodeRewards || {});
    merged.milestones = Object.assign({}, remote.milestones || {}, local.milestones || {});
  }
  merged.level = cloudSaveLevel(merged);
  merged.boosters = Object.assign({}, defaultSave().boosters, merged.boosters || {});
  merged.settings = Object.assign({}, defaultSave().settings, merged.settings || {});
  merged.settings.audio = Object.assign({}, defaultSave().settings.audio, merged.settings.audio || {});
  merged.settings.graphics = Object.assign({}, defaultSave().settings.graphics, merged.settings.graphics || {});
  merged.settings.resolution = Object.assign({}, defaultSave().settings.resolution, merged.settings.resolution || {});
  merged.lives = Number.isFinite(Number(merged.lives))
    ? clamp(Math.floor(Number(merged.lives)), 0, CFG.lives.maxLives) : CFG.lives.maxLives;
  merged.refillAt = Number.isFinite(Number(merged.refillAt)) ? Number(merged.refillAt) : 0;
  merged.unlimitedUntil = Number.isFinite(Number(merged.unlimitedUntil)) ? Number(merged.unlimitedUntil) : 0;
  var selectedLifeSave = localWins ? local : remote;
  if (Number(selectedLifeSave.lifeRegenMs) !== CFG.lives.refillMs) {
    merged.refillAt = merged.lives < CFG.lives.maxLives ? Date.now() + CFG.lives.refillMs : 0;
  }
  merged.lifeRegenMs = CFG.lives.refillMs;
  return merged;
}
function normalizedCloudSaveErrorCode(code) {
  return String(code || "").replace(/^(?:firestore|firebase)\//, "");
}
function cloudSaveStatusText() {
  var errorCode = normalizedCloudSaveErrorCode(cloudSaveError);
  if (errorCode === "permission-denied") {
    return "Signed in, but Firestore denied the save (permission-denied). Publish firestore.rules for playerSaves/{uid}.";
  }
  if (errorCode === "failed-precondition" || errorCode === "not-found") {
    return "Signed in, but Firestore is not ready (" + errorCode + "). Create the configured Firestore database in Firebase Console.";
  }
  if (errorCode === "unauthenticated") {
    return "Firestore rejected this session. Sign out, sign in again, then retry cloud sync.";
  }
  if (errorCode === "unavailable" || errorCode === "network-request-failed") {
    return "Signed in, but Firestore is offline. Check your connection and retry.";
  }
  if (cloudSaveError) return "Signed in, but cloud save failed (" + (errorCode || "unknown error") + "). Check Firestore database and rules.";
  if (!firebaseAuthUid) return "Sign in to sync your progress across devices.";
  return cloudSaveReady && cloudSaveWriteReady
    ? "Progress synced to your Google account."
    : "Syncing your account progress…";
}
function retryCloudSaveSync() {
  if (!firebaseAuthUid) return false;
  cloudSaveError = "";
  cloudSaveReady = false;
  cloudSaveWriteReady = false;
  updateAccountUI();
  syncCloudSaveForUser(firebaseAuthUid);
  return true;
}
function stableCloudValue(value) {
  if (Array.isArray(value)) return "[" + value.map(stableCloudValue).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map(function (key) {
      return JSON.stringify(key) + ":" + stableCloudValue(value[key]);
    }).join(",") + "}";
  }
  return JSON.stringify(value);
}
function developerOptionsSnapshot() {
  var snapshot = {};
  ["unlockAllLevels", "unlimitedMoney", "unlimitedTools", "unlimitedHearts", "autoMoveToWin"].forEach(function (key) {
    snapshot[key] = Boolean(developerOptions[key]);
  });
  return snapshot;
}
function storeDeveloperOptionsLocally() {
  var snapshot = developerOptionsSnapshot();
  snapshot.updatedAtMs = developerOptionsUpdatedAtMs;
  try { localStorage.setItem(DEVELOPER_OPTIONS_KEY, JSON.stringify(snapshot)); } catch (e) {}
}
function applyCloudDeveloperOptions(cloudData) {
  if (!developerAccount || !cloudData || !cloudData.developerOptions || typeof cloudData.developerOptions !== "object") return false;
  var remoteTime = Number(cloudData.developerOptionsUpdatedAtMs) || 0;
  if (remoteTime <= developerOptionsUpdatedAtMs) return false;
  var before = stableCloudValue(developerOptionsSnapshot());
  ["unlockAllLevels", "unlimitedMoney", "unlimitedTools", "unlimitedHearts", "autoMoveToWin"].forEach(function (key) {
    if (typeof cloudData.developerOptions[key] === "boolean") developerOptions[key] = cloudData.developerOptions[key];
  });
  developerOptionsUpdatedAtMs = remoteTime;
  storeDeveloperOptionsLocally();
  if (before !== stableCloudValue(developerOptionsSnapshot())) {
    refreshDeveloperPanelStatus();
    if ($("mapScreen") && $("mapScreen").classList.contains("active")) buildMap();
    if ($("shopLayer") && $("shopLayer").classList.contains("active")) buildShop();
    refreshHud();
  }
  return true;
}
function listenToCloudSave(uid) {
  if (!firebaseAuthApi || !firebaseAuthApi.onSnapshot || cloudSaveListenerUid === uid) return;
  if (cloudSaveListenerUnsubscribe) cloudSaveListenerUnsubscribe();
  var reference = firebaseAuthApi.doc(firebaseAuthApi.db, "playerSaves", uid);
  cloudSaveListenerUid = uid;
  cloudSaveListenerUnsubscribe = firebaseAuthApi.onSnapshot(reference, function (snapshot) {
    if (firebaseAuthUid !== uid) return;
    var cloudData = snapshot.exists() ? snapshot.data() : null;
    applyCloudDeveloperOptions(cloudData);
    var remote = cloudData && cloudData.save || null;
    if (remote && !remote.updatedAtMs) remote.updatedAtMs = Number(cloudData.updatedAtMs) || 0;
    var merged = mergeCloudSave(remote, save);
    var remoteNormalized = remote ? mergeCloudSave(remote, remote) : null;
    var localChanged = stableCloudValue(merged) !== stableCloudValue(save);
    var cloudNeedsMerge = !remoteNormalized || stableCloudValue(merged) !== stableCloudValue(remoteNormalized);
    if (localChanged) {
      save = merged;
      settings = save.settings;
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
      refreshHud();
      updateAccountUI();
      if ($("mapScreen") && $("mapScreen").classList.contains("active")) buildMap();
      if ($("dailyLayer") && $("dailyLayer").classList.contains("active")) {
        renderDailyGiftProgress();
        buildCalendar();
      }
    }
    if (cloudNeedsMerge && cloudSaveReady) persist();
  }, function (error) {
    if (firebaseAuthUid !== uid) return;
    cloudSaveListenerUnsubscribe = null;
    cloudSaveListenerUid = "";
    cloudSaveError = error && error.code || "listener";
    cloudSaveWriteReady = false;
    updateAccountUI();
  });
}
function scheduleCloudSaveWrite() {
  if (!firebaseAuthUid || !cloudSaveReady || !firebaseAuthApi || !save) return;
  if (cloudSaveWriteTimer) clearTimeout(cloudSaveWriteTimer);
  cloudSaveWriteReady = false;
  updateAccountUI();
  cloudSaveWriteTimer = setTimeout(function () {
    cloudSaveWriteTimer = 0;
    var uid = firebaseAuthUid;
    var snapshot = cloneSaveData(save);
    var optionSnapshot = developerOptionsSnapshot();
    var optionTimestamp = developerOptionsUpdatedAtMs;
    if (!snapshot || !uid) return;
    var reference = firebaseAuthApi.doc(firebaseAuthApi.db, "playerSaves", uid);
    var write = function () {
      return firebaseAuthApi.runTransaction(firebaseAuthApi.db, function (transaction) {
        return transaction.get(reference).then(function (cloudSnapshot) {
          if (firebaseAuthUid !== uid) throw new Error("Cloud save user changed before commit.");
          var cloudData = cloudSnapshot.exists() ? cloudSnapshot.data() : null;
          var remoteSave = cloudData && cloudData.save || null;
          if (remoteSave && !remoteSave.updatedAtMs) remoteSave.updatedAtMs = Number(cloudData.updatedAtMs) || 0;
          var reconciled = mergeCloudSave(remoteSave, snapshot);
          var payload = {
            save: reconciled,
            currentLevel: reconciled.level,
            coins: reconciled.coins,
            boosterCounts: reconciled.boosters,
            updatedAtMs: Date.now()
          };
          var selectedOptions = optionSnapshot;
          var selectedOptionsTime = optionTimestamp;
          if (developerAccount) {
            var cloudOptionsTime = Number(cloudData && cloudData.developerOptionsUpdatedAtMs) || 0;
            if (cloudData && cloudData.developerOptions && cloudOptionsTime > selectedOptionsTime) {
              selectedOptions = cloudData.developerOptions;
              selectedOptionsTime = cloudOptionsTime;
            }
            payload.developerOptions = selectedOptions;
            payload.developerOptionsUpdatedAtMs = selectedOptionsTime;
          }
          transaction.set(reference, payload, { merge: true });
          return { save: reconciled, developerOptions: selectedOptions, developerOptionsUpdatedAtMs: selectedOptionsTime };
        });
      });
    };
    cloudSaveWritePromise = cloudSaveWritePromise.catch(function () {}).then(write).then(function (result) {
      if (firebaseAuthUid !== uid) return;
      if (Number(save.updatedAtMs) <= Number(snapshot.updatedAtMs)) {
        save = result.save;
        settings = save.settings;
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
      }
      if (developerAccount && result.developerOptionsUpdatedAtMs >= developerOptionsUpdatedAtMs) {
        developerOptions = Object.assign({}, developerOptions, result.developerOptions);
        developerOptionsUpdatedAtMs = result.developerOptionsUpdatedAtMs;
        storeDeveloperOptionsLocally();
        refreshDeveloperPanelStatus();
      }
      cloudSaveError = "";
      cloudSaveWriteReady = cloudSaveReady && !cloudSaveWriteTimer;
      updateAccountUI();
      refreshHud();
    }).catch(function (error) {
      if (firebaseAuthUid !== uid) return;
      cloudSaveError = error && error.code || "write";
      cloudSaveWriteReady = false;
      updateAccountUI();
    });
  }, 700);
}
function syncCloudSaveForUser(uid) {
  if (!uid || !firebaseAuthApi || !firebaseAuthApi.db) return;
  if (cloudSaveSyncPromise && cloudSaveSyncPromise.uid === uid) return;
  cloudSaveReady = false;
  cloudSaveWriteReady = false;
  cloudSaveError = "";
  updateAccountUI();
  var syncTask = firebaseAuthApi.getDoc(firebaseAuthApi.doc(firebaseAuthApi.db, "playerSaves", uid)).then(function (snapshot) {
    if (firebaseAuthUid !== uid) return;
    var cloudData = snapshot.exists() ? snapshot.data() : null;
    var remote = cloudData && cloudData.save || null;
    if (remote && !remote.updatedAtMs) remote.updatedAtMs = Number(cloudData.updatedAtMs) || 0;
    applyCloudDeveloperOptions(cloudData);
    save = mergeCloudSave(remote, save);
    settings = save.settings;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
    cloudSaveReady = true;
    cloudSaveWriteReady = false;
    cloudSaveError = "";
    updateAccountUI();
    refreshHud();
    persist();
    listenToCloudSave(uid);
  }).catch(function (error) {
    if (firebaseAuthUid !== uid) return;
    cloudSaveReady = false;
    cloudSaveWriteReady = false;
    cloudSaveError = error && error.code || "read";
    updateAccountUI();
  });
  syncTask.uid = uid;
  cloudSaveSyncPromise = syncTask;
  syncTask.then(function () {
    if (cloudSaveSyncPromise === syncTask) cloudSaveSyncPromise = null;
  });
}
function loadDeveloperOptions() {
  var defaults = {
    unlockAllLevels: false, unlimitedMoney: false, unlimitedTools: false,
    unlimitedHearts: false, autoMoveToWin: false
  };
  try {
    var saved = JSON.parse(localStorage.getItem(DEVELOPER_OPTIONS_KEY) || "{}");
    if (typeof saved.updatedAtMs === "number") developerOptionsUpdatedAtMs = saved.updatedAtMs;
    Object.keys(defaults).forEach(function (key) {
      if (typeof saved[key] === "boolean") defaults[key] = saved[key];
    });
  } catch (e) {}
  return defaults;
}
function developerOptionEnabled(key) {
  return developerAccount && Boolean(developerOptions[key]);
}
function hasUnlimitedMoney() {
  return developerOptionEnabled("unlimitedMoney");
}
function hasUnlimitedTools() {
  return developerOptionEnabled("unlimitedTools");
}
function hasTimedBooster(kind) {
  var until = save && save.timedBoosters && Number(save.timedBoosters[kind]) || 0;
  if (!until) return false;
  if (until <= Date.now()) {
    delete save.timedBoosters[kind];
    persist();
    return false;
  }
  return true;
}
function hasBooster(kind) {
  return hasUnlimitedTools() || hasTimedBooster(kind) || safeBadge(save && save.boosters && save.boosters[kind]) > 0;
}
function consumeBooster(kind) {
  if (!hasUnlimitedTools() && !hasTimedBooster(kind)) {
    save.boosters[kind] = Math.max(0, (save.boosters[kind] || 0) - 1);
  }
}
function spendGameMove() {
  if (developerOptionEnabled("autoMoveToWin")) return;
  movesLeft--;
  if (save && save.pendingAttempt) {
    save.pendingAttempt.movesUsed = (Number(save.pendingAttempt.movesUsed) || 0) + 1;
    persist();
  }
}
function todayStr() {
  var d = new Date();
  return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
}
function hasTimedUnlimitedLives() {
  return Boolean(save && Number(save.unlimitedUntil) > Date.now());
}
function hasUnlimitedLives() {
  return developerOptionEnabled("unlimitedHearts") || hasTimedUnlimitedLives();
}
function formatLifeClock(ms) {
  var totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  var minutes = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
  var seconds = (totalSeconds % 60).toString().padStart(2, "0");
  var hours = Math.floor(totalSeconds / 3600);
  return hours ? hours + ":" + Math.floor((totalSeconds % 3600) / 60).toString().padStart(2, "0") + ":" + seconds
    : minutes + ":" + seconds;
}
function refreshLivesDisplay() {
  if (!save) return;
  var now = Date.now();
  var timedUnlimited = hasTimedUnlimitedLives();
  var unlimited = developerOptionEnabled("unlimitedHearts") || timedUnlimited;
  var value = unlimited ? "∞" : String(safeBadge(save.lives));
  ["livesText", "livesTextGame"].forEach(function (id) {
    var element = $(id);
    if (element) element.textContent = value;
  });
  var timer = timedUnlimited ? formatLifeClock(save.unlimitedUntil - now)
    : save.lives < CFG.lives.maxLives && save.refillAt ? formatLifeClock(save.refillAt - now) : "";
  ["lifeTimerMap", "lifeTimerGame"].forEach(function (id) {
    var element = $(id);
    if (element) {
      element.textContent = timer;
      element.hidden = !timer;
    }
  });
  var title = timedUnlimited ? "Unlimited lives · " + timer + " remaining"
    : save.lives < CFG.lives.maxLives && save.refillAt
      ? "Next life in " + timer : unlimited ? "Unlimited lives" : "Full lives";
  ["livesText", "livesTextGame"].forEach(function (id) {
    var element = $(id);
    if (element && element.parentElement) element.parentElement.title = title;
  });
}
function applyLifeRefill() {
  if (!save) return;
  normalizeInventory();
  var now = Date.now();
  var changed = false;
  if (save.unlimitedUntil && now >= save.unlimitedUntil) {
    save.unlimitedUntil = 0;
    changed = true;
  }
  if (save.lives >= CFG.lives.maxLives) {
    save.lives = CFG.lives.maxLives;
    if (save.refillAt) { save.refillAt = 0; changed = true; }
  } else if (!save.refillAt) {
    save.refillAt = now + CFG.lives.refillMs;
    changed = true;
  } else if (now >= save.refillAt) {
    var periodsElapsed = 1 + Math.floor((now - save.refillAt) / CFG.lives.refillMs);
    var previousRefillAt = save.refillAt;
    save.lives = Math.min(CFG.lives.maxLives, save.lives + periodsElapsed);
    save.refillAt = save.lives >= CFG.lives.maxLives
      ? 0
      : previousRefillAt + periodsElapsed * CFG.lives.refillMs;
    changed = true;
  }
  if (changed) persist();
}
function grantTimedUnlimitedLives(durationMs) {
  var duration = Number(durationMs);
  if (!save || !Number.isFinite(duration) || duration <= 0) return false;
  var now = Date.now();
  save.unlimitedUntil = Math.max(now, Number(save.unlimitedUntil) || 0) + Math.floor(duration);
  persist();
  refreshLivesDisplay();
  return true;
}
function nextHeartResetTime(fromTime) {
  var d = new Date(fromTime);
  d.setHours(CFG.lives.heartResetHour, 0, 0, 0);
  if (d.getTime() <= fromTime) d.setDate(d.getDate() + 1);
  return d.getTime();
}
function canResetHearts() {
  if (!save.lastHeartReset) return true;
  return Date.now() >= nextHeartResetTime(save.lastHeartReset);
}
function resetHearts() {
  save.lives = CFG.lives.maxLives;
  save.refillAt = 0;
  persist();
}
function spendLife() {
  applyLifeRefill();
  if (developerOptionEnabled("unlimitedHearts")) {
    save.lives = CFG.lives.maxLives;
    save.refillAt = 0;
    persist();
    return true;
  }
  if (hasTimedUnlimitedLives()) return true;
  if (save.lives <= 0) return false;
  if (save.lives === CFG.lives.maxLives) save.refillAt = Date.now() + CFG.lives.refillMs;
  save.lives--;
  persist();
  refreshLivesDisplay();
  return true;
}
function settlePendingAttempt(forceCharge) {
  if (!save || !save.pendingAttempt) return false;
  var attempt = save.pendingAttempt;
  var attemptWasPlayed = Boolean(forceCharge) || (Number(attempt.movesUsed) || 0) > 0;
  var shouldCharge = attempt.chargeable !== false && attemptWasPlayed;
  if (attemptWasPlayed) resetChocolateWinStreak();
  var charged = false;
  if (shouldCharge) {
    applyLifeRefill();
    if (!hasUnlimitedLives() && save.lives > 0) {
      if (save.lives === CFG.lives.maxLives) save.refillAt = Date.now() + CFG.lives.refillMs;
      save.lives--;
      charged = true;
    }
  }
  save.pendingAttempt = null;
  persist();
  refreshLivesDisplay();
  return charged;
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function randomUnit() { return levelRandom ? levelRandom() : Math.random(); }
function randInt(n) { return Math.floor(randomUnit() * n); }
function hash01(n) {
  var x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}
function createSeededRandom(seed) {
  var state = seed >>> 0;
  return function () {
    state = (state + 0x6D2B79F5) >>> 0;
    var value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
var WORLD_THEME_ORDER = ["candy", "fruit", "vegetable", "flower", "relic", "cafe", "wildlife", "bubble", "arcane", "alphabet", "sports", "numbers", "gem"];
var WORLD_THEME_NAMES = {
  candy: "Candy", fruit: "Fruit", vegetable: "Vegetables", flower: "Flowers", relic: "Guild Relics",
  cafe: "Cafe Treats", wildlife: "Wildlife", bubble: "Bubbles and Marbles", arcane: "Arcane Relics",
  alphabet: "Letterlight Library", sports: "Starball Stadium", numbers: "Number Observatory", gem: "Gems"
};
function buildLegacyRemixEventLevels() {
  // Freeze the original 100 event locations so players' existing raw stage saves
  // keep pointing at the same campaign content after the expansion.
  var eventLevels = [125, 131, 137, 143, 149];
  var extraCount = 95;
  var first = 260;
  var last = 10099;
  for (var i = 0; i < extraCount; i++) {
    var spread = extraCount <= 1 ? 0 : (last - first) * i / (extraCount - 1);
    var jitter = Math.round((hash01(8401 + i * 73) - 0.5) * 30);
    var candidate = clamp(Math.round(first + spread + jitter), 151, last);
    while (eventLevels.indexOf(candidate) >= 0 && candidate < last) candidate++;
    if (eventLevels.indexOf(candidate) >= 0) candidate--;
    eventLevels.push(candidate);
  }
  eventLevels.sort(function (a, b) { return a - b; });
  return eventLevels;
}
function buildRemixEventLevels() {
  var eventLevels = buildLegacyRemixEventLevels();
  var expansionCount = Math.max(0, CFG.levels.bonusEventLevels - eventLevels.length);
  var first = 10150;
  var last = CFG.levels.totalLevels - 1;
  for (var i = 0; i < expansionCount; i++) {
    var spread = expansionCount <= 1 ? 0 : (last - first) * i / (expansionCount - 1);
    var jitter = Math.round((hash01(18841 + i * 73) - 0.5) * 30);
    var candidate = clamp(Math.round(first + spread + jitter), 10101, last);
    while (eventLevels.indexOf(candidate) >= 0 && candidate < last) candidate++;
    if (eventLevels.indexOf(candidate) >= 0) candidate--;
    eventLevels.push(candidate);
  }
  eventLevels.sort(function (a, b) { return a - b; });
  return eventLevels.slice(0, CFG.levels.bonusEventLevels);
}
var REMIX_EVENT_LEVELS = buildRemixEventLevels();
var REMIX_EVENT_LOOKUP = {};
REMIX_EVENT_LEVELS.forEach(function (level) { REMIX_EVENT_LOOKUP[level] = true; });
function isRemixEventLevel(level) { return Boolean(REMIX_EVENT_LOOKUP[level]); }
function campaignLevelForStage(level) {
  var eventsBefore = 0;
  for (var i = 0; i < REMIX_EVENT_LEVELS.length; i++) {
    if (REMIX_EVENT_LEVELS[i] >= level) break;
    eventsBefore++;
  }
  return level - eventsBefore - (isRemixEventLevel(level) ? 1 : 0);
}
function stageForCampaignLevel(campaignLevel) {
  var low = 1, high = CFG.levels.totalLevels;
  var target = clamp(Math.floor(campaignLevel), 1, CFG.levels.mainCampaignLevels);
  while (low < high) {
    var middle = Math.floor((low + high) / 2);
    if (campaignLevelForStage(middle) < target) low = middle + 1;
    else high = middle;
  }
  return low;
}
function isBossStage(level) {
  return !isRemixEventLevel(level) && campaignLevelForStage(level) % 50 === 0;
}
function unlockedWorldThemes(campaignLevel) {
  return WORLD_THEME_ORDER.filter(function (theme) {
    return CFG.themeUnlock[theme] && campaignLevel >= CFG.themeUnlock[theme];
  });
}
function buildRemixTilePool(level, campaignLevel) {
  var unlocked = unlockedWorldThemes(campaignLevel);
  var rankedThemes = unlocked.map(function (theme, index) {
    return { theme: theme, rank: hash01(level * 131 + index * 37 + 19) };
  }).sort(function (a, b) { return a.rank - b.rank; }).slice(0, 3);
  var tilePool = [];
  rankedThemes.forEach(function (entry, themeIndex) {
    var tiles = CFG.tileThemes[entry.theme];
    var rankedTiles = tiles.map(function (tile, tileIndex) {
      return { tile: tile, rank: hash01(level * 191 + themeIndex * 43 + tileIndex * 7) };
    }).sort(function (a, b) { return a.rank - b.rank; });
    tilePool.push(rankedTiles[0].tile, rankedTiles[1].tile);
  });
  return { tilePool: tilePool, themeMix: rankedThemes.map(function (entry) { return entry.theme; }) };
}
function shuffleArray(arr) {
  for (var i = arr.length - 1; i > 0; i--) {
    var j = randInt(i + 1);
    var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
  }
  return arr;
}
function isConstrainedDevice() {
  var nav = window.navigator || {};
  var connection = nav.connection || nav.mozConnection || nav.webkitConnection || {};
  var memory = Number(nav.deviceMemory) || 0;
  var cores = Number(nav.hardwareConcurrency) || 0;
  var savedData = Boolean(connection.saveData);
  var limitedHardware = memory > 0 && memory <= 2 || cores > 0 && cores <= 2 ||
    memory > 0 && memory <= 4 && cores > 0 && cores <= 4;
  return savedData || limitedHardware || Boolean(settings && settings.resolution && settings.resolution.quality === "low");
}
function targetFrameInterval() {
  return isConstrainedDevice() || (settings && settings.resolution && settings.resolution.quality === "medium")
    ? 1 / 30
    : 1 / 60;
}

function showToast(msg) {
  var t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2200);
}
function formatTime(ms) {
  var s = Math.max(0, Math.ceil(ms / 1000));
  var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return (h > 0 ? h + "h " : "") + m + "m " + sec + "s";
}
function keyOf(row, col) {
  return row + "_" + col;
}
function splitKey(key) {
  var parts = key.split("_");
  return { row: parseInt(parts[0], 10), col: parseInt(parts[1], 10) };
}
function tileAt(row, col) {
  return row >= 0 && row < boardSize && col >= 0 && col < boardSize ? board[row][col] : null;
}
function isColorBomb(tile) {
  return Boolean(tile && tile.special && tile.special.kind === "color-bomb");
}
function isRocketOrBomb(tile) {
  return Boolean(tile && tile.special &&
    (tile.special.kind === "rocket-h" || tile.special.kind === "rocket-v" ||
      tile.special.kind === "bomb" || tile.special.kind === "wrapped" ||
      tile.special.kind === "jelly-fish"));
}
function isSwapActivatableSpecial(tile) {
  return Boolean(tile && !tile.blocker && tile.special &&
    (tile.special.kind === "rocket-h" || tile.special.kind === "rocket-v" ||
      tile.special.kind === "bomb" || tile.special.kind === "color-bomb"));
}
// This flag controls movement by swaps, conveyors, and other board mechanics.
// Gravity uses isGravityBarrier so every active blocker except Jelly holds its column.
function isImmovable(tile) {
  return GAME_ENGINE.isImmovable(tile);
}
function isGravityBarrier(tile, row, col) {
  if (row !== undefined && col !== undefined && !isPlayableCell(row, col)) return true;
  return GAME_ENGINE.isGravityBarrier(tile);
}
function isMatchableTile(tile) {
  if (!GAME_ENGINE.isMatchableTile(tile)) return false;
  var count = levelConfig && levelConfig.typeCount;
  var pool = levelConfig && (levelConfig.tilePool || CFG.tileThemes[levelConfig.theme]);
  return (!Number.isInteger(count) || tile.type < count) && (!Array.isArray(pool) || tile.type < pool.length);
}
function isCollectible(tile) {
  return Boolean(tile && tile.collectible);
}
function boardIndex(row, col) {
  return row * BOARD_WIDTH + col;
}
function boardEngineState() {
  return {
    board: board,
    size: boardSize,
    width: BOARD_WIDTH,
    topology: boardGeometry,
    gravity: boardLayers && boardLayers.gravity,
    portalRoutes: boardLayers && boardLayers.portalRoutes,
    fences: boardFences,
    diagonalGravity: Boolean(levelConfig && levelConfig.diagonalGravity),
    diagonalGravityBias: levelConfig && levelConfig.diagonalGravityBias,
    cascadeCount: cascadeCount
  };
}
function isPlayableCell(row, col) {
  return GAME_ENGINE.isPlayableCell({ size: boardSize, width: BOARD_WIDTH, topology: boardGeometry }, row, col);
}
function resetBoardLayers(topology) {
  boardLayers = {
    topology: topology || new Uint8Array(BOARD_CELL_COUNT),
    underlay: new Uint8Array(BOARD_CELL_COUNT),
    foreground: new Uint8Array(BOARD_CELL_COUNT),
    overlays: new Uint8Array(BOARD_CELL_COUNT),
    gravity: new Uint8Array(BOARD_CELL_COUNT),
    portalRoutes: new Int16Array(BOARD_CELL_COUNT)
  };
  boardLayers.portalRoutes.fill(-1);
  boardGeometry = boardLayers.topology;
}
function setGravityDirection(row, col, direction) {
  if (!boardLayers || !isPlayableCell(row, col)) return false;
  var value = typeof direction === "number" ? direction :
    ({ down: GRAVITY_DOWN, up: GRAVITY_UP, left: GRAVITY_LEFT, right: GRAVITY_RIGHT }[direction]);
  if (value < GRAVITY_DOWN || value > GRAVITY_RIGHT || value === undefined) return false;
  boardLayers.gravity[boardIndex(row, col)] = value;
  return true;
}
function refreshGravityArrowMarkers() {
  if (!boardMechanics || !boardLayers) return;
  boardMechanics.gravityArrows = [];
  for (var row = 0; row < boardSize; row++) {
    for (var col = 0; col < boardSize; col++) {
      if (!isPlayableCell(row, col)) continue;
      var direction = boardLayers.gravity[boardIndex(row, col)];
      if (direction === GRAVITY_DOWN) continue;
      var name = direction === GRAVITY_UP ? "up" : direction === GRAVITY_LEFT ? "left" : "right";
      boardMechanics.gravityArrows.push({ row: row, col: col, direction: name });
    }
  }
}
function setPortalRoute(fromRow, fromCol, toRow, toCol, bidirectional) {
  if (!boardLayers || !isPlayableCell(fromRow, fromCol) || !isPlayableCell(toRow, toCol)) return false;
  var from = boardIndex(fromRow, fromCol), to = boardIndex(toRow, toCol);
  boardLayers.portalRoutes[from] = to;
  if (bidirectional) boardLayers.portalRoutes[to] = from;
  return true;
}
function encodeSpecialLayer(special) {
  return special ? SPECIAL_LAYER_CODES[special.kind] || 0 : 0;
}
function encodeBlockerLayer(blocker) {
  if (!blocker) return 0;
  var kind = BLOCKER_LAYER_CODES[blocker.kind] || 0;
  return kind ? (kind << 3) | Math.min(7, Math.max(1, blocker.hits || 1)) : 0;
}
function syncBoardLayers() {
  if (!boardLayers) return;
  boardLayers.foreground.fill(0);
  boardLayers.overlays.fill(0);
  for (var i = 0; i < BOARD_CELL_COUNT; i++) boardLayers.underlay[i] &= 0x03;
  for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) {
      var index = boardIndex(r, c), tile = board[r] && board[r][c];
      if (!tile) continue;
      var colorCode = tile.type >= 0 ? (tile.type + 1) & 0x0f : 0;
      boardLayers.foreground[index] = (encodeSpecialLayer(tile.special) << 4) | colorCode;
      boardLayers.overlays[index] = encodeBlockerLayer(tile.blocker);
      if (tile.blocker && tile.blocker.kind === "jelly") {
        boardLayers.underlay[index] = Math.min(3, Math.max(0, tile.blocker.hits || 1));
      }
    }
  }
  var directionBits = { "-1": 3, "1": 4 };
  (boardMechanics.conveyors || []).forEach(function (belt) {
    (belt.path || []).forEach(function (index) {
      boardLayers.underlay[index] = (boardLayers.underlay[index] & 0x03) |
        ((directionBits[belt.direction] || 4) << 2);
    });
  });
}
function canSwapTile(tile) {
  return Boolean(tile && (!tile.blocker || tile.blocker.kind === "jelly") &&
    !isImmovable(tile));
}
function isBlockedSpecial(tile) {
  return Boolean(tile && tile.special && tile.blocker);
}
function spawnCellUsable(cell) {
  var t = board[cell.row] && board[cell.row][cell.col];
  return Boolean(t && !t.blocker && !t.collectible);
}
function expThreshold(playerLevel) {
  return Math.round(CFG.playerExp.expBase * Math.pow(CFG.playerExp.expGrowth, playerLevel - 1));
}
function addExp(amount) {
  save.exp += amount;
  var leveled = false;
  var guard = 0;
  while (guard < 100 && save.exp >= expThreshold(save.playerLevel)) {
    save.exp -= expThreshold(save.playerLevel);
    save.playerLevel++;
    leveled = true;
    guard++;
  }
  if (leveled) showToast("Player Level Up! LV " + save.playerLevel);
}

function obtainParticle() {
  return particlePool.pop() || {};
}
function recycleParticle(particle) {
  if (particle && particlePool.length < 360) particlePool.push(particle);
}
function clearParticleEffects() {
  while (particles.length) recycleParticle(particles.pop());
}
function visualQualityPreset() {
  return settings && settings.resolution && settings.resolution.quality || "high";
}
function spawnPopFx(row, col, colorType) {
  if (settings && !settings.graphics.particlesEnabled) return;
  var cx = col * tileSize + tileSize / 2;
  var cy = row * tileSize + tileSize / 2;
  var color = TILE_BG_COLORS[Math.max(0, colorType) % TILE_BG_COLORS.length];
  var constrained = isConstrainedDevice();
  var quality = visualQualityPreset();
  var maxParticles = constrained || quality === "low" ? 90 : quality === "medium" ? 200 : 360;
  var perPop = quality === "low" ? 2 : quality === "medium" ? 5 : CFG.feedback.particlesPerPop;
  var count = Math.min(constrained ? 3 : perPop, Math.max(0, maxParticles - particles.length));
  for (var i = 0; i < count; i++) {
    var ang = Math.random() * Math.PI * 2;
    var sp = CFG.feedback.particleSpeed * (0.4 + Math.random() * 0.8);
    var particle = obtainParticle();
    particle.x = cx; particle.y = cy;
    particle.vx = Math.cos(ang) * sp;
    particle.vy = Math.sin(ang) * sp - CFG.feedback.particleSpeed * 0.25;
    particle.life = CFG.feedback.particleLife * (0.7 + Math.random() * 0.6);
    particle.maxLife = CFG.feedback.particleLife;
    particle.size = tileSize * (0.06 + Math.random() * 0.1);
    particle.color = color;
    particle.shape = Math.random() < 0.42 ? "spark" : "dot";
    particle.spin = Math.random() * Math.PI;
    particles.push(particle);
  }
}
function addFloatText(text, x, y, color, size) {
  var maxTexts = isConstrainedDevice() ? 12 : 40;
  if (floatTexts.length >= maxTexts) floatTexts.shift();
  floatTexts.push({
    x: x, y: y, text: text,
    life: CFG.feedback.floatTextLife,
    maxLife: CFG.feedback.floatTextLife,
    color: color,
    size: size
  });
}
function addShake(magScale) {
  if (settings && !settings.graphics.screenShakeEnabled) return;
  var quality = visualQualityPreset();
  var qualityScale = quality === "low" ? 0.45 : quality === "medium" ? 0.72 : 1;
  shakeMag = Math.max(shakeMag, CFG.feedback.shakeMagnitude * magScale * qualityScale);
  shakeTime = Math.max(shakeTime, CFG.feedback.shakeDuration * qualityScale);
}
function addBlastBeam(x1, y1, x2, y2, color, style) {
  var maxBeams = isConstrainedDevice() ? 40 : 120;
  if (blastBeams.length >= maxBeams) blastBeams.shift();
  blastBeams.push({ x1: x1, y1: y1, x2: x2, y2: y2, color: color,
    style: style || "beam", seed: Math.random() * 1000, life: 0.35, maxLife: 0.35 });
}
function addDelayedBlastRing(delay, x, y, color, radius) {
  delayedBlastRings.push({ delay: delay, x: x, y: y, color: color, radius: radius });
}
function addProjectileFx(x1, y1, x2, y2, glyph, color) {
  var maxProjectiles = isConstrainedDevice() ? 8 : 24;
  if (projectileFx.length >= maxProjectiles) projectileFx.shift();
  projectileFx.push({ x1: x1, y1: y1, x2: x2, y2: y2, asset: glyph || "",
    color: color || "#fff4a8", progress: 0, duration: 0.42, sway: Math.random() < 0.5 ? -1 : 1 });
}
function addBlockerHitFx(row, col, kind, breaking) {
  var maxFx = isConstrainedDevice() ? 18 : 54;
  if (blockerHitFx.length >= maxFx) blockerHitFx.shift();
  blockerHitFx.push({ x: col * tileSize + tileSize / 2, y: row * tileSize + tileSize / 2,
    kind: kind, breaking: Boolean(breaking), life: 0.34, maxLife: 0.34, seed: Math.random() * 1000 });
  if (breaking && settings && settings.graphics.particlesEnabled) {
    var color = BLOCKER_RING_COLORS[kind] || "#fff4e8";
    var particleLimit = isConstrainedDevice() ? 90 : 360;
    var debrisCount = Math.min(5, Math.max(0, particleLimit - particles.length));
    for (var i = 0; i < debrisCount; i++) {
      var debris = obtainParticle();
      debris.x = col * tileSize + tileSize / 2; debris.y = row * tileSize + tileSize / 2;
      debris.vx = (Math.random() - 0.5) * tileSize * 5;
      debris.vy = (Math.random() - 0.8) * tileSize * 5;
      debris.life = 0.34; debris.maxLife = 0.34;
      debris.size = tileSize * (0.04 + Math.random() * 0.05);
      debris.color = color; debris.shape = "spark"; debris.spin = Math.random() * Math.PI;
      particles.push(debris);
    }
  }
}
function addCobraSlitherFx(row, col) {
  cobraSlitherFx.push({ row: row, col: col, progress: 0, duration: 0.42,
    sway: Math.random() < 0.5 ? -1 : 1 });
}
function addVortexFx(x, y, radius) {
  vortexFx.push({ x: x, y: y, radius: radius || tileSize * 2.2, life: 0.58, maxLife: 0.58 });
}
function addSpecialBirthFx(tile) {
  if (!tile || !tile.special) return;
  tile.specialBirthTimer = 0.62;
  var color = tile.special.kind === "color-bomb" ? "#ff78ff" :
    tile.special.kind === "jelly-fish" ? "#71f6ff" : "#fff3bd";
  addBlastRing(tile.col * tileSize + tileSize / 2, tile.row * tileSize + tileSize / 2,
    color, tileSize * 0.85);
  spawnPopFx(tile.row, tile.col, tile.type);
}
function addJellyFishFlight(source, target, style) {
  if (!source || !target) return;
  var maxFlights = isConstrainedDevice() ? 8 : 24;
  if (fishFlightFx.length >= maxFlights) fishFlightFx.shift();
  fishFlightFx.push({
    x1: source.col * tileSize + tileSize / 2,
    y1: source.row * tileSize + tileSize / 2,
    x2: target.col * tileSize + tileSize / 2,
    y2: target.row * tileSize + tileSize / 2,
    progress: 0,
    duration: 0.34,
    style: style || "fish",
    sway: Math.random() < 0.5 ? -1 : 1
  });
}
function addBlastRing(x, y, color, radius) {
  var maxRings = isConstrainedDevice() ? 8 : 24;
  if (blastRings.length >= maxRings) blastRings.shift();
  blastRings.push({
    x: x, y: y, color: color,
    life: 0.45, maxLife: 0.45,
    maxRadius: radius || tileSize * 1.7
  });
}
function addColorBombBeams(tile, targetType) {
  if (!tile) return;
  var x1 = tile.col * tileSize + tileSize / 2;
  var y1 = tile.row * tileSize + tileSize / 2;
  for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) {
      var t = board[r][c];
      if (t && t.type === targetType) {
        addBlastBeam(x1, y1, c * tileSize + tileSize / 2, r * tileSize + tileSize / 2,
          ["#ff66ff", "#55e8ff", "#ffe85a", "#a7ff72"][(r + c) % 4], "lightning");
      }
    }
  }
}
function setComboBannerVisible(visible) {
  var el = $("comboBannerHud");
  if (!el) return;
  if (visible && comboBanner) {
    el.textContent = comboBanner.text;
    var praiseColors = ["#fff06a", "#8ff2ff", "#ff9be8", "#c8a0ff", "#ff9c64", "#92ffd1"];
    el.style.color = praiseColors[clamp(cascadeCount - 2, 0, praiseColors.length - 1)];
    el.classList.remove("active");
    void el.offsetWidth;
    el.classList.add("active");
  } else {
    el.textContent = "";
    el.classList.remove("active");
  }
}
function triggerComboBanner() {
  if (cascadeCount < 2) return;
  var words = CFG.feedback.comboWords;
  var wordIndex = clamp(cascadeCount - 2, 0, words.length - 1);
  var word = words[wordIndex];
  comboBanner = {
    text: word + "  Combo x" + cascadeCount,
    timer: CFG.feedback.comboBannerDuration,
    maxTimer: CFG.feedback.comboBannerDuration
  };
  if (!sugarCrushActive) playComboPraiseSfx(cascadeCount);
  setComboBannerVisible(true);
}
function updateFx(dt) {
  var i, p, f, b, ring, fish;
  visualTime += dt;
  for (i = delayedBlastRings.length - 1; i >= 0; i--) {
    delayedBlastRings[i].delay -= dt;
    if (delayedBlastRings[i].delay <= 0) {
      var delayed = delayedBlastRings.splice(i, 1)[0];
      addBlastRing(delayed.x, delayed.y, delayed.color, delayed.radius);
    }
  }
  for (i = blockerHitFx.length - 1; i >= 0; i--) {
    blockerHitFx[i].life -= dt;
    if (blockerHitFx[i].life <= 0) blockerHitFx.splice(i, 1);
  }
  for (i = projectileFx.length - 1; i >= 0; i--) {
    projectileFx[i].progress += dt / projectileFx[i].duration;
    if (projectileFx[i].progress >= 1) projectileFx.splice(i, 1);
  }
  for (i = cobraSlitherFx.length - 1; i >= 0; i--) {
    cobraSlitherFx[i].progress += dt / cobraSlitherFx[i].duration;
    if (cobraSlitherFx[i].progress >= 1) cobraSlitherFx.splice(i, 1);
  }
  for (i = vortexFx.length - 1; i >= 0; i--) {
    vortexFx[i].life -= dt;
    if (vortexFx[i].life <= 0) vortexFx.splice(i, 1);
  }
  for (i = particles.length - 1; i >= 0; i--) {
    p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles[i] = particles[particles.length - 1];
      particles.pop();
      recycleParticle(p);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += CFG.feedback.particleGravity * dt;
    p.vx *= 0.98;
  }
  for (i = floatTexts.length - 1; i >= 0; i--) {
    f = floatTexts[i];
    f.life -= dt;
    f.y -= CFG.feedback.floatRise * dt;
    if (f.life <= 0) floatTexts.splice(i, 1);
  }
  for (i = blastBeams.length - 1; i >= 0; i--) {
    b = blastBeams[i];
    b.life -= dt;
    if (b.life <= 0) blastBeams.splice(i, 1);
  }
  for (i = fishFlightFx.length - 1; i >= 0; i--) {
    fish = fishFlightFx[i];
    fish.progress += dt / fish.duration;
    if (fish.progress >= 1) fishFlightFx.splice(i, 1);
  }
  for (i = blastRings.length - 1; i >= 0; i--) {
    ring = blastRings[i];
    ring.life -= dt;
    if (ring.life <= 0) blastRings.splice(i, 1);
  }
  if (shakeTime > 0) {
    shakeTime -= dt;
    if (shakeTime <= 0) { shakeTime = 0; shakeMag = 0; }
  }
  if (comboBanner) {
    comboBanner.timer -= dt;
    if (comboBanner.timer <= 0) {
      comboBanner = null;
      setComboBannerVisible(false);
    }
  }
}
function updateTileAnimations(dt) {
  for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) {
      var tile = board[r] && board[r][c];
      if (!tile) continue;
      if (tile.dying) tile.clearAge = (tile.clearAge || 0) + dt;
      if (tile.specialBirthTimer > 0) tile.specialBirthTimer = Math.max(0, tile.specialBirthTimer - dt);
      if (tile.landingTimer > 0) tile.landingTimer = Math.max(0, tile.landingTimer - dt);
      if (tile.teleportTimer > 0) {
        tile.teleportTimer = Math.max(0, tile.teleportTimer - dt);
        if (!tile.teleportTimer) tile.portalArrival = false;
      }
      if (tile.invalidShake > 0) tile.invalidShake = Math.max(0, tile.invalidShake - dt);
    }
  }
}
function resetIdleHint() {
  idleTime = 0;
  hintTimer = 0;
  hintPair = null;
}
function updateHint(dt) {
  if (gameState !== "idle" || autoFinish) return;
  if (hintTimer > 0) {
    hintTimer -= dt;
    if (hintTimer <= 0) {
      hintTimer = 0;
      hintPair = null;
    }
  }
  idleTime += dt;
  if (!hintPair && idleTime >= CFG.feedback.hintDelay) {
    hintPair = findHintMove();
    if (hintPair) {
      hintTimer = CFG.feedback.hintDuration;
      idleTime = 0;
    } else {
      idleTime = 0;
    }
  }
}
function updateTimerDisplay() {
  var el = $("timerText");
  if (!el) return;
  var total = Math.max(0, Math.ceil(timeLeft));
  var minutes = Math.floor(total / 60);
  var seconds = total % 60;
  el.textContent = minutes + ":" + (seconds < 10 ? "0" : "") + seconds;
  el.style.color = timeLeft <= 30 ? "#ff4d6d" : "#e0552b";
}
function updateTimer(dt) {
  if (developerOptionEnabled("autoMoveToWin") || !levelConfig || !levelConfig.timerSecs || gameState === "over") return;
  timeLeft = Math.max(0, timeLeft - dt);
  updateTimerDisplay();
  if (timeLeft <= 0) {
    if (objectivesComplete() || autoFinish) {
      timeLeft = 0;
      return;
    }
    showToast("Time is up!");
    levelLose();
  }
}

var SCREENS = ["loadingLayer", "mapScreen", "gameScreen"];
var OVERLAYS = ["pauseLayer", "resultLayer", "storyLayer", "levelLoadingLayer", "dailyLayer", "wheelLayer", "shopLayer", "settingsLayer", "profileLayer"];
function showScreen(id) {
  SCREENS.forEach(function (s) { $(s).classList.toggle("active", s === id); });
  OVERLAYS.forEach(function (o) { $(o).classList.remove("active"); });
  if (id === "gameScreen") ensureGameLoop();
}
function ensureGameLoop() {
  if (!rafId && $("gameScreen").classList.contains("active")) {
    lastTs = 0;
    rafId = requestAnimationFrame(loop);
  }
}
function showOverlay(id) { $(id).classList.add("active"); }
function hideOverlay(id) { $(id).classList.remove("active"); }
function isBoosterUnlocked(kind, levelOverride) {
  if (developerOptionEnabled("unlockAllLevels") || hasUnlimitedTools() || hasTimedBooster(kind)) return true;
  var unlockLevel = BOOSTER_UNLOCK_LEVELS[kind];
  if (!unlockLevel) return true;
  var level = typeof levelOverride === "number" ? levelOverride : activeLevel;
  return level >= unlockLevel;
}
function syncBoosterLocks() {
  [
    ["rocket", "btnRocket", "rocketLock", "Rocket Booster"],
    ["bomb", "btnBomb", "bombLock", "Bomb Booster"],
    ["colorbomb", "btnColorBomb", "colorBombLock", "Color Bomb Booster"],
    ["hammer", "btnHammer", "hammerLock", "Lollipop Hammer"],
    ["glove", "btnGlove", "gloveLock", "Free Switch Glove"],
    ["stripedBrush", "btnStripedBrush", "stripedBrushLock", "Striped Brush"],
    ["sweetTeeth", "btnSweetTeeth", "sweetTeethLock", "Sweet Teeth"],
    ["extraMoves", "btnExtraMoves", "extraMovesLock", "Five Extra Moves"],
    ["bombCooler", "btnBombCooler", "bombCoolerLock", "Bomb Cooler"],
    ["shuffle", "btnShuffle", "shuffleLock", "Shuffle Booster"],
    ["ufo", "btnUfo", "ufoLock", "Star UFO"],
    ["party", "btnParty", "partyLock", "Party Popper"]
  ].forEach(function (entry) {
    var unlocked = isBoosterUnlocked(entry[0]);
    var button = $(entry[1]);
    var lock = $(entry[2]);
    if (button) {
      button.classList.toggle("locked", !unlocked);
      button.title = unlocked ? (entry[3] || entry[0]) :
        (entry[3] || entry[0]) + " unlocks at Level " + BOOSTER_UNLOCK_LEVELS[entry[0]];
      if (entry[3]) button.setAttribute("aria-label", button.title);
    }
    if (lock) lock.hidden = unlocked;
  });
}
function safeBadge(value) {
  var n = Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
}
function normalizeInventory() {
  if (!save) return;
  save.coins = safeBadge(save.coins);
  save.lives = Math.min(CFG.lives.maxLives, safeBadge(save.lives));
  if (!save.boosters || typeof save.boosters !== "object") save.boosters = {};
  Object.keys(save.boosters).forEach(function (kind) { save.boosters[kind] = safeBadge(save.boosters[kind]); });
}
function refreshHud() {
  applyLifeRefill();
  var livesDisplay = hasUnlimitedLives() ? "∞" : safeBadge(save.lives);
  $("livesText").textContent = livesDisplay;
  $("livesTextGame").textContent = livesDisplay;
  var coinsDisplay = hasUnlimitedMoney() ? "∞" : safeBadge(save.coins);
  $("coinsText").textContent = coinsDisplay;
  $("coinsTextGame").textContent = coinsDisplay;
  var plv = $("playerLevelText");
  if (plv) plv.textContent = "LV " + save.playerLevel;
  var toolsAreUnlimited = hasUnlimitedTools();
  function showBoosterCount(id, kind) {
    var count = $(id);
    var isTimed = hasTimedBooster(kind);
    if (count) count.textContent = toolsAreUnlimited || isTimed ? "∞" : safeBadge(save.boosters[kind]);
    var timedIds = { colorbomb: "colorBombTimed", ufo: "ufoTimed" };
    var timedBadge = $(timedIds[kind]);
    var buttonId = { colorbomb: "btnColorBomb", ufo: "btnUfo" }[kind];
    var button = buttonId ? $(buttonId) : null;
    if (timedBadge) {
      timedBadge.hidden = !isTimed;
      if (isTimed) {
        var minutes = Math.max(1, Math.ceil((save.timedBoosters[kind] - Date.now()) / 60000));
        timedBadge.setAttribute("data-time", minutes + "m");
      }
    }
    if (button && isTimed) button.title = boosterDisplayName(kind) + " · " +
      formatTime(save.timedBoosters[kind] - Date.now()) + " remaining";
    else if (button) button.title = kind === "ufo" ? "Star UFO" : "Color Bomb Booster";
  }
  showBoosterCount("rocketCount", "rocket");
  showBoosterCount("bombCount", "bomb");
  showBoosterCount("colorBombCount", "colorbomb");
  showBoosterCount("hammerCount", "hammer");
  showBoosterCount("shuffleCount", "shuffle");
  showBoosterCount("ufoCount", "ufo");
  showBoosterCount("partyCount", "party");
  showBoosterCount("gloveCount", "glove");
  showBoosterCount("stripedBrushCount", "stripedBrush");
  showBoosterCount("sweetTeethCount", "sweetTeeth");
  showBoosterCount("extraMovesCount", "extraMoves");
  showBoosterCount("bombCoolerCount", "bombCooler");
  var cbBtn = $("btnColorBomb");
  if (cbBtn) cbBtn.classList.toggle("empty", !hasBooster("colorbomb"));
  $("btnExtraMoves").hidden = !$("gameScreen").classList.contains("active") || !levelConfig ||
    Boolean(levelConfig.event || timeLeft > 0 || movesLeft > 5);
  $("btnBombCooler").hidden = countCandyBombs() <= 0;
  $("btnUfo").classList.toggle("empty", !hasBooster("ufo"));
  $("btnParty").classList.toggle("empty", !hasBooster("party"));
  $("btnRocket").classList.toggle("empty", !hasBooster("rocket"));
  $("btnBomb").classList.toggle("empty", !hasBooster("bomb"));
  $("btnHammer").classList.toggle("empty", !hasBooster("hammer"));
  $("btnGlove").classList.toggle("empty", !hasBooster("glove"));
  $("btnStripedBrush").classList.toggle("empty", !hasBooster("stripedBrush"));
  $("btnSweetTeeth").classList.toggle("empty", !hasBooster("sweetTeeth"));
  $("btnExtraMoves").classList.toggle("empty", !hasBooster("extraMoves"));
  $("btnBombCooler").classList.toggle("empty", !hasBooster("bombCooler"));
  $("btnShuffle").classList.toggle("empty", !hasBooster("shuffle"));
  syncBoosterLocks();
  refreshPreLevelHud();
  $("shopCoins").textContent = hasUnlimitedMoney() ? "∞" : safeBadge(save.coins);
  refreshLivesDisplay();
}
function refreshPreLevelHud() {
  var entries = [
    ["preColorbomb", "preColorbombCount", "Color Bomb"],
    ["prePair", "prePairCount", "Striped + Wrapped"],
    ["preFish", "preFishCount", "Jelly Fish"]
  ];
  entries.forEach(function (entry) {
    var key = entry[0], button = $(key), count = $(entry[1]);
    if (!button || !count) return;
    var unlocked = isBoosterUnlocked(key, save.level);
    button.classList.toggle("locked", !unlocked);
    button.classList.toggle("selected", Boolean(pendingPreBoosters[key]));
    button.title = unlocked ? entry[2] + " · starting booster" : entry[2] + " · unlocks at Level " + BOOSTER_UNLOCK_LEVELS[key];
    button.setAttribute("aria-label", button.title);
    count.textContent = hasUnlimitedTools() ? "∞" : safeBadge(save.boosters[key]);
  });
}
function countBlockerKind(kind) {
  var count = 0;
  for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) {
      var tile = board[r] && board[r][c];
      if (tile && tile.blocker && tile.blocker.kind === kind) count++;
    }
  }
  return count;
}
function countCandyBombs() {
  return countBlockerKind("candyBomb");
}
function countActiveBoardBlockers() {
  var count = 0;
  for (var row = 0; row < boardSize; row++) for (var col = 0; col < boardSize; col++) {
    if (board[row] && board[row][col] && board[row][col].blocker) count++;
  }
  return count;
}
function runtimeBlockerLimit() {
  var playable = boardGeometry ? countPlayableStats(boardGeometry, boardSize).cells :
    levelConfig && levelConfig.playableCellCount || boardSize * boardSize;
  var ratio = playable / Math.max(1, boardSize * boardSize);
  return Math.max(4, Math.floor(playable * (ratio < 0.9 ? 0.16 : 0.2)));
}

function effectiveMusicVolume() {
  if (!settings) return CFG.settings.audio.musicVolume;
  return settings.audio.musicMuted ? 0 : settings.audio.musicVolume;
}
function effectiveSoundVolume() {
  if (!settings) return CFG.settings.audio.soundVolume;
  return settings.audio.soundMuted ? 0 : settings.audio.soundVolume;
}
function sfx(id) {
  var vol = effectiveSoundVolume();
  if (vol <= 0) return;
  var asset = assets && assets[id];
  if (typeof Audio !== "undefined" && asset && asset.url) {
    try {
      var audio = new Audio(asset.url);
      audio.volume = vol;
      activeSoundAudio.push(audio);
      audio.addEventListener("ended", function () {
        activeSoundAudio = activeSoundAudio.filter(function (item) { return item !== audio; });
      }, { once: true });
      var playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(function () {
          activeSoundAudio = activeSoundAudio.filter(function (item) { return item !== audio; });
        });
      }
      return;
    } catch (e) {}
  }
  if (typeof lib !== "undefined" && lib && typeof lib.playSound === "function") {
    try { lib.playSound(id, { volume: vol }); } catch (e) {}
  }
}
function playSynthChime(notes, options) {
  var vol = effectiveSoundVolume();
  if (vol <= 0 || !notes || !notes.length) return;
  options = options || {};
  var context = ensureAudioContext();
  if (!context || !context.createOscillator || !context.createGain) {
    if (options.fallback) sfx(options.fallback);
    return;
  }
  try {
    if (context.state === "suspended" && context.resume) {
      var resumePromise = context.resume();
      if (resumePromise && resumePromise.catch) resumePromise.catch(function () {});
    }
    var master = context.createGain();
    master.gain.value = vol * (options.volume || 0.25);
    master.connect(context.destination);
    var startAt = context.currentTime + 0.012;
    var gap = options.gap == null ? 0.035 : options.gap;
    var duration = options.duration || 0.12;
    var waveform = options.waveform || "sine";
    var remaining = notes.length;
    notes.forEach(function (frequency, index) {
      var oscillator = context.createOscillator();
      var envelope = context.createGain();
      var noteStart = startAt + index * (duration + gap);
      var noteEnd = noteStart + duration;
      oscillator.type = waveform;
      oscillator.frequency.setValueAtTime(frequency, noteStart);
      envelope.gain.setValueAtTime(0.0001, noteStart);
      envelope.gain.linearRampToValueAtTime(0.72, noteStart + Math.min(0.018, duration * 0.24));
      envelope.gain.exponentialRampToValueAtTime(0.0001, noteEnd);
      oscillator.connect(envelope);
      envelope.connect(master);
      oscillator.onended = function () {
        oscillator.disconnect();
        envelope.disconnect();
        remaining--;
        if (!remaining) master.disconnect();
      };
      oscillator.start(noteStart);
      oscillator.stop(noteEnd + 0.01);
    });
  } catch (e) {}
}
function playComboPraiseSfx(comboNumber) {
  var praises = [
    { notes: [659, 784], wave: "sine", duration: 0.12, gap: 0.025 },
    { notes: [587, 740, 880], wave: "triangle", duration: 0.105, gap: 0.025 },
    { notes: [659, 831, 988, 1319], wave: "triangle", duration: 0.095, gap: 0.022 },
    { notes: [784, 988, 1175, 1568], wave: "sine", duration: 0.09, gap: 0.02 },
    { notes: [523, 659, 784, 1047, 1319], wave: "triangle", duration: 0.085, gap: 0.018 },
    { notes: [659, 784, 988, 1175, 1568, 1976], wave: "sine", duration: 0.08, gap: 0.016 }
  ];
  var praise = praises[clamp(comboNumber - 2, 0, praises.length - 1)];
  playSynthChime(praise.notes, {
    waveform: praise.wave, duration: praise.duration, gap: praise.gap,
    volume: comboNumber >= 6 ? 0.72 : 0.58, fallback: "combo_sound"
  });
}
function playPlayerMoveSfx() {
  var patterns = [[523, 659], [587, 740], [659, 831], [587, 784]];
  var notes = patterns[playerMoveSoundStep % patterns.length];
  playerMoveSoundStep++;
  playSynthChime(notes, {
    waveform: "triangle", duration: 0.07, gap: 0.012, volume: 0.62, fallback: "swap_sound"
  });
}
function playMatchClearSfx() {
  playSynthChime([784, 988, 1175], {
    waveform: "sine", duration: 0.075, gap: 0.018, volume: 0.5, fallback: "match_sound"
  });
}
function wakeSfxAudio() {
  var context = ensureAudioContext();
  if (!context || context.state !== "suspended" || !context.resume) return;
  try {
    var resumePromise = context.resume();
    if (resumePromise && resumePromise.catch) resumePromise.catch(function () {});
  } catch (e) {}
}
function playSugarCrushStartSfx() {
  sugarCrushSoundStep = 0;
  lastSugarCrushSfxTime = 0;
  playSynthChime([523, 659, 784, 1047, 1319, 1568], {
    waveform: "triangle", duration: 0.105, gap: 0.035, volume: 0.72, fallback: "win_sound"
  });
}
function playSugarCrushClearSfx() {
  var now = audioContext ? audioContext.currentTime : 0;
  if (now - lastSugarCrushSfxTime < 0.105) return;
  lastSugarCrushSfxTime = now;
  var sparkle = [1047, 1319, 1568, 1760, 2093, 1760, 1568, 1319];
  var note = sparkle[sugarCrushSoundStep % sparkle.length];
  sugarCrushSoundStep++;
  playSynthChime([note], { waveform: "sine", duration: 0.075, gap: 0, volume: 0.42, fallback: "match_sound" });
}
function applySoundVolume() {
  var vol = effectiveSoundVolume();
  activeSoundAudio.forEach(function (audio) {
    try { audio.volume = vol; } catch (e) {}
  });
}
function ensureAudioContext() {
  if (audioContext) return audioContext;
  var Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return null;
  try {
    audioContext = new Context();
    musicGain = audioContext.createGain();
    musicGain.connect(audioContext.destination);
    return audioContext;
  } catch (e) {
    audioContext = null;
    musicGain = null;
    return null;
  }
}
function startHtmlMusicFallback() {
  var asset = assets && assets.background_music;
  if (!asset || !asset.url || typeof Audio === "undefined") return;
  try {
    if (!musicAudio) {
      musicAudio = new Audio(asset.url);
      musicAudio.loop = true;
      musicAudio.preload = "auto";
    }
    var vol = effectiveMusicVolume();
    musicAudio.volume = vol;
    musicAudio.muted = vol <= 0;
    if (vol <= 0) {
      musicAudio.pause();
      return;
    }
    var playPromise = musicAudio.play();
    if (playPromise && typeof playPromise.catch === "function") playPromise.catch(function () {});
  } catch (e) {}
}
function startMusic() {
  var asset = assets && assets.background_music;
  if (!asset || !asset.url) return;
  var context = ensureAudioContext();
  if (!context || !musicGain || typeof fetch !== "function") {
    startHtmlMusicFallback();
    return;
  }

  var vol = effectiveMusicVolume();
  try {
    // A Web Audio gain node is required here: iOS Safari ignores the volume
    // property on HTMLAudioElement, so it cannot reliably mute background music.
    if (typeof musicGain.gain.setTargetAtTime === "function") {
      musicGain.gain.setTargetAtTime(vol, context.currentTime, 0.025);
    } else {
      musicGain.gain.value = vol;
    }
    if (context.state === "suspended") {
      var resumePromise = context.resume();
      if (resumePromise && typeof resumePromise.catch === "function") resumePromise.catch(function () {});
    }

    if (musicBuffer) {
      if (vol > 0 && !musicSource) {
        musicSource = context.createBufferSource();
        musicSource.buffer = musicBuffer;
        musicSource.loop = true;
        musicSource.connect(musicGain);
        musicSource.onended = function () { musicSource = null; };
        musicSource.start(0);
      }
      return;
    }
    if (musicLoadStarted) return;
    musicLoadStarted = true;
    fetch(asset.url, { mode: "cors" })
      .then(function (response) {
        if (!response.ok) throw new Error("Music request failed: " + response.status);
        return response.arrayBuffer();
      })
      .then(function (bytes) { return context.decodeAudioData(bytes); })
      .then(function (buffer) {
        musicBuffer = buffer;
        musicLoadStarted = false;
        startMusic();
      })
      .catch(function () {
        musicLoadStarted = false;
        startHtmlMusicFallback();
      });
  } catch (e) {
    startHtmlMusicFallback();
  }
}
function setImageAvatar(element, assetId) {
  if (!element) return;
  element.textContent = "";
  var image = document.createElement("img");
  image.src = images[assetId] ? images[assetId].src :
    (assets[assetId] && assets[assetId].url ? assets[assetId].url : "");
  image.alt = "";
  image.setAttribute("aria-hidden", "true");
  element.appendChild(image);
}
function setButtonAssetIcon(button, assetId, label) {
  if (!button) return;
  button.textContent = "";
  var image = document.createElement("img");
  image.src = images[assetId] ? images[assetId].src :
    (assets[assetId] && assets[assetId].url ? assets[assetId].url : "");
  image.alt = "";
  image.setAttribute("aria-hidden", "true");
  button.appendChild(image);
  if (label) button.setAttribute("aria-label", label);
}
function updateProfileAvatar(element, user, fallback) {
  if (!element) return;
  if (user && user.picture && /^https:\/\//.test(user.picture)) {
    var image = document.createElement("img");
    image.src = user.picture;
    image.alt = "";
    element.textContent = "";
    element.appendChild(image);
  } else if (fallback === "avatar_guest") {
    setImageAvatar(element, fallback);
  } else {
    element.textContent = fallback;
  }
}
function updateDeveloperMapControls() {
  var chapterJump = $("mapChapterJump");
  if (chapterJump) chapterJump.hidden = !developerAccount;
  var chapterSelect = $("mapChapterSelect");
  if (chapterSelect && !developerAccount) chapterSelect.innerHTML = "";
}
function updateAccountUI() {
  var signedIn = Boolean(developerProfile);
  var displayName = signedIn ? (developerProfile.name || developerProfile.email) : "Guest Player";
  var status = signedIn ? "Signed in as " + developerProfile.email : "Google account not connected.";
  if ($("accountStatusSettings")) $("accountStatusSettings").textContent = status;
  ["cloudSaveStatusSettings", "cloudSaveStatusProfile"].forEach(function (id) {
    if ($(id)) $(id).textContent = cloudSaveStatusText();
  });
  ["btnRetryCloudSync", "btnRetryCloudSyncSettings"].forEach(function (id) {
    var retryCloudButton = $(id);
    if (retryCloudButton) retryCloudButton.hidden = !firebaseAuthUid || !cloudSaveError;
  });
  if ($("profileName")) $("profileName").textContent = displayName;
  if ($("profileEmail")) {
    $("profileEmail").textContent = signedIn ? developerProfile.email : "Sign in with Google to connect your profile.";
  }
  if ($("profileProgress") && save) {
    $("profileProgress").textContent = "Player LV " + save.playerLevel + " · Stage " + save.level;
  }
  if ($("profileInventory") && save) {
    var storedTools = Object.keys(save.boosters || {}).reduce(function (total, key) {
      return total + safeBadge(save.boosters[key]);
    }, 0);
    var timedTools = Object.keys(save.timedBoosters || {}).filter(function (key) {
      return Number(save.timedBoosters[key]) > Date.now();
    }).length;
    $("profileInventory").textContent = "Coins " + (hasUnlimitedMoney() ? "∞" : safeBadge(save.coins)) + " · Tools " + (hasUnlimitedTools() ? "∞" : safeBadge(storedTools + timedTools));
  }
  updateProfileAvatar($("profileAvatar"), developerProfile, signedIn ? displayName.charAt(0).toUpperCase() : "avatar_guest");
  updateProfileAvatar($("btnProfile"), developerProfile, signedIn ? displayName.charAt(0).toUpperCase() : "avatar_guest");
  if ($("btnProfile")) $("btnProfile").setAttribute("aria-label", signedIn ? "Open profile for " + displayName : "Open player profile");
  ["btnSignOutSettings", "btnSignOutProfile"].forEach(function (id) {
    var button = $(id);
    if (button) button.hidden = !signedIn;
  });
  ["googleSignInSettings", "googleSignInProfile"].forEach(function (id) {
    var slot = $(id);
    if (slot) slot.hidden = signedIn;
  });
  var panel = $("developerPanel");
  if (panel) panel.hidden = !developerAccount;
  updateDeveloperMapControls();
  var optionIds = {
    unlockAllLevels: "devUnlockLevels", unlimitedMoney: "devUnlimitedMoney",
    unlimitedTools: "devUnlimitedTools", unlimitedHearts: "devUnlimitedHearts",
    autoMoveToWin: "devAutoMove"
  };
  Object.keys(optionIds).forEach(function (key) {
    var input = $(optionIds[key]);
    if (input) input.checked = Boolean(developerOptions[key]);
  });
  refreshFirebaseSignInSlots();
}
function refreshFirebaseSignInSlots() {
  [["btnGoogleSignInSettings", "googleSignInStatusSettings"],
    ["btnGoogleSignInProfile", "googleSignInStatusProfile"]].forEach(function (entry) {
    var button = $(entry[0]), status = $(entry[1]);
    if (button) button.disabled = false;
    if (!status) return;
    if (firebaseAuthError) {
      status.textContent = firebaseAuthError;
      status.hidden = false;
    } else if (firebaseAuthReady) {
      status.hidden = true;
    } else {
      status.textContent = firebaseAuthLoading ? "Connecting to Firebase Authentication…" : "Tap to connect to Google sign-in.";
      status.hidden = false;
    }
  });
}
function firebaseAuthErrorMessage(error) {
  var code = error && error.code || "";
  if (code === "auth/unauthorized-domain") return "This website isn't listed in Firebase Authentication → Authorized domains.";
  if (code === "auth/operation-not-allowed") return "Google sign-in is disabled. Enable Google under Firebase Authentication → Sign-in method.";
  if (code === "auth/invalid-api-key") return "Firebase rejected the API key in config.js. Check the Firebase web app settings.";
  if (code === "auth/network-request-failed") return "Sign-in needs an internet connection. Please try again.";
  if (code === "auth/too-many-requests") return "Too many sign-in attempts. Wait a little and try again.";
  if (error && error.message && /firebase|module|fetch|network/i.test(error.message)) {
    return "Firebase couldn't load. Check your internet connection and reload the game.";
  }
  return "Google sign-in failed. Check that Google is enabled in Firebase Authentication.";
}
function connectFirebaseAuth(api) {
  if (firebaseAuthReady || !api) return;
  firebaseAuthApi = api;
  firebaseAuthReady = true;
  firebaseAuthLoading = false;
  firebaseAuthError = "";
  refreshFirebaseSignInSlots();
  var attachAuthListener = function () {
    if (firebaseAuthListenerAttached || !firebaseAuthApi) return;
    firebaseAuthListenerAttached = true;
    firebaseAuthApi.onAuthStateChanged(firebaseAuthApi.auth, handleFirebaseAuthState, function (error) {
      firebaseAuthError = firebaseAuthErrorMessage(error);
      refreshFirebaseSignInSlots();
    });
  };
  Promise.resolve(firebaseAuthApi.authPersistenceReady).then(attachAuthListener).catch(attachAuthListener);
}
function loadFirebaseAuthModule() {
  if (firebaseAuthReady) return Promise.resolve(firebaseAuthApi);
  if (firebaseAuthLoading && firebaseAuthPromise) return firebaseAuthPromise;
  firebaseAuthLoading = true;
  firebaseAuthError = "";
  refreshFirebaseSignInSlots();
  var timeoutMs = CFG.auth && CFG.auth.moduleTimeoutMs || 8000;
  var timeoutHandle = 0;
  var modulePromise = import("./firebase-auth.bundle.js?v=5").then(function (api) {
    connectFirebaseAuth(api);
    return api;
  });
  var timeoutPromise = new Promise(function (_, reject) {
    timeoutHandle = setTimeout(function () {
      var timeoutError = new Error("Firebase Authentication module timed out.");
      timeoutError.code = "auth/module-timeout";
      reject(timeoutError);
    }, timeoutMs);
  });
  firebaseAuthPromise = Promise.race([modulePromise, timeoutPromise]).then(function (api) {
    clearTimeout(timeoutHandle);
    return api;
  }).catch(function (error) {
    clearTimeout(timeoutHandle);
    firebaseAuthLoading = false;
    firebaseAuthPromise = null;
    firebaseAuthError = error && error.code === "auth/module-timeout"
      ? "Firebase is taking too long to connect. Sign-in can be retried; the game remains available offline."
      : firebaseAuthErrorMessage(error);
    refreshFirebaseSignInSlots();
    return null;
  });
  return firebaseAuthPromise;
}
function initFirebaseAuth() {
  updateAccountUI();
  loadFirebaseAuthModule();
}
function handleFirebaseAuthState(user) {
  var wasDeveloper = developerAccount;
  var nextUid = user && user.uid || "";
  if (nextUid !== firebaseAuthUid) {
    if (cloudSaveWriteTimer) clearTimeout(cloudSaveWriteTimer);
    cloudSaveWriteTimer = 0;
    if (cloudSaveListenerUnsubscribe) cloudSaveListenerUnsubscribe();
    cloudSaveListenerUnsubscribe = null;
    cloudSaveListenerUid = "";
    cloudSaveSyncPromise = null;
    cloudSaveReady = false;
    cloudSaveWriteReady = false;
    cloudSaveError = "";
  }
  firebaseAuthUid = nextUid;
  firebaseAuthError = "";
  if (user && user.email) {
    developerProfile = {
      email: user.email.toLowerCase(),
      name: user.displayName || user.email,
      picture: user.photoURL || ""
    };
    developerAccount = Boolean(user.emailVerified && developerProfile.email === GOOGLE_DEVELOPER_EMAIL);
  } else {
    developerProfile = null;
    developerAccount = false;
  }
  updateAccountUI();
  if (!save) return;
  refreshHud();
  if (firebaseAuthUid) syncCloudSaveForUser(firebaseAuthUid);
  if (wasDeveloper !== developerAccount && $("mapScreen").classList.contains("active")) {
    buildMap();
    scrollMapToCurrentLevel();
  }
}
async function signInWithGoogle() {
  if (!firebaseAuthReady || !firebaseAuthApi) {
    var loadedApi = await loadFirebaseAuthModule();
    if (!loadedApi || !firebaseAuthReady || !firebaseAuthApi) {
      showToast(firebaseAuthError || "Google sign-in could not connect. Check your internet and try again.");
      return;
    }
  }
  firebaseAuthError = "";
  refreshFirebaseSignInSlots();
  try {
    await Promise.resolve(firebaseAuthApi.authPersistenceReady);
    await firebaseAuthApi.signInWithPopup(firebaseAuthApi.auth, firebaseAuthApi.googleProvider);
  } catch (error) {
    if (error && (error.code === "auth/popup-blocked" || error.code === "auth/operation-not-supported-in-this-environment")) {
      try {
        await firebaseAuthApi.signInWithRedirect(firebaseAuthApi.auth, firebaseAuthApi.googleProvider);
      } catch (redirectError) {
        firebaseAuthError = firebaseAuthErrorMessage(redirectError);
        refreshFirebaseSignInSlots();
        showToast(firebaseAuthError);
      }
    } else if (!error || error.code !== "auth/popup-closed-by-user") {
      firebaseAuthError = firebaseAuthErrorMessage(error);
      refreshFirebaseSignInSlots();
      showToast(firebaseAuthError);
    }
  }
}
async function signOutFirebaseAccount() {
  if (!firebaseAuthApi) return;
  try {
    await firebaseAuthApi.signOut(firebaseAuthApi.auth);
    showToast("Signed out of the game profile.");
  } catch (error) {
    showToast("Could not sign out. Please try again.");
  }
}
function setDeveloperOption(key, enabled) {
  if (!developerAccount || !Object.prototype.hasOwnProperty.call(developerOptions, key)) return;
  developerOptions[key] = Boolean(enabled);
  developerOptionsUpdatedAtMs = Math.max(Date.now(), developerOptionsUpdatedAtMs + 1);
  storeDeveloperOptionsLocally();
  scheduleCloudSaveWrite();
  if (key === "autoMoveToWin") developerAutoMoveTimer = 0;
  if (key === "unlimitedHearts" && enabled) {
    save.lives = CFG.lives.maxLives;
    save.refillAt = 0;
    persist();
  }
  if (key === "unlockAllLevels") {
    if ($("mapScreen").classList.contains("active")) renderMapWindow(true);
    refreshPreLevelHud();
    syncBoosterLocks();
  }
  refreshDeveloperPanelStatus();
  refreshHud();
  if ($("shopLayer").classList.contains("active")) buildShop();
  showToast((enabled ? "Enabled " : "Disabled ") + ({
    unlockAllLevels: "all levels unlock", unlimitedMoney: "unlimited money",
    unlimitedTools: "unlimited tools", unlimitedHearts: "unlimited hearts",
    autoMoveToWin: "auto move to win"
  }[key] || "developer option") + ".");
}
function developerResetStoryProgress() {
  if (!developerAccount || !save) return false;
  save.storySeen = {};
  persist();
  showToast("Story progress reset.");
  return true;
}
function developerResetAllLevels() {
  if (!developerAccount || !save) return false;
  if (window.confirm && !window.confirm("Reset campaign progress to Level 1? This cannot be undone.")) return false;
  save.level = 1;
  save.exp = 0;
  save.playerLevel = 1;
  save.levelFailures = {};
  save.storySeen = {};
  save.progressResetAt = Date.now();
  persist();
  hideOverlay("profileLayer");
  hideOverlay("pauseLayer");
  hideOverlay("resultLayer");
  hideOverlay("storyLayer");
  backToMap();
  showToast("Campaign progress reset to Level 1.");
  return true;
}
function developerSkipToNextLevel() {
  if (!developerAccount || !save) return false;
  var currentLevel = activeLevel > 0 ? activeLevel : save.level;
  var nextLevel = Math.min(CFG.levels.totalLevels, currentLevel + 1);
  if (nextLevel <= currentLevel) {
    showToast("You are already at the final level.");
    return false;
  }
  save.level = Math.max(save.level, nextLevel);
  persist();
  hideOverlay("profileLayer");
  hideOverlay("pauseLayer");
  hideOverlay("resultLayer");
  hideOverlay("storyLayer");
  startLevel(nextLevel, true, true);
  return true;
}
function developerSearchLevel() {
  if (!developerAccount) return false;
  var input = $("devLevelSearch");
  var rawLevel = input ? String(input.value || "").trim() : "";
  if (!/^\d+$/.test(rawLevel)) {
    showToast("Enter a whole level number.");
    return false;
  }
  var level = Number(rawLevel);
  if (!Number.isSafeInteger(level) || level < 1 || level > CFG.levels.totalLevels) {
    showToast("Choose a level from 1 to " + CFG.levels.totalLevels + ".");
    return false;
  }
  startLevel(level, true);
  return true;
}
function refreshDeveloperPanelStatus() {
  var options = {
    unlockAllLevels: "devUnlockLevels", unlimitedMoney: "devUnlimitedMoney",
    unlimitedTools: "devUnlimitedTools", unlimitedHearts: "devUnlimitedHearts",
    autoMoveToWin: "devAutoMove"
  };
  Object.keys(options).forEach(function (key) {
    var input = $(options[key]);
    if (input) input.checked = Boolean(developerOptions[key]);
  });
}
function openProfile() {
  sfx("click_sound");
  hideOverlay("settingsLayer");
  updateAccountUI();
  showOverlay("profileLayer");
}
function closeProfile() {
  sfx("click_sound");
  hideOverlay("profileLayer");
}
function wireProfileEvents() {
  $("btnProfile").addEventListener("click", openProfile);
  $("btnOpenProfileSettings").addEventListener("click", openProfile);
  $("closeProfile").addEventListener("click", closeProfile);
  $("profileLayer").addEventListener("click", function (event) {
    if (event.target === this || event.target.classList.contains("dim")) closeProfile();
  });
  $("btnSignOutSettings").addEventListener("click", signOutFirebaseAccount);
  $("btnSignOutProfile").addEventListener("click", signOutFirebaseAccount);
  ["btnRetryCloudSync", "btnRetryCloudSyncSettings"].forEach(function (id) {
    var retryCloudButton = $(id);
    if (retryCloudButton) retryCloudButton.addEventListener("click", retryCloudSaveSync);
  });
  $("btnGoogleSignInSettings").addEventListener("click", signInWithGoogle);
  $("btnGoogleSignInProfile").addEventListener("click", signInWithGoogle);
  var levelSearchButton = $("devLevelSearchButton");
  if (levelSearchButton) levelSearchButton.addEventListener("click", developerSearchLevel);
  var levelSearchInput = $("devLevelSearch");
  if (levelSearchInput) levelSearchInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
      event.preventDefault();
      developerSearchLevel();
    }
  });
  [
    ["devUnlockLevels", "unlockAllLevels"], ["devUnlimitedMoney", "unlimitedMoney"],
    ["devUnlimitedTools", "unlimitedTools"], ["devUnlimitedHearts", "unlimitedHearts"],
    ["devAutoMove", "autoMoveToWin"]
  ].forEach(function (entry) {
    var input = $(entry[0]);
    if (input) input.addEventListener("change", function () { setDeveloperOption(entry[1], this.checked); });
  });
  var resetStoryButton = $("devResetStory");
  if (resetStoryButton) resetStoryButton.addEventListener("click", developerResetStoryProgress);
  var skipLevelButton = $("devSkipNextLevel");
  if (skipLevelButton) skipLevelButton.addEventListener("click", developerSkipToNextLevel);
  var resetLevelsButton = $("devResetLevels");
  if (resetLevelsButton) resetLevelsButton.addEventListener("click", developerResetAllLevels);
  var pauseProfileButton = $("btnPauseProfile");
  if (pauseProfileButton) pauseProfileButton.addEventListener("click", openProfile);
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && $("profileLayer").classList.contains("active")) closeProfile();
  });
}
function syncSettingsUI() {
  if (!settings) return;
  $("musicVolume").value = Math.round(settings.audio.musicVolume * 100);
  $("soundVolume").value = Math.round(settings.audio.soundVolume * 100);
  var musicIsMuted = settings.audio.musicMuted || settings.audio.musicVolume <= 0;
  var soundIsMuted = settings.audio.soundMuted || settings.audio.soundVolume <= 0;
  setButtonAssetIcon($("musicMute"), musicIsMuted ? "ui_sound_off" : "ui_sound_on",
    musicIsMuted ? "Unmute music" : "Mute music");
  setButtonAssetIcon($("soundMute"), soundIsMuted ? "ui_sound_off" : "ui_sound_on",
    soundIsMuted ? "Unmute sound effects" : "Mute sound effects");
  $("particleToggle").textContent = settings.graphics.particlesEnabled ? "ON" : "OFF";
  $("particleToggle").classList.toggle("active", settings.graphics.particlesEnabled);
  $("shakeToggle").textContent = settings.graphics.screenShakeEnabled ? "ON" : "OFF";
  $("shakeToggle").classList.toggle("active", settings.graphics.screenShakeEnabled);
  ["low", "medium", "high"].forEach(function (q) {
    var btn = $("res_" + q);
    if (btn) btn.classList.toggle("active", settings.resolution.quality === q);
  });
}
function openSettings() {
  sfx("click_sound");
  syncSettingsUI();
  showOverlay("settingsLayer");
}
function wireSettingsEvents() {
  $("btnSettings").addEventListener("click", openSettings);
  $("btnSettingsGame").addEventListener("click", openSettings);
  function closeSettings() {
    sfx("click_sound");
    hideOverlay("settingsLayer");
  }
  $("closeSettings").addEventListener("click", closeSettings);
  $("settingsLayer").addEventListener("click", function (event) {
    if (event.target === this || event.target.classList.contains("dim")) closeSettings();
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && $("settingsLayer").classList.contains("active")) closeSettings();
  });
  function readVolume(input) {
    var value = parseInt(input.value, 10);
    return clamp(Number.isFinite(value) ? value / 100 : 0, 0, 1);
  }
  function bindVolume(inputId, settingKey, onApply) {
    var input = $(inputId);
    var apply = function () {
      settings.audio[settingKey] = readVolume(input);
      if (settings.audio[settingKey] > 0) settings.audio[settingKey.replace("Volume", "Muted")] = false;
      syncSettingsUI();
      persist();
      if (onApply) onApply();
    };
    // `input` updates as the slider moves; `change` also covers keyboard and
    // assistive-technology changes in browsers that dispatch it separately.
    input.addEventListener("input", apply);
    input.addEventListener("change", apply);
  }
  bindVolume("musicVolume", "musicVolume", startMusic);
  bindVolume("soundVolume", "soundVolume", applySoundVolume);
  $("musicMute").addEventListener("click", function () {
    settings.audio.musicMuted = !settings.audio.musicMuted;
    syncSettingsUI();
    persist();
    startMusic();
    sfx("click_sound");
  });
  $("soundMute").addEventListener("click", function () {
    settings.audio.soundMuted = !settings.audio.soundMuted;
    applySoundVolume();
    syncSettingsUI();
    persist();
    sfx("click_sound");
  });
  $("particleToggle").addEventListener("click", function () {
    settings.graphics.particlesEnabled = !settings.graphics.particlesEnabled;
    syncSettingsUI();
    persist();
    sfx("click_sound");
  });
  $("shakeToggle").addEventListener("click", function () {
    settings.graphics.screenShakeEnabled = !settings.graphics.screenShakeEnabled;
    syncSettingsUI();
    persist();
    sfx("click_sound");
  });
  ["low", "medium", "high"].forEach(function (q) {
    $("res_" + q).addEventListener("click", function () {
      settings.resolution.quality = q;
      syncSettingsUI();
      persist();
      if ($("gameScreen").classList.contains("active")) resizeCanvas();
      showToast(q === "low" ? "Performance mode: fewer effects, full pixel resolution." : q === "medium" ? "Balanced performance enabled." : "High performance enabled.");
      sfx("click_sound");
    });
  });
}

function boardSizeForLevel(level) {
  // Reveal more rows and columns every ten levels, up to the fixed 9x9 cap.
  return Math.min(9, CFG.board.gridSize, 5 + Math.floor(Math.max(0, level - 1) / 10));
}
function getLevelDesign(level) {
  var designs = CFG.levelDesign || {};
  return designs.overrides && designs.overrides[String(level)] || {};
}
function getMechanicBlueprint(level) {
  var design = getLevelDesign(level);
  var blueprints = CFG.levelDesign && CFG.levelDesign.mechanicBlueprints || [];
  if (design.blueprint) {
    return blueprints.find(function (blueprint) { return blueprint.id === design.blueprint; }) || null;
  }
  var campaignLevel = campaignLevelForStage(level);
  var rules = CFG.levelDesign || {};
  var start = rules.blueprintStart || 120;
  var interval = Math.max(1, rules.blueprintInterval || 12);
  if (campaignLevel < start || (campaignLevel - start) % interval !== 0 ||
      isRemixEventLevel(level) || isBossStage(level) || !blueprints.length) return null;
  var index = Math.floor((campaignLevel - start) / interval) % blueprints.length;
  return blueprints[index];
}
function isBlueprintPocketCell(row, col) {
  var blueprint = levelConfig && levelConfig.blueprint;
  return Boolean(blueprint && blueprint.kind === "key-lock" && blueprint.pocketCells &&
    blueprint.pocketCells.some(function (cell) { return cell[0] === row && cell[1] === col; }));
}
function getBoardTemplate(level, size) {
  if (level < 16 || size < 6) return null;
  var design = getLevelDesign(level);
  var levelDesign = CFG.levelDesign || {};
  var campaignLevel = campaignLevelForStage(level);
  var endless = campaignLevel >= (levelDesign.endlessStartCampaignLevel || 10001);
  var templates = (levelDesign.templates || []).slice();
  if (endless) templates = templates.concat(levelDesign.extendedTemplates || []);
  else templates = templates.slice();
  if (design.template) {
    var requested = templates.find(function (candidate) { return candidate.id === design.template; });
    if (!requested) requested = (levelDesign.extendedTemplates || []).find(function (candidate) {
      return candidate.id === design.template;
    });
    if (requested) return requested;
  }
  var blueprint = getMechanicBlueprint(level);
  if (blueprint && blueprint.template) {
    var blueprintTemplate = templates.concat(levelDesign.extendedTemplates || []).find(function (candidate) {
      return candidate.id === blueprint.template;
    });
    if (blueprintTemplate) return blueprintTemplate;
  }
  var range = level < 30 ? "starter" : level < 41 ? "islands" : level < 81 ? "split" : "mechanical";
  var patterned = templates.filter(function (candidate) {
    if (endless) return candidate.id !== "open" &&
      ((candidate.holes && candidate.holes.length) || (candidate.rows && candidate.rows.length));
    if (range === "starter") return ["paired-islands", "cross-channel", "bridge-pockets", "twin-gates"].indexOf(candidate.id) >= 0;
    return candidate.id !== "open" && (candidate.range === range || !candidate.range &&
      (range !== "mechanical" || candidate.id === "paired-islands" || candidate.id === "cross-channel" ||
        candidate.id === "bridge-pockets" || candidate.id === "twin-gates"));
  });
  if (!patterned.length) return null;
  var selectionLevel = endless ? campaignLevel : level;
  return patterned[Math.floor(hash01(selectionLevel * 149 + size * 31 + 7) * patterned.length)];
}
function getBoardTemplateId(level, size) {
  var template = getBoardTemplate(level, size);
  return template ? template.id : "open";
}
function buildBoardGeometry(level, size) {
  var geometry = new Uint8Array(BOARD_CELL_COUNT);
  for (var r = 0; r < size; r++) {
    for (var c = 0; c < size; c++) geometry[boardIndex(r, c)] = 1;
  }
  var template = getBoardTemplate(level, size);
  if (!template) return geometry;
  var blueprint = getMechanicBlueprint(level);
  if (template.rows && template.rows.length) {
    // Resample authored 9x9 masks to the active board size while retaining the
    // silhouettes and islands at the early 6x6/7x7 campaign sizes.
    for (var maskRow = 0; maskRow < size; maskRow++) {
      var sourceRow = Math.round(maskRow * (template.rows.length - 1) / Math.max(1, size - 1));
      for (var maskCol = 0; maskCol < size; maskCol++) {
        var sourceCol = Math.round(maskCol * (template.rows[sourceRow].length - 1) / Math.max(1, size - 1));
        if (blueprint && blueprint.mirror) sourceCol = template.rows[sourceRow].length - 1 - sourceCol;
        if (template.rows[sourceRow].charAt(sourceCol) === ".") geometry[boardIndex(maskRow, maskCol)] = 0;
      }
    }
    return geometry;
  }
  if (!template.holes) return geometry;
  template.holes.forEach(function (hole) {
    // Author holes on a 9x9 reference grid; project them into smaller boards so
    // mirrored cutouts remain balanced instead of clipping off-board points.
    var row = Math.round(hole[0] * (size - 1) / 8);
    var col = Math.round((blueprint && blueprint.mirror ? 8 - hole[1] : hole[1]) * (size - 1) / 8);
    geometry[boardIndex(row, col)] = 0;
  });
  return geometry;
}
function getEndlessArcData(campaignLevel) {
  var design = CFG.levelDesign || {};
  var start = design.endlessStartCampaignLevel || 10001;
  var biomes = design.endlessBiomes || [];
  if (campaignLevel < start || !biomes.length) return null;
  var chapterLength = Math.max(1, design.chapterLength || 50);
  var offset = campaignLevel - start;
  var arcIndex = Math.floor(offset / chapterLength);
  var chapterLevel = offset % chapterLength + 1;
  var biome = biomes[arcIndex % biomes.length];
  return {
    number: Math.floor((start - 1) / chapterLength) + arcIndex + 1,
    chapterLevel: chapterLevel,
    chapterLength: chapterLength,
    name: biome.name,
    theme: biome.theme,
    mechanic: biome.mechanic || "mixed",
    arcIndex: arcIndex
  };
}
function getCampaignWorldTheme(campaignLevel) {
  var endlessArc = getEndlessArcData(campaignLevel);
  if (endlessArc && endlessArc.theme) return endlessArc.theme;
  if (campaignLevel >= CFG.themeUnlock.gem) return "gem";
  if (campaignLevel >= 901) {
    var returnJourney = ["flower", "relic", "cafe", "wildlife", "bubble", "arcane", "alphabet", "sports", "numbers"];
    return returnJourney[Math.floor((campaignLevel - 901) / 100) % returnJourney.length];
  }
  var theme = "candy";
  WORLD_THEME_ORDER.forEach(function (world) {
    if (world !== "gem" && campaignLevel >= CFG.themeUnlock[world]) theme = world;
  });
  return theme;
}
function getLevelTheme(level) {
  return getCampaignWorldTheme(campaignLevelForStage(level));
}
function getMapWorldTheme(level) {
  return isRemixEventLevel(level) ? "remix" : getLevelTheme(level);
}
function getLevelDifficulty(level) {
  if (level <= 20) return "BEGINNER";
  if (level <= 30) return "VERY EASY";
  if (level <= 50) return "EASY";
  return "ADVENTURE";
}
function getLevelPacing(level) {
  var rules = CFG.levelDesign && CFG.levelDesign.pacing || {};
  var waveLength = Math.max(1, rules.waveLength || 15);
  var phase = ((level - 1) % waveLength) + 1;
  var kind = (rules.spikePhases || [5, 10, 15]).indexOf(phase) >= 0 ? "spike" :
    (rules.reliefPhases || [1, 6, 11]).indexOf(phase) >= 0 ? "relief" : "build";
  return { phase: phase, waveLength: waveLength, kind: kind };
}
function isTimedEventLevel(level) {
  return level >= CFG.timerLevels.startLevel && level % 2 === 1 &&
    hash01(level * 17 + 5) < CFG.timerLevels.chance;
}
function fenceKey(a, b) {
  var ka = keyOf(a.row, a.col), kb = keyOf(b.row, b.col);
  return ka < kb ? ka + "|" + kb : kb + "|" + ka;
}
function hasFenceBetween(a, b) {
  return Boolean(boardFences[fenceKey(a, b)]);
}
function blocksSpecialBeamAt(row, col) {
  var tile = tileAt(row, col);
  return Boolean(tile && tile.blocker &&
    (tile.blocker.kind === "licorice" || tile.blocker.kind === "licoriceShell" ||
      tile.blocker.kind === "crystalCandy"));
}
function getSpecialLineCells(row, col, horizontal) {
  var cells = [{ row: row, col: col }];
  var directions = horizontal ? [-1, 1] : [-1, 1];
  directions.forEach(function (direction) {
    var position = horizontal ? col : row;
    while (true) {
      var next = position + direction;
      var nextRow = horizontal ? row : next;
      var nextCol = horizontal ? next : col;
      if (nextRow < 0 || nextRow >= boardSize || nextCol < 0 || nextCol >= boardSize) break;
      var current = horizontal ? { row: row, col: position } : { row: position, col: col };
      var nextCell = { row: nextRow, col: nextCol };
      if (hasFenceBetween(current, nextCell)) break;
      cells.push(nextCell);
      position = next;
      if (blocksSpecialBeamAt(nextRow, nextCol)) break;
    }
  });
  return cells;
}
function addSpecialLineBeam(row, col, horizontal, color) {
  var cells = getSpecialLineCells(row, col, horizontal);
  var low = horizontal ? cells[0].col : cells[0].row;
  var high = low;
  cells.forEach(function (cell) {
    var position = horizontal ? cell.col : cell.row;
    low = Math.min(low, position);
    high = Math.max(high, position);
  });
  var centerX = col * tileSize + tileSize / 2;
  var centerY = row * tileSize + tileSize / 2;
  if (horizontal) {
    addBlastBeam(low * tileSize + tileSize / 2, centerY, high * tileSize + tileSize / 2, centerY, color, "laser");
  } else {
    addBlastBeam(centerX, low * tileSize + tileSize / 2, centerX, high * tileSize + tileSize / 2, color, "laser");
  }
}
function setupBoardFences() {
  boardFences = {};
  if (activeLevel < CFG.blockers.fenceUnlock || boardSize < 4) return;
  var count = Math.min(4, 1 + Math.floor((activeLevel - CFG.blockers.fenceUnlock) / 1500));
  var guard = 0;
  while (Object.keys(boardFences).length < count && guard < count * 10) {
    guard++;
    var row = 1 + Math.floor(hash01(activeLevel * 31 + guard * 7) * (boardSize - 2));
    var col = Math.floor(hash01(activeLevel * 19 + guard * 13) * (boardSize - 1));
    var verticalEdge = guard % 2 === 0;
    var a = verticalEdge ? { row: row, col: col } : { row: col, col: row };
    var b = verticalEdge ? { row: row, col: col + 1 } : { row: col + 1, col: row };
    boardFences[fenceKey(a, b)] = { kind: guard % 2 ? "candy-cane" : "licorice" };
  }
}
function compileConveyorPath(row, direction) {
  var path = [];
  var step = direction < 0 ? -1 : 1;
  var col = step > 0 ? 0 : boardSize - 1;
  for (; col >= 0 && col < boardSize; col += step) {
    if (!isPlayableCell(row, col)) return [];
    path.push(boardIndex(row, col));
  }
  return path;
}
function compileConveyorLoop(blueprint) {
  if (blueprint && blueprint.kind === "conveyor-zone") {
    var zoneLeft = blueprint.zone === "right" ? boardSize - 3 : 0;
    if (blueprint.mirror) zoneLeft = boardSize - 3 - zoneLeft;
    if (boardSize < 4 || zoneLeft < 0) return [];
    var zoneTop = 0, zoneBottom = boardSize - 1, zoneRight = zoneLeft + 2;
    var zonePath = [];
    for (var zoneCol = zoneLeft; zoneCol <= zoneRight; zoneCol++) zonePath.push(boardIndex(zoneTop, zoneCol));
    for (var zoneRow = zoneTop + 1; zoneRow <= zoneBottom; zoneRow++) zonePath.push(boardIndex(zoneRow, zoneRight));
    for (var zoneReverseCol = zoneRight - 1; zoneReverseCol >= zoneLeft; zoneReverseCol--) {
      zonePath.push(boardIndex(zoneBottom, zoneReverseCol));
    }
    for (var zoneReverseRow = zoneBottom - 1; zoneReverseRow > zoneTop; zoneReverseRow--) {
      zonePath.push(boardIndex(zoneReverseRow, zoneLeft));
    }
    return zonePath.every(function (index) {
      return isPlayableCell(Math.floor(index / BOARD_WIDTH), index % BOARD_WIDTH);
    }) ? zonePath : [];
  }
  for (var margin = 0; margin <= Math.floor((boardSize - 2) / 2); margin++) {
    var top = margin, left = margin, bottom = boardSize - 1 - margin, right = boardSize - 1 - margin;
    if (bottom <= top || right <= left) continue;
    var path = [];
    for (var col = left; col <= right; col++) path.push(boardIndex(top, col));
    for (var row = top + 1; row <= bottom; row++) path.push(boardIndex(row, right));
    for (var reverseCol = right - 1; reverseCol >= left; reverseCol--) path.push(boardIndex(bottom, reverseCol));
    for (var reverseRow = bottom - 1; reverseRow > top; reverseRow--) path.push(boardIndex(reverseRow, left));
    if (path.length < 8) continue;
    var fullyPlayable = path.every(function (index) {
      return isPlayableCell(Math.floor(index / BOARD_WIDTH), index % BOARD_WIDTH);
    });
    if (fullyPlayable) return path;
  }
  return [];
}
function installPortalChain(blueprint) {
  var requested = blueprint && blueprint.columns || [0, 4, boardSize - 1];
  var candidates = [];
  requested.forEach(function (col) {
    if (col >= 0 && col < boardSize && candidates.indexOf(col) < 0 &&
        isPlayableCell(0, col) && isPlayableCell(boardSize - 1, col)) candidates.push(col);
  });
  if (candidates.length < 3) {
    for (var col = 0; col < boardSize; col++) {
      if (isPlayableCell(0, col) && isPlayableCell(boardSize - 1, col) &&
          candidates.indexOf(col) < 0) candidates.push(col);
    }
  }
  if (candidates.length < 3) return false;
  var columns = candidates.slice(0, 3);
  for (var link = 0; link < 2; link++) {
    var from = columns[link], to = columns[link + 1];
    if (!setPortalRoute(boardSize - 1, from, 0, to, false)) return false;
    boardMechanics.teleporters.push({
      a: { row: boardSize - 1, col: from },
      b: { row: 0, col: to },
      color: ["#5ef6ff", "#f381ff"][link],
      chainIndex: link,
      gravityRoute: true
    });
  }
  return true;
}
function installSplitRowPortals(blueprint) {
  var exitRow = blueprint && blueprint.exitRow;
  var entryRow = blueprint && blueprint.entryRow;
  if (!Number.isInteger(exitRow) || !Number.isInteger(entryRow) || exitRow < 0 || entryRow < 0 ||
      exitRow >= boardSize || entryRow >= boardSize || exitRow === entryRow) return false;
  var installed = 0;
  for (var col = 0; col < boardSize; col++) {
    if (!isPlayableCell(exitRow, col) || !isPlayableCell(entryRow, col)) continue;
    if (!setPortalRoute(exitRow, col, entryRow, col, false)) continue;
    boardMechanics.teleporters.push({
      a: { row: exitRow, col: col }, b: { row: entryRow, col: col },
      color: col % 2 ? "#f381ff" : "#5ef6ff", gravityRoute: true, rowSplit: true
    });
    installed++;
  }
  return installed > 0;
}
function setupBoardMechanics() {
  boardMechanics = {
    conveyors: [],
    teleporters: [],
    gravityArrows: [],
    diagonalGravity: Boolean(levelConfig && levelConfig.diagonalGravity),
    conveyorTurns: 0,
    cannons: levelConfig && levelConfig.cannons ? levelConfig.cannons.slice() : [],
    pendingTurn: false,
    beltMovedThisTurn: false,
    postBeltResolutionPending: false,
    endTurnGrowthPending: false,
    bombCheckPending: false,
    skipConveyorThisTurn: false
  };
  cannonSpawnCounts = {};
  var blueprint = levelConfig && levelConfig.blueprint;
  var authoredLoop = Boolean(blueprint &&
    (blueprint.kind === "conveyor-loop" || blueprint.kind === "conveyor-portal" ||
      blueprint.kind === "conveyor-zone"));
  var authoredChain = Boolean(blueprint &&
    (blueprint.kind === "portal-chain" || blueprint.kind === "conveyor-portal"));
  if (authoredLoop) {
    var loopPath = compileConveyorLoop(blueprint);
    if (blueprint.direction < 0) loopPath.reverse();
    if (loopPath.length >= 8) boardMechanics.conveyors.push({
      row: -1, direction: blueprint.direction || 1, path: loopPath, closed: true, loop: true,
      zone: blueprint.kind === "conveyor-zone" ? (blueprint.mirror ? "right" : blueprint.zone) : undefined
    });
    if (loopPath.length >= 8 && blueprint.kind === "conveyor-zone" && blueprint.wall) {
      var zoneStart = blueprint.zone === "right" ? boardSize - 3 : 0;
      if (blueprint.mirror) zoneStart = boardSize - 3 - zoneStart;
      var fenceCol = zoneStart === 0 ? 3 : zoneStart;
      for (var wallRow = 0; wallRow < boardSize; wallRow++) {
        boardFences[fenceKey({ row: wallRow, col: fenceCol - 1 }, { row: wallRow, col: fenceCol })] =
          { kind: "licorice" };
      }
    }
  }
  if (authoredChain) installPortalChain(blueprint);
  if (blueprint && blueprint.kind === "portal-row-split") installSplitRowPortals(blueprint);
  if (blueprint && blueprint.kind === "conveyor-portal" && boardMechanics.conveyors.length) {
    var bridgeBelt = boardMechanics.conveyors[0];
    var bridgeEntry = bridgeBelt.path[bridgeBelt.path.length - 1];
    var bridgeExit = boardIndex(Math.floor(boardSize / 2), Math.floor(boardSize / 2));
    var bridgePair = {
      a: { row: Math.floor(bridgeEntry / BOARD_WIDTH), col: bridgeEntry % BOARD_WIDTH },
      b: { row: Math.floor(bridgeExit / BOARD_WIDTH), col: bridgeExit % BOARD_WIDTH },
      color: "#5ef6ff", beltPortal: true
    };
    bridgeBelt.portalEntry = bridgeEntry;
    bridgeBelt.portalExit = bridgeExit;
    bridgeBelt.portalTransfer = true;
    setPortalRoute(bridgePair.a.row, bridgePair.a.col, bridgePair.b.row, bridgePair.b.col, false);
    boardMechanics.teleporters.push(bridgePair);
  }
  var arcInfo = levelConfig && levelConfig.endlessArc;
  var focus = levelConfig && levelConfig.mechanicFocus;
  var chapterLevel = arcInfo && arcInfo.chapterLevel || 0;
  var focusedConveyor = arcInfo && (focus === "conveyors" && chapterLevel % 10 === 5 ||
    focus === "mixed" && chapterLevel % 10 === 0);
  var focusedPortal = arcInfo && (focus === "portals" && chapterLevel % 10 === 0 ||
    focus === "mixed" && chapterLevel % 10 === 0);
  if (!authoredLoop && activeLevel >= CFG.mechanics.conveyorUnlock &&
      (activeLevel % 5 === 0 || focusedConveyor) && boardSize >= 6) {
    var preferredRow = 1 + Math.floor(hash01(activeLevel * 41 + 9) * (boardSize - 2));
    var direction = activeLevel % 2 ? -1 : 1;
    var row = -1, path = [];
    // Compile a stable, closed row path at load time. If a seeded structural gap
    // interrupts the preferred row, choose the nearest fully playable row instead.
    for (var offset = 0; offset < boardSize && row < 0; offset++) {
      var candidate = (preferredRow + offset) % boardSize;
      var candidatePath = compileConveyorPath(candidate, direction);
      if (candidatePath.length >= 2) { row = candidate; path = candidatePath; }
    }
    if (row >= 0) boardMechanics.conveyors.push({ row: row, direction: direction, path: path, closed: true });
  }
  if (!authoredChain && activeLevel >= CFG.mechanics.teleporterUnlock &&
      (activeLevel % 7 === 0 || focusedPortal) && boardSize >= 6) {
    var a = {
      row: 1 + Math.floor(hash01(activeLevel * 23 + 11) * (boardSize - 2)),
      col: 1 + Math.floor(hash01(activeLevel * 29 + 5) * (boardSize - 2))
    };
    var b = { row: boardSize - 1 - a.row, col: boardSize - 1 - a.col };
    if (!isPlayableCell(a.row, a.col) || !isPlayableCell(b.row, b.col) || (a.row === b.row && a.col === b.col)) {
      var playable = [];
      for (var tr = 0; tr < boardSize; tr++) for (var tc = 0; tc < boardSize; tc++) {
        if (isPlayableCell(tr, tc)) playable.push({ row: tr, col: tc });
      }
      if (playable.length >= 2) { a = playable[0]; b = playable[playable.length - 1]; }
    }
    if (a.row !== b.row || a.col !== b.col) {
      var portalColors = ["#5ef6ff", "#f381ff", "#ffd764", "#71f0aa"];
      var teleporter = { a: a, b: b, color: portalColors[activeLevel % portalColors.length] };
      var belt = boardMechanics.conveyors[0];
      if (belt && belt.path && belt.path.length >= 2) {
        var entryIndex = belt.path[belt.path.length - 1];
        var exitIndex = belt.path[0];
        teleporter.a = { row: Math.floor(entryIndex / BOARD_WIDTH), col: entryIndex % BOARD_WIDTH };
        teleporter.b = { row: Math.floor(exitIndex / BOARD_WIDTH), col: exitIndex % BOARD_WIDTH };
        teleporter.beltPortal = true;
        belt.portalEntry = entryIndex;
        belt.portalExit = exitIndex;
        setPortalRoute(teleporter.a.row, teleporter.a.col, teleporter.b.row, teleporter.b.col, false);
      }
      boardMechanics.teleporters.push(teleporter);
    }
  }
  refreshGravityArrowMarkers();
  syncBoardLayers();
}
function cloneStageObjectives(objectives) {
  return objectives.map(function (objective) {
    return Object.assign({}, objective);
  });
}
function sliceStageObjectives(objectives, share) {
  return objectives.map(function (objective) {
    var segment = Object.assign({}, objective);
    var base = objective.type === "score" ? objective.amount : objective.remaining;
    var amount = Math.max(1, Math.ceil((base || 0) * share));
    if (objective.type === "score") {
      segment.amount = amount;
      segment.remaining = amount;
    } else {
      segment.remaining = amount;
    }
    return segment;
  });
}
function buildBoardStages(level, size, objectives, target, moves) {
  var firstTopology = buildBoardGeometry(level, size);
  var secondTopology = buildBoardGeometry(level + 1, size);
  var secondGravity = new Uint8Array(BOARD_CELL_COUNT);
  for (var r = 0; r < size; r++) {
    for (var c = Math.floor(size / 2) + 1; c < size; c++) secondGravity[boardIndex(r, c)] = GRAVITY_UP;
  }
  var secondRoutes = new Int16Array(BOARD_CELL_COUNT);
  secondRoutes.fill(-1);
  var portalColumn = Math.min(4, size - 1);
  secondRoutes[boardIndex(size - 1, 0)] = boardIndex(0, portalColumn);
  secondRoutes[boardIndex(size - 1, portalColumn)] = boardIndex(0, 0);
  var stages = [
    { name: "Guardian's Gate", topology: firstTopology, objectives: cloneStageObjectives(objectives) },
    { name: "Gravity Rift", topology: secondTopology, gravity: secondGravity,
      portalRoutes: secondRoutes, moves: Math.max(10, Math.round(moves * 0.55)),
      objectives: [{ type: "score", amount: Math.max(100, Math.round(target * 0.35)) }] }
  ];
  if (campaignLevelForStage(level) >= 1000) {
    var thirdTopology = buildBoardGeometry(level + 2, size);
    var thirdGravity = new Uint8Array(BOARD_CELL_COUNT);
    for (var gr = 0; gr < size; gr++) {
      for (var gc = 0; gc < Math.floor(size / 2); gc++) thirdGravity[boardIndex(gr, gc)] = GRAVITY_RIGHT;
    }
    stages[0].objectives = sliceStageObjectives(objectives, 0.35);
    stages[1].objectives = sliceStageObjectives(objectives, 0.3);
    stages.push({ name: "Clockwork Crown", topology: thirdTopology, gravity: thirdGravity,
      moves: Math.max(10, Math.round(moves * 0.4)),
      objectives: sliceStageObjectives(objectives, 0.35) });
  }
  return stages;
}
function blockerUnlockLevel(kind) {
  var unlockKeys = {
    jelly: "jellyUnlock", ice: "iceUnlock", chain: "chainUnlock", chocolate: "chocolateUnlock",
    licorice: "licoriceUnlock", bubblegum: "bubblegumUnlock", darkChocolate: "darkChocolateUnlock",
    icing: "icingUnlock", miniIcing: "miniIcingUnlock", fondant: "fondantUnlock", waffle: "waffleUnlock",
    toffee: "toffeeUnlock", marmalade: "marmaladeUnlock", sugarCoat: "sugarCoatUnlock",
    crystalCandy: "crystalCandyUnlock", rainbowChain: "rainbowChainUnlock", cakeBomb: "cakeBombUnlock",
    magicMixer: "magicMixerUnlock", candyBomb: "candyBombUnlock",
    licoriceShell: "liquoriceShellUnlock", bobber: "bobberUnlock",
    bonbonBlitz: "bonbonBlitzUnlock", candyCobra: "candyCobraUnlock",
    jellyJar: "jellyJarUnlock", chocolateFountain: "chocolateFountainUnlock"
  };
  return CFG.blockers[unlockKeys[kind]] || 1;
}
function buildLevelCannons(level, gridSize, typeCount) {
  if (level < CFG.mechanics.cannonUnlock || level % 9 !== 0 || gridSize < 6) return [];
  var random = createSeededRandom(level * 7919 + gridSize * 101 + typeCount * 37);
  var count = level % 27 === 0 ? 2 : 1;
  var usedColumns = {};
  var cannons = [];
  for (var i = 0; i < count; i++) {
    var column = Math.floor(random() * gridSize);
    var attempts = 0;
    while (usedColumns[column] && attempts < gridSize) {
      column = (column + 1) % gridSize;
      attempts++;
    }
    usedColumns[column] = true;
    var typeSequence = [];
    for (var s = 0; s < 6; s++) typeSequence.push(Math.floor(random() * typeCount));
    var cannon = { id: "cannon-" + i, column: column, typeSequence: typeSequence };
    if (level >= 700) {
      cannon.specialEvery = 6;
      cannon.specialKind = level % 2 ? "rocket-v" : "wrapped";
    }
    if (level >= 1500 && level % 45 === 0 && i === 0) {
      cannon.blockerEvery = 8;
      cannon.blockerKind = level % 2 ? "chain" : "icing";
    }
    cannons.push(cannon);
  }
  return cannons;
}
function minimumPlayableCells(size) {
  return Math.min(size * size, Math.max(9, Math.ceil(size * size * 0.22)));
}
function countPlayableStats(topology, size) {
  var cells = 0, columns = 0;
  for (var col = 0; col < size; col++) {
    var columnHasCell = false;
    for (var row = 0; row < size; row++) {
      var playable = topology ? topology[boardIndex(row, col)] !== 0 : true;
      if (playable) { cells++; columnHasCell = true; }
    }
    if (columnHasCell) columns++;
  }
  return { cells: cells, columns: columns };
}
function ensurePlayableMatchWindow(topology, size) {
  var repaired = new Uint8Array(BOARD_CELL_COUNT);
  if (topology) repaired.set(topology);
  function hasTriple() {
    for (var row = 0; row < size; row++) for (var col = 0; col < size; col++) {
      if (col + 2 < size && repaired[boardIndex(row, col)] && repaired[boardIndex(row, col + 1)] &&
          repaired[boardIndex(row, col + 2)]) return true;
      if (row + 2 < size && repaired[boardIndex(row, col)] && repaired[boardIndex(row + 1, col)] &&
          repaired[boardIndex(row + 2, col)]) return true;
    }
    return false;
  }
  if (!hasTriple()) {
    var center = Math.floor((size - 1) / 2);
    for (var offset = 0; offset < size - 2; offset++) {
      var row = Math.min(size - 1, center + Math.floor(offset / 2));
      if (row + 2 >= size) row = size - 3;
      var col = Math.min(size - 3, Math.max(0, center - 1));
      repaired[boardIndex(row, col)] = 1;
      repaired[boardIndex(row, col + 1)] = 1;
      repaired[boardIndex(row, col + 2)] = 1;
      if (hasTriple()) break;
    }
  }
  return repaired;
}
function repairPlayableTopology(topology, size) {
  var repaired = new Uint8Array(BOARD_CELL_COUNT);
  if (topology) repaired.set(topology);
  var stats = countPlayableStats(repaired, size);
  var needed = minimumPlayableCells(size) - stats.cells;
  if (needed > 0) {
    var candidates = [];
    for (var row = 0; row < size; row++) for (var col = 0; col < size; col++) {
      var index = boardIndex(row, col);
      if (repaired[index]) continue;
      var centerRow = (size - 1) / 2, centerCol = (size - 1) / 2;
      candidates.push({ index: index, distance: Math.abs(row - centerRow) + Math.abs(col - centerCol) });
    }
    candidates.sort(function (a, b) { return a.distance - b.distance || a.index - b.index; });
    for (var add = 0; add < needed && add < candidates.length; add++) repaired[candidates[add].index] = 1;
  }
  return repaired;
}
function normalizeObjectiveList(objectives, playableColumns) {
  (objectives || []).forEach(function (objective) {
    if (!objective || typeof objective !== "object") return;
    if (objective.type === "score") {
      objective.amount = Math.max(1, Math.floor(Number(objective.amount) || 1));
      objective.remaining = Math.max(0, Math.floor(Number(objective.remaining == null ? objective.amount : objective.remaining) || 0));
    } else {
      objective.remaining = Math.max(0, Math.floor(Number(objective.remaining) || 0));
      if (objective.type === "collect" || objective.type === "rainbow") {
        objective.remaining = Math.min(objective.remaining, Math.max(1, playableColumns));
      }
    }
  });
  return objectives;
}
function estimateRequiredMoves(objectives, playableCells, playableColumns, seedSpecials, boardCells, campaignLevel) {
  var crush = 0, blockerHits = 0, baskets = 0, score = 0;
  (objectives || []).forEach(function (objective) {
    var remaining = Math.max(0, Number(objective.remaining) || 0);
    if (objective.type === "crush") crush += remaining;
    else if (objective.type === "blocker") blockerHits += remaining;
    else if (objective.type === "collect" || objective.type === "rainbow") baskets += remaining;
    else if (objective.type === "score") score += Math.max(0, Number(objective.amount) || 0);
  });
  // A match rarely clears five objective candies once shaped lanes and blockers
  // constrain the board; budget three per turn, one blocker hit per turn, and
  // one delivery move per basket to avoid optimistic soft-lock configurations.
  var crushMoves = Math.ceil(crush / 3);
  var blockerMoves = blockerHits;
  // Each collectible needs repeated board interactions before its lane reaches an
  // exit; budgeting one move per item is especially optimistic on shaped grids.
  var basketMoves = baskets * Math.max(1, Math.ceil(Math.sqrt(boardCells || 81) / 3));
  var scorePerMove = Math.max(70, playableCells * 3.2);
  var scoreMoves = Math.ceil(score / scorePerMove);
  var estimate = crushMoves + blockerMoves + basketMoves + scoreMoves + 1 - (seedSpecials ? 1 : 0);
  var shapeRatio = boardCells ? playableCells / boardCells : 1;
  if (shapeRatio >= 0.7 && crushMoves && blockerMoves) {
    estimate -= Math.floor(Math.min(crushMoves, blockerMoves) * 0.15);
  }
  if (shapeRatio < 0.7) {
    // Older campaign tuning used a generous topology multiplier. After level
    // 100, let the actual blocker/basket workload drive the budget rather than
    // layering a broad shape buffer on top of it.
    var matureCampaign = Number(campaignLevel) >= 100;
    var shapePenalty = matureCampaign ? 0 :
      Math.min(0.6, ((0.7 - shapeRatio) / 0.28) * 0.6);
    estimate = Math.ceil(estimate * (1 + shapePenalty));
  }
  return Math.max(7, estimate);
}
function classifyLevelTier(levelConfig, complexity, seed) {
  var campaign = levelConfig.campaignLevel || levelConfig.level || 1;
  var roll = hash01(campaign * 9973 + (levelConfig.level || campaign) * 433 + seed * 17 + 1907);
  if (levelConfig.pacing && levelConfig.pacing.kind === "spike") return complexity >= 10 ? "super_hard" : "hard";
  if (campaign <= 10) return "beginner";
  if (campaign <= 30 && roll < 0.7) return "easy";
  if (complexity >= 16 || levelConfig.pacing && levelConfig.pacing.kind === "spike") {
    return roll < 0.55 ? "hard" : "super_hard";
  }
  if (levelConfig.pacing && levelConfig.pacing.kind === "relief" && roll < 0.28) return "easy";
  if (roll < 0.12) return "easy";
  if (roll < 0.68) return "medium";
  if (roll < 0.94) return "hard";
  return "super_hard";
}
function tuneLevelMoveBudget(currentMoves, minimumMoves, tier, authored, pacingKind, campaignLevel) {
  var validatedBudgets = CFG.levelDesign.validatedMoveBudgets || {};
  var validatedBudget = Math.floor(Number(validatedBudgets[String(campaignLevel)]) || 0);
  if (validatedBudget > 0) return validatedBudget;
  var matureCampaign = campaignLevel >= 100;
  var buffers = matureCampaign
    ? { beginner: 5, easy: 5, medium: 1, hard: 0, super_hard: 0 }
    : { beginner: 5, easy: 5, medium: 2, hard: 1, super_hard: 0 };
  var slack = matureCampaign
    ? { beginner: 4, easy: 4, medium: 1, hard: 0, super_hard: 0 }
    : { beginner: 4, easy: 4, medium: 3, hard: 2, super_hard: 0 };
  if (authored) {
    var authoredBuffer = matureCampaign
      ? { beginner: 6, easy: 5, medium: 1, hard: 0, super_hard: 0 }
      : { beginner: 6, easy: 5, medium: 2, hard: 1, super_hard: 0 };
    var authoredCap = minimumMoves + (authoredBuffer[tier] == null ? 2 : authoredBuffer[tier]);
    return Math.max(minimumMoves, Math.min(Math.floor(Number(currentMoves) || 0), authoredCap));
  }
  var pacingAdjustment = pacingKind === "relief" ? (matureCampaign ? 0 : 2) :
    pacingKind === "spike" ? -2 : 0;
  var target = Math.max(minimumMoves, CFG.levels.minMoves || 8,
    minimumMoves + (buffers[tier] == null ? 2 : buffers[tier]) + pacingAdjustment);
  var configuredFloor = campaignLevel >= (CFG.levelDesign.endlessStartCampaignLevel || 10001) ? 20 : 0;
  target = Math.max(target, configuredFloor);
  var moves = Math.max(Math.floor(Number(currentMoves) || 0), target);
  return Math.min(moves, target + (slack[tier] == null ? 3 : slack[tier]));
}
function validateLevel(lvl) {
  if (!lvl || typeof lvl !== "object") return lvl;
  var levelNumber = Math.max(1, Math.floor(Number(lvl.level) || 1));
  var size = boardSizeForLevel(levelNumber);
  var authoredMoves = Boolean(getLevelDesign(levelNumber).moves);
  var baseTopology = lvl.boardStages && lvl.boardStages[0] && lvl.boardStages[0].topology
    ? lvl.boardStages[0].topology : lvl.topology || buildBoardGeometry(levelNumber, size);
  baseTopology = ensurePlayableMatchWindow(repairPlayableTopology(baseTopology, size), size);
  var stats = countPlayableStats(baseTopology, size);
  if (lvl.boardStages && lvl.boardStages.length) lvl.boardStages[0].topology = baseTopology;
  else lvl.topology = baseTopology;
  normalizeObjectiveList(lvl.objectives, stats.columns);
  if (Array.isArray(lvl.collectibleColumns)) {
    lvl.collectibleColumns = lvl.collectibleColumns.filter(function (col, index, list) {
      return Number.isInteger(col) && col >= 0 && col < size && isPlayableTopologyCell(baseTopology, size, lvl.collectibleStartRow || 0, col) && list.indexOf(col) === index;
    });
    if (!lvl.collectibleColumns.length) lvl.collectibleColumns = null;
  }
  var provisionalMin = estimateRequiredMoves(lvl.objectives, stats.cells, stats.columns,
    lvl.seedSpecials, size * size, lvl.campaignLevel || levelNumber);
  var seed = (Math.imul(levelNumber, 2654435761) ^ Math.imul(lvl.campaignLevel || levelNumber, 2246822519) ^ 0x51A7E) >>> 0;
  lvl.solvabilitySeed = seed;
  lvl.difficultyTier = classifyLevelTier(lvl, provisionalMin, seed);
  lvl.playableCellCount = stats.cells;
  lvl.playableColumns = stats.columns;
  lvl.minRequiredMovesEstimate = provisionalMin;
  lvl.moves = tuneLevelMoveBudget(lvl.moves, provisionalMin, lvl.difficultyTier, authoredMoves,
    lvl.pacing && lvl.pacing.kind, lvl.campaignLevel || levelNumber);
  var empiricalBonuses = CFG.levelDesign.empiricalMoveBonuses || {};
  var requestedBonus = Math.max(0, Math.floor(Number(empiricalBonuses[String(levelNumber)]) || 0));
  var bonusCaps = { beginner: 6, easy: 5, medium: 2, hard: 1, super_hard: 0 };
  lvl.validationMoveBonus = (lvl.campaignLevel || levelNumber) >= 100
    ? Math.min(requestedBonus, bonusCaps[lvl.difficultyTier] == null ? 1 : bonusCaps[lvl.difficultyTier])
    : requestedBonus;
  lvl.moves += lvl.validationMoveBonus;

  (lvl.boardStages || []).forEach(function (stage, stageIndex) {
    if (!stage) return;
    var stageTopology = ensurePlayableMatchWindow(repairPlayableTopology(stage.topology || baseTopology, size), size);
    stage.topology = stageTopology;
    var stageStats = countPlayableStats(stageTopology, size);
    normalizeObjectiveList(stage.objectives, stageStats.columns);
    var stageEstimate = estimateRequiredMoves(stage.objectives, stageStats.cells, stageStats.columns,
      lvl.seedSpecials, size * size, lvl.campaignLevel || levelNumber);
    stage.minRequiredMovesEstimate = stageEstimate;
    if (stageIndex > 0 && stage.moves != null) {
      stage.moves = tuneLevelMoveBudget(stage.moves, stageEstimate, lvl.difficultyTier, authoredMoves,
        lvl.pacing && lvl.pacing.kind, lvl.campaignLevel || levelNumber);
    }
  });
  return lvl;
}
function isPlayableTopologyCell(topology, size, row, col) {
  return row >= 0 && row < size && col >= 0 && col < size && topology[boardIndex(row, col)] !== 0;
}
function applyLevelQaOverrides(levelConfigToPatch) {
  var patches = typeof SAGA_LEVEL_QA_OVERRIDES !== "undefined" && SAGA_LEVEL_QA_OVERRIDES
    ? SAGA_LEVEL_QA_OVERRIDES : {};
  var patch = patches[String(levelConfigToPatch && levelConfigToPatch.level)];
  if (!patch) return levelConfigToPatch;
  var requestedMoveBudget = Number.isFinite(Number(patch.moves))
    ? Math.max(levelConfigToPatch.minRequiredMovesEstimate || 0, Math.floor(Number(patch.moves))) : null;
  if (Array.isArray(patch.objectives)) {
    levelConfigToPatch.objectives = patch.objectives.map(function (objective) { return Object.assign({}, objective); });
    if (levelConfigToPatch.boardStages && levelConfigToPatch.boardStages.length) {
      levelConfigToPatch.boardStages[0].objectives = cloneStageObjectives(levelConfigToPatch.objectives);
    }
  }
  if (requestedMoveBudget != null) levelConfigToPatch.moves = requestedMoveBudget;
  levelConfigToPatch.qaOverrideApplied = true;
  levelConfigToPatch = validateLevel(levelConfigToPatch);
  if (requestedMoveBudget != null) {
    levelConfigToPatch.moves = Math.max(levelConfigToPatch.minRequiredMovesEstimate || 0, requestedMoveBudget);
  }
  return levelConfigToPatch;
}
function getLevelConfig(level) {
  var L = CFG.levels;
  var O = CFG.objectives;
  var B = CFG.blockers;
  var objectiveRandom = createSeededRandom(level * 104729 + 17);
  var objectiveRandInt = function (max) { return Math.floor(objectiveRandom() * max); };
  var design = getLevelDesign(level);
  var blueprint = getMechanicBlueprint(level);
  var campaignLevel = campaignLevelForStage(level);
  var endlessArc = getEndlessArcData(campaignLevel);
  var remixEvent = isRemixEventLevel(level);
  var theme = design.theme || getCampaignWorldTheme(campaignLevel);
  var remix = remixEvent ? buildRemixTilePool(level, campaignLevel) : null;
  var tilePool = remixEvent ? remix.tilePool : null;
  var pacing = getLevelPacing(campaignLevel);
  var typeCount = remixEvent ? tilePool.length :
    clamp(campaignLevel <= 10 ? 4 : campaignLevel <= 30 ? 5 : 6, L.typesStart - 1, L.typesMax);
  if (endlessArc && !remixEvent) typeCount = [4, 5, 6][endlessArc.arcIndex % 3];
  else if (!remixEvent) typeCount = pacing.kind === "relief" ? 4 : pacing.kind === "spike" ? 6 : 5;
  if (blueprint && typeof blueprint.paletteDelta === "number") {
    typeCount = clamp(typeCount + blueprint.paletteDelta, 3, L.typesMax);
  }
  if (design.typeCount) typeCount = clamp(design.typeCount, 3, L.typesMax);
  var activeTileSet = tilePool || CFG.tileThemes[theme] || CFG.tileThemes.candy;
  typeCount = Math.min(typeCount, activeTileSet.length);
  var boss = isBossStage(level);
  var gravityRules = CFG.levelDesign.diagonalGravity || {};
  var gravityTemplateId = getBoardTemplateId(level, boardSizeForLevel(level));
  var diagonalGravityTemplates = ["asymmetric", "zig-zag", "stair-step", "hourglass", "star",
    "butterfly", "wings", "center-diamond"];
  var challengingGravityGrid = diagonalGravityTemplates.indexOf(gravityTemplateId) >= 0;
  var seededDiagonalGravity = campaignLevel >= (gravityRules.startLevel || 81) &&
    hash01(campaignLevel * 9973 + 41) < (typeof gravityRules.chance === "number" ? gravityRules.chance : 0.06);
  var diagonalGravity = !boss && !remixEvent && challengingGravityGrid && design.diagonalGravity !== false &&
    (design.diagonalGravity === true || blueprint && blueprint.diagonalGravity === true || seededDiagonalGravity);
  var configuredGravityBias = design.diagonalGravityBias || blueprint && blueprint.diagonalGravityBias;
  var diagonalGravityBias = configuredGravityBias === "left" || configuredGravityBias === "right"
    ? configuredGravityBias : hash01(campaignLevel * 443 + 19) < 0.5 ? "left" : "right";
  var difficulty = remixEvent ? "SURPRISE MIX-UP" : pacing.kind === "spike" ? "HARD" :
    getLevelDifficulty(campaignLevel);
  var moves = campaignLevel <= 50
    ? Math.max(L.minMoves + 8, 30 - Math.floor((campaignLevel - 1) / 10) * 2)
    : Math.max(L.minMoves, L.baseMoves - Math.floor(campaignLevel / L.movesShrinkEvery));
  var target = campaignLevel <= 50
    ? Math.round(L.baseTarget * (1 + 0.035 * (campaignLevel - 1)))
    : Math.round(L.baseTarget * (1 + 0.035 * 49) + Math.max(15, L.baseTarget * L.targetGrowth) * Math.sqrt(campaignLevel - 50));
  if (campaignLevel >= 2000) {
    var lateMoveFloor = boss ? (L.lateBossMoves || L.lateCampaignMoves || 22) : (L.lateCampaignMoves || 22);
    moves = Math.max(moves, lateMoveFloor);
  }
  if (boss && campaignLevel >= 1000) moves = Math.max(moves, 34);
  if (!boss && campaignLevel >= 51 && campaignLevel <= 100) {
    moves += (CFG.levelDesign.pacing || {}).chapterMoveBonus || 0;
  }
  if (!boss && !remixEvent) {
    if (pacing.kind === "spike") {
      moves = Math.max(L.minMoves, moves - ((CFG.levelDesign.pacing || {}).spikeMovePenalty || 0));
      target = Math.round(target * ((CFG.levelDesign.pacing || {}).spikeTargetMultiplier || 1));
    } else if (pacing.kind === "relief") {
      moves = Math.min(L.baseMoves + 12, moves + ((CFG.levelDesign.pacing || {}).reliefExtraMoves || 0));
      target = Math.round(target * ((CFG.levelDesign.pacing || {}).reliefTargetMultiplier || 1));
    }
  }
  if (design.moves) moves = Math.max(L.minMoves, design.moves);
  if (design.target) target = Math.max(1, design.target);
  if (campaignLevel >= 2000 && L.targetCeiling) target = Math.min(target, L.targetCeiling);
  var objectives = [];
  var bossNames = {
    candy: "Jelly Guardian", fruit: "Orchard Guardian", vegetable: "Vine Guardian",
    flower: "Briar Guardian", relic: "Lost Curator", cafe: "Sugar Chef",
    wildlife: "Wildwood Guardian", bubble: "Bubble Guardian", arcane: "Spellkeeper",
    alphabet: "Letterlight Sphinx", sports: "Starball Champion", numbers: "Digit Dragon", gem: "Crystal Guardian"
  };
  var bossBlockers = {
    candy: "jelly", fruit: "jelly", vegetable: "chain", flower: "bubblegum", relic: "chain",
    cafe: "chocolate", wildlife: "chain", bubble: "bubblegum", arcane: "ice", gem: "ice"
  };

  if (campaignLevel <= Math.max(O.earlyScoreEndLevel, 50)) {
    objectives.push({ type: "score", amount: target, remaining: target });
    if (campaignLevel >= O.easyCrushStartLevel && campaignLevel <= 50) {
      var easyTypeIndex = Math.floor(hash01(campaignLevel * 31 + 7) * typeCount);
      var easyCrushAmount = Math.min(
        O.easyCrushMax,
        O.easyCrushBase + Math.floor((campaignLevel - O.easyCrushStartLevel) * O.easyCrushPerLevel)
      );
      objectives.push({ type: "crush", typeIndex: easyTypeIndex, remaining: easyCrushAmount });
    }
  } else {
    var crushCount = campaignLevel >= O.collectStartLevel ? 1 : 2;
    var usedTypes = {};
    for (var i = 0; i < crushCount; i++) {
      var typeIndex = objectiveRandInt(typeCount);
      var guard = 0;
      while (usedTypes[typeIndex] && guard < 30) {
        typeIndex = objectiveRandInt(typeCount);
        guard++;
      }
      usedTypes[typeIndex] = true;
      var crushAmount = Math.round(Math.min(O.crushBase + campaignLevel * O.crushPerLevel, O.crushMax));
      objectives.push({ type: "crush", typeIndex: typeIndex, remaining: crushAmount });
    }

    var availableBlockers = [];
    if (campaignLevel >= B.jellyUnlock) availableBlockers.push("jelly");
    if (campaignLevel >= B.iceUnlock) availableBlockers.push("ice");
    if (campaignLevel >= B.chainUnlock) availableBlockers.push("chain");
    if (availableBlockers.length && (campaignLevel >= O.collectStartLevel || objectiveRandom() < 0.5)) {
      var blockerKind = availableBlockers[objectiveRandInt(availableBlockers.length)];
      var blockerAmount = O.blockerBase + objectiveRandInt(O.blockerMax - O.blockerBase + 1);
      objectives.push({ type: "blocker", kind: blockerKind, remaining: blockerAmount });
    }

    if (campaignLevel >= O.collectStartLevel) {
      var collectAmount = Math.min(
        O.collectMax,
        O.collectBase + Math.floor((campaignLevel - O.collectStartLevel) * O.collectPerLevel)
      );
      objectives.push({
        type: campaignLevel >= CFG.mechanics.rainbowRiverUnlock && campaignLevel % 7 === 0 ? "rainbow" : "collect",
        remaining: collectAmount
      });
    }
  }

  if (campaignLevel > 50 && !boss) {
    var chapterBlockerPools = {
      candy: ["jelly", "chocolate", "bubblegum", "licorice", "icing", "miniIcing", "fondant", "waffle", "toffee", "marmalade", "darkChocolate", "sugarCoat", "crystalCandy", "rainbowChain", "cakeBomb", "magicMixer"],
      fruit: ["jelly", "chocolate", "licorice", "bubblegum", "marmalade", "fondant", "waffle", "darkChocolate", "icing", "rainbowChain", "cakeBomb", "magicMixer"],
      vegetable: ["chain", "bubblegum", "chocolate", "licorice", "toffee", "miniIcing", "darkChocolate", "sugarCoat", "rainbowChain", "cakeBomb", "magicMixer"],
      flower: ["jelly", "bubblegum", "icing", "licorice", "sugarCoat", "rainbowChain"],
      relic: ["chain", "licorice", "icing", "waffle", "cakeBomb"],
      cafe: ["chocolate", "icing", "waffle", "marmalade", "toffee", "darkChocolate"],
      wildlife: ["chain", "jelly", "bubblegum", "licorice", "darkChocolate"],
      bubble: ["bubblegum", "ice", "licorice", "crystalCandy", "rainbowChain"],
      arcane: ["chain", "ice", "crystalCandy", "rainbowChain", "magicMixer"],
      alphabet: ["chain", "icing", "waffle", "magicMixer"],
      sports: ["jelly", "chain", "toffee", "bubblegum"],
      numbers: ["ice", "crystalCandy", "rainbowChain", "magicMixer"],
      gem: ["ice", "licorice", "bubblegum", "chocolate", "crystalCandy", "icing", "darkChocolate", "sugarCoat", "rainbowChain", "cakeBomb", "magicMixer"]
    };
    var chapterPool = (chapterBlockerPools[theme] || chapterBlockerPools.candy).filter(function (kind) {
      return blockerUnlockLevel(kind) <= campaignLevel;
    });
    if (!chapterPool.length) chapterPool = ["jelly"];
    var chapterBlocker = chapterPool[Math.floor((campaignLevel - 51) / 25) % chapterPool.length];
    objectives = objectives.filter(function (objective) { return objective.type !== "blocker"; });
    var chapterBlockerCount = chapterBlocker === "cakeBomb"
      ? CFG.blockers.cakeBombLayers
      : Math.min(O.blockerMax, O.blockerBase + Math.floor((campaignLevel - 51) / 20));
    objectives.push({ type: "blocker", kind: chapterBlocker, remaining: chapterBlockerCount });
  }
  if (boss) {
    objectives = objectives.filter(function (objective) { return objective.type !== "blocker"; });
    objectives.push({ type: "blocker", kind: bossBlockers[theme] || "jelly", remaining: 12 });
  }
  if (Array.isArray(design.objectives)) {
    objectives = design.objectives.map(function (objective) { return Object.assign({}, objective); });
  }

  var timerSecs = 0;
  var event = null;
  if (!remixEvent && isTimedEventLevel(level)) {
    var durationBand = campaignLevel <= 20 ? 0 : campaignLevel <= 30 ? 1 : campaignLevel <= 50 ? 2 :
      campaignLevel <= 100 ? 3 : campaignLevel <= 150 ? 4 : 5;
    timerSecs = CFG.timerLevels.durations[durationBand];
    event = { type: "time-rush", name: "Time Rush" };
  }

  var generatedLevel = {
    level: level,
    campaignLevel: campaignLevel,
    difficulty: difficulty,
    pacing: pacing,
    endlessArc: endlessArc,
    realmName: endlessArc ? endlessArc.name : (WORLD_THEME_NAMES[theme] || theme),
    mechanicFocus: endlessArc ? endlessArc.mechanic : "standard",
    diagonalGravity: diagonalGravity,
    diagonalGravityBias: diagonalGravityBias,
    collectibleColumns: Array.isArray(design.collectibleColumns) ? design.collectibleColumns.slice() : null,
    collectibleStartRow: Number.isInteger(design.collectibleStartRow) ?
      clamp(design.collectibleStartRow, 0, boardSizeForLevel(level) - 1) : 0,
    designId: design.id || design.template || (blueprint && blueprint.id) || "procedural",
    indestructiblePyramid: Boolean(design.indestructiblePyramid),
    blueprint: blueprint,
    event: event,
    remixEvent: remixEvent,
    themeMix: remix ? remix.themeMix : [theme],
    tilePool: tilePool,
    moves: moves,
    target: target,
    typeCount: typeCount,
    cannons: buildLevelCannons(level, boardSizeForLevel(level), typeCount),
    theme: theme,
    objectives: objectives,
    timerSecs: timerSecs,
    seedSpecials: !remixEvent && !boss && pacing.phase === 5 && !(blueprint && blueprint.kind === "key-lock"),
    boss: boss,
    boardExpedition: boss && campaignLevel >= 1000,
    bossName: boss ? (bossNames[theme] || "Saga Guardian") : "",
    boardStages: boss ? buildBoardStages(level, boardSizeForLevel(level), objectives, target, moves) : []
  };
  return applyLevelQaOverrides(validateLevel(generatedLevel));
}
function levelTilePool() {
  return levelConfig.tilePool || CFG.tileThemes[levelConfig.theme];
}
function tileVisual(tile) {
  var themeData = levelTilePool();
  if (!tile || !Number.isInteger(tile.type) || tile.type < 0 ||
      tile.type >= themeData.length || !themeData[tile.type] || !themeData[tile.type].asset) {
    throw new Error("Invalid board tile type/visual mapping: " + (tile && tile.type));
  }
  return themeData[tile.type];
}
function validateBoardVisuals() {
  board.forEach(function(row) { row.forEach(function(tile) {
    if (tile && !tile.collectible) {
      var visual = tileVisual(tile);
      if (!visual.asset || visual !== levelTilePool()[tile.type])
        throw new Error("Board visual does not match tile type " + tile.type);
    }
  }); });
}
function emojiForAsset(assetId) {
  var emoji = typeof assets !== "undefined" && assets && assets.emoji || {};
  var groups = [emoji.coreTilesAndSpecials, emoji.collectibles, emoji.blockersAndGrid,
    emoji.helperTools, emoji.uiAndMapIcons];
  for (var i = 0; i < groups.length; i++) {
    if (groups[i] && groups[i][assetId]) return groups[i][assetId];
  }
  return emoji.coreTilesAndSpecials && emoji.coreTilesAndSpecials.candy_orange_wrap || "";
}
function boosterEmoji(kind) {
  var tools = assets && assets.emoji && assets.emoji.helperTools || {};
  var ui = assets && assets.emoji && assets.emoji.uiAndMapIcons || {};
  return tools[kind] || ui[kind] || ui.sparkle || "";
}
function blockerImageFor(kind) {
  return images["blocker_" + kind] || images.blocker_default || null;
}
var BASKET_BY_THEME = {
  candy: { asset: "basket_candy", label: "Candy Basket", emoji: "🧺" },
  fruit: { asset: "basket_fruit", label: "Fruit Basket", emoji: "🧺" },
  vegetable: { asset: "basket_vegetable", label: "Vegetable Basket", emoji: "🧺" },
  gem: { asset: "basket_gem", label: "Basket", emoji: "🧺" }
};
function collectibleThemeData(theme) {
  // Drop objectives must use a distinct basket item, never a crushable theme tile.
  var data = BASKET_BY_THEME[theme] || BASKET_BY_THEME.gem;
  return { asset: data.asset, label: data.label, emoji: data.emoji };
}
function objectiveIcon(objective) {
  if (objective.type === "score") return "objective_score";
  if (objective.type === "blocker") return "blocker_" + objective.kind;
  if (objective.type === "rainbow" || objective.type === "collect") {
    return collectibleThemeData(levelConfig.theme).asset;
  }
  var themeData = levelTilePool();
  return themeData[objective.typeIndex % themeData.length].asset;
}
function renderObjectives() {
  var wrap = $("objectiveBar");
  if (!wrap || !levelConfig) return;
  wrap.innerHTML = "";
  levelConfig.objectives.forEach(function (objective) {
    var chip = document.createElement("div");
    chip.className = "obj-chip";
    var remaining = objective.type === "score"
      ? Math.max(0, objective.amount - score)
      : objective.remaining;
    if (remaining <= 0) chip.classList.add("done");
    if (objective.type === "blocker") {
      var blockerAsset = blockerImageFor(objective.kind);
      if (blockerAsset) {
        var blockerImg = document.createElement("img");
        blockerImg.src = blockerAsset.src;
        blockerImg.alt = "";
        chip.appendChild(blockerImg);
      } else {
        var blockerMark = document.createElement("span");
        blockerMark.className = "objective-emoji";
        blockerMark.textContent = emojiForAsset("blocker_" + objective.kind) || emojiForAsset("default");
        blockerMark.setAttribute("aria-hidden", "true");
        chip.appendChild(blockerMark);
      }
    } else {
      var iconAsset = objectiveIcon(objective);
      var asset = iconAsset && images[iconAsset];
      if (asset) {
        var icon = document.createElement("img");
        icon.src = asset.src;
        chip.appendChild(icon);
      } else {
        var collectVisual = objective.type === "collect" || objective.type === "rainbow"
          ? collectibleThemeData(levelConfig.theme) : null;
        var mark = document.createElement("span");
        mark.className = "objective-emoji";
        mark.textContent = collectVisual ? collectVisual.emoji : emojiForAsset(iconAsset);
        mark.setAttribute("aria-hidden", "true");
        chip.appendChild(mark);
      }
    }
    var label = document.createElement("span");
    label.textContent = objective.type === "score"
      ? remaining + " pts"
      : objective.type === "collect" || objective.type === "rainbow"
        ? collectibleThemeData(levelConfig.theme).label + " x" + remaining
        : objective.type === "blocker"
          ? (BLOCKER_NAMES[objective.kind] || "Blocker") + " x" + remaining
          : "x" + remaining;
    chip.appendChild(label);
    wrap.appendChild(chip);
  });
}
function recalculateGoalsLeft() {
  goalsLeft = levelConfig && Array.isArray(levelConfig.objectives)
    ? levelConfig.objectives.filter(function (objective) {
      return objective.type === "score" ? score < objective.amount : Number(objective.remaining) > 0;
    }).length : 0;
  return goalsLeft;
}
function objectivesComplete() {
  return Boolean(levelConfig && levelConfig.objectives && recalculateGoalsLeft() === 0);
}
function updateObjectiveProgress(clearKeys, damaged, protectedKeys, creations) {
  if (!levelConfig) return;
  clearKeys.forEach(function (key) {
    if (protectedKeys[key] || creations[key]) return;
    var pos = splitKey(key);
    var tile = board[pos.row] && board[pos.row][pos.col];
    if (!tile || tile.collectible || tile.type < 0) return;
    levelConfig.objectives.forEach(function (objective) {
      if (objective.type === "crush" && objective.typeIndex === tile.type && objective.remaining > 0) {
        objective.remaining--;
      }
    });
  });
  damaged.forEach(function (event) {
    levelConfig.objectives.forEach(function (objective) {
      if (objective.type === "blocker" && objective.kind === event.kind && objective.remaining > 0) {
        objective.remaining = Math.max(0, objective.remaining - event.removed);
      }
    });
  });
  recalculateGoalsLeft();
  renderObjectives();
}

function populateChapterSelector() {
  var select = $("mapChapterSelect");
  if (!select) return;
  if (!developerAccount) {
    select.innerHTML = "";
    return;
  }
  var chapterLength = Math.max(1, (CFG.levelDesign && CFG.levelDesign.chapterLength) || 50);
  var chapterCount = Math.ceil(CFG.levels.mainCampaignLevels / chapterLength);
  var currentCampaignLevel = campaignLevelForStage(save.level);
  select.innerHTML = "";
  for (var chapter = 1; chapter <= chapterCount; chapter++) {
    var campaignStart = (chapter - 1) * chapterLength + 1;
    var startStage = stageForCampaignLevel(campaignStart);
    var endless = getEndlessArcData(campaignStart);
    var theme = getCampaignWorldTheme(campaignStart);
    var realm = endless ? endless.name : (WORLD_THEME_NAMES[theme] || theme);
    var option = document.createElement("option");
    option.value = String(chapter);
    option.textContent = "Chapter " + chapter + " · " + realm + " · LV " + startStage;
    select.appendChild(option);
  }
  select.value = String(Math.ceil(currentCampaignLevel / chapterLength));
}
function jumpMapToChapter(chapterValue) {
  if (!developerAccount) return;
  var chapter = Number(chapterValue);
  var chapterLength = Math.max(1, (CFG.levelDesign && CFG.levelDesign.chapterLength) || 50);
  var count = Math.ceil(CFG.levels.mainCampaignLevels / chapterLength);
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > count) return;
  var stage = stageForCampaignLevel((chapter - 1) * chapterLength + 1);
  var mapScroll = $("mapScroll");
  if (!mapScroll) return;
  var targetTop = 40 + (stage - 1) * CFG.map.nodeSpacing;
  var maxScroll = Math.max(0, mapScroll.scrollHeight - mapScroll.clientHeight);
  var scrollTarget = clamp(targetTop - 80, 0, maxScroll);
  if (mapScroll.scrollTo) mapScroll.scrollTo({ top: scrollTarget, behavior: "smooth" });
  else mapScroll.scrollTop = scrollTarget;
}
function updateMapCurrentButtonLabel() {
  var currentButton = $("btnMapCurrent");
  var currentLabel = currentButton && currentButton.querySelector(".map-current-label");
  if (currentLabel) currentLabel.textContent = "Current · LV " + save.level;
}
function buildMap() {
  var path = $("mapPath");
  path.innerHTML = "";
  mapNodeLayer = null;
  mapRenderedStart = 0;
  mapRenderedEnd = 0;
  // Keep one continuous 20,200-level scroll path, but only create a small nearby window of nodes.
  var total = CFG.levels.totalLevels;
  path.style.height = (total * CFG.map.nodeSpacing + 160) + "px";
  var scenery = document.createElement("div");
  scenery.id = "mapWorldBackground";
  scenery.setAttribute("aria-hidden", "true");
  ["candy", "harvest", "crystal", "garden", "guild", "mystic"].forEach(function (sceneName) {
    var scene = document.createElement("div");
    scene.className = "map-scene map-scene-" + sceneName;
    scene.setAttribute("aria-hidden", "true");
    var sceneAssetId = "map_" + sceneName + "_scene";
    var sceneAsset = images[sceneAssetId] || assets[sceneAssetId];
    if (sceneAsset) scene.style.backgroundImage = 'url("' + (sceneAsset.src || sceneAsset.url) + '")';
    scenery.appendChild(scene);
  });
  var sceneryWash = document.createElement("div");
  sceneryWash.className = "map-world-wash";
  scenery.appendChild(sceneryWash);
  var guide = document.createElement("div");
  guide.id = "mapGuideParallax";
  guide.className = "map-guide-parallax";
  var guideAvatar = document.createElement("div");
  guideAvatar.id = "mapGuideAvatar";
  guideAvatar.className = "map-guide-avatar";
  var guideName = document.createElement("div");
  guideName.id = "mapGuideName";
  guideName.className = "map-guide-name";
  var guideNote = document.createElement("div");
  guideNote.id = "mapGuideNote";
  guideNote.className = "map-guide-note";
  guide.appendChild(guideAvatar);
  guide.appendChild(guideName);
  guide.appendChild(guideNote);
  scenery.appendChild(guide);
  path.appendChild(scenery);
  mapNodeLayer = document.createElement("div");
  mapNodeLayer.id = "mapNodesLayer";
  mapNodeLayer.setAttribute("aria-label", "Level map");
  path.appendChild(mapNodeLayer);

  var scroll = $("mapScroll");
  var width = scroll.clientWidth || 360;
  var currentTop = 40 + (save.level - 1) * CFG.map.nodeSpacing - 6;
  var markerLeft = clamp(width / 2 + Math.sin((save.level - 1) * 0.9) * CFG.map.pathAmplitude, 44, width - 44);
  var marker = document.createElement("div");
  marker.id = "playerMarker";
  marker.style.top = currentTop + "px";
  marker.style.left = markerLeft + "px";
  var markerImg = document.createElement("img");
  markerImg.src = images["player_marker"] ? images["player_marker"].src : "";
  markerImg.loading = "lazy";
  markerImg.decoding = "async";
  marker.appendChild(markerImg);
  path.appendChild(marker);

  updateMapCurrentButtonLabel();
  populateChapterSelector();
  refreshPreLevelHud();
  renderMapWindow(true);
  updateMapScenery();
}
function createMapNode(level, width, nodeImg) {
  var node = document.createElement("div");
  node.className = "level-node";
  var index = level - 1;
  var top = 40 + index * CFG.map.nodeSpacing;
  var left = width / 2 + Math.sin(index * 0.9) * CFG.map.pathAmplitude;
  node.style.top = top + "px";
  node.style.left = clamp(left, 44, width - 44) + "px";
  if (nodeImg) {
    var im = document.createElement("img");
    im.src = nodeImg.src;
    im.loading = "lazy";
    im.decoding = "async";
    node.appendChild(im);
  }
  var num = document.createElement("span");
  num.className = "lvl-num";
  num.textContent = level;
  node.appendChild(num);
  if (level % 10 === 0) node.classList.add("milestone");
  if (isBossStage(level)) node.classList.add("boss");
  if (level < save.level) node.classList.add("completed");
  if (level % 10 === 0 && save.milestones[String(level)]) node.classList.add("milestone-claimed");
  var unlocked = level <= save.level || developerOptionEnabled("unlockAllLevels");
  if (!unlocked) node.classList.add("locked");
  if (level === save.level) node.classList.add("current");
  var remixEvent = isRemixEventLevel(level);
  var eventLevel = !remixEvent && isTimedEventLevel(level);
  if (eventLevel) node.classList.add("timed-event");
  if (remixEvent) {
    node.classList.add("remix-event");
    var remixMark = document.createElement("span");
    remixMark.className = "remix-mark";
    var remixIcon = document.createElement("img");
    remixIcon.src = images["ui_star"] ? images["ui_star"].src : assets.ui_star.url;
    remixIcon.alt = "";
    remixIcon.setAttribute("aria-hidden", "true");
    remixMark.appendChild(remixIcon);
    node.appendChild(remixMark);
  }
  node.title = remixEvent ? "Level " + level + " · Surprise mixed-world event" :
    "Level " + level + (campaignLevelForStage(level) <= 50 ? " · " + getLevelDifficulty(campaignLevelForStage(level)) : "") +
    (eventLevel ? " · Time Rush event" : "");
  (function (selectedLevel, unlocked) {
    node.addEventListener("click", function () {
      sfx("click_sound");
      if (!unlocked) { showToast("Finish earlier levels to unlock!"); return; }
      startLevel(selectedLevel);
    });
  })(level, unlocked);
  return node;
}
function renderMapWindow(force) {
  if (!mapNodeLayer) return;
  var scroll = $("mapScroll");
  var spacing = CFG.map.nodeSpacing;
  var total = CFG.levels.totalLevels;
  var top = scroll ? scroll.scrollTop : 0;
  var height = scroll && scroll.clientHeight ? scroll.clientHeight : 700;
  var buffer = 30;
  var first = clamp(Math.floor((top - 40) / spacing) + 1 - buffer, 1, total);
  var last = clamp(Math.ceil((top + height - 40) / spacing) + 1 + buffer, first, total);
  if (!force && first >= mapRenderedStart && last <= mapRenderedEnd) return;
  mapNodeLayer.innerHTML = "";
  var width = (scroll && scroll.clientWidth) || 360;
  var nodeImg = images["level_node"];
  for (var level = first; level <= last; level++) {
    mapNodeLayer.appendChild(createMapNode(level, width, nodeImg));
  }
  mapRenderedStart = first;
  mapRenderedEnd = last;
}
function updateMapScenery() {
  var mapScroll = $("mapScroll");
  var scenery = $("mapWorldBackground");
  if (!mapScroll || !scenery) return;
  var viewMidpoint = mapScroll.scrollTop + (mapScroll.clientHeight || 0) * 0.5;
  var levelAtView = clamp(Math.floor((viewMidpoint - 40) / CFG.map.nodeSpacing) + 1, 1, CFG.levels.totalLevels);
  var theme = getMapWorldTheme(levelAtView);
  mapScroll.setAttribute("data-world", theme);
  var drift = mapScroll.scrollTop;
  scenery.style.setProperty("--parallax-back", (Math.sin(drift * 0.00075) * 18).toFixed(1) + "px");
  scenery.style.setProperty("--parallax-front", (Math.cos(drift * 0.00105) * 34).toFixed(1) + "px");
  var guides = {
    candy: { avatar: "character_poppy", name: "Poppy", note: "Follow the sparkling trail!" },
    fruit: { avatar: "character_mira", name: "Mira", note: "The winding path keeps going." },
    vegetable: { avatar: "character_pip", name: "Pip", note: "Let's explore this green trail!" },
    flower: { avatar: "character_poppy", name: "Poppy", note: "Let's wake the sleeping flowers!" },
    relic: { avatar: "character_mira", name: "Mira", note: "The Guild's lost books are nearby." },
    cafe: { avatar: "character_pip", name: "Pip", note: "A fresh recipe is waiting!" },
    wildlife: { avatar: "character_poppy", name: "Poppy", note: "Let's help our wild friends." },
    bubble: { avatar: "character_mira", name: "Mira", note: "Pop bubbles and free the light!" },
    arcane: { avatar: "character_pip", name: "Pip", note: "The old workshop has a new test." },
    alphabet: { avatar: "character_pip", name: "Pip", note: "The Starheart's lost letters await!" },
    sports: { avatar: "character_mira", name: "Mira", note: "Let's light up the Starball Stadium!" },
    numbers: { avatar: "character_poppy", name: "Poppy", note: "Solve the glowing number trail!" },
    gem: { avatar: "character_poppy", name: "Poppy", note: "The final crystal trail awaits." },
    remix: { avatar: "character_pip", name: "Pip", note: "Surprise! Worlds are mixing today." }
  };
  var guide = guides[theme] || guides.candy;
  if (scenery.getAttribute("data-guide-theme") !== theme) {
    scenery.setAttribute("data-guide-theme", theme);
    setImageAvatar($("mapGuideAvatar"), guide.avatar);
    $("mapGuideName").textContent = guide.name;
    $("mapGuideNote").textContent = guide.note;
  }
}
function scrollMapToCurrentLevel() {
  var mapScroll = $("mapScroll");
  if (!mapScroll || !mapScroll.clientHeight) return;
  var currentTop = 40 + (save.level - 1) * CFG.map.nodeSpacing - 6;
  var maxScroll = Math.max(0, mapScroll.scrollHeight - mapScroll.clientHeight);
  mapScroll.scrollTop = clamp(currentTop + 27 - mapScroll.clientHeight * 0.5, 0, maxScroll);
  renderMapWindow(false);
  updateMapScenery();
}

function buildCalendar() {
  var grid = $("calGrid");
  grid.innerHTML = "";
  var rewards = CFG.dailyRewards.rewards;
  var streak = Math.max(0, Number(save.dailyTreatStreak) || Number(save.dailyStreak) || 0);
  var claimedToday = save.dailyTreatDate === todayStr() || save.lastDaily === todayStr();
  var claimedIndex = claimedToday ? Math.min(rewards.length - 1, (streak - 1) % rewards.length) : -1;
  rewards.forEach(function (r, idx) {
    var cell = document.createElement("div");
    cell.className = "cal-cell";
    if (idx <= claimedIndex) cell.classList.add("claimed");
    if (idx === (streak % rewards.length) && claimedIndex < 0) cell.classList.add("today");
    appendRewardIcon(cell, r.iconKind || r.kind);
    var label = document.createElement("span");
    label.textContent = "Day " + (idx + 1) + ": " + rewardText(r);
    cell.appendChild(label);
    grid.appendChild(cell);
  });
  renderDailyGiftProgress();
}
function rewardIconAssets(kind) {
  var map = {
    coins: ["coin_icon"], life: ["heart_icon"], heart_reset: ["ui_heart_broken"],
    rocket: ["booster_rocket"], bomb: ["booster_bomb"], colorbomb: ["booster_color_bomb"],
    hammer: ["booster_hammer"], glove: ["booster_glove"], stripedBrush: ["booster_striped_brush"],
    shuffle: ["booster_shuffle"], ufo: ["booster_ufo"], party: ["booster_party"],
    extraMoves: ["booster_extra_moves"], bombCooler: ["booster_bomb_cooler"],
    sweetTeeth: ["booster_sweet_teeth"], preColorbomb: ["booster_color_bomb"],
    prePair: ["booster_rocket", "special_wrapped"], preFish: ["booster_jelly_fish"]
  };
  return map[kind] || [];
}
function appendRewardIcon(container, kind) {
  var assetIds = rewardIconAssets(kind);
  var availableIds = assetIds.filter(function (assetId) { return images[assetId] && images[assetId].src; });
  if (availableIds.length === assetIds.length && availableIds.length) {
    availableIds.forEach(function (assetId) {
      var image = document.createElement("img");
      image.src = images[assetId].src;
      image.alt = "";
      image.setAttribute("aria-hidden", "true");
      container.appendChild(image);
    });
    return;
  }
  var fallback = document.createElement("span");
  fallback.className = "booster-emoji";
  fallback.textContent = rewardEmoji(kind);
  fallback.setAttribute("aria-hidden", "true");
  container.appendChild(fallback);
}
function rewardEmoji(kind) {
  return boosterEmoji(kind);
}
var DAILY_STAMP_TASKS = [
  { id: "clear", label: "Match 30 candies", goal: 30 },
  { id: "special", label: "Create 2 special candies", goal: 2 },
  { id: "win", label: "Win 1 level", goal: 1 }
];
var CHOCOLATE_BOX_TASKS = {
  striped_15: { label: "Create 15 striped candies", goal: 15, progress: "striped" },
  colorbomb_5: { label: "Create 5 Color Bombs", goal: 5, progress: "colorbomb" },
  clear_120: { label: "Clear 120 candies", goal: 120, progress: "clear" },
  win_streak_3: { label: "Win 3 levels in a row", goal: 3, progress: "winStreak" }
};
var CHOCOLATE_BOX_REWARD = { coins: 3000, booster: "colorbomb", boosterCount: 1, unlimitedMinutes: 15 };
function dateOffsetString(offset) {
  var date = new Date();
  date.setDate(date.getDate() + offset);
  return date.getFullYear() + "-" + (date.getMonth() + 1) + "-" + date.getDate();
}
function ensureDailyStampState() {
  if (!save) return;
  if (!save.dailyStamps || save.dailyStamps.date !== todayStr()) {
    save.dailyStamps = { date: todayStr(), progress: { clear: 0, special: 0, win: 0 }, claimed: false };
  }
}
function globalChocolateChallengeDate() {
  return new Date().toISOString().slice(0, 10);
}
function getTodayGlobalChocolateChallenge() {
  var date = globalChocolateChallengeDate();
  var hash = 0;
  for (var i = 0; i < date.length; i++) hash = (hash * 31 + date.charCodeAt(i)) % Object.keys(CHOCOLATE_BOX_TASKS).length;
  var challengeId = Object.keys(CHOCOLATE_BOX_TASKS)[hash];
  return { date: date, id: challengeId, task: CHOCOLATE_BOX_TASKS[challengeId] };
}
function ensureChocolateBoxState() {
  if (!save) return;
  var dailyChallenge = getTodayGlobalChocolateChallenge();
  if (!save.chocolateBox || typeof save.chocolateBox !== "object" ||
      save.chocolateBox.date !== dailyChallenge.date || save.chocolateBox.taskId !== dailyChallenge.id) {
    save.chocolateBox = { date: dailyChallenge.date, taskId: dailyChallenge.id, progress: 0, claimed: false };
  }
  if (!Number.isFinite(Number(save.chocolateBox.progress))) save.chocolateBox.progress = 0;
  save.chocolateBox.progress = clamp(Math.floor(save.chocolateBox.progress), 0, dailyChallenge.task.goal);
  if (typeof save.chocolateBox.claimed !== "boolean") save.chocolateBox.claimed = false;
}
function dailyTreatReward(day) {
  var rewards = CFG.dailyRewards && CFG.dailyRewards.rewards || [];
  var index = clamp(Math.floor(Number(day) || 1), 1, 30) - 1;
  return Object.assign({}, rewards[index] || rewards[0]);
}
function claimDailyTreatOnLogin() {
  if (!save) return;
  var today = todayStr();
  if (save.dailyTreatDate === today) return;
  // Migrate a same-day claim from the previous calendar reward flow without
  // issuing a second reward during the first load after this update.
  if (save.lastDaily === today) {
    save.dailyTreatDate = today;
    save.dailyTreatStreak = Math.max(1, Number(save.dailyStreak) || 1);
    return;
  }
  var yesterday = dateOffsetString(-1);
  var continuedStreak = save.dailyTreatDate === yesterday || save.lastDaily === yesterday;
  var priorStreak = save.dailyTreatDate === yesterday
    ? Number(save.dailyTreatStreak) || 0 : Number(save.dailyStreak) || 0;
  var nextDay = continuedStreak ? priorStreak + 1 : 1;
  var day = nextDay > 30 ? 1 : nextDay;
  save.dailyTreatStreak = day;
  save.dailyTreatDate = today;
  save.dailyStreak = day;
  save.lastDaily = today;
  var prize = dailyTreatReward(day);
  grantReward(prize);
  dailyTreatNotice = (dailyTreatNotice ? dailyTreatNotice + " · " : "") +
    "Daily Login · Day " + day + "/30: " + rewardText(prize);
  persist();
}
function rewardText(r) {
  if (!r) return "reward";
  if (r.kind === "loginBundle") return r.label || "Login reward bundle";
  if (r.kind === "coins") return r.amount.toLocaleString() + " coins";
  if (r.kind === "life") return r.amount + " life";
  if (r.kind === "heart_reset") return "full hearts";
  if (r.kind === "jackpot") return "3 of every booster";
  if (r.kind === "timed") return r.durationMinutes + "m " + boosterDisplayName(r.booster);
  if (r.kind === "colorbomb") return r.amount + " Color Bomb";
  return r.amount + " " + (r.kind === "preFish" ? "Jelly Fish" : r.kind);
}
function grantReward(r) {
  if (!r || !save) return;
  if (r.kind === "coins") save.coins += r.amount;
  else if (r.kind === "loginBundle") {
    save.coins += Number(r.coins) || 0;
    Object.keys(r.boosters || {}).forEach(function (kind) {
      save.boosters[kind] = (save.boosters[kind] || 0) + (Number(r.boosters[kind]) || 0);
    });
    if (Number(r.unlimitedMinutes) > 0) {
      var now = Date.now();
      save.unlimitedUntil = Math.max(now, Number(save.unlimitedUntil) || 0) + Math.floor(r.unlimitedMinutes * 60000);
    }
  }
  else if (r.kind === "life") save.lives = Math.min(CFG.lives.maxLives, save.lives + r.amount);
  else if (r.kind === "heart_reset") resetHearts();
  else if (r.kind === "timed") {
    if (!save.timedBoosters) save.timedBoosters = {};
    var now = Date.now();
    save.timedBoosters[r.booster] = Math.max(now, Number(save.timedBoosters[r.booster]) || 0) +
      Math.max(1, Number(r.durationMinutes) || 0) * 60000;
  } else if (r.kind === "jackpot") {
    Object.keys(save.boosters).forEach(function (kind) {
      save.boosters[kind] = (save.boosters[kind] || 0) + (r.amount || 3);
    });
  } else save.boosters[r.kind] = (save.boosters[r.kind] || 0) + r.amount;
  persist();
}
function recoverPendingWheelPrize() {
  if (!save || !save.pendingWheelPrize) return;
  var prize = save.pendingWheelPrize;
  save.pendingWheelPrize = null;
  grantReward(prize);
  dailyTreatNotice = (dailyTreatNotice ? dailyTreatNotice + " · " : "") + "Recovered wheel prize: " + (prize.label || rewardText(prize));
  persist();
}
function countDailyStamps() {
  ensureDailyStampState();
  return DAILY_STAMP_TASKS.filter(function (task) {
    return save.dailyStamps.progress[task.id] >= task.goal;
  }).length;
}
function updateDailyTaskProgress(kind, amount) {
  if (!save || !amount) return;
  ensureDailyStampState();
  var task = DAILY_STAMP_TASKS.filter(function (entry) { return entry.id === kind; })[0];
  if (!task) return;
  var state = save.dailyStamps;
  var before = state.progress[kind] || 0;
  state.progress[kind] = Math.min(task.goal, before + amount);
  if (state.progress[kind] !== before) {
    persist();
    var dailyLayer = $("dailyLayer");
    if (dailyLayer && dailyLayer.classList && typeof dailyLayer.classList.contains === "function" &&
        dailyLayer.classList.contains("active")) renderDailyGiftProgress();
  }
}
function setChocolateBoxTask() {
  // The daily challenge is seeded from the UTC date and cannot be selected or changed.
  return false;
}
function updateChocolateBoxProgress(kind, amount) {
  if (!save || !amount) return;
  ensureChocolateBoxState();
  var state = save.chocolateBox;
  var task = CHOCOLATE_BOX_TASKS[state.taskId];
  var eventMatches = task && (task.progress === kind || task.progress === "winStreak" && kind === "wins");
  if (!task || state.claimed || !eventMatches) return;
  var before = state.progress || 0;
  state.progress = Math.min(task.goal, before + amount);
  if (state.progress !== before) {
    persist();
    var dailyLayer = $("dailyLayer");
    if (dailyLayer && dailyLayer.classList && typeof dailyLayer.classList.contains === "function" &&
        dailyLayer.classList.contains("active")) renderDailyGiftProgress();
  }
}
function resetChocolateWinStreak() {
  if (!save) return;
  ensureChocolateBoxState();
  var task = CHOCOLATE_BOX_TASKS[save.chocolateBox.taskId];
  if (task && task.progress === "winStreak" && !save.chocolateBox.claimed && save.chocolateBox.progress > 0) {
    save.chocolateBox.progress = 0;
    persist();
    var dailyLayer = $("dailyLayer");
    if (dailyLayer && dailyLayer.classList && typeof dailyLayer.classList.contains === "function" &&
        dailyLayer.classList.contains("active")) renderDailyGiftProgress();
  }
}
function claimDailyStampChest() {
  if (!save) return false;
  ensureDailyStampState();
  var state = save.dailyStamps;
  if (state.claimed || countDailyStamps() < DAILY_STAMP_TASKS.length) return false;
  state.claimed = true;
  [{ kind: "coins", amount: 2500 }, { kind: "hammer", amount: 1 },
    { kind: "colorbomb", amount: 1 }, { kind: "preFish", amount: 1 }].forEach(grantReward);
  showToast("Daily stamp chest opened · 2,500 coins + boosters!");
  renderDailyGiftProgress();
  refreshHud();
  return true;
}
function claimChocolateBox() {
  if (!save) return false;
  ensureChocolateBoxState();
  var state = save.chocolateBox;
  var task = CHOCOLATE_BOX_TASKS[state.taskId];
  if (!task || state.progress < task.goal || state.claimed) return false;
  state.claimed = true;
  save.coins += CHOCOLATE_BOX_REWARD.coins;
  save.boosters[CHOCOLATE_BOX_REWARD.booster] =
    (save.boosters[CHOCOLATE_BOX_REWARD.booster] || 0) + CHOCOLATE_BOX_REWARD.boosterCount;
  grantTimedUnlimitedLives(CHOCOLATE_BOX_REWARD.unlimitedMinutes * 60000);
  persist();
  showToast("Chocolate Box claimed · 3,000 coins, 1 Color Bomb, and 15 minutes of unlimited lives!");
  renderDailyGiftProgress();
  refreshHud();
  return true;
}
function renderDailyGiftProgress() {
  var taskWrap = $("dailyStampTasks");
  if (taskWrap) {
    ensureDailyStampState();
    taskWrap.textContent = "";
    DAILY_STAMP_TASKS.forEach(function (task) {
      var row = document.createElement("div");
      var progress = save.dailyStamps.progress[task.id] || 0;
      row.className = "stamp-task" + (progress >= task.goal ? " done" : "");
      var label = document.createElement("span");
      label.textContent = task.label;
      var count = document.createElement("b");
      count.textContent = Math.min(progress, task.goal) + "/" + task.goal + (progress >= task.goal ? " ✓" : "");
      row.appendChild(label);
      row.appendChild(count);
      taskWrap.appendChild(row);
    });
  }
  var stampSummary = $("dailyStampSummaryText"), chestButton = $("btnClaimStampChest");
  if (stampSummary) stampSummary.textContent = countDailyStamps() + "/3 stamps · collect 2,500 coins and 3 boosters from the chest.";
  if (chestButton) {
    chestButton.disabled = countDailyStamps() < DAILY_STAMP_TASKS.length || save.dailyStamps.claimed;
    chestButton.textContent = save.dailyStamps.claimed ? "Chest Claimed Today" : "Open Daily Chest";
  }
  var treatStatus = $("dailyTreatStatus"), treatProgress = $("dailyTreatProgress");
  if (treatStatus) {
    var treated = save.dailyTreatDate === todayStr();
    treatStatus.textContent = "Login streak: Day " + (save.dailyTreatStreak || 0) + "/30 · " +
      (treated ? "today's gift delivered" : "log in today to receive your gift");
  }
  if (treatProgress) treatProgress.style.width = Math.min(100, (save.dailyTreatStreak || 0) / 30 * 100) + "%";
  var timedStatus = $("timedBoosterStatus");
  if (timedStatus) {
    var activeTimed = Object.keys(save.timedBoosters || {}).filter(hasTimedBooster).map(function (kind) {
      return boosterDisplayName(kind) + " " + formatTime(save.timedBoosters[kind] - Date.now());
    });
    timedStatus.textContent = activeTimed.length
      ? "Active timed boosts · " + activeTimed.join(" · ") + " · each claim starts or extends its countdown immediately."
      : "Timed boosters begin counting down as soon as they are awarded.";
  }
  var chocolateText = $("chocolateTaskProgress"), chocolateButton = $("btnClaimChocolateBox");
  ensureChocolateBoxState();
  var globalTask = CHOCOLATE_BOX_TASKS[save.chocolateBox.taskId];
  if (chocolateText) {
    chocolateText.textContent = globalTask
      ? "Today's shared challenge · " + globalTask.label + " · " + save.chocolateBox.progress + "/" + globalTask.goal +
        (save.chocolateBox.claimed ? " · claimed today" : save.chocolateBox.progress >= globalTask.goal
          ? " · reward ready: 3,000 coins + Color Bomb + 15m unlimited lives" : "")
      : "Today's shared challenge is unavailable.";
  }
  if (chocolateButton) {
    chocolateButton.disabled = !globalTask || save.chocolateBox.claimed || save.chocolateBox.progress < globalTask.goal;
    chocolateButton.textContent = save.chocolateBox.claimed ? "Claimed Today" : "Claim Chocolate Box Prize";
  }
}
function wheelPrizeAtPointer(rotationDegrees, segmentCount) {
  if (!segmentCount) return -1;
  var pointerOffset = ((-Number(rotationDegrees) % 360) + 360) % 360;
  return Math.floor(pointerOffset / (360 / segmentCount)) % segmentCount;
}
function wheelTargetAngle(prizeIndex, segmentCount, currentAngle) {
  var segmentAngle = 360 / segmentCount;
  var remainder = (360 - (prizeIndex * segmentAngle + segmentAngle / 2)) % 360;
  var nextTurn = Math.floor((Number(currentAngle) || 0) / 360) + 6;
  return nextTurn * 360 + remainder;
}
function renderWheelPreview() {
  var canvas = $("wheelImg");
  var segs = CFG.wheel.segments || [];
  if (!canvas || typeof canvas.getContext !== "function" || !segs.length) return false;
  var ctx = canvas.getContext("2d");
  if (!ctx) return false;
  var size = 520, center = size / 2, radius = center - 8;
  if (canvas.width !== size) canvas.width = size;
  if (canvas.height !== size) canvas.height = size;
  ctx.clearRect(0, 0, size, size);
  var colors = ["#ffcf55", "#7ed7ff", "#ff91b7", "#9ce88c", "#bd9aff", "#ffab69", "#79e2d2", "#ffe77a"];
  var segmentAngle = Math.PI * 2 / segs.length;
  segs.forEach(function (prize, index) {
    var start = -Math.PI / 2 + index * segmentAngle;
    var end = start + segmentAngle;
    var middle = (start + end) / 2;
    ctx.beginPath();
    ctx.moveTo(center, center);
    ctx.arc(center, center, radius, start, end);
    ctx.closePath();
    ctx.fillStyle = colors[index % colors.length];
    ctx.fill();
    ctx.strokeStyle = "#fff8dc";
    ctx.lineWidth = 5;
    ctx.stroke();

    var iconIds = rewardIconAssets(prize.kind);
    var icon = iconIds.map(function (id) { return images[id]; }).filter(function (image) {
      return image && image.src && (image.complete === undefined || image.complete);
    })[0];
    var iconX = center + Math.cos(middle) * 135;
    var iconY = center + Math.sin(middle) * 135;
    if (icon && typeof ctx.drawImage === "function") {
      try { ctx.drawImage(icon, iconX - 23, iconY - 23, 46, 46); } catch (e) {}
    } else {
      ctx.save();
      ctx.font = "bold 34px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(rewardEmoji(prize.kind) || "★", iconX, iconY);
      ctx.restore();
    }
    var shortLabels = { rocket: "Rocket", bomb: "Bomb", hammer: "Hammer", colorbomb: "Color Bomb",
      preFish: "Jelly Fish", jackpot: "JACKPOT" };
    var label = prize.kind === "coins" ? Number(prize.amount).toLocaleString() + " coins"
      : shortLabels[prize.kind] || prize.label || ("x" + (prize.amount || 1));
    var labelX = center + Math.cos(middle) * 205;
    var labelY = center + Math.sin(middle) * 205;
    ctx.save();
    ctx.font = "900 20px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#38214d";
    ctx.strokeText(label, labelX, labelY, 110);
    ctx.fillStyle = "#fff";
    ctx.fillText(label, labelX, labelY, 110);
    ctx.restore();
  });
  ctx.beginPath();
  ctx.arc(center, center, radius, 0, Math.PI * 2);
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#ffb52e";
  ctx.stroke();
  return true;
}
function spinWheel() {
  if (wheelSpinInProgress || save.lastWheel === todayStr()) { showToast("Free spin already used today!"); return; }
  var segs = CFG.wheel.segments;
  if (!segs || !segs.length) return;
  renderWheelPreview();
  var prizeIdx = randInt(segs.length);
  var target = wheelTargetAngle(prizeIdx, segs.length, wheelAngle);
  wheelAngle = target;
  wheelSpinInProgress = true;
  save.lastWheel = todayStr();
  save.pendingWheelPrize = segs[prizeIdx];
  persist();
  var img = $("wheelImg");
  img.style.transform = "rotate(" + wheelAngle + "deg)";
  $("btnSpin").disabled = true;
  sfx("combo_sound");
  setTimeout(function () {
    var prize = segs[prizeIdx];
    grantReward(prize);
    save.pendingWheelPrize = null;
    persist();
    sfx("win_sound");
    showToast("You won: " + prize.label);
    refreshHud();
    wheelSpinInProgress = false;
    $("btnSpin").disabled = true;
  }, 4400);
}

function buildShop() {
  var wrap = $("shopItems");
  wrap.innerHTML = "";
  var resetReady = canResetHearts();
  var shopLevel = $("gameScreen").classList.contains("active") ? activeLevel : save.level;
  var items = [
    { kind: "rocket", cost: CFG.boosters.rocketCost, label: "Rocket Booster", desc: "Clears a full row and column" },
    { kind: "bomb", cost: CFG.boosters.bombCost, label: "Bomb Booster", desc: "Clears a 3x3 area" },
    { kind: "colorbomb", cost: CFG.boosters.colorBombCost, label: "Color Bomb Booster", desc: "Clears every tile of one chosen color" },
    { kind: "hammer", cost: CFG.boosters.hammerCost, label: "Lollipop Hammer", desc: "Smashes one candy or removes one blocker layer" },
    { kind: "glove", cost: CFG.boosters.gloveCost, label: "Free Switch Glove", desc: "Swaps two adjacent candies without spending a move" },
    { kind: "stripedBrush", cost: CFG.boosters.stripedBrushCost, label: "Striped Brush", desc: "Turns one chosen candy into a row or column Striped Candy" },
    { kind: "shuffle", cost: CFG.boosters.shuffleCost, label: "Shuffle Booster", desc: "Randomly mixes all board tiles" },
    { kind: "ufo", cost: CFG.boosters.ufoCost, label: "Star UFO", desc: "Drops and detonates three Wrapped Candies" },
    { kind: "party", cost: CFG.boosters.partyCost, label: "Party Popper", desc: "Hits every blocker once, then fires four random specials" },
    { kind: "extraMoves", cost: CFG.boosters.extraMovesCost, label: "Five Extra Moves", desc: "Adds five moves; unavailable on timed levels" },
    { kind: "bombCooler", cost: CFG.boosters.bombCoolerCost, label: "Bomb Cooler", desc: "Adds five turns to every Candy Bomb timer" },
    { kind: "sweetTeeth", cost: CFG.boosters.sweetTeethCost, label: "Sweet Teeth", desc: "Chomps through seven candies or blockers" },
    { kind: "preColorbomb", cost: CFG.boosters.preColorbombCost, label: "Opening Color Bomb", desc: "Place one Color Bomb before the level starts" },
    { kind: "prePair", cost: CFG.boosters.prePairCost, label: "Opening Striped + Wrapped", desc: "Start with one Striped and one Wrapped Candy" },
    { kind: "preFish", cost: CFG.boosters.preFishCost, label: "Opening Jelly Fish", desc: "Start with one Jelly Fish special" },
    { kind: "life", cost: CFG.lives.lifeShopCost, label: "Extra Life", desc: "Restore one heart" },
    { kind: "heart_reset", cost: 0, label: "Reset Hearts", desc: "Instantly refill all hearts for free" }
  ];
  items.forEach(function (it) {
    var row = document.createElement("div");
    row.className = "shop-item";
    appendRewardIcon(row, it.kind);
    var info = document.createElement("div");
    info.className = "info";
    info.innerHTML = "<b>" + it.label + "</b><small>" + it.desc + "</small>";
    row.appendChild(info);
    var buy = document.createElement("button");
    buy.className = "buy";
    var heartsFull = save.lives >= CFG.lives.maxLives;
    if (it.kind === "heart_reset") {
      buy.textContent = resetReady ? "FREE" : "4:00 AM";
    } else {
      buy.textContent = it.cost === 0 ? "FREE" : it.cost + " c";
    }
    var requiredLevel = BOOSTER_UNLOCK_LEVELS[it.kind] || 0;
    var boosterUnlocked = !requiredLevel || isBoosterUnlocked(it.kind, shopLevel);
    if (!boosterUnlocked) buy.textContent = "LV " + requiredLevel;
    buy.disabled = !boosterUnlocked || (!hasUnlimitedMoney() && save.coins < it.cost) ||
      ((it.kind === "life" || it.kind === "heart_reset") && heartsFull) ||
      (it.kind === "heart_reset" && !resetReady);
    buy.addEventListener("click", function () {
      sfx("click_sound");
      if (!boosterUnlocked) { showToast("Unlock this booster at Level " + requiredLevel + "!"); return; }
      if (it.kind === "heart_reset") {
        if (!canResetHearts()) {
          showToast("Free heart reset returns at 4:00 AM!");
          return;
        }
        if (save.lives >= CFG.lives.maxLives) { showToast("Hearts already full!"); return; }
        resetHearts();
        save.lastHeartReset = Date.now();
        persist();
        sfx("win_sound");
        showToast("Hearts reset to full!");
        buildShop();
        refreshHud();
        return;
      }
      if (!hasUnlimitedMoney() && save.coins < it.cost) { showToast("Not enough coins!"); return; }
      if (it.kind === "life" && save.lives >= CFG.lives.maxLives) { showToast("Lives already full!"); return; }
      if (!hasUnlimitedMoney()) save.coins -= it.cost;
      grantReward({ kind: it.kind, amount: 1 });
      persist();
      sfx("match_sound");
      showToast("Purchased " + it.label);
      buildShop();
      refreshHud();
    });
    row.appendChild(buy);
    wrap.appendChild(row);
  });
}

function makeTile(type, row, col, spawnAbove) {
  return {
    type: type,
    row: row,
    col: col,
    x: col * tileSize,
    y: (spawnAbove ? -(boardSize - row) : row) * tileSize,
    tx: col * tileSize,
    ty: row * tileSize,
    alpha: 1,
    scale: 1,
    dying: false,
    dead: false,
    special: null,
    blocker: null,
    collectible: false
  };
}
function spawnNudgeChance(level) {
  if (!save || !save.levelFailures) return 0;
  var rules = CFG.levelDesign && CFG.levelDesign.spawnNudge || {};
  var failures = save.levelFailures[String(level)] || 0;
  var threshold = rules.failureThreshold || 5;
  if (failures < threshold) return 0;
  return Math.min(rules.maxChance || 0.15, (failures - threshold + 1) * (rules.chancePerFailure || 0.03));
}
function preferredSpawnType() {
  if (!levelConfig || !levelConfig.typeCount) return 0;
  var bestType = 0, bestRemaining = -1;
  (levelConfig.objectives || []).forEach(function (objective) {
    if (objective.type === "crush" && objective.remaining > bestRemaining) {
      bestType = objective.typeIndex;
      bestRemaining = objective.remaining;
    }
  });
  if (bestRemaining >= 0 && bestType < levelConfig.typeCount) return bestType;
  var counts = [];
  for (var t = 0; t < levelConfig.typeCount; t++) counts[t] = 0;
  for (var r = 0; r < boardSize; r++) for (var c = 0; c < boardSize; c++) {
    var tile = board[r] && board[r][c];
    if (tile && tile.type >= 0 && tile.type < counts.length && !tile.blocker) counts[tile.type]++;
  }
  for (var type = 1; type < counts.length; type++) if (counts[type] > counts[bestType]) bestType = type;
  return Math.max(0, bestType);
}
function spawnTileFromColumn(col, row) {
  var cannons = boardMechanics && boardMechanics.cannons || [];
  var cannon = null;
  for (var i = 0; i < cannons.length; i++) {
    if (cannons[i].column === col) { cannon = cannons[i]; break; }
  }
  var spawnIndex = cannon ? (cannonSpawnCounts[cannon.id] || 0) : 0;
  if (cannon) cannonSpawnCounts[cannon.id] = spawnIndex + 1;
  var sequence = cannon && cannon.typeSequence && cannon.typeSequence.length ? cannon.typeSequence : null;
  var type = sequence ? sequence[spawnIndex % sequence.length] : randomTypeAvoiding(col, row);
  var nudgeChance = spawnNudgeChance(activeLevel);
  if (nudgeChance > 0 && randomUnit() < nudgeChance) type = preferredSpawnType();
  var tile = makeTile(type, row, col, true);
  if (cannon) {
    var dropNumber = spawnIndex + 1;
    if (cannon.blockerEvery && dropNumber % cannon.blockerEvery === 0 && cannon.blockerKind) {
      placeBlocker(tile, cannon.blockerKind);
    } else if (cannon.specialEvery && dropNumber % cannon.specialEvery === 0 && cannon.specialKind) {
      tile.special = { kind: cannon.specialKind };
      if (!HEADLESS_MODE) addSpecialBirthFx(tile);
    }
  }
  return tile;
}
function makeCollectible(row, col, itemType) {
  var tile = makeTile(-1, row, col, false);
  var normalizedItemType = itemType || "gift";
  var visual = collectibleThemeData(levelConfig && levelConfig.theme || "candy");
  tile.type = -1;
  tile.collectible = true;
  tile.itemType = normalizedItemType;
  tile.collectibleAsset = visual.asset;
  tile.collectibleEmoji = visual.emoji;
  return tile;
}
function createsImmediateMatch(t, col, row) {
  if (col >= 2 && isMatchableTile(board[row][col - 1]) && isMatchableTile(board[row][col - 2]) &&
      board[row][col - 1].type === t && board[row][col - 2].type === t &&
      !hasFenceBetween({ row: row, col: col - 1 }, { row: row, col: col }) &&
      !hasFenceBetween({ row: row, col: col - 2 }, { row: row, col: col - 1 })) return true;
  if (row >= 2 && board[row - 1] && board[row - 2] &&
      isMatchableTile(board[row - 1][col]) && isMatchableTile(board[row - 2][col]) &&
      board[row - 1][col].type === t && board[row - 2][col].type === t &&
      !hasFenceBetween({ row: row - 1, col: col }, { row: row, col: col }) &&
      !hasFenceBetween({ row: row - 2, col: col }, { row: row - 1, col: col })) return true;
  return false;
}
function balancedTypePool() {
  var total = boardSize * boardSize;
  var pool = [];
  var n = levelConfig.typeCount;
  for (var i = 0; i < total; i++) pool.push(i % n);
  return shuffleArray(pool);
}
function isGravityEntryCell(row, col) {
  var direction = boardLayers ? boardLayers.gravity[boardIndex(row, col)] : GRAVITY_DOWN;
  var vector = gravityVector(direction);
  var upstreamRow = row - vector.row, upstreamCol = col - vector.col;
  if (isPlayableCell(upstreamRow, upstreamCol)) return false;
  return !hasPlayableUpstreamAcrossGap(row, col, direction);
}
function gravityDownstreamRank(row, col) {
  var direction = boardLayers ? boardLayers.gravity[boardIndex(row, col)] : GRAVITY_DOWN;
  var vector = gravityVector(direction);
  return row * vector.row + col * vector.col;
}
function shouldUseUnbreakablePattern(level) {
  return Number(level) >= 500 && Number(level) % 50 === 0;
}
function proceduralUnbreakableShapes(size) {
  var mid = Math.floor(size / 2), shapes = [];
  function add(cells, row, col) {
    if (row >= 0 && row < size && col >= 0 && col < size) cells.push([row, col]);
  }
  shapes.push(function () {
    var cells = [];
    [-2, 2].forEach(function (dc) { [-1, 0, 1].forEach(function (dr) { add(cells, mid + dr, mid + dc); }); });
    return cells;
  });
  shapes.push(function () {
    var cells = [];
    for (var r = 0; r < size; r++) for (var c = 0; c < size; c++) {
      if (Math.abs(r - mid) + Math.abs(c - mid) === 2) cells.push([r, c]);
    }
    return cells;
  });
  shapes.push(function () {
    var cells = [];
    add(cells, mid - 1, mid - 2); add(cells, mid - 1, mid + 2);
    add(cells, mid, mid - 1); add(cells, mid, mid + 1);
    add(cells, mid + 1, mid);
    return cells;
  });
  shapes.push(function () {
    var cells = [];
    [[1,1],[1,size-2],[2,1],[2,size-2],[size-3,1],[size-3,size-2],[size-2,1],[size-2,size-2]]
      .forEach(function (cell) { add(cells, cell[0], cell[1]); });
    return cells;
  });
  shapes.push(function () {
    var cells = [];
    [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]
      .forEach(function (offset) { add(cells, mid + offset[0], mid + offset[1]); });
    return cells;
  });
  shapes.push(function () {
    var cells = [];
    [[1,1],[1,size-2],[size-2,1],[size-2,size-2]]
      .forEach(function (cell) { add(cells, cell[0], cell[1]); });
    return cells;
  });
  for (var radius = 1; radius <= mid; radius++) (function (distance) {
    shapes.push(function () {
      var cells = [];
      [[mid-distance,mid],[mid,mid-distance],[mid,mid+distance],[mid+distance,mid]]
        .forEach(function (cell) { add(cells, cell[0], cell[1]); });
      return cells;
    });
  })(radius);
  for (var pillarRow = 1; pillarRow < size - 2; pillarRow++) for (var pillarGap = 1; pillarGap <= mid; pillarGap++)
    (function (row, gap) {
      shapes.push(function () {
        var cells = [];
        [[row,mid-gap],[row,mid+gap],[row+1,mid-gap],[row+1,mid+gap]]
          .forEach(function (cell) { add(cells, cell[0], cell[1]); });
        return cells;
      });
    })(pillarRow, pillarGap);
  for (var anchorRow = 1; anchorRow < size - 1; anchorRow++) (function (row, col) {
      shapes.push(function () {
        var cells = [];
        [[row-1,col],[row,col-1],[row,col+1],[row+1,col]]
          .forEach(function (cell) { add(cells, cell[0], cell[1]); });
        return cells;
      });
      shapes.push(function () {
        var cells = [];
        [[row,col-1],[row,col],[row,col+1]]
          .forEach(function (cell) { add(cells, cell[0], cell[1]); });
        return cells;
      });
    })(anchorRow, mid);
  for (var upper = 1; upper < mid; upper++) for (var left = 1; left < size - 2; left++)
    (function (top, firstCol) {
      shapes.push(function () {
        var cells = [];
        [[top,firstCol],[top,firstCol+1],[size-1-top,firstCol],[size-1-top,firstCol+1]]
          .forEach(function (cell) { add(cells, cell[0], cell[1]); });
        return cells;
      });
    })(upper, left);
  for (var upperCol = 1; upperCol < mid; upperCol++) for (var topRow = 1; topRow < size - 2; topRow++)
    (function (left, firstRow) {
      shapes.push(function () {
        var cells = [];
        [[firstRow,left],[firstRow+1,left],[firstRow,size-1-left],[firstRow+1,size-1-left]]
          .forEach(function (cell) { add(cells, cell[0], cell[1]); });
        return cells;
      });
    })(upperCol, topRow);
  return shapes;
}
function hasUnbreakableSafeBasketRoutes() {
  var stashed = [], chosen = [];
  for (var row = 0; row < boardSize; row++) for (var col = 0; col < boardSize; col++) {
    var basket = board[row] && board[row][col];
    if (!basket || !basket.collectible) continue;
    var route = traceBasketLane(row, col);
    if (route.exits && basketDropCellCount(route) >= minimumBasketDropDistance()) {
      chosen.push({ row: row, col: col, path: route.path });
    } else {
      stashed.push({ row: row, col: col, tile: basket });
      board[row][col] = null;
    }
  }
  var target = 1, candidates = basketSpawnCandidates();
  for (var i = 0; i < candidates.length && chosen.length < target; i++) {
    var candidate = candidates[i], route = traceBasketLane(candidate.row, candidate.col);
    if (!route.exits) continue;
    var overlaps = chosen.some(function (picked) {
      return route.path.some(function (cell) {
        return cell.row === picked.row && cell.col === picked.col ||
          picked.path.some(function (other) { return other.row === cell.row && other.col === cell.col; });
      }) || picked.path.some(function (cell) { return cell.row === candidate.row && cell.col === candidate.col; });
    });
    if (!overlaps) chosen.push({ row: candidate.row, col: candidate.col, path: route.path });
  }
  stashed.forEach(function (entry) { board[entry.row][entry.col] = entry.tile; });
  return chosen.length >= target;
}
function proceduralPatternKeepsBoardPlayable() {
  if (!hasPossibleMove() || countBasketsOnBoard() + (basketsPendingSpawn || 0) !== getRemainingBasketObjective()) return false;
  for (var row = 0; row < boardSize; row++) for (var col = 0; col < boardSize; col++) {
    var basket = board[row] && board[row][col];
    if (!basket || !basket.collectible) continue;
    var route = traceBasketLane(row, col);
    if (!route.exits || basketDropCellCount(route) < minimumBasketDropDistance()) return false;
  }
  return hasUnbreakableSafeBasketRoutes();
}
function seedProceduralUnbreakables() {
  proceduralUnbreakablePatternSkipped = false;
  if (!shouldUseUnbreakablePattern(activeLevel)) return 0;
  if (boardSize < 7) {
    proceduralUnbreakablePatternSkipped = true;
    return 0;
  }
  var patterns = proceduralUnbreakableShapes(boardSize);
  var campaignLevel = campaignLevelForStage(activeLevel);
  var seed = (Math.imul(activeLevel, 2654435761) ^ Math.imul(campaignLevel, 2246822519) ^ 0x5EEDB10C) >>> 0;
  var firstPattern = seed % patterns.length;
  var kinds = ["stone", "steel", "obsidian"];
  for (var attempt = 0; attempt < patterns.length; attempt++) {
    var patternIndex = (firstPattern + attempt) % patterns.length;
    var cells = patterns[patternIndex](), unique = {}, placements = [], invalid = false;
    cells.forEach(function (cell) {
      var row = cell[0], col = cell[1], key = keyOf(row, col);
      if (unique[key]) return;
      unique[key] = true;
      if (!isPlayableCell(row, col) || isGravityEntryCell(row, col) || isBlueprintPocketCell(row, col) ||
          isBasketDropPathCell(row, col)) {
        invalid = true;
        return;
      }
      var tile = board[row] && board[row][col];
      if (!tile || tile.blocker || tile.collectible || tile.special || tile.dying) {
        invalid = true;
        return;
      }
      placements.push(tile);
    });
    if (invalid || placements.length < 3) continue;
    var kind = kinds[Math.floor(seed / patterns.length) % kinds.length];
    placements.forEach(function (tile) {
      tile.blocker = { kind: kind, hits: 1, maxHits: 1, indestructible: true,
        proceduralUnbreakable: true, patternIndex: patternIndex };
    });
    var routesSafe = hasUnbreakableSafeBasketRoutes();
    if (routesSafe && hasPossibleMove() && proceduralPatternKeepsBoardPlayable()) return placements.length;
    placements.forEach(function (tile) { tile.blocker = null; });
  }
  proceduralUnbreakablePatternSkipped = true;
  return 0;
}
function applyBlockers() {
  var B = CFG.blockers;
  if (activeLevel <= 50 || activeLevel < B.startLevel || getLevelDesign(activeLevel).disableRandomBlockers) return;
  var chance = Math.min(B.maxChance, B.baseChance + (activeLevel - B.startLevel) * B.chancePerLevel);
  var allKinds = ["jelly", "ice", "chain", "chocolate", "licorice", "bubblegum", "darkChocolate",
    "icing", "miniIcing", "fondant", "waffle", "toffee", "marmalade", "sugarCoat",
    "crystalCandy", "rainbowChain", "magicMixer", "candyBomb", "licoriceShell", "bobber",
    "bonbonBlitz", "candyCobra", "jellyJar", "chocolateFountain"];
  var kinds = allKinds.filter(function (kind) {
    if (activeLevel < blockerUnlockLevel(kind)) return false;
    if (levelConfig.endlessArc && kind === "candyBomb" && !levelConfig.objectives.some(function (objective) {
      return objective.type === "blocker" && objective.kind === "candyBomb";
    })) return false;
    if (kind === "chocolateFountain") return levelConfig.objectives.some(function (objective) {
      return objective.type === "blocker" && objective.kind === "chocolate";
    });
    return true;
  });
  if (!kinds.length) return;
  var layoutRandom = createSeededRandom(activeLevel * 65537 + boardSize * 257 + kinds.length * 13);
  var maxShare = levelConfig.endlessArc ? Math.min(B.maxBoardShare, 0.2) : B.maxBoardShare;
  var playableCells = countPlayableStats(boardGeometry, boardSize).cells || levelConfig.playableCellCount || boardSize * boardSize;
  maxShare = Math.min(maxShare, 0.08);
  if (playableCells < boardSize * boardSize * 0.9) maxShare = Math.min(maxShare, 0.05);
  var maxBlocked = Math.floor(playableCells * maxShare);
  var placed = 0;
  blockerRows: for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) {
      if (placed >= maxBlocked) break blockerRows;
      if (levelConfig.endlessArc && Math.abs(r - Math.floor(boardSize / 2)) <= 1 &&
          Math.abs(c - Math.floor(boardSize / 2)) <= 1) continue;
      if (isGravityEntryCell(r, c)) continue;
      var t = board[r][c];
      if (isBlueprintPocketCell(r, c) || !t || t.blocker || t.collectible) continue;
      if (layoutRandom() >= chance) continue;
      var mutationKinds = levelConfig.blueprint && levelConfig.blueprint.blockerSwap || [];
      mutationKinds = mutationKinds.filter(function (candidate) { return kinds.indexOf(candidate) >= 0; });
      var kind = mutationKinds.length
        ? mutationKinds[Math.floor(layoutRandom() * mutationKinds.length)]
        : kinds[Math.floor(layoutRandom() * kinds.length)];
      if (kind === "candyBomb" && countCandyBombs() >= 3) continue;
      if ((kind === "bobber" || kind === "candyCobra" || kind === "chocolateFountain") && countBlockerKind(kind) >= 1) continue;
      if (kind === "jellyJar" && countBlockerKind(kind) >= 2) continue;
      placeBlocker(t, kind);
      placed++;
    }
  }
}
function seedBlueprintSpecials() {
  var blueprint = levelConfig && levelConfig.blueprint;
  if (!blueprint || !board) return false;
  if (blueprint.kind === "key-lock" && blueprint.specials) {
    var placed = 0;
    blueprint.specials.forEach(function (spec) {
      var tile = board[spec[0]] && board[spec[0]][spec[1]];
      if (!tile || !isPlayableCell(spec[0], spec[1])) return;
      tile.blocker = null;
      tile.collectible = false;
      tile.special = { kind: spec[2] };
      addSpecialBirthFx(tile);
      placed++;
    });
    syncBoardLayers();
    return placed === blueprint.specials.length;
  }
  if (blueprint.kind === "conveyor-loop" && blueprint.deliveryPair &&
      boardMechanics && boardMechanics.conveyors.length) {
    var belt = boardMechanics.conveyors[0];
    var sourceOffsets = [0, Math.floor(belt.path.length / 2)];
    var specialTiles = [];
    for (var i = 0; i < sourceOffsets.length; i++) {
      var sourceIndex = belt.path[sourceOffsets[i]];
      var sourceRow = Math.floor(sourceIndex / BOARD_WIDTH), sourceCol = sourceIndex % BOARD_WIDTH;
      var sourceTile = board[sourceRow] && board[sourceRow][sourceCol];
      if (!sourceTile || sourceTile.blocker || sourceTile.collectible) return false;
      sourceTile.special = { kind: blueprint.deliveryPair[i] };
      sourceTile.deliveryBlueprint = blueprint.id;
      addSpecialBirthFx(sourceTile);
      specialTiles.push(sourceTile);
    }
    belt.delivery = { id: blueprint.id, dock: [belt.path[0], belt.path[1]],
      kinds: blueprint.deliveryPair.slice(), turns: 3, complete: false };
    syncBoardLayers();
    return specialTiles.length === 2;
  }
  return false;
}
function seedLevelSpecialPair() {
  if (!levelConfig || !levelConfig.seedSpecials || boardSize < 4) return false;
  // Seed a deliberate, legible combo on relief beats instead of relying on a
  // lucky random spawn. Keep it deterministic and away from blockers/fences.
  for (var row = 1; row < boardSize - 1; row++) {
    for (var col = 1; col < boardSize - 1; col++) {
      var first = board[row] && board[row][col];
      var second = board[row] && board[row][col + 1];
      if (!first || !second || first.blocker || second.blocker || first.collectible || second.collectible ||
          first.special || second.special || hasFenceBetween({ row: row, col: col }, { row: row, col: col + 1 })) continue;
      first.special = { kind: "rocket-h" };
      second.special = { kind: "wrapped" };
      addSpecialBirthFx(first);
      addSpecialBirthFx(second);
      return true;
    }
  }
  return false;
}
function blockerLayers(kind, row, col) {
  var B = CFG.blockers;
  var level = Math.max(1, activeLevel || 1);
  var seed = level * 131 + (row || 0) * 17 + (col || 0) * 31 + kind.length * 13;
  function varied(min, max) { return min + Math.floor(hash01(seed) * (max - min + 1)); }
  if (kind === "jelly") return B.jellyLayers;
  if (kind === "ice") return B.iceLayers;
  if (kind === "chocolate") return B.chocolateLayers;
  if (kind === "licorice") return B.licoriceLayers;
  if (kind === "bubblegum") return varied(2, 5);
  if (kind === "darkChocolate") return B.darkChocolateLayers;
  if (kind === "icing" || kind === "waffle" || kind === "toffee" || kind === "rainbowChain") {
    var cap = kind === "icing" ? B.icingMaxLayers : kind === "waffle" ? B.waffleMaxLayers :
      kind === "toffee" ? B.toffeeMaxLayers : B.rainbowChainMaxLayers;
    var floor = kind === "icing" ? B.icingMinLayers : kind === "waffle" ? B.waffleMinLayers :
      kind === "toffee" ? B.toffeeMinLayers : B.rainbowChainMinLayers;
    return varied(floor, cap);
  }
  if (kind === "miniIcing" || kind === "fondant" || kind === "marmalade") return kind === "marmalade" ? 1 : varied(1, 3);
  if (kind === "sugarCoat" || kind === "crystalCandy") return 3;
  if (kind === "cakeBomb") return B.cakeBombLayers;
  if (kind === "magicMixer") return B.magicMixerLayers;
  if (kind === "licoriceShell") return B.liquoriceShellLayers;
  if (kind === "bobber") return 1;
  if (kind === "bonbonBlitz") return B.bonbonBlitzLayers;
  if (kind === "candyCobra") return B.candyCobraLayers;
  if (kind === "jellyJar") return B.jellyJarLayers;
  if (kind === "chocolateFountain") return B.chocolateFountainLayers;
  if (kind === "candyBomb") return 1;
  return B.chainLayers;
}
function placeBlocker(tile, kind) {
  if (!tile) return 0;
  if (kind === "cakeBomb") {
    var startRow = clamp(tile.row, 0, boardSize - 2);
    var startCol = clamp(tile.col, 0, boardSize - 2);
    var cakeOrigin = null;
    for (var rr = 0; rr < boardSize - 1 && !cakeOrigin; rr++) {
      for (var cc = 0; cc < boardSize - 1 && !cakeOrigin; cc++) {
        var cells = [board[rr][cc], board[rr][cc + 1], board[rr + 1][cc], board[rr + 1][cc + 1]];
        if (cells.every(function (cell) { return cell && !cell.blocker && !cell.collectible; })) cakeOrigin = { row: rr, col: cc };
      }
    }
    if (!cakeOrigin) return 0;
    var group = { id: "cake-" + activeLevel + "-" + cakeOrigin.row + "-" + cakeOrigin.col, tilesLeft: 4 };
    [[0,0],[0,1],[1,0],[1,1]].forEach(function (offset) {
      var cell = board[cakeOrigin.row + offset[0]][cakeOrigin.col + offset[1]];
      cell.blocker = { kind: kind, hits: 2, maxHits: 2, group: group,
        quadrant: offset[0] * 2 + offset[1] };
    });
    return CFG.blockers.cakeBombLayers;
  }
  var layers = blockerLayers(kind, tile.row, tile.col);
  tile.blocker = { kind: kind, hits: layers, maxHits: layers };
  if (kind === "bonbonBlitz") {
    var bonusSpecials = ["rocket-h", "rocket-v", "wrapped", "jelly-fish", "color-bomb"];
    tile.blocker.specialKind = bonusSpecials[Math.floor(hash01(activeLevel * 89 + tile.row * 17 + tile.col * 31) * bonusSpecials.length)];
  }
  if (kind === "bobber") tile.blocker.indestructible = true;
  if (kind === "candyBomb") tile.blocker.timerMoves = CFG.blockers.candyBombTimerMoves;
  return layers;
}
function ensureBlockerObjectives() {
  blockersPendingSpawn = {};
  if (!levelConfig) return;
  levelConfig.objectives.forEach(function (objective) {
    if (objective.type !== "blocker") return;
    var need = objective.remaining;
    for (var r0 = 0; r0 < boardSize; r0++) {
      for (var c0 = 0; c0 < boardSize; c0++) {
        var present = board[r0][c0];
        if (present && present.blocker && present.blocker.kind === objective.kind) {
          need -= Math.max(1, Number(present.blocker.hits) || 1);
        }
      }
    }

    if (levelConfig.endlessArc) {
      var outerCells = [], protectedCells = [];
      var middle = Math.floor(boardSize / 2);
      for (var rr = 0; rr < boardSize; rr++) for (var cc = 0; cc < boardSize; cc++) {
        var candidate = board[rr][cc];
        if (isBlueprintPocketCell(rr, cc) || isGravityEntryCell(rr, cc) || isBasketDropPathCell(rr, cc) ||
            !candidate || candidate.blocker || candidate.collectible || candidate.special) continue;
        if (Math.abs(rr - middle) <= 1 && Math.abs(cc - middle) <= 1) protectedCells.push(candidate);
        else outerCells.push(candidate);
      }
      shuffleArray(outerCells);
      outerCells.concat(protectedCells).some(function (candidate) {
        if (need <= 0) return true;
        need -= placeBlocker(candidate, objective.kind);
        return need <= 0;
      });
      blockersPendingSpawn[objective.kind] = Math.max(0, need);
    } else {
      var objectiveCandidates = [];
      for (var r2 = 0; r2 < boardSize; r2++) for (var c2 = 0; c2 < boardSize; c2++) {
        var tile = board[r2][c2];
        if (!isBlueprintPocketCell(r2, c2) && !isGravityEntryCell(r2, c2) && !isBasketDropPathCell(r2, c2) &&
            tile && !tile.blocker && !tile.collectible && !tile.special) objectiveCandidates.push(tile);
      }
      objectiveCandidates.sort(function (a, b) {
        return gravityDownstreamRank(b.row, b.col) - gravityDownstreamRank(a.row, a.col) ||
          a.row - b.row || a.col - b.col;
      });
      for (var candidateIndex = 0; candidateIndex < objectiveCandidates.length && need > 0; candidateIndex++) {
        need -= placeBlocker(objectiveCandidates[candidateIndex], objective.kind);
      }
      blockersPendingSpawn[objective.kind] = Math.max(0, need);
    }
  });
}
function surroundCollectiblesWithBreakableBlockers() {
  if (!levelConfig || !Array.isArray(levelConfig.objectives) ||
      (levelConfig.difficultyTier !== "hard" && levelConfig.difficultyTier !== "super_hard") ||
      !levelConfig.pacing || levelConfig.pacing.kind === "relief") return 0;
  var basketCells = [];
  for (var row = 0; row < boardSize; row++) for (var col = 0; col < boardSize; col++) {
    if (board[row] && board[row][col] && board[row][col].collectible) basketCells.push({ row: row, col: col });
  }
  var placements = 0;
  basketCells.forEach(function (basket) {
    var neighbors = [
      { row: basket.row, col: basket.col - 1, order: 0 },
      { row: basket.row, col: basket.col + 1, order: 1 },
      { row: basket.row - 1, col: basket.col, order: 2 },
      { row: basket.row - 1, col: basket.col - 1, order: 3 },
      { row: basket.row - 1, col: basket.col + 1, order: 4 },
      { row: basket.row + 1, col: basket.col - 1, order: 5 },
      { row: basket.row + 1, col: basket.col + 1, order: 6 },
      { row: basket.row + 1, col: basket.col, order: 7 }
    ].filter(function (cell) {
      return isPlayableCell(cell.row, cell.col) && !isBlueprintPocketCell(cell.row, cell.col) &&
        !isGravityEntryCell(cell.row, cell.col) && !isBasketDropPathCell(cell.row, cell.col);
    });
    var existing = neighbors.filter(function (cell) {
      var tile = board[cell.row] && board[cell.row][cell.col];
      return tile && tile.blocker && !tile.blocker.indestructible && tile.blocker.kind !== "bobber";
    }).length;
    var needed = Math.max(0, 2 - existing);
    var candidates = neighbors.filter(function (cell) {
      var tile = board[cell.row] && board[cell.row][cell.col];
      return tile && !tile.blocker && !tile.collectible && !tile.special && !tile.dying;
    }).sort(function (a, b) { return a.order - b.order; });
    while (needed > 0 && candidates.length) {
      var cell = candidates.shift();
      var kind = (existing + (2 - needed)) % 2 === 0 ? "jelly" : "ice";
      placeBlocker(board[cell.row][cell.col], kind);
      placements++;
      needed--;
    }
  });
  return placements;
}
function getRemainingBasketObjective() {
  if (!levelConfig || !Array.isArray(levelConfig.objectives)) return 0;
  return levelConfig.objectives.reduce(function (total, objective) {
    return total + ((objective.type === "collect" || objective.type === "rainbow")
      ? Math.max(0, Math.floor(Number(objective.remaining) || 0)) : 0);
  }, 0);
}
function countBasketsOnBoard() {
  var count = 0;
  for (var row = 0; row < boardSize; row++) for (var col = 0; col < boardSize; col++) {
    if (board[row] && board[row][col] && board[row][col].collectible) count++;
  }
  return count;
}
function isUnbreakableBlocker(tile) {
  return Boolean(tile && tile.blocker && (tile.blocker.indestructible || tile.blocker.kind === "bobber" ||
    ["stone", "steel", "obsidian"].indexOf(tile.blocker.kind) >= 0));
}
function collectibleGravityDestination(row, col, direction) {
  var destination = gravityDestination(row, col, direction);
  if (!destination || destination.portal) return destination;
  var nextRow = Math.floor(destination.index / BOARD_WIDTH);
  var nextCol = destination.index % BOARD_WIDTH;
  var obstruction = board[nextRow] && board[nextRow][nextCol];
  if (!isUnbreakableBlocker(obstruction)) return destination;

  var vector = gravityVector(direction);
  var sideRow = vector.col ? 1 : 0, sideCol = vector.row ? 1 : 0;
  var preferLeft = ((row + col + (cascadeCount || 0)) % 2) === 0;
  var sides = preferLeft ? [-1, 1] : [1, -1];
  for (var i = 0; i < sides.length; i++) {
    var side = sides[i];
    var diagonalRow = row + vector.row + sideRow * side;
    var diagonalCol = col + vector.col + sideCol * side;
    if (!isPlayableCell(diagonalRow, diagonalCol)) continue;
    var diagonalTile = board[diagonalRow] && board[diagonalRow][diagonalCol];
    if (diagonalTile && (diagonalTile.blocker && isGravityBarrier(diagonalTile, diagonalRow, diagonalCol) ||
        diagonalTile.collectible || diagonalTile.dying)) continue;
    var cornerRow = row + sideRow * side;
    var cornerCol = col + sideCol * side;
    var cornerTile = board[cornerRow] && board[cornerRow][cornerCol];
    if (cornerTile && (isImmovable(cornerTile) || isUnbreakableBlocker(cornerTile))) continue;
    return { index: boardIndex(diagonalRow, diagonalCol), portal: false, diagonal: true };
  }
  return destination;
}
function isBasketDropPathCell(targetRow, targetCol) {
  for (var row = 0; row < boardSize; row++) for (var col = 0; col < boardSize; col++) {
    var basket = board[row] && board[row][col];
    if (!basket || !basket.collectible) continue;
    var currentRow = row, currentCol = col, seen = {};
    for (var step = 0; step < BOARD_CELL_COUNT; step++) {
      if (currentRow === targetRow && currentCol === targetCol) return true;
      var key = keyOf(currentRow, currentCol);
      if (seen[key]) break;
      seen[key] = true;
      var direction = boardLayers ? boardLayers.gravity[boardIndex(currentRow, currentCol)] : GRAVITY_DOWN;
      var destination = collectibleGravityDestination(currentRow, currentCol, direction);
      if (!destination) break;
      currentRow = Math.floor(destination.index / BOARD_WIDTH);
      currentCol = destination.index % BOARD_WIDTH;
    }
  }
  return false;
}
function traceBasketLane(row, col) {
  var seen = {};
  var distance = 0;
  var path = [];
  var blockers = [];
  for (var step = 0; step < BOARD_CELL_COUNT; step++) {
    var direction = boardLayers ? boardLayers.gravity[boardIndex(row, col)] : GRAVITY_DOWN;
    var destination = collectibleGravityDestination(row, col, direction);
    if (!destination) return { exits: true, distance: distance, path: path, blockers: blockers, blocker: null };
    var nextRow = Math.floor(destination.index / BOARD_WIDTH);
    var nextCol = destination.index % BOARD_WIDTH;
    var key = keyOf(nextRow, nextCol);
    if (seen[key] || (nextRow === row && nextCol === col)) {
      return { exits: false, distance: distance, path: path, blockers: blockers, blocker: null };
    }
    seen[key] = true;
    var tile = board[nextRow] && board[nextRow][nextCol];
    if (tile && tile.blocker && isGravityBarrier(tile, nextRow, nextCol)) {
      if (tile.blocker.indestructible || tile.blocker.kind === "bobber") {
        return { exits: false, distance: distance, path: path, blockers: blockers,
          blocker: { row: nextRow, col: nextCol, tile: tile, permanent: true } };
      }
      // Treat breakable gravity blockers as a deliberate gate: the route becomes
      // live only after a match clears the blocker, rather than rejecting the
      // basket or letting it pass through the obstacle.
      blockers.push({ row: nextRow, col: nextCol, kind: tile.blocker.kind,
        hits: tile.blocker.hits || 1, distance: distance + 1 });
    }
    path.push({ row: nextRow, col: nextCol });
    row = nextRow;
    col = nextCol;
    distance++;
  }
  return { exits: false, distance: distance, path: path, blockers: blockers, blocker: null };
}
function basketLaneHasClearExit(row, col) {
  return traceBasketLane(row, col).exits;
}
function basketDropCellCount(route) {
  return route.path.filter(function (cell) { return isPlayableCell(cell.row, cell.col); }).length;
}
function minimumBasketDropDistance() {
  var hasHoles = false;
  for (var row = 0; row < boardSize && !hasHoles; row++) for (var col = 0; col < boardSize; col++) {
    if (!isPlayableCell(row, col)) { hasHoles = true; break; }
  }
  // Shaped boards naturally have shorter exposed rims; both layouts still need
  // several real gravity steps between the spawn and the exit.
  return hasHoles ? 3 : Math.max(4, Math.min(5, Math.floor(boardSize * 0.45)));
}
function otherBasketUsesPath(targetRow, targetCol, excludedRow, excludedCol) {
  for (var row = 0; row < boardSize; row++) for (var col = 0; col < boardSize; col++) {
    if (row === excludedRow && col === excludedCol) continue;
    var basket = board[row] && board[row][col];
    if (!basket || !basket.collectible) continue;
    var route = traceBasketLane(row, col);
    if (route.path.some(function (cell) { return cell.row === targetRow && cell.col === targetCol; })) return true;
  }
  return false;
}
function hasUsefulBasketGate(route) {
  var campaignLevel = Number(levelConfig && levelConfig.campaignLevel) || Number(activeLevel) || 0;
  if (campaignLevel >= 1000) {
    // Very long-campaign boards often have a gate close to the rim; clearing
    // that existing breakable layer still forces a real path-clearing match.
    return route.blockers.some(function (blocker) { return blocker.distance >= 1; });
  }
  var minimumExitSteps = Math.min(2, Math.max(1, route.distance - 2));
  return route.blockers.some(function (blocker) {
    return blocker.distance >= 2 && route.distance - blocker.distance >= minimumExitSteps;
  });
}
function basketGatePositionOrder(route) {
  var middle = Math.min(route.path.length - 2, Math.max(1, Math.floor((route.path.length - 1) / 2)));
  return [middle, middle - 1, middle + 1, middle - 2, middle + 2];
}
function hasBasketGateOpportunity(route) {
  if (hasUsefulBasketGate(route)) return true;
  var order = basketGatePositionOrder(route);
  for (var i = 0; i < order.length; i++) {
    var step = order[i];
    if (step < 1 || step >= route.path.length - 1) continue;
    var cell = route.path[step];
    var tile = board[cell.row] && board[cell.row][cell.col];
    if (tile && !tile.blocker && !tile.collectible && !tile.special && !tile.dying) return true;
  }
  return (levelConfig.objectives || []).some(function (objective) {
    return objective.type === "blocker" && objective.kind !== "jelly" && objective.remaining > 0;
  });
}
function seedBasketPathGate(row, col) {
  var basket = board[row] && board[row][col];
  if (!basket || !basket.collectible) return false;
  var route = traceBasketLane(row, col);
  if (!route.exits) return false;
  if (basket.pathGateSeeded && hasUsefulBasketGate(route)) return false;
  basket.pathGateSeeded = false;
  if (hasUsefulBasketGate(route)) {
    basket.pathGateSeeded = true;
    return true;
  }
  if (basketDropCellCount(route) < minimumBasketDropDistance()) return false;
  var order = basketGatePositionOrder(route);
  // Prefer an independent gate, but allow two distinct drops to share a gate
  // when a shaped board merges their lanes and offers no unique clearable cell.
  for (var pass = 0; pass < 2; pass++) for (var i = 0; i < order.length; i++) {
    var step = order[i];
    if (step < 1 || step >= route.path.length - 1) continue;
    var cell = route.path[step];
    var shared = otherBasketUsesPath(cell.row, cell.col, row, col);
    if (!pass && shared) continue;
    var tile = board[cell.row] && board[cell.row][cell.col];
    if (!tile || tile.blocker || tile.collectible || tile.special || tile.dying) continue;
    var movedObjectiveBlocker = false;
    (levelConfig.objectives || []).some(function (objective) {
      if (objective.type !== "blocker" || objective.kind === "jelly" || !(objective.remaining > 0)) return false;
      for (var sourceRow = 0; sourceRow < boardSize; sourceRow++) for (var sourceCol = 0; sourceCol < boardSize; sourceCol++) {
        var source = board[sourceRow] && board[sourceRow][sourceCol];
        if (!source || !source.blocker || source.blocker.kind !== objective.kind ||
            sourceRow === cell.row && sourceCol === cell.col ||
            otherBasketUsesPath(sourceRow, sourceCol, row, col)) continue;
        tile.blocker = source.blocker;
        source.blocker = null;
        movedObjectiveBlocker = true;
        return true;
      }
      return false;
    });
    // Reuse a blocker already counted by a blocker goal whenever possible. If
    // the level has no such goal, a single clearable ice layer creates the gate
    // without mutating objective counts.
    if (!movedObjectiveBlocker) placeBlocker(tile, "ice");
    basket.pathGateSeeded = true;
    return true;
  }
  return false;
}
function basketSpawnCandidates() {
  var candidates = [];
  var preferred = levelConfig && levelConfig.collectibleColumns || [];
  var preferredRow = clamp(Math.floor(levelConfig && levelConfig.collectibleStartRow || 0), 0, boardSize - 1);
  var minDistance = minimumBasketDropDistance();
  for (var row = 0; row < boardSize; row++) for (var col = 0; col < boardSize; col++) {
    if (!isPlayableCell(row, col) || isBlueprintPocketCell(row, col)) continue;
    var tile = board[row] && board[row][col];
    if (tile && (tile.blocker || tile.collectible || tile.special || tile.dying)) continue;
    var gravity = boardLayers ? boardLayers.gravity[boardIndex(row, col)] : GRAVITY_DOWN;
    var vector = gravityVector(gravity);
    var lane = traceBasketLane(row, col);
    if (!lane.exits || basketDropCellCount(lane) < minDistance || !hasBasketGateOpportunity(lane)) continue;
    var usefulGates = hasUsefulBasketGate(lane) ? lane.blockers.length : 0;
    candidates.push({ row: row, col: col, clearExit: lane.exits, laneLength: lane.distance,
      breakableGates: lane.blockers.length, usefulGates: usefulGates,
      preferred: preferred.indexOf(col) >= 0 ? 0 : 1,
      rowPreference: row === preferredRow && preferred.indexOf(col) >= 0 ? 0 : 1,
      upstreamOrder: row * vector.row + col * vector.col });
  }
  candidates.sort(function (a, b) {
    return Number(b.clearExit) - Number(a.clearExit) || b.usefulGates - a.usefulGates ||
      b.breakableGates - a.breakableGates || b.laneLength - a.laneLength || a.rowPreference - b.rowPreference ||
      a.preferred - b.preferred || a.upstreamOrder - b.upstreamOrder || a.col - b.col;
  });
  return candidates;
}
function updateBasketConservationCounters() {
  remainingBasketObjective = getRemainingBasketObjective();
  basketsOnBoard = countBasketsOnBoard();
  basketsPendingSpawn = Math.max(0, remainingBasketObjective - basketsOnBoard);
}
function reconcileCollectibleBaskets() {
  if (!levelConfig || !Array.isArray(levelConfig.objectives)) {
    remainingBasketObjective = basketsOnBoard = basketsPendingSpawn = 0;
    return 0;
  }
  remainingBasketObjective = getRemainingBasketObjective();
  var current = [];
  for (var row = 0; row < boardSize; row++) for (var col = 0; col < boardSize; col++) {
    var tile = board[row] && board[row][col];
    if (tile && tile.collectible) current.push({ row: row, col: col, tile: tile });
  }
  if (remainingBasketObjective === 0) {
    current.forEach(function (entry) { board[entry.row][entry.col] = null; });
    basketsOnBoard = 0;
    basketsPendingSpawn = 0;
    return 0;
  }
  var desiredCounts = { collect: 0, rainbow: 0 };
  levelConfig.objectives.forEach(function (objective) {
    if (objective.type === "collect" || objective.type === "rainbow") {
      desiredCounts[objective.type] += Math.max(0, Math.floor(Number(objective.remaining) || 0));
    }
  });
  var kept = { collect: [], rainbow: [] }, extras = [], blockedEntries = [];
  current.forEach(function (entry) {
    var route = traceBasketLane(entry.row, entry.col);
    if (!route.exits || entry.row <= 1 && basketDropCellCount(route) < minimumBasketDropDistance()) {
      blockedEntries.push(entry);
      return;
    }
    var itemType = entry.tile.itemType === "rainbow" ? "rainbow" : "collect";
    if (kept[itemType].length < desiredCounts[itemType]) kept[itemType].push(entry);
    else extras.push(entry);
  });
  blockedEntries.forEach(function (entry) { board[entry.row][entry.col] = null; });
  ["collect", "rainbow"].forEach(function (itemType) {
    while (kept[itemType].length < desiredCounts[itemType] && extras.length) kept[itemType].push(extras.pop());
  });
  var assigned = kept.collect.concat(kept.rainbow);
  var assignedSet = new Set(assigned);
  current.forEach(function (entry) {
    if (!assignedSet.has(entry)) board[entry.row][entry.col] = null;
  });
  var visual = collectibleThemeData(levelConfig.theme || "candy");
  assigned.forEach(function (entry) {
    entry.tile.itemType = kept.rainbow.indexOf(entry) >= 0 ? "rainbow" : "collect";
    entry.tile.type = -1;
    entry.tile.collectible = true;
    entry.tile.collectibleAsset = visual.asset;
    entry.tile.collectibleEmoji = visual.emoji;
  });
  var neededTypes = [];
  ["collect", "rainbow"].forEach(function (itemType) {
    var missing = desiredCounts[itemType] - kept[itemType].length;
    while (missing-- > 0) neededTypes.push(itemType);
  });
  var candidates = basketSpawnCandidates().filter(function (candidate) { return candidate.clearExit; });
  while (neededTypes.length && candidates.length) {
    var cell = candidates.shift();
    // Keep each drop on its own route; vertically stacking objectives on one
    // lane creates an unintended cascade shortcut, especially on shaped boards.
    if (isBasketDropPathCell(cell.row, cell.col)) continue;
    var itemType = neededTypes.shift();
    var spawn = makeCollectible(cell.row, cell.col, itemType);
    board[cell.row][cell.col] = spawn;
    assigned.push({ row: cell.row, col: cell.col, tile: spawn });
    seedBasketPathGate(cell.row, cell.col);
  }
  for (var gateRow = 0; gateRow < boardSize; gateRow++) for (var gateCol = 0; gateCol < boardSize; gateCol++) {
    if (board[gateRow] && board[gateRow][gateCol] && board[gateRow][gateCol].collectible) {
      seedBasketPathGate(gateRow, gateCol);
    }
  }
  basketsOnBoard = assigned.length;
  basketsPendingSpawn = Math.max(0, remainingBasketObjective - basketsOnBoard);
  return basketsOnBoard;
}
function countAvailableCrushTiles(typeIndex) {
  var count = 0;
  for (var row = 0; row < boardSize; row++) for (var col = 0; col < boardSize; col++) {
    var tile = board[row] && board[row][col];
    if (tile && tile.type === typeIndex && !tile.blocker && !tile.collectible && !tile.special && !tile.dying) count++;
  }
  return count;
}
function seedCrushObjectiveTile(objective) {
  if (!levelConfig || !levelConfig.typeCount) return false;
  if (!Number.isInteger(objective.typeIndex) || objective.typeIndex < 0 || objective.typeIndex >= levelConfig.typeCount) {
    objective.typeIndex = clamp(Math.floor(Number(objective.typeIndex) || 0), 0, levelConfig.typeCount - 1);
  }
  if (countAvailableCrushTiles(objective.typeIndex) > 0) return false;
  var candidates = [];
  for (var row = 0; row < boardSize; row++) for (var col = 0; col < boardSize; col++) {
    var tile = board[row] && board[row][col];
    if (tile && isPlayableCell(row, col) && !tile.blocker && !tile.collectible && !tile.special && !tile.dying) {
      candidates.push(tile);
    }
  }
  candidates.sort(function (a, b) {
    return gravityDownstreamRank(b.row, b.col) - gravityDownstreamRank(a.row, a.col) || a.col - b.col;
  });
  var fallback = candidates[0];
  for (var i = 0; i < candidates.length; i++) {
    var tile = candidates[i], oldType = tile.type;
    tile.type = objective.typeIndex;
    if (!createsImmediateMatch(tile.type, tile.col, tile.row)) return true;
    tile.type = oldType;
  }
  if (fallback) { fallback.type = objective.typeIndex; return true; }
  return false;
}
function auditAndRepairActiveObjectives(rebalanceMoves) {
  if (!levelConfig || !Array.isArray(levelConfig.objectives) || !board || !board.length) return [];
  var fixes = [];
  levelConfig.objectives.forEach(function (objective) {
    if (!objective || !(Number(objective.remaining) > 0)) return;
    if (objective.type === "crush") {
      var oldType = objective.typeIndex;
      if (seedCrushObjectiveTile(objective)) fixes.push("seed-crush:" + objective.typeIndex);
      else if (oldType !== objective.typeIndex) fixes.push("repair-crush-type:" + oldType + "->" + objective.typeIndex);
    }
    if (objective.type === "blocker") {
      var available = 0;
      for (var row = 0; row < boardSize; row++) for (var col = 0; col < boardSize; col++) {
        var tile = board[row] && board[row][col];
        if (tile && tile.blocker && tile.blocker.kind === objective.kind) {
          available += Math.max(1, Number(tile.blocker.hits) || 1);
        }
      }
      if (available < objective.remaining) {
        ensureBlockerObjectives();
        var after = 0;
        for (var rr = 0; rr < boardSize; rr++) for (var cc = 0; cc < boardSize; cc++) {
          var blockerTile = board[rr] && board[rr][cc];
          if (blockerTile && blockerTile.blocker && blockerTile.blocker.kind === objective.kind) {
            after += Math.max(1, Number(blockerTile.blocker.hits) || 1);
          }
        }
        if (after + (blockersPendingSpawn[objective.kind] || 0) < objective.remaining) {
          var reachable = after + (blockersPendingSpawn[objective.kind] || 0);
          fixes.push("clamp-blocker:" + objective.kind + ":" + objective.remaining + "->" + reachable);
          objective.remaining = reachable;
        } else fixes.push("spawn-blocker:" + objective.kind);
      }
    }
  });
  if (getRemainingBasketObjective() > 0) {
    // Never make a level easier by deleting blockers or converting drop goals
    // into crush goals. Permanent blockers are bypassed by collectible-only
    // diagonal gravity; an invalid remaining route is reported by the audit.
    reconcileCollectibleBaskets();
  }
  if (levelConfig.event && !(Number(levelConfig.timerSecs) > 0)) {
    levelConfig.timerSecs = Math.max(60, CFG.timerLevels.durations[CFG.timerLevels.durations.length - 1] || 180);
    fixes.push("restore-event-timer");
  }
  if (fixes.length) {
    // Runtime repairs may restore objective state, but must not grant extra moves:
    // difficulty tuning belongs to the generated level budget, not the bot.
    levelConfig.qaFixes = (levelConfig.qaFixes || []).concat(fixes);
    recalculateGoalsLeft();
    if (typeof document !== "undefined" && $("objectiveBar")) renderObjectives();
  }
  return fixes;
}
function spawnCollectibles() {
  remainingBasketObjective = getRemainingBasketObjective();
  basketsOnBoard = 0;
  basketsPendingSpawn = remainingBasketObjective;
  reconcileCollectibleBaskets();
}
function resolveBlockers(cleared) {
  var protectedKeys = {};
  var damaged = [];
  var seen = {};
  function damage(row, col) {
    if (row < 0 || row >= boardSize || col < 0 || col >= boardSize) return;
    var key = keyOf(row, col);
    if (seen[key] || blockerDamageSeen[key]) return;
    var tile = board[row][col];
    if (!tile || !tile.blocker) return;
    var kind = tile.blocker.kind;
    if (tile.blocker.indestructible && kind !== "bobber") {
      seen[key] = true;
      blockerDamageSeen[key] = true;
      protectedKeys[key] = true;
      return;
    }
    if (kind === "bobber") {
      if (!specialBlastHitKeys[key] || seen[key] || blockerDamageSeen[key]) return;
      seen[key] = true;
      blockerDamageSeen[key] = true;
      protectedKeys[key] = true;
      addBlastRing(col * tileSize + tileSize / 2, row * tileSize + tileSize / 2,
        BLOCKER_RING_COLORS.bobber, tileSize * 1.7);
      addJellyFishTargets(cleared, 1, "fish", { row: row, col: col }, {});
      addFloatText("BOBBER SPLASH!", col * tileSize + tileSize / 2,
        row * tileSize + tileSize / 2, "#8ffff5", Math.max(13, tileSize * 0.34));
      damaged.push({ row: row, col: col, kind: kind, removed: 0 });
      return;
    }
    seen[key] = true;
    blockerDamageSeen[key] = true;
    protectedKeys[key] = true;
    if (kind === "chocolate" || kind === "darkChocolate") chocolateClearedThisTurn = true;
    var hitMultiplier = blockerDamageMultiplierKeys[key] || blockerHitMultiplier;
    var removed = Math.min(Math.max(1, hitMultiplier), tile.blocker.hits);
    tile.blocker.hits -= removed;
    spawnPopFx(row, col, tile.type);
    addBlockerHitFx(row, col, kind, tile.blocker.hits <= 0);
    if (tile.blocker.hits <= 0) {
      var completedGroup = tile.blocker.group || null;
      var bonusSpecialKind = tile.blocker.specialKind || "";
      tile.blocker = null;
      if (kind === "licoriceShell") {
        tile.special = { kind: "color-bomb" };
        tile.dying = false;
        tile.alpha = 1;
        tile.scale = 1;
        addSpecialBirthFx(tile);
        addFloatText("COLOR BOMB!", col * tileSize + tileSize / 2,
          row * tileSize + tileSize / 2, "#ff80f5", Math.max(14, tileSize * 0.38));
      }
      if (kind === "bonbonBlitz" && bonusSpecialKind) {
        tile.special = { kind: bonusSpecialKind };
        tile.dying = false;
        tile.alpha = 1;
        tile.scale = 1;
        addSpecialBirthFx(tile);
        cleared[key] = true;
        delete protectedKeys[key];
        addFloatText("BONBON BLITZ!", col * tileSize + tileSize / 2,
          row * tileSize + tileSize / 2, "#fff1a8", Math.max(14, tileSize * 0.36));
      }
      if (kind === "cakeBomb" && completedGroup) {
        completedGroup.tilesLeft--;
        if (completedGroup.tilesLeft <= 0) cakeBoardClearPending = true;
      }
      if (kind === "rainbowChain") {
        var chainQueue = [[row, col]];
        var chainSeen = {};
        chainSeen[key] = true;
        while (chainQueue.length) {
          var chainPos = chainQueue.shift();
          [[-1,0],[1,0],[0,-1],[0,1]].forEach(function (step) {
            var nr = chainPos[0] + step[0], nc = chainPos[1] + step[1];
            if (nr < 0 || nr >= boardSize || nc < 0 || nc >= boardSize) return;
            var neighborKey = keyOf(nr, nc), neighbor = board[nr][nc];
            if (chainSeen[neighborKey] || !neighbor || !neighbor.blocker || neighbor.blocker.kind !== "rainbowChain") return;
            chainSeen[neighborKey] = true;
            cleared[neighborKey] = true;
            protectedKeys[neighborKey] = true;
            damaged.push({ row: nr, col: nc, kind: "rainbowChain", removed: neighbor.blocker.hits });
            neighbor.blocker = null;
            chainQueue.push([nr, nc]);
            addBlastRing(nc * tileSize + tileSize / 2, nr * tileSize + tileSize / 2,
              BLOCKER_RING_COLORS.rainbowChain, tileSize * 1.1);
          });
        }
      }
      if (kind === "bubblegum") {
        for (var br = row - 1; br <= row + 1; br++) {
          for (var bc = col - 1; bc <= col + 1; bc++) {
            if (br >= 0 && br < boardSize && bc >= 0 && bc < boardSize) {
              var burstKey = keyOf(br, bc);
              cleared[burstKey] = true;
              bubblegumBurstKeys[burstKey] = true;
            }
          }
        }
      }
      if (kind === "magicMixer") {
        addDelayedBlastRing(0.16, col * tileSize + tileSize / 2, row * tileSize + tileSize / 2,
          BLOCKER_RING_COLORS.magicMixer, tileSize * 2.5);
        for (var mr = row - 2; mr <= row + 2; mr++) {
          for (var mc = col - 2; mc <= col + 2; mc++) {
            if (mr >= 0 && mr < boardSize && mc >= 0 && mc < boardSize) {
              var mixerKey = keyOf(mr, mc);
              cleared[mixerKey] = true;
              blockerDamageMultiplierKeys[mixerKey] = 2;
            }
          }
        }
        addFloatText("DOUBLE WRAPPED BLAST!", col * tileSize + tileSize / 2,
          row * tileSize + tileSize / 2, "#8dffcf", Math.max(14, tileSize * 0.36));
      }
      if (kind === "jellyJar") {
        for (var jr = row - 1; jr <= row + 1; jr++) {
          for (var jc = col - 1; jc <= col + 1; jc++) {
            if (jr < 0 || jr >= boardSize || jc < 0 || jc >= boardSize) continue;
            var jarKey = keyOf(jr, jc);
            cleared[jarKey] = true;
            var jarNeighbor = board[jr][jc];
            if ((jr !== row || jc !== col) && jarNeighbor && !jarNeighbor.blocker &&
                !jarNeighbor.collectible && !jarNeighbor.special) {
              placeBlocker(jarNeighbor, "jelly");
              protectedKeys[jarKey] = true;
              blockerDamageSeen[jarKey] = true;
            }
          }
        }
        addFloatText("JELLY SPLASH!", col * tileSize + tileSize / 2,
          row * tileSize + tileSize / 2, "#ff9cd2", Math.max(14, tileSize * 0.36));
      }
      if (kind === "candyCobra") {
        addCobraSlitherFx(row, col);
        addBlastBeam(col * tileSize + tileSize / 2, row * tileSize + tileSize / 2,
          col * tileSize + tileSize / 2, boardPixel, BLOCKER_RING_COLORS.candyCobra);
        for (var cobraRow = row + 1; cobraRow < boardSize; cobraRow++) {
          var trailTile = board[cobraRow][col];
          if (!trailTile || !trailTile.blocker) continue;
          if (trailTile.blocker.kind === "bobber") break;
          var trailKey = keyOf(cobraRow, col);
          var trailKind = trailTile.blocker.kind;
          var trailHits = trailTile.blocker.hits;
          var trailGroup = trailTile.blocker.group;
          trailTile.blocker = null;
          addBlockerHitFx(cobraRow, col, trailKind, true);
          blockerDamageSeen[trailKey] = true;
          protectedKeys[trailKey] = true;
          if (trailKind === "cakeBomb" && trailGroup) {
            trailGroup.tilesLeft--;
            if (trailGroup.tilesLeft <= 0) cakeBoardClearPending = true;
          }
          damaged.push({ row: cobraRow, col: col, kind: trailKind, removed: trailHits });
          addBlastRing(col * tileSize + tileSize / 2, cobraRow * tileSize + tileSize / 2,
            BLOCKER_RING_COLORS.candyCobra, tileSize * 1.2);
        }
        addFloatText("COBRA TRAIL CLEARED!", col * tileSize + tileSize / 2,
          boardPixel * 0.15, "#9dff78", Math.max(14, tileSize * 0.34));
      }
      addBlastRing(
        col * tileSize + tileSize / 2,
        row * tileSize + tileSize / 2,
        BLOCKER_RING_COLORS[kind] || "#ffffff",
        tileSize * 1.45
      );
      sfx("match_sound");
    }
    damaged.push({ row: row, col: col, kind: kind, removed: removed });
  }

  Object.keys(cleared).forEach(function (key) {
    var pos = splitKey(key);
    damage(pos.row, pos.col);
  });
  Object.keys(cleared).forEach(function (key) {
    var pos = splitKey(key);
    if (bubblegumBurstKeys[key]) return;
    damage(pos.row - 1, pos.col);
    damage(pos.row + 1, pos.col);
    damage(pos.row, pos.col - 1);
    damage(pos.row, pos.col + 1);
  });

  syncBoardLayers();
  return { protectedKeys: protectedKeys, damaged: damaged };
}
function mergeBlockerResults(agg, res) {
  res.damaged.forEach(function (event) { agg.damaged.push(event); });
  Object.keys(res.protectedKeys).forEach(function (key) { agg.protectedKeys[key] = true; });
}

function computeMatchGroups(preferredKeys, swapAxis) {
  return GAME_ENGINE.computeMatchGroups(board, {
    size: boardSize,
    width: BOARD_WIDTH,
    topology: boardGeometry,
    fences: boardFences,
    isMatchable: isMatchableTile,
    spawnCellUsable: spawnCellUsable,
    preferredKeys: preferredKeys || null,
    swapAxis: swapAxis || null
  });
}
function computeMatchInfo(preferredKeys, swapAxis) {
  return computeMatchGroups(preferredKeys || null, swapAxis || null);
}
function findMatches() {
  return computeMatchInfo().matched;
}
function matchTouchesTiles(matched, a, b, previousMatches) {
  if (!matched || !a || !b ||
      (!matched[keyOf(a.row, a.col)] && !matched[keyOf(b.row, b.col)])) return false;
  if (!previousMatches) return true;
  return Object.keys(matched).some(function (key) { return !previousMatches[key]; });
}
function wouldSwapCreateMatch(a, b, previousMatches) {
  return GAME_ENGINE.wouldSwapCreateMatch(board, a, b, previousMatches, {
    size: boardSize, width: BOARD_WIDTH, topology: boardGeometry, fences: boardFences,
    isMatchable: isMatchableTile
  });
}
function wouldSwapMoveCreateMatch(a, b, previousMatches) {
  return GAME_ENGINE.wouldSwapMoveCreateMatch(board, a, b, previousMatches, {
    size: boardSize, width: BOARD_WIDTH, topology: boardGeometry, fences: boardFences,
    isMatchable: isMatchableTile
  });
}
function initBoard() {
  var attempts = 0;
  while (attempts < 120) {
    attempts++;
    board = [];
    var pool = balancedTypePool();
    var idx = 0;
    for (var r = 0; r < boardSize; r++) {
      board[r] = [];
      for (var c = 0; c < boardSize; c++) {
        if (!isPlayableCell(r, c)) { board[r][c] = null; continue; }
        var t = pool[idx++ % pool.length];
        board[r][c] = makeTile(t, r, c, false);
      }
    }
    var info = computeMatchInfo();
    if (Object.keys(info.matched).length === 0 && hasPossibleMove()) {
      var present = {};
      board.forEach(function (row) { row.forEach(function (tile) { if (tile) present[tile.type] = true; }); });
      if (Object.keys(present).length === levelConfig.typeCount) { validateBoardVisuals(); syncBoardLayers(); return; }
    }
  }
  board = [];
  for (var r2 = 0; r2 < boardSize; r2++) {
    board[r2] = [];
    for (var c2 = 0; c2 < boardSize; c2++) {
      if (!isPlayableCell(r2, c2)) { board[r2][c2] = null; continue; }
      var tileType;
      do { tileType = randInt(levelConfig.typeCount); } while (createsImmediateMatch(tileType, c2, r2));
      board[r2][c2] = makeTile(tileType, r2, c2, false);
    }
  }
  validateBoardVisuals();
  syncBoardLayers();
}
function randomTypeAvoiding(col, row) {
  var t;
  var guard = 0;
  do {
    t = randInt(levelConfig.typeCount);
    guard++;
  } while (guard < 30 && createsImmediateMatch(t, col, row));
  return t;
}
function hasPossibleMove() {
  var previousMatches = computeMatchInfo().matched;
  var fourDirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];
  for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) {
      var specialTile = board[r][c];
      if (specialTile && isColorBomb(specialTile) && !specialTile.blocker) {
        for (var sd = 0; sd < fourDirs.length; sd++) {
          var nr = r + fourDirs[sd][0];
          var nc = c + fourDirs[sd][1];
          if (nr >= 0 && nr < boardSize && nc >= 0 && nc < boardSize &&
              !hasFenceBetween({ row: r, col: c }, { row: nr, col: nc })) {
            var neighbor = board[nr][nc];
            if (canSwapTile(neighbor) && !isBlockedSpecial(neighbor)) {
              return true;
            }
          }
        }
      }
    }
  }
  var dirs = [[0, 1], [1, 0]];
  for (var row = 0; row < boardSize; row++) {
    for (var col = 0; col < boardSize; col++) {
      var a = board[row][col];
      if (!canSwapTile(a) || isBlockedSpecial(a)) continue;
      for (var d = 0; d < dirs.length; d++) {
        var nr2 = row + dirs[d][0];
        var nc2 = col + dirs[d][1];
        if (nr2 >= boardSize || nc2 >= boardSize || hasFenceBetween({ row: row, col: col }, { row: nr2, col: nc2 })) continue;
        var b = board[nr2][nc2];
        if (!canSwapTile(b) || isBlockedSpecial(b)) continue;
        if (!(isCollectible(a) || isCollectible(b)) && (isRocketOrBomb(a) || isRocketOrBomb(b))) return true;
        if (wouldSwapMoveCreateMatch(a, b, previousMatches)) return true;
      }
    }
  }
  return false;
}
function findHintMove() {
  var previousMatches = computeMatchInfo().matched;
  var dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  var row, col, d, nr, nc, a, b, tmp, found;
  for (row = 0; row < boardSize; row++) {
    for (col = 0; col < boardSize; col++) {
      a = board[row][col];
      if (!canSwapTile(a) || isBlockedSpecial(a)) continue;
      for (d = 0; d < dirs.length; d++) {
        nr = row + dirs[d][0];
        nc = col + dirs[d][1];
        if (nr < 0 || nr >= boardSize || nc < 0 || nc >= boardSize ||
            hasFenceBetween({ row: row, col: col }, { row: nr, col: nc })) continue;
        b = board[nr][nc];
        if (!canSwapTile(b) || isBlockedSpecial(b)) continue;
        if (!(isCollectible(a) || isCollectible(b)) &&
            (isColorBomb(a) || isColorBomb(b) || isRocketOrBomb(a) || isRocketOrBomb(b)) &&
            !isBlockedSpecial(a) && !isBlockedSpecial(b)) {
          return { a: a, b: b };
        }
        found = wouldSwapMoveCreateMatch(a, b, previousMatches);
        if (found) return { a: a, b: b };
      }
    }
  }
  return null;
}
function swapTiles(a, b) {
  if (!GAME_ENGINE.swapTiles(board, a, b)) return false;
  if (!HEADLESS_MODE) {
    setTargets(a);
    setTargets(b);
    syncBoardLayers();
  }
  return true;
}
function setTargets(tile) {
  if (HEADLESS_MODE) return;
  tile.tx = tile.col * tileSize;
  tile.ty = tile.row * tileSize;
}

function chooseJellyTarget(origin, used) {
  var objectiveTargets = [], blockerTargets = [], specialTargets = [], candyTargets = [];
  var crushObjectives = levelConfig && levelConfig.objectives ? levelConfig.objectives.filter(function (o) {
    return o.type === "crush" && o.remaining > 0;
  }) : [];
  for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) {
      var tile = board[r][c], key = keyOf(r, c);
      if (!tile || key === keyOf(origin.row, origin.col) || used[key] || tile.collectible || tile.dying) continue;
      if (tile.type >= 0 && crushObjectives.some(function (o) { return o.typeIndex === tile.type; })) objectiveTargets.push(tile);
      else if (tile.blocker) blockerTargets.push(tile);
      else if (tile.type >= 0 && tile.special) specialTargets.push(tile);
      else if (tile.type >= 0) candyTargets.push(tile);
    }
  }
  var pool = objectiveTargets.length ? objectiveTargets : blockerTargets.length ? blockerTargets :
    specialTargets.length ? specialTargets : candyTargets;
  return pool.length ? pool[randInt(pool.length)] : null;
}
function addJellyFishTargets(cleared, count, style, origin, used) {
  var selected = used || {};
  for (var i = 0; i < count; i++) {
    var source = origin || { row: Math.floor(boardSize / 2), col: Math.floor(boardSize / 2) };
    var target = chooseJellyTarget(source, selected);
    if (!target) break;
    var key = keyOf(target.row, target.col);
    selected[key] = true;
    specialBlastHitKeys[key] = true;
    addBlastBeam(source.col * tileSize + tileSize / 2, source.row * tileSize + tileSize / 2,
      target.col * tileSize + tileSize / 2, target.row * tileSize + tileSize / 2, "#54edff");
    if (style === "striped") {
      var horizontalStripe = randomUnit() < 0.5;
      addJellyFishFlight(source, target, horizontalStripe ? "striped-h" : "striped-v");
      if (horizontalStripe) addFencedRowKeys(cleared, target.row, target.col);
      else addFencedColumnKeys(cleared, target.row, target.col);
    } else if (style === "wrapped") {
      addJellyFishFlight(source, target, "wrapped");
      for (var r = target.row - 1; r <= target.row + 1; r++) {
        for (var c = target.col - 1; c <= target.col + 1; c++) {
          if (r >= 0 && r < boardSize && c >= 0 && c < boardSize) {
            var blastKey = keyOf(r, c);
            cleared[blastKey] = true;
            specialBlastHitKeys[blastKey] = true;
          }
        }
      }
    } else {
      addJellyFishFlight(source, target, "fish");
      cleared[key] = true;
    }
  }
}
function addFencedRowKeys(cleared, row, col) {
  getSpecialLineCells(row, col, true).forEach(function (cell) {
    var key = keyOf(cell.row, cell.col);
    cleared[key] = true;
    specialBlastHitKeys[key] = true;
  });
}
function addFencedColumnKeys(cleared, row, col) {
  getSpecialLineCells(row, col, false).forEach(function (cell) {
    var key = keyOf(cell.row, cell.col);
    cleared[key] = true;
    specialBlastHitKeys[key] = true;
  });
}
function expandSpecials(cleared, protectedKeys, preTriggered) {
  var triggered = preTriggered instanceof Set ? preTriggered : new Set(preTriggered || []);
  var queue = [];
  var fishTargetsUsed = {};
  Object.keys(cleared).forEach(function (key) {
    var pos = splitKey(key), tile = board[pos.row] && board[pos.row][pos.col];
    if (tile && tile.special && tile.special.kind === "jelly-fish") fishTargetsUsed[key] = true;
  });
  function enqueueTile(tile) {
    if (!tile || !tile.special || tile.blocker) return;
    var key = keyOf(tile.row, tile.col);
    if (triggered.has(key)) return;
    if (protectedKeys && protectedKeys[key]) return;
    queue.push(tile);
  }
  function addKey(row, col) {
    if (row < 0 || row >= boardSize || col < 0 || col >= boardSize) return;
    var tile = board[row][col];
    if (tile && tile.collectible && !tile.blocker) return;
    var key = keyOf(row, col);
    specialBlastHitKeys[key] = true;
    if (!cleared[key]) {
      cleared[key] = true;
      enqueueTile(board[row][col]);
    }
  }
  Object.keys(cleared).forEach(function (key) {
    if (protectedKeys && protectedKeys[key]) return;
    var pos = splitKey(key);
    enqueueTile(board[pos.row][pos.col]);
  });

  while (queue.length) {
    var tile = queue.shift();
    if (!tile || !tile.special || tile.blocker) continue;
    var tileKey = keyOf(tile.row, tile.col);
    if (triggered.has(tileKey)) continue;
    if (protectedKeys && protectedKeys[tileKey]) continue;
    triggered.add(tileKey);

    var cx = tile.col * tileSize + tileSize / 2;
    var cy = tile.row * tileSize + tileSize / 2;
    var kind = tile.special.kind;
    tile.special = null;

    if (kind === "rocket-h") {
      playSynthChime([600,900,1200], { waveform: "triangle", duration: 0.09, gap: 0.025, volume: 0.55, fallback: "combo_sound" });
      addSpecialLineBeam(tile.row, tile.col, true, "#fff3c4");
      for (var left = tile.col; left >= 0; left--) {
        if (left < tile.col && hasFenceBetween({ row: tile.row, col: left }, { row: tile.row, col: left + 1 })) break;
        addKey(tile.row, left);
        if (blocksSpecialBeamAt(tile.row, left)) break;
      }
      for (var right = tile.col + 1; right < boardSize; right++) {
        if (hasFenceBetween({ row: tile.row, col: right - 1 }, { row: tile.row, col: right })) break;
        addKey(tile.row, right);
        if (blocksSpecialBeamAt(tile.row, right)) break;
      }
    } else if (kind === "rocket-v") {
      playSynthChime([600,900,1200], { waveform: "triangle", duration: 0.09, gap: 0.025, volume: 0.55, fallback: "combo_sound" });
      addSpecialLineBeam(tile.row, tile.col, false, "#fff3c4");
      for (var up = tile.row; up >= 0; up--) {
        if (up < tile.row && hasFenceBetween({ row: up, col: tile.col }, { row: up + 1, col: tile.col })) break;
        addKey(up, tile.col);
        if (blocksSpecialBeamAt(up, tile.col)) break;
      }
      for (var down = tile.row + 1; down < boardSize; down++) {
        if (hasFenceBetween({ row: down - 1, col: tile.col }, { row: down, col: tile.col })) break;
        addKey(down, tile.col);
        if (blocksSpecialBeamAt(down, tile.col)) break;
      }
    } else if (kind === "bomb" || kind === "wrapped") {
      playSynthChime([210,140,70], { waveform: "triangle", duration: 0.13, gap: 0.025, volume: 0.65, fallback: "combo_sound" });
      var rad = kind === "wrapped" ? 1 : CFG.boosters.bombRadius;
      addBlastRing(cx, cy, "#ff8a3d", tileSize * 2.2);
      if (kind === "wrapped") addDelayedBlastRing(0.17, cx, cy, "#ffe078", tileSize * 2.8);
      for (var rr = tile.row - rad; rr <= tile.row + rad; rr++) {
        for (var cc = tile.col - rad; cc <= tile.col + rad; cc++) addKey(rr, cc);
      }
    } else if (kind === "jelly-fish") {
      var target = chooseJellyTarget(tile, fishTargetsUsed);
      if (target) {
        fishTargetsUsed[keyOf(target.row, target.col)] = true;
        addJellyFishFlight(tile, target, "fish");
        addBlastBeam(cx, cy, target.col * tileSize + tileSize / 2,
          target.row * tileSize + tileSize / 2, "#54edff");
        addKey(target.row, target.col);
        addBlastRing(target.col * tileSize + tileSize / 2, target.row * tileSize + tileSize / 2,
          "#54edff", tileSize * 1.3);
      }
    } else if (kind === "color-bomb") {
      addBlastRing(cx, cy, "#ff66ff", tileSize * 2.6);
      addColorBombBeams(tile, tile.type);
      for (var r2 = 0; r2 < boardSize; r2++) {
        for (var c2 = 0; c2 < boardSize; c2++) {
          var t = board[r2][c2];
          if (t && t.type === tile.type) addKey(r2, c2);
        }
      }
    }
  }
  return triggered;
}
function startResolve(useSwapPreference) {
  cascadeCount = 0;
  gameState = "clear";
  phaseTimer = 0;
  stalledBoardState = "";
  stalledBoardStateTimer = 0;
  processClearPhase(useSwapPreference);
}
function spawnClearFx(clearKeys, creations, gained, fusionKeys) {
  var sumX = 0, sumY = 0, counted = 0;
  clearKeys.forEach(function (key) {
    var pos = splitKey(key);
    var tile = board[pos.row] && board[pos.row][pos.col];
    if (!tile) return;
    if (!creations[key] && !(fusionKeys && fusionKeys[key])) spawnPopFx(pos.row, pos.col, Math.max(0, tile.type));
    sumX += pos.col * tileSize + tileSize / 2;
    sumY += pos.row * tileSize + tileSize / 2;
    counted++;
  });
  if (counted > 0) {
    addFloatText("+" + gained, sumX / counted, sumY / counted, "#ffe14d", Math.max(16, tileSize * 0.62));
  }
  if (clearKeys.length >= CFG.feedback.bigClearThreshold) {
    addShake(clamp(clearKeys.length / (boardSize * 2), 0.6, 1.8));
  }
}
function expandCakeBombBoard(cleared) {
  if (!cakeBoardClearPending) return;
  cakeBoardClearPending = false;
  for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) cleared[keyOf(r, c)] = true;
  }
}
function scheduleComboHitStop(clearCount) {
  if (!settings || !settings.resolution || settings.resolution.quality !== "high" || isConstrainedDevice()) return;
  var threshold = CFG.feedback.hitStopThreshold || 15;
  if (clearCount >= threshold) {
    hitStopRemaining = Math.max(hitStopRemaining, (CFG.feedback.hitStopMs || 50) / 1000);
  }
}
var pendingAutoSpecials = [];
function processClearPhase(useSwapPreference) {
  bubblegumBurstKeys = {};
  blockerDamageSeen = {};
  blockerDamageMultiplierKeys = {};
  specialBlastHitKeys = {};
  blockerHitMultiplier = 1;
  var info = computeMatchInfo(useSwapPreference ? lastSwapKeys : null, useSwapPreference ? lastSwapAxis : null);
  lastSwapKeys = null;
  lastSwapAxis = null;
  var matched = info.matched;
  var keys = Object.keys(matched);
  if (keys.length === 0) {
    endResolution();
    return;
  }
  var stripedCreated = 0;
  var colorBombsCreated = 0;
  Object.keys(info.creations).forEach(function (key) {
    var specialKind = info.creations[key] && info.creations[key].kind;
    if (specialKind === "rocket-h" || specialKind === "rocket-v") stripedCreated++;
    if (specialKind === "color-bomb") colorBombsCreated++;
  });
  updateDailyTaskProgress("clear", keys.length);
  updateDailyTaskProgress("special", Object.keys(info.creations).length);
  updateChocolateBoxProgress("clear", keys.length);
  updateChocolateBoxProgress("striped", stripedCreated);
  updateChocolateBoxProgress("colorbomb", colorBombsCreated);
  cascadeCount++;
  var cleared = {};
  keys.forEach(function (key) { cleared[key] = true; });

  var agg = { protectedKeys: {}, damaged: [] };
  mergeBlockerResults(agg, resolveBlockers(cleared));
  expandCakeBombBoard(cleared);
  expandSpecials(cleared, agg.protectedKeys, null);
  mergeBlockerResults(agg, resolveBlockers(cleared));
  if (cakeBoardClearPending) {
    expandCakeBombBoard(cleared);
    mergeBlockerResults(agg, resolveBlockers(cleared));
  }
  for (var chainPass = 0; chainPass < boardSize * boardSize; chainPass++) {
    var previousClearCount = Object.keys(cleared).length;
    expandCakeBombBoard(cleared);
    expandSpecials(cleared, agg.protectedKeys, null);
    mergeBlockerResults(agg, resolveBlockers(cleared));
    if (Object.keys(cleared).length === previousClearCount && !cakeBoardClearPending) break;
  }

  var protectedKeys = agg.protectedKeys;
  var clearKeys = Object.keys(cleared);
  var fusionKeys = {};
  info.groups.forEach(function(group) {
    var creation = group.spawnKey && info.creations[group.spawnKey];
    if (!creation || protectedKeys[group.spawnKey] ||
        ["rocket-h","rocket-v","bomb","wrapped"].indexOf(creation.kind) < 0) return;
    var target = splitKey(group.spawnKey);
    group.cells.forEach(function(cell) {
      var tile = board[cell.row] && board[cell.row][cell.col];
      if (cell.key === group.spawnKey || protectedKeys[cell.key] || !tile || tile.collectible) return;
      tile.fusion = { x: tile.x, y: tile.y, tx: target.col * tileSize, ty: target.row * tileSize };
      fusionKeys[cell.key] = true;
    });
  });
  var gained = clearKeys.length * CFG.board.matchScore * Math.round(1 + (cascadeCount - 1) * CFG.board.cascadeBonus);
  scheduleComboHitStop(clearKeys.length);
  score += gained;
  spawnClearFx(clearKeys, info.creations, gained, fusionKeys);
  triggerComboBanner();
  updateObjectiveProgress(clearKeys, agg.damaged, protectedKeys, info.creations);

  clearKeys.forEach(function (key) {
    if (info.creations[key]) return;
    if (protectedKeys[key]) return;
    var pos = splitKey(key);
    var tile = board[pos.row] && board[pos.row][pos.col];
    if (tile && !tile.collectible) { tile.dying = true; tile.clearAge = 0; }
  });
  Object.keys(info.creations).forEach(function (key) {
    if (protectedKeys[key]) return;
    var pos = splitKey(key);
    var tile = board[pos.row] && board[pos.row][pos.col];
    if (tile && !tile.blocker && !tile.collectible) {
      tile.dying = false;
      tile.alpha = 1;
      tile.scale = 1;
      tile.special = info.creations[key];
      addSpecialBirthFx(tile);
      if (["rocket-h","rocket-v","bomb","wrapped"].indexOf(tile.special.kind) >= 0)
        pendingAutoSpecials.push(key);
    }
  });
  if (sugarCrushActive) playSugarCrushClearSfx();
  else if (cascadeCount === 1) playMatchClearSfx();
  syncBoardLayers();
  updateHudStats();
}
function applyConveyorBelts() {
  if (!boardMechanics || !boardMechanics.conveyors.length) return;
  boardMechanics.conveyorTurns = (boardMechanics.conveyorTurns || 0) + 1;
  boardMechanics.conveyors.forEach(function (belt) {
    var path = belt.path;
    if (!path || path.length < 2) path = compileConveyorPath(belt.row, belt.direction);
    if (!path || path.length < 2 || belt.closed === false) return;

    // Snapshot first; decisions are made from the same board state, then written
    // together so a candy can never be overwritten by the one ahead of it.
    var snapshot = [];
    var move = [];
    var destination = [];
    for (var i = 0; i < path.length; i++) {
      var sourceIndex = path[i];
      var sourceRow = Math.floor(sourceIndex / BOARD_WIDTH), sourceCol = sourceIndex % BOARD_WIDTH;
      snapshot[i] = board[sourceRow] && board[sourceRow][sourceCol] || null;
      move[i] = false;
      var targetIndex = -1;
      if (i + 1 < path.length) targetIndex = path[i + 1];
      else if (belt.portalTransfer && belt.portalExit >= 0) targetIndex = belt.portalExit;
      else if (belt.closed !== false) targetIndex = path[0];
      destination[i] = targetIndex;
    }

    var portalIndex = belt.portalTransfer ? path.length - 1 : -1;
    var allCellsCycle = portalIndex < 0 && belt.closed !== false;
    if (allCellsCycle) {
      for (var full = 0; full < path.length; full++) {
        if (!snapshot[full] || isImmovable(snapshot[full])) { allCellsCycle = false; break; }
      }
    }
    if (allCellsCycle) {
      // A completely occupied, unblocked loop has no vacancy to propagate;
      // rotate its immutable snapshot exactly one cell.
      for (var cycleMove = 0; cycleMove < path.length; cycleMove++) move[cycleMove] = true;
    } else {
      // Seed the move set with candies next to an empty destination, then
      // propagate backwards through tiles that are themselves moving out.
      var changed = true;
      while (changed) {
        changed = false;
        for (var candidateIndex = path.length - 1; candidateIndex >= 0; candidateIndex--) {
          var candidate = snapshot[candidateIndex];
          var target = destination[candidateIndex];
          if (!candidate || move[candidateIndex] || isImmovable(candidate) || target < 0) continue;
          var targetRow = Math.floor(target / BOARD_WIDTH), targetCol = target % BOARD_WIDTH;
          if (!isPlayableCell(targetRow, targetCol)) continue;
          var targetTile = board[targetRow] && board[targetRow][targetCol];
          if (targetTile && isImmovable(targetTile)) continue;
          var targetPathIndex = path.indexOf(target);
          var targetWillMove = targetPathIndex >= 0 && move[targetPathIndex];
          if (!targetTile || targetWillMove) {
            move[candidateIndex] = true;
            changed = true;
          }
        }
      }
    }

    // Atomic write: clear every moving source before placing any destination.
    for (var clearIndex = 0; clearIndex < path.length; clearIndex++) {
      if (!move[clearIndex]) continue;
      var clearCell = path[clearIndex];
      board[Math.floor(clearCell / BOARD_WIDTH)][clearCell % BOARD_WIDTH] = null;
    }
    for (var writeIndex = 0; writeIndex < path.length; writeIndex++) {
      if (!move[writeIndex]) continue;
      var destIndex = destination[writeIndex];
      var destRow = Math.floor(destIndex / BOARD_WIDTH), destCol = destIndex % BOARD_WIDTH;
      var movedTile = snapshot[writeIndex];
      board[destRow][destCol] = movedTile;
      movedTile.row = destRow;
      movedTile.col = destCol;
      if (belt.portalTransfer && writeIndex === portalIndex) {
        addBlastRing(path[writeIndex] % BOARD_WIDTH * tileSize + tileSize / 2,
          Math.floor(path[writeIndex] / BOARD_WIDTH) * tileSize + tileSize / 2, "#5ef6ff", tileSize * 0.75);
        addBlastRing(destCol * tileSize + tileSize / 2, destRow * tileSize + tileSize / 2,
          "#5ef6ff", tileSize * 0.75);
        movedTile.x = destCol * tileSize;
        movedTile.y = destRow * tileSize;
        movedTile.teleportTimer = 0.38;
        movedTile.portalArrival = true;
      }
      setTargets(movedTile);
    }

    if (belt.delivery && !belt.delivery.complete && boardMechanics.conveyorTurns >= belt.delivery.turns) {
      var deliveryTiles = [];
      for (var d = 0; d < belt.delivery.kinds.length; d++) {
        var found = null;
        for (var dr = 0; dr < boardSize && !found; dr++) for (var dc = 0; dc < boardSize; dc++) {
          var deliveryCandidate = board[dr] && board[dr][dc];
          if (deliveryCandidate && deliveryCandidate.deliveryBlueprint === belt.delivery.id &&
              deliveryCandidate.special && deliveryCandidate.special.kind === belt.delivery.kinds[d]) {
            found = deliveryCandidate;
            break;
          }
        }
        if (!found) break;
        deliveryTiles.push(found);
      }
      var delivered = deliveryTiles.length === 2;
      for (var dockIndex = 0; dockIndex < deliveryTiles.length && delivered; dockIndex++) {
        var dockCell = belt.delivery.dock[dockIndex];
        var dockRow = Math.floor(dockCell / BOARD_WIDTH), dockCol = dockCell % BOARD_WIDTH;
        var dockTile = board[dockRow] && board[dockRow][dockCol];
        if (!dockTile || (dockTile.blocker && dockTile.blocker.kind !== "jelly") || dockTile.collectible) {
          delivered = false;
          break;
        }
        if (deliveryTiles[dockIndex] !== dockTile) swapTiles(deliveryTiles[dockIndex], dockTile);
      }
      if (delivered) {
        belt.delivery.complete = true;
        addBlastRing(belt.delivery.dock[0] % BOARD_WIDTH * tileSize + tileSize / 2,
          Math.floor(belt.delivery.dock[0] / BOARD_WIDTH) * tileSize + tileSize / 2,
          "#ffe76b", tileSize * 1.1);
        showToast("Conveyor delivery: combo candies docked!");
      }
    }
  });
  syncBoardLayers();
}
function applyTeleporterPairs() {
  boardMechanics.teleporters.forEach(function (pair) {
    // Conveyor portal pairs are already represented by the belt's precompiled
    // route (last cell to first); do not swap their occupants a second time.
    if (pair.beltPortal || pair.gravityRoute) return;
    var a = tileAt(pair.a.row, pair.a.col), b = tileAt(pair.b.row, pair.b.col);
    if (!a || !b || a.blocker || b.blocker || isImmovable(a) || isImmovable(b) || a.collectible || b.collectible) return;
    addBlastRing(pair.a.col * tileSize + tileSize / 2, pair.a.row * tileSize + tileSize / 2, "#5ef6ff", tileSize * 0.9);
    addBlastRing(pair.b.col * tileSize + tileSize / 2, pair.b.row * tileSize + tileSize / 2, "#5ef6ff", tileSize * 0.9);
    swapTiles(a, b);
    a.teleportTimer = 0.38;
    b.teleportTimer = 0.38;
  });
  syncBoardLayers();
}
function gravityVector(direction) {
  return GAME_ENGINE.gravityVector(direction);
}
function spawnFromGravityEdge(row, col, direction) {
  var tile = spawnTileFromColumn(col, row);
  if (direction === GRAVITY_UP) tile.y = (boardSize + 1) * tileSize;
  else if (direction === GRAVITY_LEFT) tile.x = (boardSize + 1) * tileSize;
  else if (direction === GRAVITY_RIGHT) tile.x = -(boardSize + 1) * tileSize;
  return tile;
}
function hasIncomingPortalTile(index) {
  return GAME_ENGINE.hasIncomingPortalTile(boardEngineState(), board, index);
}
function gravityDestination(row, col, direction) {
  return GAME_ENGINE.gravityDestination(boardEngineState(), row, col, direction);
}
function hasPlayableUpstreamAcrossGap(row, col, direction) {
  return GAME_ENGINE.hasPlayableUpstreamAcrossGap(boardEngineState(), row, col, direction);
}
function applyGravityAndRefill() {
  var state = boardEngineState();
  var result = GAME_ENGINE.applyGravityAndRefill(state, {
    isImmovable: isImmovable,
    isGravityBarrier: isGravityBarrier,
    collectibleGravityDestination: collectibleGravityDestination,
    spawnTile: function (row, col) { return spawnTileFromColumn(col, row); }
  });
  result.moves.forEach(function (move) {
    var tile = move.tile;
    if (move.portal) {
      if (!HEADLESS_MODE) {
        addBlastRing(move.fromCol * tileSize + tileSize / 2, move.fromRow * tileSize + tileSize / 2,
          "#5ef6ff", tileSize * 0.7);
        addBlastRing(move.col * tileSize + tileSize / 2, move.row * tileSize + tileSize / 2,
          "#5ef6ff", tileSize * 0.7);
        tile.x = move.col * tileSize;
        tile.y = move.row * tileSize;
        tile.teleportTimer = 0.38;
        tile.portalArrival = true;
      }
    } else if (!HEADLESS_MODE) tile.landingPending = true;
  });
  result.moves.forEach(function (move) { setTargets(move.tile); });
  result.spawns.forEach(function (spawn) {
    var tile = spawn.tile, direction = spawn.direction;
    if (!HEADLESS_MODE) {
      if (direction === GRAVITY_UP) tile.y = (boardSize + 1) * tileSize;
      else if (direction === GRAVITY_LEFT) tile.x = (boardSize + 1) * tileSize;
      else if (direction === GRAVITY_RIGHT) tile.x = -(boardSize + 1) * tileSize;
      if (tile.special) addSpecialBirthFx(tile);
      setTargets(tile);
    }
  });
  if (Object.keys(blockersPendingSpawn).some(function (kind) { return blockersPendingSpawn[kind] > 0; })) {
    ensureBlockerObjectives();
  }
  reconcileCollectibleBaskets();
  auditAndRepairActiveObjectives();
}
function finishClearAndDrop() {
  for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) {
      if (board[r][c] && board[r][c].dying) board[r][c] = null;
    }
  }
  if (pendingAutoSpecials.length) {
    var auto = {};
    pendingAutoSpecials.forEach(function(key) {
      var p = splitKey(key), tile = board[p.row] && board[p.row][p.col];
      if (tile && tile.special && !tile.blocker) auto[key] = true;
    });
    pendingAutoSpecials = [];
    if (Object.keys(auto).length) { clearCustom(auto, null, false, true); return; }
  }
  applyGravityAndRefill();
  if (!HEADLESS_MODE) syncBoardLayers();
  gameState = "fall";
  phaseTimer = 0;
}
function collectBottomItems() {
  var collected = false;
  for (var row = 0; row < boardSize; row++) {
    for (var col = 0; col < boardSize; col++) {
      var tile = board[row] && board[row][col];
      if (!tile || !tile.collectible || tile.blocker) continue;
      var direction = boardLayers ? boardLayers.gravity[boardIndex(row, col)] : GRAVITY_DOWN;
      if (collectibleGravityDestination(row, col, direction)) continue;
      board[row][col] = null;
      collected = true;
      addBlastRing(
        col * tileSize + tileSize / 2,
        row * tileSize + tileSize / 2,
        "#ffe14d",
        tileSize * 1.5
      );
      addFloatText(
        "Collected!",
        col * tileSize + tileSize / 2,
        row * tileSize + tileSize / 2,
        "#ffe14d",
        Math.max(14, tileSize * 0.45)
      );
      for (var i = 0; i < levelConfig.objectives.length; i++) {
        var objective = levelConfig.objectives[i];
        if ((objective.type === "collect" && tile.itemType !== "rainbow") ||
            (objective.type === "rainbow" && tile.itemType === "rainbow")) {
          if (objective.remaining > 0) objective.remaining--;
        }
      }
      sfx("combo_sound");
    }
  }
  if (collected) {
    reconcileCollectibleBaskets();
    auditAndRepairActiveObjectives();
    recalculateGoalsLeft();
    if (typeof document !== "undefined" && $("targetText") && $("movesText")) updateHudStats();
    else renderObjectives();
  }
  return collected;
}
function spreadChocolate() {
  if (chocolateClearedThisTurn || !levelConfig || activeLevel < CFG.blockers.chocolateUnlock) return;
  var chocolate = [];
  var candidates = [];
  var seen = {};
  for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) {
      var tile = board[r][c];
      if (tile && tile.blocker && (tile.blocker.kind === "chocolate" || tile.blocker.kind === "darkChocolate")) {
        chocolate.push({ row: r, col: c, kind: tile.blocker.kind });
      }
    }
  }
  var playableCells = boardGeometry ? countPlayableStats(boardGeometry, boardSize).cells : boardSize * boardSize;
  var chocolateCap = Math.max(1, Math.floor(playableCells * 0.08));
  if (!chocolate.length || chocolate.length >= chocolateCap ||
      countActiveBoardBlockers() >= runtimeBlockerLimit()) return;
  chocolate.forEach(function (pos) {
    [[-1,0],[1,0],[0,-1],[0,1]].forEach(function (d) {
      var r = pos.row + d[0], c = pos.col + d[1], key = keyOf(r, c);
      var tile = tileAt(r, c);
      if (tile && !tile.blocker && !tile.collectible && !tile.special &&
          !isBasketDropPathCell(r, c) && !seen[key]) {
        seen[key] = true;
        candidates.push(tile);
      }
    });
  });
  if (!candidates.length) return;
  var target = candidates[randInt(candidates.length)];
  var source = chocolate[randInt(chocolate.length)];
  var spreadKind = source.kind === "darkChocolate" ? "darkChocolate" : "chocolate";
  addProjectileFx(source.col * tileSize + tileSize / 2, source.row * tileSize + tileSize / 2,
    target.col * tileSize + tileSize / 2, target.row * tileSize + tileSize / 2,
    "blocker_" + spreadKind, spreadKind === "darkChocolate" ? "#4b2a1d" : "#8b4f2e");
  placeBlocker(target, spreadKind);
  spawnPopFx(target.row, target.col, target.type);
  addFloatText(spreadKind === "darkChocolate" ? "Dark chocolate spreads!" : "Chocolate spreads!",
    target.col * tileSize + tileSize / 2, target.row * tileSize + tileSize / 2,
    "#8b4f2e", Math.max(12, tileSize * 0.32));
}
function spawnFromMixers() {
  if (!levelConfig || activeLevel < blockerUnlockLevel("magicMixer")) return;
  var turnNumber = levelConfig.moves - movesLeft;
  if (turnNumber <= 0 || turnNumber % 3 !== 0) return;
  var kinds = ["chocolate", "darkChocolate", "icing", "waffle", "toffee", "bubblegum"]
    .filter(function (kind) { return activeLevel >= blockerUnlockLevel(kind); });
  var currentBlockers = 0;
  for (var cr = 0; cr < boardSize; cr++) {
    for (var cc = 0; cc < boardSize; cc++) if (board[cr][cc] && board[cr][cc].blocker) currentBlockers++;
  }
  var spawnLimit = Math.min(3, Math.max(0, runtimeBlockerLimit() - currentBlockers));
  var spawned = 0;
  for (var r = 0; r < boardSize && spawned < spawnLimit; r++) {
    for (var c = 0; c < boardSize && spawned < spawnLimit; c++) {
      var mixer = board[r][c];
      if (!mixer || !mixer.blocker || mixer.blocker.kind !== "magicMixer") continue;
      var candidates = [[-1,0],[1,0],[0,-1],[0,1]].map(function (d) { return tileAt(r + d[0], c + d[1]); })
        .filter(function (tile) { return tile && !tile.blocker && !tile.collectible && !tile.special &&
          !isBasketDropPathCell(tile.row, tile.col); });
      if (candidates.length) {
        var mixerTarget = candidates[randInt(candidates.length)];
        var spawnedKind = kinds[randInt(kinds.length)];
        addProjectileFx(mixer.col * tileSize + tileSize / 2, mixer.row * tileSize + tileSize / 2,
          mixerTarget.col * tileSize + tileSize / 2, mixerTarget.row * tileSize + tileSize / 2,
          "blocker_" + spawnedKind, BLOCKER_RING_COLORS[spawnedKind] || "#baffce");
        placeBlocker(mixerTarget, spawnedKind);
        spawned++;
      }
    }
  }
}
function spawnFromChocolateFountains() {
  if (!levelConfig) return;
  var chocolateObjective = levelConfig.objectives.find(function (objective) {
    return objective.type === "blocker" && objective.kind === "chocolate";
  });
  if (!chocolateObjective || chocolateObjective.remaining <= 0) return;
  var turnNumber = levelConfig.moves - movesLeft;
  if (turnNumber <= 0 || turnNumber % 2 !== 0) return;
  var blockerCount = 0, fountains = [];
  for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) {
      var tile = board[r][c];
      if (!tile || !tile.blocker) continue;
      blockerCount++;
      if (tile.blocker.kind === "chocolateFountain") fountains.push(tile);
    }
  }
  var limit = Math.min(2, chocolateObjective.remaining, Math.max(0, runtimeBlockerLimit() - blockerCount));
  for (var f = 0; f < fountains.length && limit > 0; f++) {
    var fountain = fountains[f];
    var candidates = [[-1,0],[1,0],[0,-1],[0,1]].map(function (step) {
      return tileAt(fountain.row + step[0], fountain.col + step[1]);
    }).filter(function (neighbor) {
      return neighbor && !neighbor.blocker && !neighbor.collectible && !neighbor.special &&
        !isBasketDropPathCell(neighbor.row, neighbor.col);
    });
    if (!candidates.length) continue;
    var target = candidates[randInt(candidates.length)];
    placeBlocker(target, "chocolate");
    spawnPopFx(target.row, target.col, target.type);
    blockerCount++;
    limit--;
  }
}
function tickCandyBombTimers() {
  var exploded = false;
  for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) {
      var tile = board[r] && board[r][c];
      if (!tile || !tile.blocker || tile.blocker.kind !== "candyBomb") continue;
      tile.blocker.timerMoves--;
      if (tile.blocker.timerMoves <= 0) exploded = true;
      else if (tile.blocker.timerMoves <= 3) {
        addFloatText("" + tile.blocker.timerMoves, c * tileSize + tileSize / 2,
          r * tileSize + tileSize / 2, "#ff5364", Math.max(14, tileSize * 0.4));
      }
    }
  }
  if (exploded) {
    loseReason = "A Candy Bomb exploded! Cool it or clear it before its timer runs out.";
    levelLose();
    return false;
  }
  return true;
}
function transitionBoardStage() {
  var stages = levelConfig && levelConfig.boardStages;
  if (!stages || boardStageIndex + 1 >= stages.length) return false;
  var nextStage = stages[boardStageIndex + 1];
  var oldTiles = [];
  var nextBoard = [];
  var displaced = [];
  for (var r = 0; r < boardSize; r++) {
    nextBoard[r] = [];
    for (var c = 0; c < boardSize; c++) {
      var tile = board[r] && board[r][c];
      var active = nextStage.topology[boardIndex(r, c)] !== 0;
      if (tile) oldTiles.push(Object.assign({}, tile));
      if (tile && active) nextBoard[r][c] = tile;
      else {
        nextBoard[r][c] = null;
        if (tile) displaced.push(tile);
      }
    }
  }
  resetBoardLayers(nextStage.topology.slice());
  board = nextBoard;
  for (var d = 0; d < displaced.length; d++) {
    var placed = false;
    for (var rr = 0; rr < boardSize && !placed; rr++) {
      for (var cc = 0; cc < boardSize; cc++) {
        if (isPlayableCell(rr, cc) && !board[rr][cc]) {
          board[rr][cc] = displaced[d];
          placed = true;
          break;
        }
      }
    }
  }
  setupBoardFences();
  setupBoardMechanics();
  if (nextStage.gravity) boardLayers.gravity.set(nextStage.gravity);
  if (nextStage.portalRoutes) boardLayers.portalRoutes.set(nextStage.portalRoutes);
  if (nextStage.underlay) boardLayers.underlay.set(nextStage.underlay);
  refreshGravityArrowMarkers();

  for (var sr = 0; sr < boardSize; sr++) {
    for (var sc = 0; sc < boardSize; sc++) {
      var current = board[sr][sc];
      if (!isPlayableCell(sr, sc)) { board[sr][sc] = null; continue; }
      if (!current) {
        var type = randomTypeAvoiding(sc, sr);
        current = makeTile(type, sr, sc, false);
        board[sr][sc] = current;
      } else {
        current.row = sr;
        current.col = sc;
        current.x += boardPixel;
        current.alpha = 1;
        current.dying = false;
        setTargets(current);
      }
    }
  }
  boardStageIndex++;
  var scoreOffset = score;
  if (nextStage.moves !== undefined) {
    movesLeft = nextStage.moves;
    chocolateSpreadMoves = movesLeft;
  }
  levelConfig.objectives = cloneStageObjectives(nextStage.objectives || []);
  levelConfig.objectives.forEach(function (objective) {
    if (objective.type === "score") objective.amount += scoreOffset;
  });
  recalculateGoalsLeft();
  reconcileCollectibleBaskets();
  auditAndRepairActiveObjectives();
  stageTransitionSnapshot = oldTiles;
  stageTransitionTimer = stageTransitionDuration;
  gameState = "stage-transition";
  phaseTimer = 0;
  syncBoardLayers();
  renderObjectives();
  refreshHud();
  var label = $("levelLabel");
  if (label) label.textContent = (levelConfig.boardExpedition ? "EXPEDITION · " : "BOSS · ") +
    (boardStageIndex + 1) + "/" + stages.length;
  showToast("Stage " + (boardStageIndex + 1) + ": " + (nextStage.name || "new board") + "!");
  return true;
}
function endResolution() {
  var moveCompleted = movesLeft !== chocolateSpreadMoves;
  if (boardMechanics.pendingTurn) {
    boardMechanics.pendingTurn = false;
    if (!boardMechanics.beltMovedThisTurn) {
      // Conveyor/portal mechanics run once, after the initial clear-and-gravity
      // cascades have settled. Any matches they create resolve before spawners.
      var skipConveyor = Boolean(boardMechanics.skipConveyorThisTurn);
      boardMechanics.skipConveyorThisTurn = false;
      if (!skipConveyor) applyConveyorBelts();
      applyTeleporterPairs();
      // Conveyor/portal transfers may leave vacancies; refill through the same
      // bounded gravity-and-portal resolver before scanning post-belt matches.
      applyGravityAndRefill();
      syncBoardLayers();
      boardMechanics.beltMovedThisTurn = true;
      boardMechanics.postBeltResolutionPending = true;
      boardMechanics.endTurnGrowthPending = moveCompleted;
      gameState = "fall";
      phaseTimer = 0;
      return;
    }
    // A post-belt cascade raised pendingTurn again. It has already settled via
    // the normal clear/gravity loop, so deliberately do not move the belt twice.
  }
  if (boardMechanics.postBeltResolutionPending) {
    boardMechanics.postBeltResolutionPending = false;
    if (boardMechanics.endTurnGrowthPending) {
      spreadChocolate();
      spawnFromMixers();
      spawnFromChocolateFountains();
      boardMechanics.bombCheckPending = true;
    }
    boardMechanics.endTurnGrowthPending = false;
  }
  if (boardMechanics.bombCheckPending) {
    boardMechanics.bombCheckPending = false;
    if (!tickCandyBombTimers()) return;
  }
  boardMechanics.beltMovedThisTurn = false;
  boardMechanics.postBeltResolutionPending = false;
  boardMechanics.endTurnGrowthPending = false;
  chocolateSpreadMoves = movesLeft;
  chocolateClearedThisTurn = false;
  gameState = "idle";
  armedBooster = null;
  selectedTile = null;
  lastSwapKeys = null;
  lastSwapAxis = null;
  resetIdleHint();
  updateBoosterArmed();
  if (objectivesComplete()) {
    if (transitionBoardStage()) return;
    // Auto-move mode does not spend moves, so Sugar Crush would otherwise run forever.
    if (developerOptionEnabled("autoMoveToWin")) {
      levelWin();
      return;
    }
    if (!autoFinish) {
      autoFinish = true;
      sugarCrushActive = true;
      finaleTriggered = true;
      sugarDelay = CFG.sugarCrush.startDelay;
      sugarBannerTimer = CFG.sugarCrush.bannerDuration;
      playSugarCrushStartSfx();
    }
    if (movesLeft > 0) return;
    levelWin();
    return;
  }
  autoFinish = false;
  sugarCrushActive = false;
  if (movesLeft <= 0) { levelLose(); return; }
  if (!hasPossibleMove()) {
    showToast("Shuffling!");
    shuffleBoard();
  }
}
function findExistingSpecialTile() {
  for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) {
      var t = board[r][c];
      if (t && t.special && !t.blocker && !t.collectible) return t;
    }
  }
  return null;
}
function findColorBombPartner(colorTile) {
  for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) {
      var t = board[r][c];
      if (t && t !== colorTile && !t.blocker && !t.collectible && t.type >= 0) return t;
    }
  }
  return colorTile;
}
function updateSugarCrush(dt) {
  if (!autoFinish || !sugarCrushActive || finaleTriggered !== true || gameState !== "idle") return;
  var turboFactor = Math.max(16, (CFG.sugarCrush && CFG.sugarCrush.speedFactor) || 16);
  if (sugarBannerTimer > 0) sugarBannerTimer = Math.max(0, sugarBannerTimer - dt);
  if (!objectivesComplete()) {
    autoFinish = false;
    sugarCrushActive = false;
    return;
  }
  if (movesLeft <= 0 && !findExistingSpecialTile()) {
    levelWin();
    return;
  }
  sugarDelay -= dt;
  if (sugarDelay > 0) return;

  var existing = findExistingSpecialTile();
  if (existing) {
    sugarDelay = 1 / turboFactor;
    if (isColorBomb(existing)) {
      activateColorBomb(existing, findColorBombPartner(existing));
    } else {
      triggerSpecialDirect(existing);
    }
    return;
  }

  if (movesLeft <= 0) {
    levelWin();
    return;
  }
  if (!spawnSugarCrushSpecial()) {
    levelWin();
    return;
  }
  sugarDelay = 1 / turboFactor;
}
function spawnSugarCrushSpecial() {
  var positions = [];
  for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) {
      var tile = board[r][c];
      if (tile && !tile.blocker && !tile.collectible &&
          (!tile.special || isRocketOrBomb(tile))) {
        positions.push({ row: r, col: c });
      }
    }
  }
  shuffleArray(positions);
  if (!positions.length) return false;
  var pos = positions[0];
  var target = board[pos.row][pos.col];
  if (!target.special) {
    target.special = { kind: randInt(2) === 0 ? "rocket-h" : "rocket-v" };
    addSpecialBirthFx(target);
  }
  spendGameMove();
  updateHudStats();
  addProjectileFx(boardPixel / 2, -tileSize * 0.4,
    pos.col * tileSize + tileSize / 2, pos.row * tileSize + tileSize / 2,
    Math.random() < 0.5 ? "booster_jelly_fish" : "booster_rocket", "#ffe76b");
  addBlastRing(pos.col * tileSize + tileSize / 2, pos.row * tileSize + tileSize / 2,
    "#ffe76b", tileSize * 1.5);
  triggerSpecialDirect(target);
  return true;
}
function triggerSpecialDirect(tile) {
  if (!tile || !tile.special) return;
  var cleared = {};
  var preTriggered = new Set([keyOf(tile.row, tile.col)]);
  var kind = tile.special.kind;
  var cx = tile.col * tileSize + tileSize / 2;
  var cy = tile.row * tileSize + tileSize / 2;

  if (kind === "rocket-h") {
    addSpecialLineBeam(tile.row, tile.col, true, "#fff3c4");
    for (var left = tile.col; left >= 0; left--) {
      if (left < tile.col && hasFenceBetween({ row: tile.row, col: left }, { row: tile.row, col: left + 1 })) break;
      cleared[keyOf(tile.row, left)] = true;
      if (blocksSpecialBeamAt(tile.row, left)) break;
    }
    for (var right = tile.col + 1; right < boardSize; right++) {
      if (hasFenceBetween({ row: tile.row, col: right - 1 }, { row: tile.row, col: right })) break;
      cleared[keyOf(tile.row, right)] = true;
      if (blocksSpecialBeamAt(tile.row, right)) break;
    }
  } else if (kind === "rocket-v") {
    addSpecialLineBeam(tile.row, tile.col, false, "#fff3c4");
    for (var up = tile.row; up >= 0; up--) {
      if (up < tile.row && hasFenceBetween({ row: up, col: tile.col }, { row: up + 1, col: tile.col })) break;
      cleared[keyOf(up, tile.col)] = true;
      if (blocksSpecialBeamAt(up, tile.col)) break;
    }
    for (var down = tile.row + 1; down < boardSize; down++) {
      if (hasFenceBetween({ row: down - 1, col: tile.col }, { row: down, col: tile.col })) break;
      cleared[keyOf(down, tile.col)] = true;
      if (blocksSpecialBeamAt(down, tile.col)) break;
    }
  } else if (kind === "bomb" || kind === "wrapped") {
    var rad = kind === "wrapped" ? 1 : CFG.boosters.bombRadius;
    addBlastRing(cx, cy, "#ff8a3d", tileSize * 2.2);
    for (var rr = tile.row - rad; rr <= tile.row + rad; rr++) {
      for (var cc = tile.col - rad; cc <= tile.col + rad; cc++) {
        if (rr >= 0 && rr < boardSize && cc >= 0 && cc < boardSize) cleared[keyOf(rr, cc)] = true;
      }
    }
  } else if (kind === "jelly-fish") {
    var fishTarget = chooseJellyTarget(tile, {});
    if (fishTarget) {
      addJellyFishFlight(tile, fishTarget, "fish");
      cleared[keyOf(fishTarget.row, fishTarget.col)] = true;
    }
    cleared[keyOf(tile.row, tile.col)] = true;
    if (fishTarget) addBlastBeam(cx, cy, fishTarget.col * tileSize + tileSize / 2,
      fishTarget.row * tileSize + tileSize / 2, "#54edff");
  }
  clearCustom(cleared, preTriggered, false, true);
}
function autoPerformSwap(a, b) {
  if (!a || !b || hasFenceBetween(a, b)) return;
  resetIdleHint();
  if (isColorBomb(a) || isColorBomb(b)) {
    if (isBlockedSpecial(a) || isBlockedSpecial(b)) return;
    activateColorBomb(a, b, true);
    return;
  }
  if (isRocketOrBomb(a) || isRocketOrBomb(b)) {
    if (isBlockedSpecial(a) || isBlockedSpecial(b)) return;
    activateSpecialSwap(a, b);
    return;
  }
  lastSwapBaselineMatches = findMatches();
  boardClickedA = a;
  boardClickedB = b;
  swapTiles(a, b);
  lastSwapKeys = {};
  lastSwapKeys[keyOf(a.row, a.col)] = true;
  lastSwapKeys[keyOf(b.row, b.col)] = true;
  lastSwapAxis = a.row === b.row ? "h" : "v";
  gameState = "swap";
  phaseTimer = 0;
}
function triggerFinaleCrush() {
  var cleared = {};
  for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) {
      if (board[r][c]) cleared[keyOf(r, c)] = true;
    }
  }
  showToast("Final crush!");
  clearCustom(cleared);
}
function isValidBoosterTarget(row, col) {
  var tile = board[row] && board[row][col];
  return Boolean(tile && !tile.dying && (!tile.collectible || tile.blocker) &&
    (tile.type >= 0 || tile.blocker || tile.special));
}
function applyRocket(row, col) {
  if (!isValidBoosterTarget(row, col)) return false;
  var cleared = {};
  addFencedRowKeys(cleared, row, col);
  addFencedColumnKeys(cleared, row, col);
  addSpecialLineBeam(row, col, true, "#fff3c4");
  addSpecialLineBeam(row, col, false, "#fff3c4");
  clearCustom(cleared);
  return true;
}
function applyBomb(row, col) {
  if (!isValidBoosterTarget(row, col)) return false;
  var cleared = {};
  var rad = CFG.boosters.bombRadius;
  for (var r = row - rad; r <= row + rad; r++) {
    for (var c = col - rad; c <= col + rad; c++) {
      if (r >= 0 && r < boardSize && c >= 0 && c < boardSize) cleared[keyOf(r, c)] = true;
    }
  }
  clearCustom(cleared);
  return true;
}
function applyHammer(row, col) {
  if (!isValidBoosterTarget(row, col)) return false;
  var hammerTarget = board[row] && board[row][col];
  if (hammerTarget && hammerTarget.blocker && hammerTarget.blocker.indestructible &&
      hammerTarget.blocker.kind !== "bobber") {
    showToast("This wall cannot be broken!");
    return false;
  }
  var cleared = {};
  cleared[keyOf(row, col)] = true;
  // clearCustom expands a struck special before the clear animation, so a
  // Color Bomb (or any other special) fires instead of being silently erased.
  clearCustom(cleared, null, true);
  return true;
}
function applyPartyPopper() {
  var cleared = {}, candidates = [];
  for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) {
      var tile = board[r][c];
      if (!tile) continue;
      if (!tile.collectible) cleared[keyOf(r, c)] = true;
      if (!tile.blocker && !tile.collectible && !tile.special && !isImmovable(tile)) candidates.push(tile);
    }
  }
  if (candidates.length < 4) { showToast("There is not enough room for the Party Popper!"); return false; }
  shuffleArray(candidates);
  var effects = ["wrapped", "rocket-h", "rocket-v", "jelly-fish"];
  for (var i = 0; i < 4; i++) {
    var target = candidates[i];
    target.special = { kind: effects[randInt(effects.length)] };
    cleared[keyOf(target.row, target.col)] = true;
  }
  addBlastRing(boardPixel / 2, boardPixel / 2, "#ff62c7", boardPixel * 0.72);
  addFloatText("PARTY POP! · ALL BLOCKERS HIT · 4 SPECIALS!", boardPixel / 2,
    boardPixel * 0.18, "#ff8cdd", Math.max(14, tileSize * 0.34));
  clearCustom(cleared);
  return true;
}
function applyUfo() {
  var origin = { row: Math.floor(boardSize / 2), col: Math.floor(boardSize / 2) };
  var cleared = {}, used = {}, targets = [];
  for (var i = 0; i < 3; i++) {
    var target = chooseJellyTarget(origin, used);
    if (!target) break;
    var key = keyOf(target.row, target.col);
    used[key] = true;
    targets.push(target);
  }
  if (targets.length < 3) { showToast("The UFO needs three valid landing targets!"); return false; }
  targets.forEach(function (target) {
    var key = keyOf(target.row, target.col);
    // Preserve blockers and existing specials; clearing those targets lets the
    // standard blocker/special resolver handle them. Open candies get the UFO's
    // wrapped blast, and objective-matching candies are selected first.
    if (!target.blocker && !target.special && !isImmovable(target)) target.special = { kind: "wrapped" };
    cleared[key] = true;
    addBlastRing(target.col * tileSize + tileSize / 2, target.row * tileSize + tileSize / 2,
      "#8bf5ff", tileSize * 1.3);
  });
  addFloatText("STAR UFO · 3 TARGETED BLASTS!", boardPixel / 2, boardPixel * 0.18,
    "#bafaff", Math.max(16, tileSize * 0.38));
  clearCustom(cleared);
  return true;
}
function applyColorBombBooster(row, col) {
  var tile = board[row] && board[row][col];
  if (!tile || tile.dying || tile.collectible || tile.type < 0) return false;
  var targetType = tile.type;
  var cleared = {};
  for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) {
      var bt = board[r][c];
      if (bt && bt.type === targetType) cleared[keyOf(r, c)] = true;
    }
  }
  addBlastRing(col * tileSize + tileSize / 2, row * tileSize + tileSize / 2, "#ff66ff", boardPixel * 0.6);
  clearCustom(cleared);
  return Object.keys(cleared).length > 0;
}
function applyStripedBrush(tile) {
  if (!tile || tile.dying || tile.blocker || tile.collectible || tile.special || tile.type < 0) {
    showToast("Choose a normal candy for the Striped Brush.");
    return false;
  }
  tile.special = { kind: stripedBrushDirection === "h" ? "rocket-h" : "rocket-v" };
  addBlastRing(tile.col * tileSize + tileSize / 2, tile.row * tileSize + tileSize / 2,
    "#fff1a8", tileSize * 1.3);
  addFloatText(stripedBrushDirection === "h" ? "ROW STRIPE!" : "COLUMN STRIPE!",
    tile.col * tileSize + tileSize / 2, tile.row * tileSize + tileSize / 2,
    "#fff3c4", Math.max(14, tileSize * 0.32));
  return true;
}
function performFreeSwitch(a, b) {
  if (gameState !== "idle" || autoFinish) { showToast("Wait for the board to settle!"); return false; }
  if (!a || !b || a.dying || b.dying || !isAdjacent(a, b)) { showToast("Choose two adjacent candies."); return false; }
  if (hasFenceBetween(a, b) || !canSwapTile(a) || !canSwapTile(b) ||
      isBlockedSpecial(a) || isBlockedSpecial(b)) {
    showToast("Those tiles cannot be switched.");
    return false;
  }
  if (!hasBooster("glove")) { openShopForBooster("glove"); return false; }
      playPlayerMoveSfx();
      freeSwitchAction = true;
  if (!isCollectible(a) && !isCollectible(b) && (isColorBomb(a) || isColorBomb(b))) {
    activateColorBomb(a, b, true);
    freeSwitchAction = false;
  } else if (!isCollectible(a) && !isCollectible(b) && (isRocketOrBomb(a) || isRocketOrBomb(b))) {
    activateSpecialSwap(a, b);
    freeSwitchAction = false;
  } else {
    lastSwapBaselineMatches = findMatches();
    boardClickedA = a;
    boardClickedB = b;
    swapTiles(a, b);
    lastSwapKeys = {};
    lastSwapKeys[keyOf(a.row, a.col)] = true;
    lastSwapKeys[keyOf(b.row, b.col)] = true;
    lastSwapAxis = a.row === b.row ? "h" : "v";
    gameState = "swap";
    phaseTimer = 0;
  }
  consumeBooster("glove");
  persist();
  refreshHud();
  return true;
}
function applySweetTeeth() {
  var blockers = [], candies = [];
  for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) {
      var tile = board[r][c];
      if (!tile || tile.collectible) continue;
      if (tile.blocker) blockers.push(tile);
      else if (tile.type >= 0) candies.push(tile);
    }
  }
  shuffleArray(blockers);
  shuffleArray(candies);
  var chosen = blockers.slice(0, 7);
  if (chosen.length < 7) chosen = chosen.concat(candies.slice(0, 7 - chosen.length));
  if (!chosen.length) { showToast("There is nothing for Sweet Teeth to chomp!"); return false; }
  var cleared = {};
  chosen.forEach(function (tile) { cleared[keyOf(tile.row, tile.col)] = true; });
  addFloatText("CHOMP!", boardPixel / 2, boardPixel * 0.18, "#ffe47a", Math.max(18, tileSize * 0.45));
  clearCustom(cleared);
  return true;
}
function addFiveMoves() {
  if (!levelConfig || levelConfig.event || timeLeft > 0) { showToast("Extra Moves are unavailable on timed levels."); return false; }
  movesLeft += 5;
  chocolateSpreadMoves = movesLeft;
  updateHudStats();
  addFloatText("+5 MOVES!", boardPixel / 2, boardPixel * 0.18, "#baffce", Math.max(18, tileSize * 0.46));
  return true;
}
function applyBombCooler() {
  var cooled = 0;
  for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) {
      var tile = board[r] && board[r][c];
      if (!tile || !tile.blocker || tile.blocker.kind !== "candyBomb") continue;
      tile.blocker.timerMoves += 5;
      cooled++;
    }
  }
  if (!cooled) { showToast("No ticking Candy Bombs are on this board."); return false; }
  addFloatText("+5 TO EVERY BOMB!", boardPixel / 2, boardPixel * 0.18, "#c9f8ff", Math.max(16, tileSize * 0.38));
  return true;
}
function togglePreLevelBooster(kind) {
  if (!isBoosterUnlocked(kind, save.level)) { showBoosterLocked(kind); return; }
  if (!hasBooster(kind)) { openShopForBooster(kind); return; }
  pendingPreBoosters[kind] = !pendingPreBoosters[kind];
  refreshPreLevelHud();
  showToast(pendingPreBoosters[kind] ? "Starting booster selected for the next level." : "Starting booster removed.");
}
function applyPreLevelBoosters() {
  if (!pendingPreBoosters.preColorbomb && !pendingPreBoosters.prePair && !pendingPreBoosters.preFish) return;
  var available = [];
  for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) {
      var tile = board[r][c];
      if (tile && !tile.blocker && !tile.collectible && !tile.special && tile.type >= 0) available.push(tile);
    }
  }
  shuffleArray(available);
  var index = 0, used = 0;
  function place(kind) {
    while (index < available.length && available[index].special) index++;
    if (index >= available.length) return false;
    available[index++].special = { kind: kind };
    used++;
    return true;
  }
  if (pendingPreBoosters.preColorbomb && hasBooster("preColorbomb") && place("color-bomb")) {
    consumeBooster("preColorbomb");
  }
  if (pendingPreBoosters.prePair && hasBooster("prePair") && available.length - index >= 2) {
    if (place("rocket-h") && place("wrapped")) consumeBooster("prePair");
  }
  if (pendingPreBoosters.preFish && hasBooster("preFish") && place("jelly-fish")) {
    consumeBooster("preFish");
  }
  pendingPreBoosters = { preColorbomb: false, prePair: false, preFish: false };
  if (used) persist();
}
function clearCustom(cleared, preTriggered, directBlockerHitsOnly, specialBlast) {
  selectedTile = null;
  freeSwitchFirst = null;
  bubblegumBurstKeys = {};
  blockerDamageSeen = {};
  blockerDamageMultiplierKeys = {};
  specialBlastHitKeys = {};
  if (specialBlast) Object.keys(cleared).forEach(function (key) { specialBlastHitKeys[key] = true; });
  if (directBlockerHitsOnly) {
    Object.keys(cleared).forEach(function (key) {
      var pos = splitKey(key);
      [[-1,0],[1,0],[0,-1],[0,1]].forEach(function (step) {
        var nr = pos.row + step[0], nc = pos.col + step[1];
        if (nr < 0 || nr >= boardSize || nc < 0 || nc >= boardSize || cleared[keyOf(nr, nc)]) return;
        if (board[nr][nc] && board[nr][nc].blocker) blockerDamageSeen[keyOf(nr, nc)] = true;
      });
    });
  }
  var keys = Object.keys(cleared);
  if (!keys.length) { gameState = "idle"; return; }
  boardMechanics.pendingTurn = true;
  var expanded = {};
  keys.forEach(function (key) { expanded[key] = true; });
  var agg = { protectedKeys: {}, damaged: [] };
  mergeBlockerResults(agg, resolveBlockers(expanded));
  expandCakeBombBoard(expanded);
  expandSpecials(expanded, agg.protectedKeys, preTriggered);
  mergeBlockerResults(agg, resolveBlockers(expanded));
  if (cakeBoardClearPending) {
    expandCakeBombBoard(expanded);
    mergeBlockerResults(agg, resolveBlockers(expanded));
  }
  for (var chainPass = 0; chainPass < boardSize * boardSize; chainPass++) {
    var previousClearCount = Object.keys(expanded).length;
    expandCakeBombBoard(expanded);
    expandSpecials(expanded, agg.protectedKeys, preTriggered);
    mergeBlockerResults(agg, resolveBlockers(expanded));
    if (Object.keys(expanded).length === previousClearCount && !cakeBoardClearPending) break;
  }
  var protectedKeys = agg.protectedKeys;
  var expandedKeys = Object.keys(expanded);
  var gained = expandedKeys.length * CFG.board.matchScore;
  score += gained;
  spawnClearFx(expandedKeys, {}, gained);
  addShake(clamp(expandedKeys.length / (boardSize * 2), 0.6, 1.8));
  updateObjectiveProgress(expandedKeys, agg.damaged, protectedKeys, {});
  Object.keys(expanded).forEach(function (key) {
    if (protectedKeys[key]) return;
    var pos = splitKey(key);
    var tile = board[pos.row] && board[pos.row][pos.col];
    if (tile && !tile.collectible) { tile.dying = true; tile.clearAge = 0; }
  });
  playSynthChime([440, 587, 784], {
    waveform: "triangle", duration: 0.085, gap: 0.012, volume: 0.62, fallback: "combo_sound"
  });
  updateHudStats();
  gameState = "clear";
  phaseTimer = 0;
}
function activateSpecialSwap(a, b) {
  if (!a || !b) return;
  var kindA = a.special ? a.special.kind : null;
  var kindB = b.special ? b.special.kind : null;
  var bothSpecial = isRocketOrBomb(a) && isRocketOrBomb(b);
  var cleared = {};
  var preTriggered = new Set();

  // Special tiles always travel to their swapped destination before the effect resolves.
  swapTiles(a, b);
  if (!freeSwitchAction) spendGameMove();
  updateHudStats();

  if (!bothSpecial) {
    var specialTile = isRocketOrBomb(a) ? a : b;
    cleared[keyOf(specialTile.row, specialTile.col)] = true;
    clearCustom(cleared, null, false, true);
    return;
  }

  preTriggered.add(keyOf(a.row, a.col));
  preTriggered.add(keyOf(b.row, b.col));
  var rocketA = kindA === "rocket-h" || kindA === "rocket-v";
  var rocketB = kindB === "rocket-h" || kindB === "rocket-v";
  var bombA = kindA === "bomb";
  var bombB = kindB === "bomb";
  var wrappedA = kindA === "wrapped";
  var wrappedB = kindB === "wrapped";
  var fishA = kindA === "jelly-fish";
  var fishB = kindB === "jelly-fish";
  var center = { row: Math.round((a.row + b.row) / 2), col: Math.round((a.col + b.col) / 2) };

  if (fishA || fishB) {
    cleared[keyOf(a.row, a.col)] = true;
    cleared[keyOf(b.row, b.col)] = true;
    var fishComboUsed = {};
    fishComboUsed[keyOf(a.row, a.col)] = true;
    fishComboUsed[keyOf(b.row, b.col)] = true;
    if (fishA && fishB) {
      addJellyFishTargets(cleared, 3, "fish", center, fishComboUsed);
      addFloatText("JELLY FISH SWARM!", center.col * tileSize + tileSize / 2,
        center.row * tileSize + tileSize / 2, "#7cf7ff", Math.max(16, tileSize * 0.42));
    } else {
      var partnerKind = fishA ? kindB : kindA;
      if (partnerKind === "rocket-h" || partnerKind === "rocket-v") {
        addJellyFishTargets(cleared, 3, "striped", center, fishComboUsed);
        addFloatText("STRIPED FISH!", center.col * tileSize + tileSize / 2,
          center.row * tileSize + tileSize / 2, "#7cf7ff", Math.max(16, tileSize * 0.42));
      } else if (partnerKind === "bomb" || partnerKind === "wrapped") {
        addJellyFishTargets(cleared, 3, "wrapped", center, fishComboUsed);
        blockerHitMultiplier = 2;
        addFloatText("WRAPPED FISH!", center.col * tileSize + tileSize / 2,
          center.row * tileSize + tileSize / 2, "#ffad53", Math.max(16, tileSize * 0.42));
      } else {
        addJellyFishTargets(cleared, 3, "fish", center, fishComboUsed);
      }
    }
    clearCustom(cleared, preTriggered, false, true);
    blockerHitMultiplier = 1;
    return;
  }

  if (rocketA && rocketB) {
    // Striped + striped: one cross from the midpoint of the swapped pair.
    addFencedRowKeys(cleared, center.row, center.col);
    addFencedColumnKeys(cleared, center.row, center.col);
    addSpecialLineBeam(center.row, center.col, true, "#fff3c4");
    addSpecialLineBeam(center.row, center.col, false, "#fff3c4");
    addFloatText("DOUBLE STRIPE!", center.col * tileSize + tileSize / 2,
      center.row * tileSize + tileSize / 2, "#fff3c4", Math.max(16, tileSize * 0.42));
  } else if (wrappedA && wrappedB) {
    // Wrapped + wrapped: a 5×5 double blast; each blocker in it loses up to two layers.
    var areaSize = Math.min(5, boardSize);
    var top = clamp(center.row - Math.floor((areaSize - 1) / 2), 0, boardSize - areaSize);
    var left = clamp(center.col - Math.floor((areaSize - 1) / 2), 0, boardSize - areaSize);
    for (var rr = top; rr < top + areaSize; rr++) {
      for (var cc = left; cc < left + areaSize; cc++) cleared[keyOf(rr, cc)] = true;
    }
    blockerHitMultiplier = 2;
    addBlastRing((left + areaSize / 2) * tileSize, (top + areaSize / 2) * tileSize,
      "#ff8a3d", tileSize * 4.2);
    addDelayedBlastRing(0.15, (left + areaSize / 2) * tileSize,
      (top + areaSize / 2) * tileSize, "#ffd778", tileSize * 4.7);
    addFloatText("DOUBLE WRAPPED!", (left + areaSize / 2) * tileSize,
      (top + areaSize / 2) * tileSize, "#ffcf78", Math.max(16, tileSize * 0.42));
  } else if (bombA && bombB) {
    // Legacy Bomb + Bomb remains the original 6×6 clear.
    var legacyArea = Math.min(CFG.sugarCrush.bombBombAreaSize, boardSize);
    var legacyTop = clamp(center.row - Math.floor((legacyArea - 1) / 2), 0, boardSize - legacyArea);
    var legacyLeft = clamp(center.col - Math.floor((legacyArea - 1) / 2), 0, boardSize - legacyArea);
    for (var legacyR = legacyTop; legacyR < legacyTop + legacyArea; legacyR++) {
      for (var legacyC = legacyLeft; legacyC < legacyLeft + legacyArea; legacyC++) cleared[keyOf(legacyR, legacyC)] = true;
    }
    addBlastRing((legacyLeft + legacyArea / 2) * tileSize, (legacyTop + legacyArea / 2) * tileSize,
      "#ff8a3d", tileSize * 4.2);
    addFloatText("BOMB BLAST!", (legacyLeft + legacyArea / 2) * tileSize,
      (legacyTop + legacyArea / 2) * tileSize, "#ffcf78", Math.max(16, tileSize * 0.42));
  } else if ((rocketA && bombB) || (bombA && rocketB)) {
    // Keep the legacy Rocket + Bomb combo orientation-dependent: a 3-wide lane.
    var legacyRocket = rocketA ? a : b;
    if (legacyRocket.special.kind === "rocket-h") {
      for (var legacyRow = legacyRocket.row - 1; legacyRow <= legacyRocket.row + 1; legacyRow++) {
        if (legacyRow >= 0 && legacyRow < boardSize) addFencedRowKeys(cleared, legacyRow, legacyRocket.col);
      }
    } else {
      for (var legacyCol = legacyRocket.col - 1; legacyCol <= legacyRocket.col + 1; legacyCol++) {
        if (legacyCol >= 0 && legacyCol < boardSize) addFencedColumnKeys(cleared, legacyRocket.row, legacyCol);
      }
    }
    addBlastRing(legacyRocket.col * tileSize + tileSize / 2,
      legacyRocket.row * tileSize + tileSize / 2, "#ffb54b", tileSize * 2.7);
    addFloatText("ROCKET BOMB!", legacyRocket.col * tileSize + tileSize / 2,
      legacyRocket.row * tileSize + tileSize / 2, "#fff3c4", Math.max(16, tileSize * 0.42));
  } else if ((rocketA && wrappedB) || (wrappedA && rocketB)) {
    // Striped + wrapped: three rows crossed by three columns from the striped tile.
    var rocketTile = rocketA ? a : b;
    for (var wideRow = rocketTile.row - 1; wideRow <= rocketTile.row + 1; wideRow++) {
      if (wideRow >= 0 && wideRow < boardSize) addFencedRowKeys(cleared, wideRow, rocketTile.col);
    }
    for (var wideCol = rocketTile.col - 1; wideCol <= rocketTile.col + 1; wideCol++) {
      if (wideCol >= 0 && wideCol < boardSize) addFencedColumnKeys(cleared, rocketTile.row, wideCol);
    }
    addBlastRing(rocketTile.col * tileSize + tileSize / 2,
      rocketTile.row * tileSize + tileSize / 2, "#ffb54b", tileSize * 3.2);
    addFloatText("GIANT CROSS!", rocketTile.col * tileSize + tileSize / 2,
      rocketTile.row * tileSize + tileSize / 2, "#fff3c4", Math.max(16, tileSize * 0.42));
  }

  clearCustom(cleared, preTriggered, false, true);
  blockerHitMultiplier = 1;
}
function activateColorBomb(a, b, performSwap) {
  var cleared = {};
  var preTriggered = new Set();
  var colorTile = null;
  var targetTile = null;

  if (isColorBomb(a) && !isColorBomb(b)) {
    colorTile = a;
    targetTile = b;
  } else if (isColorBomb(b) && !isColorBomb(a)) {
    colorTile = b;
    targetTile = a;
  }

  // Swapped activations resolve after the pieces reach their exchanged cells. Sugar Crush
  // calls this without performSwap because its color bomb is activated in place.
  if (performSwap) swapTiles(a, b);

  if (colorTile && targetTile) {
    var targetType = targetTile.type;
    addColorBombBeams(colorTile, targetType);
    var targetSpecialKind = targetTile.special && targetTile.special.kind;
    var rocketColorCombo = targetSpecialKind === "rocket-h" || targetSpecialKind === "rocket-v";
    var wrappedColorCombo = targetSpecialKind === "bomb" || targetSpecialKind === "wrapped";
    var fishColorCombo = targetSpecialKind === "jelly-fish";
    for (var r = 0; r < boardSize; r++) {
      for (var c = 0; c < boardSize; c++) {
        var tile = board[r][c];
        if (!isPlayableCell(r, c) || !isMatchableTile(tile) || tile.type !== targetType) continue;
        cleared[keyOf(r, c)] = true;
        if (!tile.blocker && !isImmovable(tile)) {
          if (rocketColorCombo) tile.special = { kind: targetSpecialKind };
          else if (wrappedColorCombo) tile.special = { kind: "wrapped" };
          else if (fishColorCombo) tile.special = { kind: "jelly-fish" };
          if (rocketColorCombo || wrappedColorCombo || fishColorCombo) addSpecialBirthFx(tile);
        }
      }
    }
    cleared[keyOf(colorTile.row, colorTile.col)] = true;
    cleared[keyOf(targetTile.row, targetTile.col)] = true;
    preTriggered.add(keyOf(colorTile.row, colorTile.col));
    addBlastRing(colorTile.col * tileSize + tileSize / 2, colorTile.row * tileSize + tileSize / 2,
      "#ff66ff", tileSize * (fishColorCombo ? 3.2 : 2.6));
    addFloatText(rocketColorCombo ? "COLOR STRIPES!" : wrappedColorCombo ? "COLOR WRAPS!" :
      fishColorCombo ? "JELLY FISH SWARM!" : "COLOR BLAST!",
      targetTile.col * tileSize + tileSize / 2, targetTile.row * tileSize + tileSize / 2,
      "#fff3c4", Math.max(16, tileSize * 0.4));
  } else {
    for (var r2 = 0; r2 < boardSize; r2++) {
      for (var c2 = 0; c2 < boardSize; c2++) cleared[keyOf(r2, c2)] = true;
    }
    if (isColorBomb(a)) preTriggered.add(keyOf(a.row, a.col));
    if (isColorBomb(b)) preTriggered.add(keyOf(b.row, b.col));
    var supernovaX = boardPixel / 2, supernovaY = boardPixel / 2;
    addVortexFx(supernovaX, supernovaY, boardPixel * 0.46);
    addBlastRing(supernovaX, supernovaY, "#ff66ff", boardPixel);
    addDelayedBlastRing(0.12, supernovaX, supernovaY, "#8efaff", boardPixel * 0.82);
    addDelayedBlastRing(0.24, supernovaX, supernovaY, "#ffe66d", boardPixel * 0.62);
    addBlastBeam(a.col * tileSize + tileSize / 2, a.row * tileSize + tileSize / 2,
      supernovaX, supernovaY, "#ff7aff", "lightning");
    addBlastBeam(b.col * tileSize + tileSize / 2, b.row * tileSize + tileSize / 2,
      supernovaX, supernovaY, "#8efaff", "lightning");
  }

  if (!freeSwitchAction) spendGameMove();
  updateHudStats();
  clearCustom(cleared, preTriggered, false, true);
}
function forcePlayableSwap(positions) {
  var axes = [[0, 1], [1, 0]];
  var typeCount = levelConfig && levelConfig.typeCount || 1;
  for (var i = 0; i < positions.length; i++) {
    var originPos = positions[i], origin = board[originPos.row][originPos.col];
    if (!canSwapTile(origin) || isBlockedSpecial(origin)) continue;
    for (var swapAxis = 0; swapAxis < axes.length; swapAxis++) {
      var swapDr = axes[swapAxis][0], swapDc = axes[swapAxis][1];
      var neighborPos = { row: originPos.row + swapDr, col: originPos.col + swapDc };
      if (neighborPos.row >= boardSize || neighborPos.col >= boardSize || hasFenceBetween(originPos, neighborPos)) continue;
      var neighbor = board[neighborPos.row] && board[neighborPos.row][neighborPos.col];
      if (!canSwapTile(neighbor) || isBlockedSpecial(neighbor)) continue;
      // Either side of the proposed swap can be the destination, and the match
      // may form on either axis. This also handles narrow segmented boards.
      var destinations = [
        { origin: origin, originPos: originPos, target: neighbor, targetPos: neighborPos },
        { origin: neighbor, originPos: neighborPos, target: origin, targetPos: originPos }
      ];
      for (var destinationIndex = 0; destinationIndex < destinations.length; destinationIndex++) {
        var plan = destinations[destinationIndex];
        for (var matchAxis = 0; matchAxis < axes.length; matchAxis++) {
          var dr = axes[matchAxis][0], dc = axes[matchAxis][1];
          for (var side = -1; side <= 1; side += 2) {
            var firstPos = { row: plan.targetPos.row + dr * side, col: plan.targetPos.col + dc * side };
            var secondPos = { row: plan.targetPos.row + dr * side * 2, col: plan.targetPos.col + dc * side * 2 };
            if (firstPos.row < 0 || firstPos.row >= boardSize || firstPos.col < 0 || firstPos.col >= boardSize ||
                secondPos.row < 0 || secondPos.row >= boardSize || secondPos.col < 0 || secondPos.col >= boardSize ||
                keyOf(firstPos.row, firstPos.col) === keyOf(plan.originPos.row, plan.originPos.col) ||
                keyOf(secondPos.row, secondPos.col) === keyOf(plan.originPos.row, plan.originPos.col) ||
                hasFenceBetween(plan.targetPos, firstPos) || hasFenceBetween(firstPos, secondPos)) continue;
            var first = board[firstPos.row][firstPos.col], second = board[secondPos.row][secondPos.col];
            if (!isMatchableTile(first) || !isMatchableTile(second) || first.blocker || second.blocker ||
                isImmovable(first) || isImmovable(second) || first.collectible || second.collectible) continue;
            var savedTypes = [plan.origin.type, first.type, second.type];
            for (var type = 0; type < typeCount; type++) {
              plan.origin.type = first.type = second.type = type;
              if (Object.keys(computeMatchInfo().matched).length !== 0) continue;
              swapTiles(plan.origin, plan.target);
              var createsMatch = wouldSwapCreateMatch(plan.origin, plan.target, {});
              swapTiles(plan.origin, plan.target);
              if (createsMatch) return true;
            }
            plan.origin.type = savedTypes[0]; first.type = savedTypes[1]; second.type = savedTypes[2];
          }
        }
      }
    }
  }
  return false;
}
function forcePlayableCluster() {
  var movableTiles = [];
  for (var r = 0; r < boardSize; r++) for (var c = 0; c < boardSize; c++) {
    var tile = board[r] && board[r][c];
    if (tile && canSwapTile(tile) && !isBlockedSpecial(tile) && !tile.collectible && !tile.special) movableTiles.push(tile);
  }
  if (movableTiles.length < 4) return false;
  var axes = [[0, 1], [1, 0]];
  var typeA = 0, typeB = levelConfig && levelConfig.typeCount > 1 ? 1 : 0;
  var originalBoard = board.map(function (row) { return row.slice(); });
  var originalTiles = movableTiles.map(function (tile) {
    return { tile: tile, row: tile.row, col: tile.col, type: tile.type, tx: tile.tx, ty: tile.ty };
  });
  function restore() {
    board = originalBoard.map(function (row) { return row.slice(); });
    originalTiles.forEach(function (state) {
      state.tile.row = state.row; state.tile.col = state.col; state.tile.type = state.type;
      state.tile.tx = state.tx; state.tile.ty = state.ty;
    });
  }
  for (var r0 = 0; r0 < boardSize; r0++) for (var c0 = 0; c0 < boardSize; c0++) {
    for (var axis = 0; axis < axes.length; axis++) for (var side = -1; side <= 1; side += 2) {
      var dr = axes[axis][0], dc = axes[axis][1];
      var target = { row: r0, col: c0 };
      var first = { row: r0 + dr * side, col: c0 + dc * side };
      var second = { row: r0 + dr * side * 2, col: c0 + dc * side * 2 };
      for (var cross = -1; cross <= 1; cross += 2) {
        var source = axis === 0
          ? { row: r0 + cross, col: c0 }
          : { row: r0, col: c0 + cross };
        var cells = [source, target, first, second];
        var unique = {};
        var usable = true;
        for (var cellIndex = 0; cellIndex < cells.length; cellIndex++) {
          var cell = cells[cellIndex], cellKey = keyOf(cell.row, cell.col);
          if (cell.row < 0 || cell.row >= boardSize || cell.col < 0 || cell.col >= boardSize ||
              unique[cellKey] || !isPlayableCell(cell.row, cell.col)) { usable = false; break; }
          unique[cellKey] = true;
          var current = board[cell.row] && board[cell.row][cell.col];
          if (current && (!canSwapTile(current) || isBlockedSpecial(current) || current.collectible || current.special)) {
            usable = false; break;
          }
        }
        if (!usable || hasFenceBetween(source, target) || hasFenceBetween(target, first) || hasFenceBetween(first, second)) continue;
        var inside = [];
        cells.forEach(function (cell) {
          var current = board[cell.row][cell.col];
          if (current && inside.indexOf(current) < 0) inside.push(current);
        });
        var chosen = inside.slice();
        movableTiles.forEach(function (candidate) {
          if (chosen.length < 4 && chosen.indexOf(candidate) < 0) chosen.push(candidate);
        });
        if (chosen.length < 4) continue;
        for (var selected = 0; selected < 4; selected++) {
          var oldTile = chosen[selected];
          if (board[oldTile.row] && board[oldTile.row][oldTile.col] === oldTile) board[oldTile.row][oldTile.col] = null;
        }
        var placements = [source, target, first, second];
        chosen = chosen.slice(0, 4);
        chosen[0].type = typeA; chosen[1].type = typeB; chosen[2].type = typeA; chosen[3].type = typeA;
        for (var place = 0; place < 4; place++) {
          var position = placements[place], placedTile = chosen[place];
          board[position.row][position.col] = placedTile;
          placedTile.row = position.row; placedTile.col = position.col; setTargets(placedTile);
        }
        if (Object.keys(computeMatchInfo().matched).length === 0) {
          var sourceTile = board[source.row][source.col], targetTile = board[target.row][target.col];
          swapTiles(sourceTile, targetTile);
          var legal = wouldSwapCreateMatch(sourceTile, targetTile, {});
          swapTiles(sourceTile, targetTile);
          if (legal) { syncBoardLayers(); return true; }
        }
        restore();
      }
    }
  }
  restore();
  return false;
}
function shuffleBoard() {
  var positions = [];
  var tiles = [];
  for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) {
      var tile = board[r][c];
      if (tile && !tile.blocker && !isImmovable(tile) && !tile.collectible) {
        positions.push({ row: r, col: c });
        tiles.push(tile);
      }
    }
  }
  var success = false;
  for (var attempt = 0; attempt < 120; attempt++) {
    shuffleArray(tiles);
    for (var i = 0; i < positions.length; i++) {
      var pos = positions[i];
      var movedTile = tiles[i];
      board[pos.row][pos.col] = movedTile;
      movedTile.row = pos.row;
      movedTile.col = pos.col;
      setTargets(movedTile);
    }
    if (Object.keys(computeMatchInfo().matched).length === 0 && hasPossibleMove()) {
      success = true;
      break;
    }
  }
  // If permutations alone are unlucky, reroll candy colors in-place rather than
  // rebuilding the board; blockers, collectibles, holes, and portals stay fixed.
  if (!success) {
    for (var reroll = 0; reroll < 180 && !success; reroll++) {
      positions.forEach(function (pos) {
        var tile = board[pos.row][pos.col];
        if (tile && !tile.blocker && !tile.collectible) tile.type = randInt(levelConfig.typeCount);
      });
      if (Object.keys(computeMatchInfo().matched).length === 0 && hasPossibleMove()) success = true;
    }
  }
  if (!success) success = forcePlayableSwap(positions);
  if (!success) success = forcePlayableCluster();
  validateBoardVisuals();
  syncBoardLayers();
  selectedTile = null;
  resetIdleHint();
  gameState = success ? "fall" : "idle";
  phaseTimer = 0;
  sfx("swap_sound");
}

var levelLoadToken = 0;
var levelLoadSequence = 0;
var levelLoadingStartedAt = 0;
function startLevel(level, skipStory, developerBypassLives) {
  pendingAutoSpecials = [];
  if (save && save.pendingAttempt) settlePendingAttempt(false);
  applyLifeRefill();
  var bypassLifeCost = Boolean(developerBypassLives && developerAccount);
  if (save.lives <= 0 && !hasUnlimitedLives() && !bypassLifeCost) {
    showToast("No lives! Reset hearts for free in the shop.");
    return;
  }
  if (!skipStory) {
    var story = getStoryForLevel(level);
    if (story && !save.storySeen[story.id]) {
      showStoryDialog(story, function () { startLevel(level, true); });
      return;
    }
  }
  save.pendingAttempt = {
    level: level,
    movesUsed: 0,
    chargeable: !bypassLifeCost && !hasUnlimitedLives()
  };
  persist();
  showLevelLoading(level);
}
function showLevelLoading(level) {
  var guides = [
    { avatar: "character_mira", speaker: "Mira the Wayfinder", line: "Let's take this puzzle one move at a time." },
    { avatar: "character_pip", speaker: "Pip the Star Fox", line: "Take a breath and look for a simple match." },
    { avatar: "character_poppy", speaker: "Poppy the Sprite", line: "Every match adds a little spark to our journey." }
  ];
  var guide = guides[levelLoadSequence % guides.length];
  levelLoadSequence++;
  setImageAvatar($("levelLoadAvatar"), guide.avatar);
  $("levelLoadTitle").textContent = "Preparing Level " + level;
  $("levelLoadSpeaker").textContent = guide.speaker;
  $("levelLoadMessage").textContent = guide.line;
  showScreen("gameScreen");
  showOverlay("levelLoadingLayer");
  levelLoadingStartedAt = Date.now();
  gameState = "loading";
  frameAccumulator = 0;
  var token = ++levelLoadToken;
  // Give the browser a paint between showing the screen and generating the board.
  window.requestAnimationFrame(function () {
    window.requestAnimationFrame(function () {
      if (token === levelLoadToken) prepareLevel(level, token);
    });
  });
}
function prepareLevel(level, token) {
  if (token !== levelLoadToken) return;
  levelRandom = createSeededRandom((Math.imul(level, 2654435761) ^ 0x51A7E) >>> 0);
  activeLevel = level;
  loseReason = "";
  freeSwitchFirst = null;
  freeSwitchAction = false;
  boardSize = boardSizeForLevel(level);
  levelConfig = getLevelConfig(level);
  goalsLeft = 0;
  remainingBasketObjective = 0;
  basketsOnBoard = 0;
  basketsPendingSpawn = 0;
  boardStageIndex = 0;
  stageTransitionSnapshot = null;
  stageTransitionTimer = 0;
  var initialStage = levelConfig.boardStages && levelConfig.boardStages[0];
  resetBoardLayers(initialStage ? initialStage.topology : levelConfig.topology || buildBoardGeometry(level, boardSize));
  if (initialStage && initialStage.objectives) levelConfig.objectives = cloneStageObjectives(initialStage.objectives);
  movesLeft = levelConfig.moves;
  chocolateSpreadMoves = movesLeft;
  score = 0;
  timeLeft = levelConfig.timerSecs || 0;
  cascadeCount = 0;
  chocolateClearedThisTurn = false;
  cakeBoardClearPending = false;
  armedBooster = null;
  selectedTile = null;
  boardClickedA = null;
  boardClickedB = null;
  touchStart = null;
  swipeTriggered = false;
  clearParticleEffects();
  floatTexts = [];
  blastBeams = [];
  fishFlightFx = [];
  blastRings = [];
  delayedBlastRings = [];
  blockerHitFx = [];
  projectileFx = [];
  cobraSlitherFx = [];
  vortexFx = [];
  visualTime = 0;
  shakeTime = 0;
  shakeMag = 0;
  comboBanner = null;
  setComboBannerVisible(false);
  lastSwapKeys = null;
  lastSwapAxis = null;
  autoFinish = false;
  autoDelay = 0;
  finaleTriggered = false;
  sugarCrushActive = false;
  sugarDelay = 0;
  sugarBannerTimer = 0;
  resetIdleHint();
  setupBoardFences();
  setupBoardMechanics();
  initBoard();
  var moveGuard = 0;
  while (!hasPossibleMove() && moveGuard < 20) {
    initBoard();
    moveGuard++;
  }
  applyBlockers();
  seedBlueprintSpecials();
  seedLevelSpecialPair();
  ensureBlockerObjectives();
  spawnCollectibles();
  surroundCollectiblesWithBreakableBlockers();
  ensureBlockerObjectives();
  seedProceduralUnbreakables();
  applyPreLevelBoosters();
  reconcileCollectibleBaskets();
  auditAndRepairActiveObjectives(true);
  recalculateGoalsLeft();
  syncBoardLayers();
  resizeCanvas();
  $("levelText").textContent = level;
  $("levelLabel").textContent = levelConfig.remixEvent ? "MIX-UP" : levelConfig.boss
    ? (levelConfig.boardStages.length > 1
      ? (levelConfig.boardExpedition ? "EXPEDITION · 1/" : "BOSS · 1/") + levelConfig.boardStages.length
      : "BOSS")
    : levelConfig.difficulty;
  ["theme-candy", "theme-fruit", "theme-vegetable", "theme-flower", "theme-relic", "theme-cafe", "theme-wildlife", "theme-bubble", "theme-arcane", "theme-alphabet", "theme-sports", "theme-numbers", "theme-gem"].forEach(function (className) {
    $("gameScreen").classList.remove(className);
  });
  $("gameScreen").classList.add("theme-" + levelConfig.theme);
  $("gameScreen").classList.toggle("hard-level", levelConfig.pacing.kind === "spike");
  $("gameScreen").classList.toggle("boss-level", levelConfig.boss);
  var timerBox = $("timerBox");
  if (timerBox) timerBox.style.display = timeLeft > 0 ? "" : "none";
  $("timerLabel").textContent = levelConfig.event ? "RUSH" : "TIME";
  updateTimerDisplay();
  updateHudStats();
  refreshHud();
  var remainingLoadScreenMs = Math.max(0, 420 - (Date.now() - levelLoadingStartedAt));
  if (remainingLoadScreenMs > 0) {
    setTimeout(function () { revealLoadedLevel(level, token); }, remainingLoadScreenMs);
  } else {
    revealLoadedLevel(level, token);
  }
}
function revealLoadedLevel(level, token) {
  if (token !== levelLoadToken) return;
  showScreen("gameScreen");
  gameState = "idle";
  if (!hasPossibleMove()) shuffleBoard();
  sfx("click_sound");
  var chapterMessages = {
    51: "New world: Fruit Orchard — guide baskets to the exit!",
    101: "New world: Veggie Garden — clear the vine paths!",
    151: "New world: Flower Trail — gather petals and wake the garden!",
    251: "New world: Lost Guild Library — recover the Artificers' relics!",
    351: "New world: Starlight Cafe — restore the old recipes!",
    451: "New world: Wildwood and Blue Bay — help the animals find home!",
    601: "New world: Bubbleglass Coast — free the light inside the bubbles!",
    751: "New world: Arcane Workshop — pass the Guild's final tests!",
    1501: "New world: Letterlight Library — match the A, B, C, and D glyphs to restore the Starheart's lost alphabet!",
    1601: "New world: Starball Stadium — match footballs, basketballs, and cricket balls to relight the arena!",
    1701: "New world: Number Observatory — match each glowing digit from zero to nine to solve the Starheart sequence!",
    9001: "Final world: Gem Realm — unite the colors of the Starheart!"
  };
  var levelNotices = [];
  if (levelConfig.remixEvent) {
    var remixNames = levelConfig.themeMix.map(function (theme) { return WORLD_THEME_NAMES[theme] || theme; });
    levelNotices.push("SURPRISE MIX-UP: " + remixNames.join(" + ") + " share one board!");
  }
  if (levelConfig.event) levelNotices.push("TIME RUSH: finish every objective in " + formatTime(timeLeft * 1000) + "!");
  if (levelConfig.diagonalGravity) {
    levelNotices.push("SPECIAL GRAVITY: candies may slip diagonally around blocked drops on this level.");
  }
  if (levelConfig.objectives.some(function (objective) { return objective.type === "rainbow"; })) {
    levelNotices.push("RAINBOW RIVER: guide each drop down to the exit.");
  }
  if (boardMechanics.conveyors.some(function (belt) { return belt.loop; })) {
    levelNotices.push(levelConfig.blueprint && levelConfig.blueprint.deliveryPair
      ? "Conveyor loop: make three moves and the combo candies will dock together."
      : "Conveyor loop: candies circulate around the machine after each move.");
  } else if (boardMechanics.conveyors.length) {
    levelNotices.push("Conveyor belt: tiles on the marked row will shift after your move.");
  }
  if (levelConfig.blueprint && levelConfig.blueprint.kind === "key-lock") {
    levelNotices.push("KEY & LOCK: the detached pocket holds a Color Bomb and Rocket. Swap them to blast the main board.");
  } else if (levelConfig.blueprint && levelConfig.blueprint.kind === "portal-chain") {
    levelNotices.push("PORTAL CHAIN: falling candies zig-zag through three linked supply lanes.");
  } else if (boardMechanics.teleporters.length) {
    levelNotices.push("Paired portals move tiles between the marked gates after a drop.");
  }
  if (countCandyBombs() > 0) levelNotices.push("Ticking Candy Bombs are on the board. Clear them or use Bomb Cooler to add five turns to every timer.");
  if (chapterMessages[levelConfig.campaignLevel]) levelNotices.push(chapterMessages[levelConfig.campaignLevel]);
  if (levelConfig.boss) levelNotices.push("Boss: " + levelConfig.bossName + "! Clear 12 blockers.");
  if (levelNotices.length) showToast(levelNotices.join(" "));
}
function updateHudStats() {
  $("movesText").textContent = movesLeft;
  var coolerButton = $("btnBombCooler");
  if (coolerButton) coolerButton.hidden = countCandyBombs() <= 0;
  var extraMovesButton = $("btnExtraMoves");
  if (extraMovesButton) extraMovesButton.hidden = Boolean(!levelConfig || levelConfig.event || timeLeft > 0 || movesLeft > 5);
  var scoreObjective = levelConfig && levelConfig.objectives.filter(function (objective) {
    return objective.type === "score";
  })[0];
  $("targetLabel").textContent = scoreObjective ? "TARGET" : "GOALS LEFT";
  var remainingGoals = recalculateGoalsLeft();
  $("targetText").textContent = scoreObjective ? scoreObjective.amount : remainingGoals;
  $("scoreText").textContent = score;
  var bar = $("targetBarFill");
  if (bar) {
    var progress = $("targetProgress");
    if (progress) progress.style.display = scoreObjective ? "" : "none";
    var pct = scoreObjective ? clamp(score / scoreObjective.amount * 100, 0, 100) : 0;
    bar.style.width = pct + "%";
  }
  renderObjectives();
}
function getStoryForLevel(level) {
  var openingStories = {
    1: {
      id: "story-level-1", title: "The Starheart Is Fading", speaker: "Mira the Wayfinder", avatar: "character_mira",
      text: "The Saga Lands are losing their color. Pip and I must relight the Starheart, one puzzle at a time. Will you help us?",
      tip: "HOW TO PLAY · Swipe two neighboring tiles to line up three matching pieces."
    },
    2: {
      id: "story-level-2", title: "A Little Spark", speaker: "Pip the Star Fox", avatar: "character_pip",
      text: "That first burst sent a spark toward the Starheart! Match pieces to earn points and reach the goal before your moves run out.",
      tip: "Watch the MOVES LEFT counter and the goal above the board."
    },
    3: {
      id: "story-level-3", title: "A Rocket in the Sky", speaker: "Poppy the Sprite", avatar: "character_poppy",
      text: "Match four pieces in a line and the board makes a rocket tile for you. Clear that special tile to blast a whole row or column.",
      tip: "Special tiles form through matching; Guild tools are different and are earned gradually as the side story unfolds."
    },
    4: {
      id: "story-level-4", title: "The Star-shaped Blast", speaker: "Pip the Star Fox", avatar: "character_pip",
      text: "When a match turns a corner, it creates a bomb tile. Those little surprises will help us on tougher boards.",
      tip: "An L or T-shaped match creates a bomb special tile."
    },
    5: {
      id: "story-level-5", title: "The Starheart Artificers", speaker: "Mira the Wayfinder", avatar: "character_mira",
      text: "Pip has found an old satchel marked with the Starheart crest. It belonged to the Artificers, candy-crafters who made special tools to restore color to the Saga Lands. Their tools are scattered in hidden Guild caches; as our main journey opens new lands, we will recover them and use each one to help relight the Starheart.",
      tip: "SIDE STORY · The first Guild tool is hidden farther along the trail. New tools unlock gradually at their story milestones."
    },
    10: {
      id: "tutorial-guild-rocket", title: "Guild Cache · Rocket Booster", speaker: "Poppy the Sprite", avatar: "character_poppy",
      text: "Pip found the first cache of the Starheart Artificers, the candy-crafters who once helped keep the Saga Lands bright. Their Starburst Rocket channels a spark through one row and column, clearing a path for the Starheart.",
      tip: "TRY IT · Rocket → tap a tile to clear its row and column. This Guild tool does not spend a move."
    },
    15: {
      id: "tutorial-guild-bomb", title: "Guild Cache · Bomb Booster", speaker: "Pip the Star Fox", avatar: "character_pip",
      text: "The next Guild cache holds a Comet Bonbon: a wrapped burst of Starheart light made for breaking through a stubborn patch of corrupted candy.",
      tip: "TRY IT · Bomb → choose a tile to clear a 3×3 area. It does not spend a move."
    },
    20: {
      id: "tutorial-guild-hammer", title: "Guild Cache · Lollipop Hammer", speaker: "Mira the Wayfinder", avatar: "character_mira",
      text: "Mira uncovers the Guild's Lollipop Mallet, a candy-craft tool for carefully chipping away one obstacle layer without harming the land around it.",
      tip: "TRY IT · Tap a candy or one blocker layer. Collectibles cannot be smashed, and the tool costs no move."
    },
    25: {
      id: "tutorial-guild-colorbomb", title: "Guild Cache · Color Bomb Booster", speaker: "Poppy the Sprite", avatar: "character_poppy",
      text: "A Prism Sweet glows inside the next cache. The Artificers used it to gather scattered colors and send their light back into the Starheart.",
      tip: "TRY IT · Color Bomb → tap a color to clear every piece of that color."
    },
    30: {
      id: "tutorial-guild-shuffle", title: "Guild Cache · Shuffle Booster", speaker: "Pip the Star Fox", avatar: "character_pip",
      text: "The Guild left a Wayfinder Whirl for tangled boards. Its gentle magic rearranges movable candies, giving us a fresh route to the objective.",
      tip: "TRY IT · Tap Shuffle once. It mixes movable pieces without spending a move."
    },
    35: {
      id: "tutorial-guild-ufo", title: "Guild Cache · Star UFO", speaker: "Poppy the Sprite", avatar: "character_poppy",
      text: "A tiny Star-Skipper is tucked into the cache. The Artificers built it to deliver three wrapped bursts exactly where the Starheart's light is needed.",
      tip: "TRY IT · Tap the UFO on a settled board. It drops and detonates three Wrapped Candies without using a move."
    },
    40: {
      id: "tutorial-guild-party", title: "Guild Cache · Party Popper", speaker: "Mira the Wayfinder", avatar: "character_mira",
      text: "This cache holds a Guild Festival Sparkler, once used when a land's colors were restored. Its burst softens every blocker, then sends four special candies flying.",
      tip: "TRY IT · Party Popper → one layer of damage board-wide, followed by four exploding specials. No move is spent."
    },
    45: {
      id: "tutorial-guild-glove", title: "Guild Cache · Free Switch Glove", speaker: "Pip the Star Fox", avatar: "character_pip",
      text: "The Pairing Mitt belonged to the Guild's candy arrangers. It lets us nudge neighboring pieces into a better pattern without using a turn.",
      tip: "TRY IT · Glove → tap two adjacent movable candies. Fences and fixed blockers still stop a swap."
    },
    55: {
      id: "tutorial-guild-brush", title: "Guild Cache · Striped Brush", speaker: "Poppy the Sprite", avatar: "character_poppy",
      text: "In the Orchard's old workshop, Poppy finds the Guild's Stripe Brush. One careful stroke awakens a normal candy into a row-clearing or column-clearing special.",
      tip: "TRY IT · Tap again to switch Row/Column, then tap a normal candy. Using the brush costs no move."
    },
    60: {
      id: "tutorial-guild-extra-moves", title: "Guild Cache · Five Extra Moves", speaker: "Mira the Wayfinder", avatar: "character_mira",
      text: "A coil of Time-Taffy can stretch a non-timed trial by five moves. The Guild saved it for puzzles where one more careful plan could bring the Starheart closer.",
      tip: "Available only on non-timed levels; the tool itself does not spend a move."
    },
    65: {
      id: "tutorial-guild-sweet-teeth", title: "Guild Cache · Sweet Teeth", speaker: "Poppy the Sprite", avatar: "character_poppy",
      text: "The Guild's Crunch-Crown was made to nibble through stubborn candy and blockers when the path to a land's color is nearly clear.",
      tip: "TRY IT · Tap Sweet Teeth on a settled board. It chomps up to seven targets and does not spend a move."
    },
    70: {
      id: "tutorial-guild-pre-colorbomb", title: "Guild Cache · Starting Color Bomb", speaker: "Mira the Wayfinder", avatar: "character_mira",
      text: "The Artificers also left optional preparations for the journey ahead. This Opening Prism can be placed on the board before a level begins.",
      tip: "On the map, toggle the Color Bomb before Play. It is optional and consumes one from inventory when used."
    },
    75: {
      id: "tutorial-guild-pre-pair", title: "Guild Cache · Starting Special Pair", speaker: "Pip the Star Fox", avatar: "character_pip",
      text: "Pip discovers a Guild recipe for packing two special candies together, so the next board can begin with a little extra Starheart energy.",
      tip: "On the map, toggle this to start with one Striped and one Wrapped Candy. It is optional."
    },
    80: {
      id: "tutorial-guild-pre-fish", title: "Guild Cache · Starting Jelly Fish", speaker: "Poppy the Sprite", avatar: "character_poppy",
      text: "The final preparation is a Guide-Fish Charm. The Guild made these little helpers to seek out the obstacles dimming the Starheart.",
      tip: "On the map, toggle this to place a Jelly Fish on the starting board. Nothing is used unless you select it."
    },
    96: {
      id: "tutorial-guild-bomb-cooler", title: "Guild Cache · Bomb Cooler", speaker: "Pip the Star Fox", avatar: "character_pip",
      text: "As ticking Candy Bombs begin appearing, Pip finds the Guild's Frosted Heart Charm. It steadies every bomb timer, buying us time to protect the Starheart's light.",
      tip: "The cooler adds five turns to each Candy Bomb and only appears when bombs are on the board."
    },
    51: {
      id: "story-fruit-world", title: "Welcome to Fruit Orchard", speaker: "Mira the Wayfinder", avatar: "character_mira",
      text: "We have reached the orchard! The fruit baskets are caught at the top. Make matches beneath them to guide each basket down to the exit.",
      tip: "WORLD RULE · Baskets fall with the pieces. Swap them with a neighboring tile or clear a path to the bottom exit."
    }
  };
  var campaignLevel = campaignLevelForStage(level);
  if (isRemixEventLevel(level) && level === REMIX_EVENT_LEVELS[0]) {
    return {
      id: "story-first-remix-event", title: "A Surprise Three-World Board", speaker: "Poppy the Sprite", avatar: "character_poppy",
      text: "The trail has started weaving old favorites together! This special board mixes candy, fruit, and vegetables. Later surprise levels can pull in new worlds too, once we discover them.",
      tip: "REMIX EVENT · Match the mixed pieces by shape and color; only worlds already visited can appear."
    };
  }
  var worldStories = {
    51: { id: "story-world-fruit", title: "Fruit Orchard", speaker: "Mira the Wayfinder", avatar: "character_mira", text: "The first restored Starheart spark opens the Fruit Orchard. The orchard's baskets are trapped in the branches; guide them down while the Guild learns how to heal this land.", tip: "WORLD 2 · Make matches beneath baskets to guide them to the exit." },
    101: { id: "story-world-vegetable", title: "Veggie Garden", speaker: "Pip the Star Fox", avatar: "character_pip", text: "Beyond the orchard lies a garden tangled by old vine magic. Its vegetables have gone dim, and the Starheart needs us to clear a path through the harvest.", tip: "WORLD 3 · Clear the garden blockers and rescue the harvest." },
    151: { id: "story-world-flower", title: "The Blooming Trail", speaker: "Poppy the Sprite", avatar: "character_poppy", text: "A flower gate opens when the first three lands shine together. Roses, lilies, and other blooms hold tiny Starheart sparks; help the Guild gather them and wake the sleeping garden.", tip: "WORLD 4 · Flower pieces and petal goals join the adventure." },
    251: { id: "story-world-relic", title: "The Lost Guild Library", speaker: "Mira the Wayfinder", avatar: "character_mira", text: "An old library appears behind the flower wall. Cups, books, keys, and keepsakes belonged to the Starheart Artificers. Their notes may explain why the worlds were scattered.", tip: "WORLD 5 · Match relics and guide selected keepsakes to the exit." },
    351: { id: "story-world-cafe", title: "The Starlight Cafe", speaker: "Pip the Star Fox", avatar: "character_pip", text: "The Guild's notes lead to a cafe where cupcakes, donuts, ice cream, and coffee once powered long journeys. Its ovens have gone wild; restore the recipes to reveal the next clue.", tip: "WORLD 6 · Cafe treats become match pieces and recipe goals." },
    451: { id: "story-world-wildlife", title: "The Wildwood and Blue Bay", speaker: "Poppy the Sprite", avatar: "character_poppy", text: "The Starheart's light reaches the wildwood and shore. Pandas, cats, dogs, birds, fish, and shellfolk need help finding their homes as the old paths return.", tip: "WORLD 7 · Rescue friends and clear paths through the habitats." },
    601: { id: "story-world-bubbles", title: "The Bubbleglass Coast", speaker: "Mira the Wayfinder", avatar: "character_mira", text: "Along the coast, colored bubbles and glass marbles have trapped more Starheart sparks. The Guild's notes describe how to pop the bubbles and free the light inside.", tip: "WORLD 8 · Bubble and marble pieces bring new match challenges." },
    751: { id: "story-world-arcane", title: "The Arcane Workshop", speaker: "Pip the Star Fox", avatar: "character_pip", text: "Potions, swords, shields, skulls, and mystic crystals fill the Artificers' last workshop. These were made to protect the Starheart—not to conquer the lands. We must learn their patterns before the final journey.", tip: "WORLD 9 · Arcane relics and their guardians stand between us and the Starheart." },
    1501: { id: "story-world-alphabet", title: "The Letterlight Library", speaker: "Pip the Star Fox", avatar: "character_pip", text: "A hidden page in the Artificers' book opens the Letterlight Library. Its four living glyphs—A, B, C, and D—have scattered, and their letters hold a forgotten Starheart verse. Match each letter to help Pip restore the verse.", tip: "NEW MATCH SET · Make ordinary matches of three or more identical letters. Swaps, cascades, blockers, and specials work as before." },
    1601: { id: "story-world-sports", title: "The Starball Stadium", speaker: "Mira the Wayfinder", avatar: "character_mira", text: "The old Starball Stadium is quiet: a football, basketball, and cricket ball each carry one spark from its lost victory lantern. Match the same kind of ball to bring the crowd's Starheart cheer back to life.", tip: "NEW MATCH SET · Footballs match footballs, basketballs match basketballs, and cricket balls match cricket balls. All usual match rules stay the same." },
    1701: { id: "story-world-numbers", title: "The Number Observatory", speaker: "Poppy the Sprite", avatar: "character_poppy", text: "At the Number Observatory, the Artificers left a glowing sequence from zero to nine. The digits have drifted out of order and dimmed the Starheart's compass. Match identical numbers to make the sequence shine again.", tip: "NEW MATCH SET · Match identical digits from 0 to 9. The board, blockers, specials, and move rules are unchanged." },
    9001: { id: "story-world-gem-final", title: "The Diamond Heart", speaker: "Mira the Wayfinder", avatar: "character_mira", text: "At last, every path converges in the Gem Realm. Ruby, diamond, emerald, and sapphire carry the Starheart's missing colors. The final journey is to unite them and restore the Saga Lands for good.", tip: "FINAL WORLD · The Gem Realm is the last main-story chapter; surprise remix levels can still appear along the way." }
  };
  if (!isRemixEventLevel(level) && worldStories[campaignLevel]) return worldStories[campaignLevel];
  if (!isRemixEventLevel(level) && campaignLevel >= 901 && campaignLevel < CFG.themeUnlock.gem && (campaignLevel - 901) % 500 === 0) {
    var returnTheme = getCampaignWorldTheme(campaignLevel);
    var returnStories = {
      flower: ["A Second Bloom", "The petals are glowing again, but a new thorned path is blocking the Starheart spark. The Guild's garden map points to a hidden route through the returning flowers."],
      relic: ["The Library's Hidden Wing", "A newly opened library wing reveals another Artificer journal. Its clues connect the old relics to the worlds we have already restored."],
      cafe: ["The Cafe's Secret Recipe", "A fresh page from the Guild recipe book appears beneath the cafe counter. Each restored treat brightens another part of the Starheart map."],
      wildlife: ["Wildwood Homecoming", "The rescued friends have found a new trail through the forest and shore. Follow them to discover a Starheart spark hidden beyond their habitats."],
      bubble: ["Marbles of Memory", "The freed bubbles reveal colored memories from earlier worlds. Match the marbles to piece together the Artificers' final warning."],
      arcane: ["The Workshop's Last Lesson", "The Arcane Workshop opens a sealed chamber. Its shields and potions were built to guard the path to the Gem Realm, and the Guild left one final test." ]
    };
    var returnStory = returnStories[returnTheme] || returnStories.flower;
    return {
      id: "story-return-arc-" + campaignLevel,
      title: returnStory[0] + " · Level " + level,
      speaker: returnTheme === "flower" || returnTheme === "cafe" ? "Poppy the Sprite" : "Mira the Wayfinder",
      avatar: returnTheme === "flower" || returnTheme === "cafe" ? "character_poppy" : "character_mira",
      text: returnStory[1],
      tip: "SIDE STORY · This returning region adds a new route and mixes familiar pieces with the latest worlds."
    };
  }
  if (openingStories[level]) return openingStories[level];
  var endlessArc = getEndlessArcData(campaignLevel);
  if (endlessArc && [1, 11, 36, 50].indexOf(endlessArc.chapterLevel) >= 0) {
    var phase = endlessArc.chapterLevel;
    var mechanicLabel = endlessArc.mechanic === "mixed" ? "conveyor belts and paired portals" :
      endlessArc.mechanic === "portals" ? "paired portals" : "conveyor belts";
    var beat = phase === 1 ? {
      title: "A New Wayfinder Expedition",
      text: "Mira's compass turns toward Realm " + endlessArc.number + ", the " + endlessArc.name + ". A fresh Starheart echo is waiting beyond the familiar trail.",
      tip: "DISCOVERY · This 50-level realm arc has its own guardian and mechanic rhythm."
    } : phase === 11 ? {
      title: "The Realm's Rhythm",
      text: "The first clues reveal how the " + endlessArc.name + " bends around " + mechanicLabel + ". Mira marks the safe routes while the Starheart pulse grows stronger.",
      tip: "ESCALATION · Watch the board for this realm's featured mechanic."
    } : phase === 36 ? {
      title: "The Shard's Last Ward",
      text: "The compass points to the heart of the " + endlessArc.name + ". The remaining path is tangled, but Pip spots a way through the guardian's final ward.",
      tip: "CLIMAX · Plan around blockers and the rotating board mechanics."
    } : {
      title: "Guardian of the " + endlessArc.name,
      text: "At the realm's core, its guardian protects a Starheart shard. Clear the ward, restore the shard, and the compass will reveal another uncharted land.",
      tip: "REALM RESTORATION · A new expedition begins after this chapter."
    };
    return {
      id: "endless-arc-" + endlessArc.number + "-beat-" + phase,
      title: beat.title,
      speaker: phase === 11 ? "Pip the Star Fox" : "Mira the Wayfinder",
      avatar: phase === 11 ? "character_pip" : "character_mira",
      text: beat.text,
      tip: beat.tip
    };
  }
  if (isBossStage(level)) {
    var theme = getLevelTheme(level);
    var bossNames = {
      candy: "Jelly Guardian", fruit: "Orchard Guardian", vegetable: "Vine Guardian", flower: "Briar Guardian",
      relic: "Lost Curator", cafe: "Sugar Chef", wildlife: "Wildwood Guardian", bubble: "Bubble Keeper",
      arcane: "Spellkeeper", gem: "Crystal Guardian"
    };
    var bossVoices = {
      candy: { speaker: "Poppy the Sprite", avatar: "character_poppy", text: "The Jelly Guardian has sealed the path with sticky jelly. Clear the blockers and we can restore this part of the Starheart." },
      fruit: { speaker: "Mira the Wayfinder", avatar: "character_mira", text: "The Orchard Guardian is hiding the way forward beneath jam and tangled roots. Clear the blockers to open the next trail." },
      vegetable: { speaker: "Pip the Star Fox", avatar: "character_pip", text: "The Vine Guardian has wrapped the path in chains. Break through the vines and help the garden breathe again." },
      flower: { speaker: "Poppy the Sprite", avatar: "character_poppy", text: "The Briar Guardian has tangled the flower trail. Clear the blockers to free the petals and wake the garden." },
      relic: { speaker: "Mira the Wayfinder", avatar: "character_mira", text: "The Lost Curator is guarding a page from the Guild's book. Clear the blockers to uncover its clue." },
      cafe: { speaker: "Pip the Star Fox", avatar: "character_pip", text: "The Sugar Chef has sealed the cafe recipes behind layers of chocolate and icing. Clear a path to restore the kitchen." },
      wildlife: { speaker: "Poppy the Sprite", avatar: "character_poppy", text: "The Wildwood Guardian has blocked the animals' trail home. Clear the blockers so the friends can return to their habitats." },
      bubble: { speaker: "Mira the Wayfinder", avatar: "character_mira", text: "The Bubble Keeper has trapped the shoreline light inside a wall of bubbles. Pop through and release it." },
      arcane: { speaker: "Pip the Star Fox", avatar: "character_pip", text: "The Spellkeeper is testing whether we can handle the Guild's ancient magic. Break the ward and reach the final clue." },
      gem: { speaker: "Poppy the Sprite", avatar: "character_poppy", text: "The Crystal Guardian has frozen the Starheart's light. Shatter the ice and let the colors flow again." }
    };
    var voice = bossVoices[theme] || bossVoices.candy;
    return {
      id: "boss-story-" + level,
      title: "Guardian Challenge · Level " + level,
      speaker: voice.speaker,
      avatar: voice.avatar,
      text: voice.text,
      tip: "BOSS TRIAL · Clear 12 themed blockers and complete the level objectives."
    };
  }
  return null;
}
function showStoryDialog(story, onContinue) {
  activeStory = story;
  storyContinuation = onContinue;
  $("storyTitle").textContent = story.title;
  setImageAvatar($("storyAvatar"), story.avatar);
  $("storySpeaker").textContent = story.speaker;
  $("storyText").textContent = story.text;
  $("storyTip").textContent = story.tip || "";
  $("storyContinue").textContent = story.id.indexOf("tutorial-") === 0
    ? "Start Tutorial Level"
    : story.id.indexOf("boss-story-") === 0 ? "Face the Guardian" : "Continue";
  showOverlay("storyLayer");
}
function continueStory() {
  if (activeStory && save.storySeen) {
    save.storySeen[activeStory.id] = true;
    persist();
  }
  hideOverlay("storyLayer");
  var next = storyContinuation;
  activeStory = null;
  storyContinuation = null;
  if (next) next();
}
function renderResultStars(count, failed) {
  var container = $("resultStars");
  if (!container) return;
  container.textContent = "";
  container.setAttribute("aria-label", failed ? "Level failed" : count + " stars earned");
  var total = failed ? 1 : count;
  var assetId = failed ? "ui_heart_broken" : "ui_star";
  for (var i = 0; i < total; i++) {
    var image = document.createElement("img");
    image.src = images[assetId] ? images[assetId].src : assets[assetId].url;
    image.alt = "";
    image.setAttribute("aria-hidden", "true");
    container.appendChild(image);
  }
}
function levelWin() {
  if (gameState === "over") return;
  updateDailyTaskProgress("win", 1);
  updateChocolateBoxProgress("wins", 1);
  if (save) save.pendingAttempt = null;
  gameState = "over";
  autoFinish = false;
  sugarCrushActive = false;
  var remixBonus = levelConfig.remixEvent ? 100 : 0;
  var reward = CFG.economy.winCoinBase + activeLevel * CFG.economy.winCoinPerLevel + movesLeft * CFG.economy.movesLeftCoinBonus + remixBonus;
  var episodeBonus = 0;
  if (!save.episodeRewards) save.episodeRewards = {};
  var campaignLevel = campaignLevelForStage(activeLevel);
  var episodeKey = String(campaignLevel);
  if (!isRemixEventLevel(activeLevel) && campaignLevel > 0 && campaignLevel % 15 === 0 && !save.episodeRewards[episodeKey]) {
    episodeBonus = 100000;
    save.episodeRewards[episodeKey] = true;
  }
  save.coins += reward + episodeBonus;
  var expGain = CFG.playerExp.winBase + movesLeft * CFG.playerExp.perMove + activeLevel * CFG.playerExp.perLevel;
  addExp(expGain);
  if (activeLevel >= save.level && activeLevel < CFG.levels.totalLevels) save.level = activeLevel + 1;
  else if (activeLevel >= save.level) save.level = activeLevel;

  var milestoneBonusText = "";
  var remixBonusText = remixBonus ? " Surprise Remix bonus: +100 coins!" : "";
  if (!save.levelFailures) save.levelFailures = {};
  delete save.levelFailures[String(activeLevel)];
  if (activeLevel % 10 === 0 && !save.milestones[String(activeLevel)]) {
    var milestoneBoosters = ["rocket", "bomb", "colorbomb", "hammer", "shuffle"];
    var booster = milestoneBoosters[(activeLevel / 10 - 1) % milestoneBoosters.length];
    save.milestones[String(activeLevel)] = true;
    save.coins += 100;
    save.boosters[booster] = (save.boosters[booster] || 0) + 1;
    var boosterLabels = { rocket: "Rocket", bomb: "Bomb", colorbomb: "Color Bomb", hammer: "Hammer", shuffle: "Shuffle" };
    milestoneBonusText = " Milestone bonus: +100 coins and +1 " + boosterLabels[booster] + "!";
    showToast("Milestone cleared! +100 coins and a " + boosterLabels[booster] + "!");
  }
  persist();
  sfx("win_sound");
  $("resultTitle").textContent = levelConfig.boss
    ? levelConfig.bossName + " Defeated!"
    : levelConfig.remixEvent
      ? "Surprise Remix " + activeLevel + " Complete!"
      : "Level " + activeLevel + " Complete!";
  var ratio = levelConfig.target > 0 ? score / levelConfig.target : 1;
  renderResultStars(ratio >= 1.6 ? 3 : ratio >= 1.25 ? 2 : 1, false);
  var bossEpilogues = {
    candy: "The jelly melts away and the Starheart sends a warm spark toward the next world. ",
    fruit: "The orchard path opens, and the rescued baskets return color to the Saga Lands. ",
    vegetable: "The vines loosen their grip; the garden can grow freely again. ",
    flower: "The flowers bloom and send their color back to the Starheart. ",
    relic: "The Guild's recovered notes reveal another path through the Saga Lands. ",
    cafe: "The restored recipes bring warmth and color back to the old cafe. ",
    wildlife: "The rescued friends return to their homes beneath the Starheart's light. ",
    bubble: "The bubbles burst, freeing the colors trapped along the coast. ",
    arcane: "The Arcane Workshop opens its gates to the final realm. ",
    gem: "The gems unite, restoring the Starheart's brilliant colors. "
  };
  var storyRewardLine = levelConfig.endlessArc && levelConfig.boss
    ? "The Starheart shard shines again in the " + levelConfig.endlessArc.name + "; Mira's compass points toward the next realm. "
    : levelConfig.boss ? (bossEpilogues[levelConfig.theme] || bossEpilogues.candy) : "";
  var episodeRewardText = episodeBonus ? " 15-level episode complete: +100,000 coins!" : "";
  $("resultMsg").textContent = storyRewardLine + "Level reward: " + reward + " coins! EXP +" + expGain +
    milestoneBonusText + remixBonusText + episodeRewardText;
  $("resultScore").textContent = score;
  $("btnNext").style.display = activeLevel < CFG.levels.totalLevels ? "" : "none";
  showOverlay("resultLayer");
  refreshHud();
}
function levelLose() {
  if (gameState === "over") return;
  settlePendingAttempt(true);
  gameState = "over";
  autoFinish = false;
  sugarCrushActive = false;
  if (!save.levelFailures) save.levelFailures = {};
  var failureKey = String(activeLevel);
  save.levelFailures[failureKey] = Math.min(99, (save.levelFailures[failureKey] || 0) + 1);
  persist();
  sfx("lose_sound");
  $("resultTitle").textContent = loseReason ? "Candy Bomb!" : movesLeft <= 0 ? "Out of Moves!" : "Time's Up!";
  renderResultStars(0, true);
  $("resultMsg").textContent = loseReason || "Objectives remain! Break every requirement before the level ends.";
  loseReason = "";
  $("resultScore").textContent = score;
  $("btnNext").style.display = "none";
  showOverlay("resultLayer");
  refreshHud();
}

function canvasPoint(ev) {
  var rect = canvas.getBoundingClientRect();
  return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
}
function pointToCell(p) {
  return {
    col: clamp(Math.floor(p.x / tileSize), 0, boardSize - 1),
    row: clamp(Math.floor(p.y / tileSize), 0, boardSize - 1)
  };
}
function isAdjacent(a, b) {
  return GAME_ENGINE.areAdjacent(a, b);
}
function attemptSwap(a, b) {
  if (!a || !b) return;
  var swapRule = GAME_ENGINE.legalSwap(board, a, b, {
    size: boardSize, width: BOARD_WIDTH, topology: boardGeometry, fences: boardFences,
    canSwapTile: canSwapTile, isBlockedSpecial: isBlockedSpecial
  });
  if (swapRule.reason === "not-adjacent" || swapRule.reason === "void") return;
  resetIdleHint();
  if (swapRule.reason === "fence") {
    showToast("A candy fence blocks this swap!");
    sfx("click_sound");
    return;
  }

  if (isCollectible(a) || isCollectible(b)) {
    if (!canSwapTile(a) || !canSwapTile(b) || isBlockedSpecial(a) || isBlockedSpecial(b)) {
      showToast("That collectible cannot swap through a blocker!");
      sfx("click_sound");
      return;
    }
    playPlayerMoveSfx();
    lastSwapBaselineMatches = findMatches();
    boardClickedA = a;
    boardClickedB = b;
    swapTiles(a, b);
    lastSwapKeys = {};
    lastSwapKeys[keyOf(a.row, a.col)] = true;
    lastSwapKeys[keyOf(b.row, b.col)] = true;
    lastSwapAxis = a.row === b.row ? "h" : "v";
    gameState = "swap";
    phaseTimer = 0;
    return;
  }

  if (isColorBomb(a) || isColorBomb(b)) {
    if (!canSwapTile(a) || !canSwapTile(b) || isBlockedSpecial(a) || isBlockedSpecial(b)) {
      showToast("Blocked! Break the blocker before using this special!");
      sfx("click_sound");
      return;
    }
    playPlayerMoveSfx();
    activateColorBomb(a, b, true);
    return;
  }

  var hasActivatableSpecial = (isRocketOrBomb(a) || isRocketOrBomb(b)) &&
    canSwapTile(a) && canSwapTile(b) &&
    !isBlockedSpecial(a) && !isBlockedSpecial(b);
  if (hasActivatableSpecial) {
    playPlayerMoveSfx();
    activateSpecialSwap(a, b);
    return;
  }

  if (!canSwapTile(a) || !canSwapTile(b) || isBlockedSpecial(a) || isBlockedSpecial(b)) {
    showToast("Blockers hold those squares. Clear them from beside or use a blast!");
    sfx("click_sound");
    return;
  }

  playPlayerMoveSfx();
  lastSwapBaselineMatches = findMatches();
  boardClickedA = a;
  boardClickedB = b;
  swapTiles(a, b);
  lastSwapKeys = {};
  lastSwapKeys[keyOf(a.row, a.col)] = true;
  lastSwapKeys[keyOf(b.row, b.col)] = true;
  lastSwapAxis = a.row === b.row ? "h" : "v";
  gameState = "swap";
  phaseTimer = 0;
}
function handleTap(row, col) {
  var tile = board[row][col];
  if (!tile) return;
  if (!selectedTile) {
    selectedTile = tile;
    sfx("click_sound");
    return;
  }
  if (selectedTile === tile) {
    selectedTile = null;
    return;
  }
  if (isAdjacent(selectedTile, tile)) {
    var a = selectedTile;
    selectedTile = null;
    attemptSwap(a, tile);
  } else {
    selectedTile = tile;
    sfx("click_sound");
  }
}
function onPointerDown(ev) {
  ev.preventDefault();
  resetIdleHint();
  if (autoFinish) return;
  if (gameState !== "idle") return;
  touchStart = canvasPoint(ev);
  var cell = pointToCell(touchStart);
  touchStartRow = cell.row;
  touchStartCol = cell.col;
  swipeTriggered = false;
}
function onPointerMove(ev) {
  if (!touchStart || swipeTriggered || gameState !== "idle" || autoFinish || armedBooster) return;
  ev.preventDefault();
  var p = canvasPoint(ev);
  var dx = p.x - touchStart.x;
  var dy = p.y - touchStart.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < CFG.board.swipeThreshold) return;
  swipeTriggered = true;
  var dc = 0, dr = 0;
  if (Math.abs(dx) > Math.abs(dy)) dc = dx > 0 ? 1 : -1;
  else dr = dy > 0 ? 1 : -1;
  var nc = touchStartCol + dc;
  var nr = touchStartRow + dr;
  if (nc < 0 || nc >= boardSize || nr < 0 || nr >= boardSize) {
    touchStart = null;
    return;
  }
  var tile = board[touchStartRow][touchStartCol];
  var other = board[nr][nc];
  touchStart = null;
  if (!tile || !other) return;
  selectedTile = null;
  attemptSwap(tile, other);
}
function onPointerUp(ev) {
  ev.preventDefault();
  if (!touchStart || gameState !== "idle" || autoFinish) {
    touchStart = null;
    swipeTriggered = false;
    return;
  }
  var p = canvasPoint(ev);
  var dx = p.x - touchStart.x;
  var dy = p.y - touchStart.y;
  var row = touchStartRow;
  var col = touchStartCol;
  touchStart = null;
  swipeTriggered = false;
  if (row < 0 || col < 0) return;
  var tile = board[row][col];
  if (!tile) return;
  if (armedBooster) {
    if (autoFinish || gameState !== "idle") { showToast("Wait for the board to settle!"); return; }
    if (armedBooster === "glove") {
      if (!isBoosterUnlocked("glove")) { showBoosterLocked("glove"); armedBooster = null; freeSwitchFirst = null; updateBoosterArmed(); return; }
      if (!hasBooster("glove")) { armedBooster = null; freeSwitchFirst = null; updateBoosterArmed(); openShopForBooster("glove"); return; }
      if (!freeSwitchFirst) {
        if (tile.dying || !canSwapTile(tile) || isCollectible(tile) || isImmovable(tile)) { showToast("Choose a movable candy first."); return; }
        freeSwitchFirst = tile;
        selectedTile = tile;
        showToast("Free Switch: tap an adjacent tile. No move will be spent.");
        return;
      }
      if (tile === freeSwitchFirst) {
        freeSwitchFirst = null;
        selectedTile = null;
        showToast("Choose the first candy again.");
        return;
      }
      if (performFreeSwitch(freeSwitchFirst, tile)) {
        freeSwitchFirst = null;
        selectedTile = null;
        armedBooster = null;
        updateBoosterArmed();
      } else if (!isAdjacent(freeSwitchFirst, tile)) {
        freeSwitchFirst = !tile.dying && canSwapTile(tile) && !isCollectible(tile) ? tile : null;
        selectedTile = freeSwitchFirst;
      }
      return;
    }
    if (!isBoosterUnlocked(armedBooster)) {
      showBoosterLocked(armedBooster);
      armedBooster = null;
      updateBoosterArmed();
      return;
    }
    if (armedBooster === "rocket") {
      if (!hasBooster("rocket")) { armedBooster = null; updateBoosterArmed(); openShopForBooster("rocket"); return; }
      if (!applyRocket(row, col)) return;
      consumeBooster("rocket");
    } else if (armedBooster === "bomb") {
      if (!hasBooster("bomb")) { armedBooster = null; updateBoosterArmed(); openShopForBooster("bomb"); return; }
      if (!applyBomb(row, col)) return;
      consumeBooster("bomb");
    } else if (armedBooster === "colorbomb") {
      if (!hasBooster("colorbomb")) {
        armedBooster = null;
        updateBoosterArmed();
        openShopForBooster("colorbomb");
        return;
      }
      if (!tile || tile.dying || tile.collectible || tile.type < 0) {
        showToast("Pick a colored tile!");
        return;
      }
      if (!applyColorBombBooster(row, col)) return;
      consumeBooster("colorbomb");
    } else if (armedBooster === "stripedBrush") {
      if (!hasBooster("stripedBrush")) { armedBooster = null; updateBoosterArmed(); openShopForBooster("stripedBrush"); return; }
      if (!applyStripedBrush(tile)) return;
      consumeBooster("stripedBrush");
    } else if (armedBooster === "hammer") {
      if (!hasBooster("hammer")) { armedBooster = null; updateBoosterArmed(); openShopForBooster("hammer"); return; }
      if (tile.collectible && !tile.blocker) {
        showToast("Guide the collectible to the bottom exit!");
        return;
      }
      if (!applyHammer(row, col)) return;
      consumeBooster("hammer");
    }
    armedBooster = null;
    persist();
    refreshHud();
    updateBoosterArmed();
    return;
  }
  if (Math.abs(dx) < CFG.board.swipeThreshold && Math.abs(dy) < CFG.board.swipeThreshold) {
    handleTap(row, col);
    return;
  }
  selectedTile = null;
  var dc = 0, dr = 0;
  if (Math.abs(dx) > Math.abs(dy)) dc = dx > 0 ? 1 : -1;
  else dr = dy > 0 ? 1 : -1;
  var nc = col + dc, nr = row + dr;
  if (nc < 0 || nc >= boardSize || nr < 0 || nr >= boardSize) return;
  var other = board[nr][nc];
  if (!other) return;
  attemptSwap(tile, other);
}
function updateBoosterArmed() {
  if (armedBooster !== "glove") { freeSwitchFirst = null; selectedTile = null; }
  $("btnRocket").classList.toggle("armed", armedBooster === "rocket");
  $("btnBomb").classList.toggle("armed", armedBooster === "bomb");
  if ($("btnColorBomb")) $("btnColorBomb").classList.toggle("armed", armedBooster === "colorbomb");
  $("btnHammer").classList.toggle("armed", armedBooster === "hammer");
  $("btnGlove").classList.toggle("armed", armedBooster === "glove");
  $("btnStripedBrush").classList.toggle("armed", armedBooster === "stripedBrush");
  $("btnStripedBrush").title = "Striped Brush · " + (stripedBrushDirection === "h" ? "Row" : "Column");
  var activeHints = {
    rocket: "Tap a playable tile to clear its fenced row and column. Tap Rocket again to cancel.",
    bomb: "Tap a playable tile to blast nearby spaces. Tap Bomb again to cancel.",
    colorbomb: "Tap a colored candy to clear that color. Tap Color Bomb again to cancel.",
    hammer: "Tap a tile to damage its layer or trigger its special. Tap Hammer again to cancel.",
    glove: "Tap two adjacent movable tiles to switch them for free. Tap Glove again to cancel.",
    stripedBrush: "Tap a normal candy to apply a " + (stripedBrushDirection === "h" ? "row" : "column") + " stripe."
  };
  ["btnRocket", "btnBomb", "btnColorBomb", "btnHammer", "btnGlove", "btnStripedBrush"].forEach(function (id) {
    var button = $(id);
    if (!button) return;
    var kind = id === "btnRocket" ? "rocket" : id === "btnBomb" ? "bomb" :
      id === "btnColorBomb" ? "colorbomb" : id === "btnHammer" ? "hammer" :
      id === "btnGlove" ? "glove" : "stripedBrush";
    button.title = armedBooster === kind ? activeHints[kind] : "Activate " + kind + " booster";
    button.setAttribute("aria-pressed", armedBooster === kind ? "true" : "false");
  });
  $("btnShuffle").classList.remove("armed");
  $("btnUfo").classList.remove("armed");
  $("btnParty").classList.remove("armed");
}

function resizeCanvas() {
  var wrap = $("boardWrap");
  if (!wrap || !canvas) return;
  // Match the backing store to the display's full native pixel ratio. Performance
  // presets may reduce effects/frame rate, but never downscale canvas resolution.
  dpr = window.devicePixelRatio || 1;
  var maxBoardPixel = Math.floor(Math.min(wrap.clientWidth, wrap.clientHeight));
  if (maxBoardPixel <= 0) return;
  // Early boards occupy about three-quarters of the available space; grow the
  // footprint with the grid while retaining a clean, readable tile size.
  var boardScale = Math.min(1, 0.75 + (boardSize - 5) * 0.05);
  tileSize = maxBoardPixel * boardScale / boardSize;
  boardPixel = tileSize * boardSize;
  canvas.style.width = boardPixel + "px";
  canvas.style.height = boardPixel + "px";
  canvas.width = Math.round(boardPixel * dpr);
  canvas.height = Math.round(boardPixel * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  clearParticleEffects();
  floatTexts = [];
  blastBeams = [];
  fishFlightFx = [];
  blastRings = [];
  for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) {
      if (board[r] && board[r][c]) {
        var t = board[r][c];
        t.x = t.col * tileSize; t.y = t.row * tileSize;
        t.tx = t.x; t.ty = t.y;
      }
    }
  }
}
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function drawSpecialOverlay(tile, size) {
  if (!tile.special) return;
  var kind = tile.special.kind;
  var overlaySize = size * 0.88;

  if (kind === "rocket-h" || kind === "rocket-v") {
    ctx.save();
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.42, 0, Math.PI * 2);
    ctx.fill();
    if (kind === "rocket-h") ctx.rotate(Math.PI / 2);
    var rocketImg = images["booster_rocket"];
    if (rocketImg) ctx.drawImage(rocketImg, -overlaySize / 2, -overlaySize / 2, overlaySize, overlaySize);
    else drawEmojiGamePiece(boosterEmoji("rocket"), overlaySize);
    ctx.restore();
    return;
  }

  if (kind === "wrapped") {
    var wrappedImg = images["special_wrapped"];
    if (wrappedImg) ctx.drawImage(wrappedImg, -overlaySize / 2, -overlaySize / 2, overlaySize, overlaySize);
    else drawEmojiGamePiece(emojiForAsset("special_wrapped"), overlaySize);
    return;
  }

  if (kind === "bomb") {
    ctx.save();
    ctx.fillStyle = "rgba(255, 230, 150, 0.9)";
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.44, 0, Math.PI * 2);
    ctx.fill();
    var bombImg = images["booster_bomb"];
    if (bombImg) ctx.drawImage(bombImg, -overlaySize / 2, -overlaySize / 2, overlaySize, overlaySize);
    else drawEmojiGamePiece(boosterEmoji("bomb"), overlaySize);
    ctx.restore();
    return;
  }

  if (kind === "jelly-fish") {
    var fishImg = images["booster_jelly_fish"] || images["wildlife_fish"];
    if (fishImg) ctx.drawImage(fishImg, -overlaySize / 2, -overlaySize / 2, overlaySize, overlaySize);
    else drawEmojiGamePiece(boosterEmoji("fish"), overlaySize);
    return;
  }

  if (kind === "color-bomb") {
    var colorBombImg = images["booster_color_bomb"];
    if (colorBombImg) ctx.drawImage(colorBombImg, -overlaySize / 2, -overlaySize / 2, overlaySize, overlaySize);
    else drawEmojiGamePiece(boosterEmoji("colorbomb"), overlaySize);
  }
}
function drawBlockerOverlay(tile) {
  if (!tile || !tile.blocker) return;
  var kind = tile.blocker.kind;
  var damaged = tile.blocker.hits < tile.blocker.maxHits;
  var assetId = "blocker_" + kind;
  var img = blockerImageFor(kind);
  var size = tileSize * 0.84;
  ctx.save();
  if (kind === "magicMixer") {
    ctx.translate(Math.sin(visualTime * 24) * tileSize * 0.025,
      Math.cos(visualTime * 19) * tileSize * 0.018);
    ctx.rotate(Math.sin(visualTime * 22) * 0.045);
  }
  ctx.globalAlpha *= damaged ? 0.58 : kind === "jelly" ? 0.55 : 0.9;
  if (img) ctx.drawImage(img, -size / 2, -size / 2, size, size);
  else drawEmojiGamePiece(emojiForAsset(assetId) || emojiForAsset("default"), size);

  if (tile.blocker.hits > 1) {
    ctx.font = "bold " + Math.floor(tileSize * 0.22) + "px sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = Math.max(3, tileSize * 0.1);
    ctx.strokeStyle = "rgba(57,35,75,0.82)";
    ctx.strokeText(String(tile.blocker.hits), tileSize * 0.31, tileSize * 0.31);
    ctx.fillStyle = "#fff";
    ctx.fillText(String(tile.blocker.hits), tileSize * 0.31, tileSize * 0.31);
  }
  if (kind === "candyBomb") {
    ctx.font = "bold " + Math.floor(tileSize * 0.24) + "px sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = Math.max(3, tileSize * 0.1);
    ctx.strokeStyle = "rgba(57,35,75,0.82)";
    ctx.strokeText(String(tile.blocker.timerMoves), 0, tileSize * 0.31);
    ctx.fillStyle = tile.blocker.timerMoves <= 3 ? "#fff" : "#fff8c9";
    ctx.fillText(String(tile.blocker.timerMoves), 0, tileSize * 0.31);
  }
  ctx.restore();
}
function drawBoardMechanics() {
  if (!boardMechanics) return;
  ctx.save();
  (boardMechanics.gravityArrows || []).forEach(function (arrow) {
    var x = arrow.col * tileSize + tileSize * 0.78;
    var y = arrow.row * tileSize + tileSize * 0.78;
    ctx.save();
    ctx.globalAlpha = 0.34 + 0.12 * Math.sin(visualTime * 4 + arrow.row * 0.3);
    ctx.strokeStyle = "#eaffff";
    ctx.lineWidth = Math.max(1.5, tileSize * 0.045);
    ctx.lineCap = "round";
    ctx.translate(x, y);
    if (arrow.direction === "up") ctx.rotate(Math.PI);
    else if (arrow.direction === "left") ctx.rotate(Math.PI / 2);
    else if (arrow.direction === "right") ctx.rotate(-Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -tileSize * 0.12);
    ctx.lineTo(0, tileSize * 0.12);
    ctx.moveTo(-tileSize * 0.08, tileSize * 0.04);
    ctx.lineTo(0, tileSize * 0.12);
    ctx.lineTo(tileSize * 0.08, tileSize * 0.04);
    ctx.stroke();
    ctx.restore();
  });
  boardMechanics.conveyors.forEach(function (belt) {
    if (belt.loop && belt.path && belt.path.length >= 4) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(38,56,92,0.62)";
      ctx.globalAlpha = 0.58;
      ctx.lineWidth = Math.max(3, tileSize * 0.095);
      ctx.beginPath();
      belt.path.forEach(function (index, pathIndex) {
        var px = index % BOARD_WIDTH * tileSize + tileSize / 2;
        var py = Math.floor(index / BOARD_WIDTH) * tileSize + tileSize / 2;
        if (pathIndex === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.stroke();
      ctx.strokeStyle = "#b9eaff";
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = Math.max(2, tileSize * 0.055);
      ctx.setLineDash([tileSize * 0.22, tileSize * 0.18]);
      ctx.lineDashOffset = -visualTime * tileSize * (belt.direction < 0 ? -1 : 1);
      ctx.stroke();
      ctx.setLineDash([]);
      var orbPosition = ((visualTime * 1.8) % belt.path.length + belt.path.length) % belt.path.length;
      var orbIndex = belt.path[Math.floor(orbPosition)];
      var orbX = orbIndex % BOARD_WIDTH * tileSize + tileSize / 2;
      var orbY = Math.floor(orbIndex / BOARD_WIDTH) * tileSize + tileSize / 2;
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = "#fff3a6";
      ctx.shadowColor = "#fff3a6";
      ctx.shadowBlur = tileSize * 0.2;
      ctx.beginPath(); ctx.arc(orbX, orbY, tileSize * 0.09, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      for (var gearIndex = 0; gearIndex < belt.path.length; gearIndex++) {
        var gearCell = belt.path[gearIndex];
        var prior = belt.path[(gearIndex - 1 + belt.path.length) % belt.path.length];
        var following = belt.path[(gearIndex + 1) % belt.path.length];
        var turnX = (gearCell % BOARD_WIDTH) - (prior % BOARD_WIDTH);
        var turnY = Math.floor(gearCell / BOARD_WIDTH) - Math.floor(prior / BOARD_WIDTH);
        var nextX = (following % BOARD_WIDTH) - (gearCell % BOARD_WIDTH);
        var nextY = Math.floor(following / BOARD_WIDTH) - Math.floor(gearCell / BOARD_WIDTH);
        if (turnX === nextX && turnY === nextY) continue;
        var gx = gearCell % BOARD_WIDTH * tileSize + tileSize / 2;
        var gy = Math.floor(gearCell / BOARD_WIDTH) * tileSize + tileSize / 2;
        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(visualTime * 2.2 * (belt.direction < 0 ? -1 : 1));
        ctx.fillStyle = "#f7c85d";
        ctx.strokeStyle = "#684f7d";
        ctx.lineWidth = Math.max(1, tileSize * 0.025);
        ctx.beginPath();
        for (var tooth = 0; tooth < 8; tooth++) {
          var angle = tooth * Math.PI / 4;
          var radius = tooth % 2 ? tileSize * 0.09 : tileSize * 0.14;
          var tx = Math.cos(angle) * radius, ty = Math.sin(angle) * radius;
          if (!tooth) ctx.moveTo(tx, ty); else ctx.lineTo(tx, ty);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, tileSize * 0.045, 0, Math.PI * 2);
        ctx.fillStyle = "#fff4bd"; ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }
    for (var c = 0; c < boardSize; c++) {
      var arrowX = c * tileSize + tileSize / 2 + Math.sin(visualTime * 7 + c * 0.8) * tileSize * 0.1;
      var arrowY = belt.row * tileSize + tileSize * 0.82;
      ctx.save();
      ctx.translate(arrowX, arrowY);
      if (belt.direction < 0) ctx.rotate(Math.PI);
      ctx.globalAlpha = 0.6 + 0.25 * Math.sin(visualTime * 5 + c * 0.5);
      ctx.strokeStyle = "#eaffff";
      ctx.lineWidth = Math.max(2, tileSize * 0.075);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(-tileSize * 0.2, 0);
      ctx.lineTo(tileSize * 0.19, 0);
      ctx.moveTo(tileSize * 0.04, -tileSize * 0.14);
      ctx.lineTo(tileSize * 0.19, 0);
      ctx.lineTo(tileSize * 0.04, tileSize * 0.14);
      ctx.stroke();
      ctx.restore();
    }
  });
  boardMechanics.teleporters.forEach(function (pair) {
    [pair.a, pair.b].forEach(function (pos, idx) {
      var x = pos.col * tileSize + tileSize / 2, y = pos.row * tileSize + tileSize / 2;
      ctx.globalAlpha = 0.72 + 0.18 * Math.sin(visualTime * 6 + idx);
      ctx.strokeStyle = pair.color || "#5ef6ff";
      ctx.lineWidth = Math.max(2, tileSize * 0.06);
      ctx.shadowColor = pair.color || "#5ef6ff";
      ctx.shadowBlur = tileSize * 0.18;
      ctx.beginPath(); ctx.arc(x, y, tileSize * 0.36, visualTime * 3 + idx, visualTime * 3 + idx + Math.PI * 1.45); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.arc(x, y, tileSize * 0.25, -visualTime * 4 + idx, -visualTime * 4 + idx + Math.PI * 0.9); ctx.stroke();
      ctx.fillStyle = "rgba(18, 48, 78, 0.82)";
      ctx.beginPath(); ctx.arc(x, y, tileSize * 0.13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#eaffff";
      ctx.font = "bold " + Math.floor(tileSize * 0.2) + "px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      var portalLabel = pair.chainIndex === undefined
        ? (idx === 0 ? "A" : "B")
        : String.fromCharCode(65 + pair.chainIndex + idx);
      ctx.fillText(portalLabel, x, y);
    });
  });
  boardMechanics.cannons.forEach(function (cannon) {
    var x = cannon.column * tileSize + tileSize / 2;
    var y = tileSize * 0.16;
    ctx.save();
    ctx.fillStyle = "#624094";
    ctx.strokeStyle = "#f8d86d";
    ctx.lineWidth = Math.max(1.5, tileSize * 0.045);
    ctx.shadowColor = "#58348a";
    ctx.shadowBlur = tileSize * 0.1;
    ctx.beginPath();
    ctx.moveTo(x - tileSize * 0.22, y - tileSize * 0.08);
    ctx.lineTo(x + tileSize * 0.22, y - tileSize * 0.08);
    ctx.lineTo(x + tileSize * 0.15, y + tileSize * 0.22);
    ctx.lineTo(x - tileSize * 0.15, y + tileSize * 0.22);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fff8d5";
    ctx.font = "bold " + Math.max(8, Math.floor(tileSize * 0.17)) + "px sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("↓", x, y + tileSize * 0.05);
    ctx.restore();
  });
  ctx.restore();
}
function drawBoardFences() {
  Object.keys(boardFences).forEach(function (key) {
    var ends = key.split("|");
    var a = splitKey(ends[0]), b = splitKey(ends[1]);
    var fence = boardFences[key];
    var x1, y1, x2, y2;
    if (a.row === b.row) {
      x1 = x2 = Math.max(a.col, b.col) * tileSize;
      y1 = a.row * tileSize + tileSize * 0.08;
      y2 = y1 + tileSize * 0.84;
    } else {
      y1 = y2 = Math.max(a.row, b.row) * tileSize;
      x1 = a.col * tileSize + tileSize * 0.08;
      x2 = x1 + tileSize * 0.84;
    }
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = fence.kind === "licorice" ? "#342638" : "#fff8e9";
    ctx.lineWidth = Math.max(4, tileSize * 0.15);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = fence.kind === "licorice" ? "#d43c53" : "#e94b5e";
    ctx.lineWidth = Math.max(2, tileSize * 0.065);
    ctx.setLineDash([tileSize * 0.16, tileSize * 0.13]);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.restore();
  });
}
function drawEmojiGamePiece(emoji, size) {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = Math.max(10, Math.floor(size * 0.84)) + "px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";
  ctx.shadowColor = "rgba(76,43,104,0.2)";
  ctx.shadowBlur = Math.max(1, size * 0.04);
  ctx.fillText(emoji || emojiForAsset("candy_orange_wrap"), 0, 0);
  ctx.restore();
}
function drawTile(tile) {
  if (!tile || tile.dead) return;
  var pad = tileSize * 0.08;
  var size = tileSize - pad * 2;
  var cx = tile.x + tileSize / 2, cy = tile.y + tileSize / 2;
  var hinted = Boolean(hintPair && (hintPair.a === tile || hintPair.b === tile));
  var hintPulse = hinted ? 1 + 0.055 * Math.sin(visualTime * 7) : 1;
  var landingProgress = tile.landingTimer > 0 ? 1 - tile.landingTimer / 0.22 : 1;
  var landingPulse = tile.landingTimer > 0 ? Math.sin(landingProgress * Math.PI) : 0;
  var squashX = 1 + landingPulse * 0.11;
  var squashY = 1 - landingPulse * 0.18;
  var teleportProgress = tile.teleportTimer > 0 ? 1 - tile.teleportTimer / 0.38 : 0;
  var teleportFade = tile.teleportTimer > 0
    ? (tile.portalArrival ? Math.min(1, teleportProgress * 5) : 1 - 0.82 * Math.sin(teleportProgress * Math.PI))
    : 1;
  var shakeOffset = tile.invalidShake > 0 ? Math.sin((0.24 - tile.invalidShake) * 88) *
    tileSize * 0.055 * (tile.invalidShake / 0.24) : 0;
  ctx.save();
  ctx.globalAlpha = tile.alpha * teleportFade;
  ctx.translate(cx + shakeOffset, cy);
  ctx.scale(tile.scale * hintPulse * squashX,
    tile.scale * hintPulse * squashY * (tile.teleportTimer > 0 ? 1 - 0.18 * Math.sin(teleportProgress * Math.PI) : 1));
  if (hinted) { ctx.shadowColor = "#ffe14d"; ctx.shadowBlur = tileSize * 0.3; }
  roundRect(-tileSize / 2 + pad, -tileSize / 2 + pad, size, size, tileSize * 0.18);
  ctx.fillStyle = tile.collectible ? "#fff0c2" :
    TILE_BG_COLORS[Math.max(0, tile.type) % TILE_BG_COLORS.length];
  ctx.fill();
  ctx.lineWidth = Math.max(2, tileSize * 0.04);
  ctx.strokeStyle = tile.collectible ? "#e3aa4f" : "rgba(255,255,255,0.85)";
  ctx.stroke();
  ctx.shadowBlur = 0;

  if (tile.collectible) {
    var collectVisual = tile.collectibleAsset && tile.collectibleEmoji
      ? { asset: tile.collectibleAsset, emoji: tile.collectibleEmoji }
      : collectibleThemeData(levelConfig && levelConfig.theme || "candy");
    var collectImg = collectVisual.asset ? images[collectVisual.asset] : null;
    if (collectImg) {
      ctx.drawImage(collectImg, -size / 2, -size / 2, size, size);
    } else {
      drawEmojiGamePiece(collectVisual.emoji || "🧺", size);
    }
  } else if (!(tile.special && ["rocket-h","rocket-v","bomb","wrapped"].indexOf(tile.special.kind) >= 0)) {
    var vis = tileVisual(tile);
    var img = images[vis.asset];
    if (img) {
      ctx.drawImage(img, -size / 2, -size / 2, size, size);
    } else {
      drawEmojiGamePiece(emojiForAsset(vis.asset), size);
    }
  }
  if (tile.dying && tile.clearAge < 0.16) {
    ctx.globalAlpha = tile.alpha * teleportFade * Math.max(0, 0.72 * (1 - tile.clearAge / 0.16));
    roundRect(-tileSize / 2 + pad, -tileSize / 2 + pad, size, size, tileSize * 0.18);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.globalAlpha = tile.alpha * teleportFade;
  }
  if (tile.special && tile.specialBirthTimer > 0) {
    var birthAlpha = clamp(tile.specialBirthTimer / 0.62, 0, 1);
    ctx.save();
    ctx.globalAlpha = birthAlpha * 0.78;
    ctx.strokeStyle = tile.special.kind === "color-bomb" ? "#ff8cff" : "#fff8d4";
    ctx.lineWidth = Math.max(2, tileSize * 0.055);
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = tileSize * 0.22;
    ctx.beginPath();
    ctx.arc(0, 0, size * (0.47 + (1 - birthAlpha) * 0.14), visualTime * 5, visualTime * 5 + Math.PI * 1.7);
    ctx.stroke();
    if (tile.special.kind === "rocket-h" || tile.special.kind === "rocket-v") {
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = Math.max(2, tileSize * 0.07);
      ctx.beginPath();
      if (tile.special.kind === "rocket-h") {
        ctx.moveTo(-size * 0.3, -size * 0.15); ctx.lineTo(size * 0.3, -size * 0.15);
        ctx.moveTo(-size * 0.3, size * 0.15); ctx.lineTo(size * 0.3, size * 0.15);
      } else {
        ctx.moveTo(-size * 0.15, -size * 0.3); ctx.lineTo(-size * 0.15, size * 0.3);
        ctx.moveTo(size * 0.15, -size * 0.3); ctx.lineTo(size * 0.15, size * 0.3);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  drawSpecialOverlay(tile, size);
  drawBlockerOverlay(tile);
  ctx.restore();
}
function renderFx() {
  var i, p, f, b, ring;
  for (i = 0; i < particles.length; i++) {
    p = particles[i];
    ctx.save();
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    if (p.shape === "spark") {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin || 0);
      ctx.beginPath();
      ctx.moveTo(0, -p.size * 1.8);
      ctx.lineTo(p.size * 0.45, -p.size * 0.45);
      ctx.lineTo(p.size * 1.8, 0);
      ctx.lineTo(p.size * 0.45, p.size * 0.45);
      ctx.lineTo(0, p.size * 1.8);
      ctx.lineTo(-p.size * 0.45, p.size * 0.45);
      ctx.lineTo(-p.size * 1.8, 0);
      ctx.lineTo(-p.size * 0.45, -p.size * 0.45);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  for (i = 0; i < blastBeams.length; i++) {
    b = blastBeams[i];
    var alpha = clamp(b.life / b.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowColor = b.color;
    ctx.shadowBlur = b.style === "lightning" ? 20 : 16;
    if (b.style === "lightning") {
      var dx = b.x2 - b.x1, dy = b.y2 - b.y1;
      var length = Math.sqrt(dx * dx + dy * dy) || 1;
      var nx = -dy / length, ny = dx / length;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = Math.max(2, tileSize * 0.075 * alpha);
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      for (var zig = 1; zig < 8; zig++) {
        var t = zig / 8;
        var jitter = Math.sin(b.seed + visualTime * 45 + zig * 11) * tileSize * 0.18;
        ctx.lineTo(b.x1 + dx * t + nx * jitter, b.y1 + dy * t + ny * jitter);
      }
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.95)";
      ctx.lineWidth = Math.max(1, tileSize * 0.025 * alpha);
      ctx.stroke();
    } else {
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.style === "laser" ? tileSize * 0.24 * alpha + 2 : tileSize * 0.2 * alpha + 2;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      if (b.style === "laser") {
        ctx.strokeStyle = "rgba(255,255,255,0.96)";
        ctx.lineWidth = Math.max(2, tileSize * 0.045 * alpha);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  for (i = 0; i < fishFlightFx.length; i++) {
    var flyingFish = fishFlightFx[i];
    var flightT = clamp(flyingFish.progress, 0, 1);
    var easedFlight = flightT * flightT * (3 - 2 * flightT);
    var fishX = flyingFish.x1 + (flyingFish.x2 - flyingFish.x1) * easedFlight;
    var fishY = flyingFish.y1 + (flyingFish.y2 - flyingFish.y1) * easedFlight +
      Math.sin(flightT * Math.PI) * flyingFish.sway * tileSize * 0.16;
    ctx.save();
    ctx.globalAlpha = flightT < 0.08 ? flightT / 0.08 : clamp((1 - flightT) / 0.12, 0, 1);
    ctx.shadowColor = flyingFish.style === "wrapped" ? "#ff9d54" : "#62f2ff";
    ctx.shadowBlur = tileSize * 0.26;
    ctx.translate(fishX, fishY);
    ctx.rotate(Math.sin(flightT * Math.PI * 5) * 0.14);
    var flyingFishImage = images["booster_jelly_fish"] || images["wildlife_fish"];
    if (flyingFishImage) ctx.drawImage(flyingFishImage, -tileSize * 0.25, -tileSize * 0.2, tileSize * 0.5, tileSize * 0.4);
    else drawEmojiGamePiece(boosterEmoji("fish"), tileSize * 0.42);
    if (flyingFish.style !== "fish") {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = flyingFish.style === "wrapped" ? "#ffe08a" : "#fff";
      ctx.lineWidth = Math.max(2, tileSize * 0.055);
      ctx.beginPath();
      if (flyingFish.style === "striped-h") {
        ctx.moveTo(-tileSize * 0.32, tileSize * 0.28); ctx.lineTo(tileSize * 0.32, tileSize * 0.28);
      } else if (flyingFish.style === "striped-v") {
        ctx.moveTo(tileSize * 0.28, -tileSize * 0.3); ctx.lineTo(tileSize * 0.28, tileSize * 0.3);
      } else {
        for (var ray = 0; ray < 8; ray++) {
          var rayAngle = ray * Math.PI / 4;
          ctx.moveTo(Math.cos(rayAngle) * tileSize * 0.12, Math.sin(rayAngle) * tileSize * 0.12);
          ctx.lineTo(Math.cos(rayAngle) * tileSize * 0.3, Math.sin(rayAngle) * tileSize * 0.3);
        }
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  for (i = 0; i < projectileFx.length; i++) {
    var projectile = projectileFx[i];
    var pt = clamp(projectile.progress, 0, 1);
    var px = projectile.x1 + (projectile.x2 - projectile.x1) * pt;
    var py = projectile.y1 + (projectile.y2 - projectile.y1) * pt - Math.sin(pt * Math.PI) * tileSize * 0.75;
    ctx.save();
    ctx.globalAlpha = Math.sin(Math.PI * pt) * 0.95;
    ctx.shadowColor = projectile.color;
    ctx.shadowBlur = tileSize * 0.25;
    var projectileImage = images[projectile.asset];
    if (projectileImage) ctx.drawImage(projectileImage, px - tileSize * 0.24, py - tileSize * 0.24, tileSize * 0.48, tileSize * 0.48);
    else {
      ctx.translate(px, py);
      drawEmojiGamePiece(emojiForAsset(projectile.asset), tileSize * 0.42);
    }
    ctx.restore();
  }
  for (i = 0; i < cobraSlitherFx.length; i++) {
    var cobra = cobraSlitherFx[i];
    var headRow = cobra.row + cobra.progress * Math.max(1, boardSize - 1 - cobra.row);
    ctx.save();
    ctx.globalAlpha = 1 - Math.max(0, (cobra.progress - 0.82) / 0.18);
    ctx.shadowColor = "#a4ff72";
    ctx.shadowBlur = tileSize * 0.22;
    var snakeHeadY = headRow * tileSize + tileSize / 2;
    ctx.beginPath();
    for (var segment = 3; segment >= 0; segment--) {
      var segmentRow = headRow - segment * 0.32;
      if (segmentRow < cobra.row) continue;
      var snakeX = cobra.col * tileSize + tileSize / 2 + Math.sin(visualTime * 30 - segment * 1.8) * tileSize * 0.13;
      if (segment === 3) ctx.moveTo(snakeX, segmentRow * tileSize + tileSize / 2);
      else ctx.lineTo(snakeX, segmentRow * tileSize + tileSize / 2);
    }
    ctx.strokeStyle = "#5bbd53"; ctx.lineWidth = tileSize * 0.2; ctx.lineCap = "round"; ctx.stroke();
    ctx.shadowBlur = 0;
    var headX = cobra.col * tileSize + tileSize / 2 + Math.sin(visualTime * 30) * tileSize * 0.13;
    ctx.beginPath(); ctx.ellipse(headX, snakeHeadY, tileSize * 0.18, tileSize * 0.14, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#8be36a"; ctx.fill(); ctx.strokeStyle = "#397e43"; ctx.lineWidth = tileSize * 0.035; ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(headX + tileSize * 0.04, snakeHeadY - tileSize * 0.04, tileSize * 0.035, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#384660";
    ctx.beginPath(); ctx.arc(headX + tileSize * 0.05, snakeHeadY - tileSize * 0.04, tileSize * 0.016, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (i = 0; i < vortexFx.length; i++) {
    var vortex = vortexFx[i];
    var vortexProgress = 1 - clamp(vortex.life / vortex.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = clamp(vortex.life / vortex.maxLife, 0, 1);
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(2, tileSize * 0.055);
    for (var arm = 0; arm < 4; arm++) {
      ctx.strokeStyle = ["#ff72ff", "#6efaff", "#ffe869", "#9dff85"][arm];
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      for (var step = 0; step <= 18; step++) {
        var spiralT = step / 18;
        var spiralRadius = vortex.radius * spiralT * (0.28 + vortexProgress * 0.72);
        var spiralAngle = visualTime * 10 + arm * Math.PI / 2 + spiralT * Math.PI * 2.3;
        var spiralX = vortex.x + Math.cos(spiralAngle) * spiralRadius;
        var spiralY = vortex.y + Math.sin(spiralAngle) * spiralRadius;
        if (step === 0) ctx.moveTo(spiralX, spiralY);
        else ctx.lineTo(spiralX, spiralY);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  for (i = 0; i < blockerHitFx.length; i++) {
    var crack = blockerHitFx[i];
    var crackAlpha = clamp(crack.life / crack.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = crackAlpha * (crack.breaking ? 0.68 : 0.9);
    ctx.strokeStyle = crack.kind === "ice" || crack.kind === "crystalCandy" ? "#ffffff" :
      crack.kind === "jelly" || crack.kind === "bubblegum" ? "#fff2fa" : "#fff6dd";
    ctx.lineWidth = Math.max(1.5, tileSize * 0.045);
    ctx.lineCap = "round";
    ctx.shadowColor = crack.kind === "jelly" || crack.kind === "bubblegum" ? "#ff92ca" : "#ffffff";
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.moveTo(crack.x - tileSize * 0.2, crack.y - tileSize * 0.22);
    ctx.lineTo(crack.x - tileSize * 0.04, crack.y - tileSize * 0.04);
    ctx.lineTo(crack.x - tileSize * 0.12, crack.y + tileSize * 0.08);
    ctx.moveTo(crack.x - tileSize * 0.04, crack.y - tileSize * 0.04);
    ctx.lineTo(crack.x + tileSize * 0.08, crack.y - tileSize * 0.17);
    ctx.moveTo(crack.x - tileSize * 0.04, crack.y - tileSize * 0.04);
    ctx.lineTo(crack.x + tileSize * 0.18, crack.y + tileSize * 0.18);
    ctx.stroke();
    ctx.restore();
  }
  for (i = 0; i < blastRings.length; i++) {
    ring = blastRings[i];
    var progress = 1 - clamp(ring.life / ring.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = clamp(ring.life / ring.maxLife, 0, 1);
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = Math.max(3, tileSize * 0.12);
    ctx.shadowColor = ring.color;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.maxRadius * (0.25 + progress * 0.75), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  for (i = 0; i < floatTexts.length; i++) {
    f = floatTexts[i];
    ctx.save();
    ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
    ctx.font = "bold " + Math.floor(f.size) + "px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = Math.max(3, f.size * 0.18);
    ctx.strokeStyle = "rgba(90,45,130,0.85)";
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
}
function drawHint() {
  if (!hintPair || !hintPair.a || !hintPair.b) return;
  var tiles = [hintPair.a, hintPair.b];
  var pulse = 0.65 + 0.35 * Math.sin(Date.now() / 120);
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.strokeStyle = "#ffe14d";
  ctx.lineWidth = Math.max(4, tileSize * 0.09);
  ctx.shadowColor = "#ffe14d";
  ctx.shadowBlur = 12;
  for (var i = 0; i < tiles.length; i++) {
    var tile = tiles[i];
    if (!tile || tile.dying) continue;
    roundRect(tile.x + 3, tile.y + 3, tileSize - 6, tileSize - 6, tileSize * 0.18);
    ctx.stroke();
  }
  ctx.restore();
}
function drawSugarCrushBanner() {
  if (sugarBannerTimer <= 0) return;
  var t = clamp(sugarBannerTimer / CFG.sugarCrush.bannerDuration, 0, 1);
  var pulse = 1 + 0.1 * Math.sin((1 - t) * Math.PI * 8);
  ctx.save();
  ctx.globalAlpha = clamp(t * 1.5, 0, 1);
  ctx.translate(boardPixel / 2, boardPixel * 0.24);
  ctx.scale(pulse, pulse);
  ctx.font = "bold " + Math.floor(tileSize * 1.05) + "px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = Math.max(5, tileSize * 0.14);
  ctx.strokeStyle = "rgba(90,45,130,0.95)";
  ctx.strokeText("SUGAR CRUSH!", 0, 0);
  ctx.fillStyle = "#ffe14d";
  ctx.fillText("SUGAR CRUSH!", 0, 0);
  ctx.restore();
}
function drawStageTransitionBanner() {
  if (!stageTransitionSnapshot || stageTransitionTimer <= 0) return;
  var progress = 1 - clamp(stageTransitionTimer / stageTransitionDuration, 0, 1);
  ctx.save();
  ctx.globalAlpha = Math.sin(progress * Math.PI);
  ctx.font = "bold " + Math.floor(tileSize * 0.65) + "px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = Math.max(4, tileSize * 0.12);
  ctx.strokeStyle = "rgba(53,36,91,0.94)";
  ctx.strokeText("STAGE " + (boardStageIndex + 1), boardPixel / 2, boardPixel / 2);
  ctx.fillStyle = "#ffe879";
  ctx.fillText("STAGE " + (boardStageIndex + 1), boardPixel / 2, boardPixel / 2);
  ctx.restore();
}
function drawBoardTopology() {
  var themeColors = {
    candy: ["rgba(255,239,250,0.26)", "rgba(255,255,255,0.19)"],
    ice: ["rgba(207,244,255,0.34)", "rgba(255,255,255,0.22)"],
    bubble: ["rgba(120,224,242,0.28)", "rgba(222,255,255,0.22)"],
    arcane: ["rgba(199,164,255,0.25)", "rgba(246,225,255,0.2)"],
    gem: ["rgba(171,228,255,0.28)", "rgba(255,239,187,0.2)"],
    fruit: ["rgba(255,207,139,0.28)", "rgba(255,244,205,0.2)"],
    wildlife: ["rgba(177,238,164,0.28)", "rgba(241,255,202,0.2)"]
  };
  var palette = themeColors[levelConfig && levelConfig.theme] || themeColors.candy;
  ctx.save();
  for (var row = 0; row < boardSize; row++) {
    for (var col = 0; col < boardSize; col++) {
      if (!isPlayableCell(row, col)) continue; // Transparent cutouts reveal the world backdrop.
      var x = col * tileSize, y = row * tileSize;
      var radius = tileSize * 0.16;
      roundRect(x + 1, y + 1, tileSize - 2, tileSize - 2, radius);
      ctx.fillStyle = (row + col) % 2 ? palette[0] : palette[1];
      ctx.fill();
      ctx.lineWidth = Math.max(1, tileSize * 0.025);
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.stroke();
    }
  }
  ctx.restore();
}
function render() {
  ctx.clearRect(0, 0, boardPixel, boardPixel);
  ctx.save();
  if (shakeTime > 0) {
    var m = shakeMag * (shakeTime / CFG.feedback.shakeDuration);
    ctx.translate((Math.random() * 2 - 1) * m, (Math.random() * 2 - 1) * m);
  }
  drawBoardTopology();
  if (stageTransitionSnapshot && stageTransitionTimer > 0) {
    var transitionProgress = 1 - clamp(stageTransitionTimer / stageTransitionDuration, 0, 1);
    ctx.save();
    ctx.translate(-transitionProgress * boardPixel, 0);
    for (var oldIndex = 0; oldIndex < stageTransitionSnapshot.length; oldIndex++) {
      drawTile(stageTransitionSnapshot[oldIndex]);
    }
    ctx.restore();
  }
  for (var r2 = 0; r2 < boardSize; r2++) {
    for (var c2 = 0; c2 < boardSize; c2++) {
      if (board[r2] && board[r2][c2]) drawTile(board[r2][c2]);
    }
  }
  drawBoardFences();
  drawBoardMechanics();
  if (selectedTile && !selectedTile.dying) {
    ctx.save();
    ctx.strokeStyle = "#4dff88";
    ctx.lineWidth = Math.max(3, tileSize * 0.08);
    roundRect(selectedTile.x + 3, selectedTile.y + 3, tileSize - 6, tileSize - 6, tileSize * 0.18);
    ctx.stroke();
    ctx.restore();
  }
  drawHint();
  renderFx();
  drawSugarCrushBanner();
  drawStageTransitionBanner();
  ctx.restore();
}

function recoverStalledBoardState(dt, moving) {
  var watchedStates = ["swap", "swapback", "clear", "fall"];
  if (watchedStates.indexOf(gameState) < 0) {
    stalledBoardState = "";
    stalledBoardStateTimer = 0;
    return false;
  }
  if (moving) {
    stalledBoardState = gameState;
    stalledBoardStateTimer = 0;
    return false;
  }
  if (stalledBoardState !== gameState) {
    stalledBoardState = gameState;
    stalledBoardStateTimer = 0;
  }
  stalledBoardStateTimer += Math.max(0, Number(dt) || 0);
  if (stalledBoardStateTimer < 1.2) return false;
  stalledBoardStateTimer = 0;

  if (gameState === "swap") {
    // Let the normal post-swap validator settle the move on this update.
    phaseTimer = Math.max(phaseTimer, CFG.board.swapDuration);
    return false;
  }
  if (gameState === "swapback") {
    for (var snapRow = 0; snapRow < boardSize; snapRow++) {
      for (var snapCol = 0; snapCol < boardSize; snapCol++) {
        var snapTile = board[snapRow] && board[snapRow][snapCol];
        if (!snapTile) continue;
        snapTile.x = snapTile.tx;
        snapTile.y = snapTile.ty;
        snapTile.invalidShake = 0;
      }
    }
    boardClickedA = null;
    boardClickedB = null;
    selectedTile = null;
    freeSwitchAction = false;
    lastSwapKeys = null;
    lastSwapAxis = null;
    lastSwapBaselineMatches = null;
    gameState = "idle";
    phaseTimer = 0;
    return true;
  }
  if (gameState === "clear") {
    finishClearAndDrop();
    return true;
  }
  if (collectBottomItems()) finishClearAndDrop();
  else {
    gameState = "clear";
    phaseTimer = 0;
    processClearPhase(false);
  }
  return true;
}

function update(dt) {
  recalculateGoalsLeft();
  if (gameState === "idle" || gameState === "over") return;
  var speedMult = sugarCrushActive ? CFG.sugarCrush.speedFactor : 1;
  phaseTimer += dt * speedMult;
  var ease = 1 - Math.pow(0.001, dt * speedMult);
  var moving = false;
  for (var r = 0; r < boardSize; r++) {
    for (var c = 0; c < boardSize; c++) {
      var t = board[r] && board[r][c];
      if (!t) continue;
      if (t.dying) {
        var ct = clamp(phaseTimer / CFG.board.clearDuration, 0, 1);
        if (t.fusion) {
          t.x = t.fusion.x + (t.fusion.tx - t.fusion.x) * ct;
          t.y = t.fusion.y + (t.fusion.ty - t.fusion.y) * ct;
          t.scale = Math.max(0.1, 1 - ct * 0.85);
          t.alpha = clamp(1 - ct * 0.55, 0, 1);
        } else {
          t.scale = Math.max(0, 1 + 0.35 * Math.sin(ct * Math.PI) - ct * 1.15);
          t.alpha = clamp(1 - ct * 0.9, 0, 1);
        }
        continue;
      }
      if (Math.abs(t.x - t.tx) > 0.5 || Math.abs(t.y - t.ty) > 0.5) {
        t.x += (t.tx - t.x) * ease;
        t.y += (t.ty - t.y) * ease;
        moving = true;
      } else {
        t.x = t.tx; t.y = t.ty;
        if (t.landingPending) { t.landingPending = false; t.landingTimer = 0.22; }
      }
    }
  }
  if (recoverStalledBoardState(dt, moving)) return;
  if (gameState === "stage-transition") {
    stageTransitionTimer = Math.max(0, stageTransitionTimer - dt);
    if (stageTransitionTimer <= 0 && !moving) {
      stageTransitionSnapshot = null;
      gameState = "fall";
      phaseTimer = 0;
    } else {
      return;
    }
  }
  if (gameState === "swap" && phaseTimer >= CFG.board.swapDuration && !moving) {
    var a = boardClickedA;
    var b = boardClickedB;
    var swapInfo = computeMatchInfo(lastSwapKeys, lastSwapAxis);
    var swapHasMatch = Object.keys(swapInfo.matched).length >= 3 &&
      matchTouchesTiles(swapInfo.matched, a, b, lastSwapBaselineMatches);
    var swapHasSpecial = Boolean(a && b && !isCollectible(a) && !isCollectible(b) &&
      (isSwapActivatableSpecial(a) || isSwapActivatableSpecial(b)));
    lastSwapBaselineMatches = null;
    if (swapHasSpecial) {
      // attemptSwap normally routes specials directly. If a special reaches this
      // animated path (for example through a collectible interaction), restore
      // the pre-swap board before delegating so the activation swaps exactly once.
      swapTiles(a, b);
      boardClickedA = null;
      boardClickedB = null;
      lastSwapKeys = null;
      lastSwapAxis = null;
      if (isColorBomb(a) || isColorBomb(b)) activateColorBomb(a, b, true);
      else activateSpecialSwap(a, b);
      freeSwitchAction = false;
      return;
    }
    if (swapHasMatch) {
      boardClickedA = null;
      boardClickedB = null;
      if (!freeSwitchAction) spendGameMove();
      boardMechanics.pendingTurn = true;
      boardMechanics.beltMovedThisTurn = false;
      boardMechanics.postBeltResolutionPending = false;
      boardMechanics.endTurnGrowthPending = false;
      freeSwitchAction = false;
      updateHudStats();
      startResolve(true);
    } else if (freeSwitchAction) {
      lastSwapKeys = null;
      lastSwapAxis = null;
      boardClickedA = null;
      boardClickedB = null;
      freeSwitchAction = false;
      gameState = "idle";
      phaseTimer = 0;
      updateHudStats();
      showToast("Free Switch used. No move spent.");
    } else {
      lastSwapKeys = null;
      lastSwapAxis = null;
      if (a && b) {
        swapTiles(a, b);
        a.invalidShake = 0.24;
        b.invalidShake = 0.24;
      }
      boardClickedA = null;
      boardClickedB = null;
      gameState = "swapback";
      phaseTimer = 0;
      sfx("swap_sound");
    }
    return;
  }
  if (gameState === "swapback" && phaseTimer >= CFG.board.swapDuration && !moving) {
    boardClickedA = null;
    boardClickedB = null;
    selectedTile = null;
    freeSwitchAction = false;
    lastSwapKeys = null;
    lastSwapAxis = null;
    lastSwapBaselineMatches = null;
    phaseTimer = 0;
    gameState = "idle";
  }
  var activeClearDur = sugarCrushActive
    ? Math.min(CFG.board.clearDuration, 0.06)
    : CFG.board.clearDuration;
  if (gameState === "clear" && phaseTimer >= activeClearDur) {
    finishClearAndDrop();
  } else if (gameState === "fall" && !moving) {
    if (collectBottomItems()) {
      finishClearAndDrop();
      return;
    }
    gameState = "clear";
    phaseTimer = 0;
    processClearPhase(false);
  }
}

function updateDeveloperAutoMove(dt) {
  if (!developerOptionEnabled("autoMoveToWin") || !$("gameScreen").classList.contains("active") ||
      !levelConfig || gameState === "over") {
    developerAutoMoveTimer = 0;
    return;
  }
  if (gameState !== "idle") return;
  developerAutoMoveTimer += Math.max(0, Number(dt) || 0);
  if (developerAutoMoveTimer < 0.22) return;
  developerAutoMoveTimer = 0;
  try {
    if (objectivesComplete()) {
      levelWin();
      return;
    }
    var move = findHintMove();
    if (move && move.a && move.b && isAdjacent(move.a, move.b) &&
        board[move.a.row] && board[move.a.row][move.a.col] === move.a &&
        board[move.b.row] && board[move.b.row][move.b.col] === move.b &&
        !hasFenceBetween(move.a, move.b)) {
      // attemptSwap expects live tile objects, not coordinate-only descriptors; keeping
      // the board references intact is essential because swapTiles updates tile positions.
      attemptSwap(move.a, move.b);
      // A stale or no-longer-legal hint must not leave the automation quietly idling.
      if (gameState === "idle") shuffleBoard();
      return;
    }
    // No legal move (or a stale hint): recover the board and try again next idle tick.
    shuffleBoard();
  } catch (error) {
    // Developer automation is best-effort and must never take down the animation loop.
    try {
      if (typeof console !== "undefined" && console.warn) console.warn("Auto-move recovered from a board error", error);
      shuffleBoard();
    } catch (recoveryError) {
      selectedTile = null;
      gameState = "idle";
      phaseTimer = 0;
    }
  }
}
function loop(ts) {
  // Clear the consumed RAF id before running game logic. If a frame fails, retry/navigation
  // can schedule a fresh loop instead of believing an already-dead frame is still active.
  rafId = 0;
  if (!lastTs) lastTs = ts;
  var elapsed = Math.min(0.1, Math.max(0, (ts - lastTs) / 1000));
  lastTs = ts;
  var inGame = $("gameScreen").classList.contains("active");
  var paused = document.hidden ||
    $("pauseLayer").classList.contains("active") ||
    $("storyLayer").classList.contains("active") ||
    $("levelLoadingLayer").classList.contains("active") ||
    $("settingsLayer").classList.contains("active") ||
    $("profileLayer").classList.contains("active") ||
    $("shopLayer").classList.contains("active");
  if (inGame && !paused) {
    frameAccumulator += elapsed;
    var frameInterval = targetFrameInterval();
    if (frameAccumulator >= frameInterval) {
      var dt = Math.min(0.05, frameAccumulator);
      frameAccumulator = 0;
      updateFx(dt);
      if (hitStopRemaining > 0) {
        hitStopRemaining = Math.max(0, hitStopRemaining - dt);
      } else {
        updateTileAnimations(dt);
        updateHint(dt);
        updateTimer(dt);
        updateSugarCrush(dt);
        update(dt);
        updateDeveloperAutoMove(dt);
      }
      render();
    }
  } else {
    frameAccumulator = 0;
  }
  if ($("gameScreen").classList.contains("active")) {
    rafId = requestAnimationFrame(loop);
  } else {
    rafId = 0;
    lastTs = 0;
  }
}

function useInstantBooster(kind, effect) {
  sfx("click_sound");
  if (autoFinish || gameState !== "idle") { showToast("Wait for the board to settle!"); return; }
  resetIdleHint();
  if (!isBoosterUnlocked(kind)) { showBoosterLocked(kind); return; }
  if (!hasBooster(kind)) { openShopForBooster(kind); return; }
  if (!effect()) return;
  consumeBooster(kind);
  armedBooster = null;
  freeSwitchFirst = null;
  selectedTile = null;
  persist();
  refreshHud();
  updateBoosterArmed();
}
function wireEvents() {
  document.addEventListener("pointerdown", function () { startMusic(); }, { once: true });
  document.addEventListener("pointerdown", wakeSfxAudio, { passive: true });
  canvas = $("gameCanvas");
  ctx = canvas.getContext("2d");
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", function () {
    touchStart = null;
    swipeTriggered = false;
  });
  $("mapScroll").addEventListener("scroll", function () {
    updateMapScenery();
    renderMapWindow(false);
  }, { passive: true });

  if (window.ResizeObserver) {
    resizeObserver = new ResizeObserver(function () {
      if ($("gameScreen").classList.contains("active")) resizeCanvas();
    });
    resizeObserver.observe($("boardWrap"));
  }

  $("btnPlay").addEventListener("click", function () { sfx("click_sound"); startLevel(save.level); });
  [["preColorbomb", "preColorbomb"], ["prePair", "prePair"], ["preFish", "preFish"]].forEach(function (entry) {
    $(entry[0]).addEventListener("click", function () { sfx("click_sound"); togglePreLevelBooster(entry[1]); });
  });
  $("btnMapCurrent").addEventListener("click", function () {
    sfx("click_sound");
    populateChapterSelector();
    scrollMapToCurrentLevel();
  });
  var chapterSelect = $("mapChapterSelect");
  if (chapterSelect) chapterSelect.addEventListener("change", function () {
    sfx("click_sound");
    jumpMapToChapter(chapterSelect.value);
  });
  $("btnShopGame").addEventListener("click", openShop);
  $("btnQuit").addEventListener("click", function () { sfx("click_sound"); showOverlay("pauseLayer"); });
  $("btnPause").addEventListener("click", function () { sfx("click_sound"); showOverlay("pauseLayer"); });
  $("btnResume").addEventListener("click", function () { sfx("click_sound"); hideOverlay("pauseLayer"); });
  $("btnRestart").addEventListener("click", function () { hideOverlay("pauseLayer"); startLevel(activeLevel); });
  $("btnQuit2").addEventListener("click", function () { hideOverlay("pauseLayer"); backToMap(); });
  $("btnNext").addEventListener("click", function () { sfx("click_sound"); hideOverlay("resultLayer"); startLevel(activeLevel + 1); });
  $("btnRetry").addEventListener("click", function () { hideOverlay("resultLayer"); startLevel(activeLevel); });
  $("btnResultMap").addEventListener("click", function () { hideOverlay("resultLayer"); backToMap(); });
  $("storyContinue").addEventListener("click", function () { sfx("click_sound"); continueStory(); });

  $("btnRocket").addEventListener("click", function () {
    sfx("click_sound");
    if (autoFinish || gameState !== "idle") { showToast("Wait for the board to settle!"); return; }
    resetIdleHint();
    if (!isBoosterUnlocked("rocket")) { showBoosterLocked("rocket"); return; }
    if (!hasBooster("rocket")) { openShopForBooster("rocket"); return; }
    armedBooster = armedBooster === "rocket" ? null : "rocket";
    updateBoosterArmed();
  });
  $("btnBomb").addEventListener("click", function () {
    sfx("click_sound");
    if (autoFinish || gameState !== "idle") { showToast("Wait for the board to settle!"); return; }
    resetIdleHint();
    if (!isBoosterUnlocked("bomb")) { showBoosterLocked("bomb"); return; }
    if (!hasBooster("bomb")) { openShopForBooster("bomb"); return; }
    armedBooster = armedBooster === "bomb" ? null : "bomb";
    updateBoosterArmed();
  });
  if ($("btnColorBomb")) {
    $("btnColorBomb").addEventListener("click", function () {
      sfx("click_sound");
      if (autoFinish || gameState !== "idle") { showToast("Wait for the board to settle!"); return; }
      resetIdleHint();
      if (!isBoosterUnlocked("colorbomb")) { showBoosterLocked("colorbomb"); return; }
      if (!hasBooster("colorbomb")) {
        openShopForBooster("colorbomb");
        return;
      }
      armedBooster = armedBooster === "colorbomb" ? null : "colorbomb";
      updateBoosterArmed();
    });
  }
  $("btnHammer").addEventListener("click", function () {
    sfx("click_sound");
    if (autoFinish || gameState !== "idle") { showToast("Wait for the board to settle!"); return; }
    resetIdleHint();
    if (!isBoosterUnlocked("hammer")) { showBoosterLocked("hammer"); return; }
    if (!hasBooster("hammer")) { openShopForBooster("hammer"); return; }
    armedBooster = armedBooster === "hammer" ? null : "hammer";
    updateBoosterArmed();
  });
  $("btnGlove").addEventListener("click", function () {
    sfx("click_sound");
    if (autoFinish || gameState !== "idle") { showToast("Wait for the board to settle!"); return; }
    resetIdleHint();
    if (!isBoosterUnlocked("glove")) { showBoosterLocked("glove"); return; }
    if (!hasBooster("glove")) { openShopForBooster("glove"); return; }
    if (armedBooster === "glove") { armedBooster = null; freeSwitchFirst = null; selectedTile = null; }
    else { armedBooster = "glove"; freeSwitchFirst = null; selectedTile = null; }
    updateBoosterArmed();
  });
  $("btnStripedBrush").addEventListener("click", function () {
    sfx("click_sound");
    if (autoFinish || gameState !== "idle") { showToast("Wait for the board to settle!"); return; }
    resetIdleHint();
    if (!isBoosterUnlocked("stripedBrush")) { showBoosterLocked("stripedBrush"); return; }
    if (!hasBooster("stripedBrush")) { openShopForBooster("stripedBrush"); return; }
    if (armedBooster === "stripedBrush") {
      stripedBrushDirection = stripedBrushDirection === "h" ? "v" : "h";
      showToast("Striped Brush direction: " + (stripedBrushDirection === "h" ? "ROW" : "COLUMN"));
    } else {
      armedBooster = "stripedBrush";
      stripedBrushDirection = "h";
      showToast("Striped Brush set to ROW. Tap the brush again for COLUMN.");
    }
    updateBoosterArmed();
  });
  $("btnUfo").addEventListener("click", function () {
    useInstantBooster("ufo", applyUfo);
  });
  $("btnParty").addEventListener("click", function () {
    useInstantBooster("party", applyPartyPopper);
  });
  $("btnSweetTeeth").addEventListener("click", function () {
    useInstantBooster("sweetTeeth", applySweetTeeth);
  });
  $("btnExtraMoves").addEventListener("click", function () {
    useInstantBooster("extraMoves", addFiveMoves);
  });
  $("btnBombCooler").addEventListener("click", function () {
    useInstantBooster("bombCooler", applyBombCooler);
  });
  $("btnShuffle").addEventListener("click", function () {
    sfx("click_sound");
    if (autoFinish) return;
    resetIdleHint();
    if (gameState !== "idle") { showToast("Wait for the board to settle!"); return; }
    if (!isBoosterUnlocked("shuffle")) { showBoosterLocked("shuffle"); return; }
    if (!hasBooster("shuffle")) { openShopForBooster("shuffle"); return; }
    consumeBooster("shuffle");
    persist();
    refreshHud();
    shuffleBoard();
  });
  if ($("btnHelp")) {
    var playerTipIndex = 0;
    var playerTips = [
      "Player tip: matching near the bottom can set up cascades, but choose the move that helps your objective.",
      "Player tip: clear chocolate or hit Magic Mixers this turn to slow spreading blockers.",
      "Player tip: prioritize level objectives; extra score alone will not complete a level.",
      "Player tip: an idle hint is only a suggestion. Choose any move you prefer.",
      "Special guide: 2×2 match=Jelly Fish; Fish+Fish=3 targets; Fish+Stripe=3 lines; Fish+Wrap=3 blasts."
    ];
    $("btnHelp").addEventListener("click", function () {
      sfx("click_sound");
      showToast(playerTips[playerTipIndex % playerTips.length]);
      playerTipIndex++;
    });
  }

  wireSettingsEvents();
  wireProfileEvents();

  $("btnCalendar").addEventListener("click", openDaily);
  $("btnDaily").addEventListener("click", openDaily);
  $("closeDaily").addEventListener("click", function () { hideOverlay("dailyLayer"); });
  $("btnClaimStampChest").addEventListener("click", claimDailyStampChest);
  $("btnClaimChocolateBox").addEventListener("click", claimChocolateBox);
  $("btnDailyWheelOpen").addEventListener("click", openWheel);

  $("btnWheel").addEventListener("click", openWheel);
  $("btnWheel2").addEventListener("click", openWheel);
  $("closeWheel").addEventListener("click", function () { hideOverlay("wheelLayer"); });
  $("btnSpin").addEventListener("click", spinWheel);

  $("btnShop").addEventListener("click", openShop);
  $("btnShop2").addEventListener("click", openShop);
  $("closeShop").addEventListener("click", function () { hideOverlay("shopLayer"); });

  var resizeActiveScreens = function () {
    if ($("gameScreen").classList.contains("active")) resizeCanvas();
    if ($("mapScreen").classList.contains("active")) buildMap();
  };
  window.addEventListener("resize", resizeActiveScreens, { passive: true });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", resizeActiveScreens, { passive: true });
  }
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      if ($("gameScreen").classList.contains("active") &&
          gameState !== "over" &&
          !$("pauseLayer").classList.contains("active") &&
          !$("resultLayer").classList.contains("active") &&
          !$("storyLayer").classList.contains("active") &&
          !$("levelLoadingLayer").classList.contains("active") &&
          !$("settingsLayer").classList.contains("active")) {
        showOverlay("pauseLayer");
      }
    } else {
      applyLifeRefill();
      refreshHud();
    }
  });
  setInterval(function () {
    applyLifeRefill();
    refreshHud();
    if ($("dailyLayer").classList.contains("active")) renderDailyGiftProgress();
    if ($("shopLayer").classList.contains("active")) buildShop();
  }, 30000);
  setInterval(function () {
    applyLifeRefill();
    refreshLivesDisplay();
  }, 1000);
}
function openDaily() {
  sfx("click_sound");
  ensureDailyStampState();
  ensureChocolateBoxState();
  buildCalendar();
  showOverlay("dailyLayer");
}
function openWheel() {
  sfx("click_sound");
  renderWheelPreview();
  $("btnSpin").disabled = wheelSpinInProgress || save.lastWheel === todayStr();
  showOverlay("wheelLayer");
}
function openShop() { sfx("click_sound"); buildShop(); showOverlay("shopLayer"); }
function boosterDisplayName(kind) {
  return {
    rocket: "Rocket", bomb: "Bomb", colorbomb: "Color Bomb", hammer: "Lollipop Hammer", shuffle: "Shuffle",
    ufo: "Star UFO", party: "Party Popper", glove: "Free Switch", stripedBrush: "Striped Brush",
    extraMoves: "Five Extra Moves", bombCooler: "Bomb Cooler", sweetTeeth: "Sweet Teeth",
    preColorbomb: "Opening Color Bomb", prePair: "Opening Striped + Wrapped", preFish: "Opening Jelly Fish"
  }[kind] || "Booster";
}
function showBoosterLocked(kind) {
  showToast(boosterDisplayName(kind) + " unlocks at Level " + BOOSTER_UNLOCK_LEVELS[kind] + "!");
}
function openShopForBooster(kind) {
  showToast("No " + boosterDisplayName(kind) + "s left. Opening the shop…");
  openShop();
}
function backToMap() {
  settlePendingAttempt(false);
  levelRandom = null;
  hitStopRemaining = 0;
  gameState = "idle";
  armedBooster = null;
  selectedTile = null;
  boardClickedA = null;
  boardClickedB = null;
  touchStart = null;
  swipeTriggered = false;
  lastSwapKeys = null;
  lastSwapAxis = null;
  autoFinish = false;
  autoDelay = 0;
  finaleTriggered = false;
  sugarCrushActive = false;
  sugarDelay = 0;
  sugarBannerTimer = 0;
  resetIdleHint();
  refreshHud();
  showScreen("mapScreen");
  buildMap();
  scrollMapToCurrentLevel();
}

function shouldUseEmojiFallbackOnly(id) {
  return /^(flower_|relic_|cafe_|wildlife_|arcane_)/.test(id) ||
    id === "gem_opal" || id === "special_wrapped";
}
function registeredImageAssetIds() {
  return Object.keys(assets).filter(function (id) {
    return assets[id].type === "image" && !shouldUseEmojiFallbackOnly(id);
  });
}
function preload() {
  var ids = registeredImageAssetIds();
  var done = 0;
  var total = ids.length;
  $("loadFill").style.width = "5%";
  ids.forEach(function (id) {
    lib.loadImage(id).then(function (img) {
      images[id] = img;
      assignAssetIcons(id);
      done++;
      $("loadFill").style.width = Math.round(95 * done / total) + "%";
      $("loadText").textContent = "Loading tasty tiles... " + done + "/" + total;
      if (done === total) finishLoading();
    }).catch(function () {
      assignAssetIcons(id);
      done++;
      $("loadFill").style.width = Math.round(95 * done / total) + "%";
      if (done === total) finishLoading();
    });
  });
  setTimeout(function () {
    if (!$("loadingLayer").classList.contains("active")) return;
    finishLoading();
  }, 12000);
}
function finishLoading() {
  if (finishLoading.done) return;
  finishLoading.done = true;
  $("loadFill").style.width = "100%";
  assignStaticIcons();
  refreshHud();
  showScreen("mapScreen");
  buildMap();
  scrollMapToCurrentLevel();
  startMusic();
  if (dailyTreatNotice) {
    showToast(dailyTreatNotice);
    dailyTreatNotice = "";
  }
}
function setImageIcon(imgId, assetId) {
  var img = $(imgId);
  var source = images[assetId] ? images[assetId].src : (assets[assetId] && assets[assetId].url);
  if (!img || !source) return;
  img.src = source;
  img.style.display = "";
}
function setGearIcon(imgId) {
  var img = $(imgId);
  if (!img) return;
  var holder = images["settings_gear"];
  if (holder && holder.src) {
    img.src = holder.src;
    img.style.display = "";
  }
}
function assignAssetIcons(onlyAssetId) {
  if (!document.querySelectorAll) return;
  var nodes = document.querySelectorAll("[data-asset]");
  for (var i = 0; i < nodes.length; i++) {
    var node = nodes[i];
    var assetId = node.getAttribute("data-asset");
    if (onlyAssetId && assetId !== onlyAssetId) continue;
    var fallbackKey = node.getAttribute("data-emoji");
    var image = images[assetId];
    if (image) {
      node.textContent = "";
      var icon = document.createElement("img");
      icon.src = image.src;
      icon.alt = "";
      icon.setAttribute("aria-hidden", "true");
      node.appendChild(icon);
    } else {
      node.textContent = boosterEmoji(fallbackKey) || emojiForAsset(fallbackKey);
    }
  }
}
function assignStaticIcons() {
  var pairs = [
    ["heartIconHud", "heart_icon"], ["heartIconGame", "heart_icon"],
    ["coinIconHud", "coin_icon"], ["coinIconGame", "coin_icon"],
    ["calIconHud", "daily_calendar"], ["wheelIconHud", "lucky_wheel"],
    ["dailyChestCoinIcon", "coin_icon"]
  ];
  pairs.forEach(function (p) {
    if (images[p[1]]) $(p[0]).src = images[p[1]].src;
  });
  setImageIcon("rocketIcon", "booster_rocket");
  setImageIcon("bombIcon", "booster_bomb");
  setImageIcon("colorBombIcon", "booster_color_bomb");
  setImageIcon("hammerIcon", "booster_hammer");
  setImageIcon("shuffleIcon", "booster_shuffle");
  setImageIcon("ufoIcon", "booster_ufo");
  setImageIcon("partyIcon", "booster_party");
  setImageIcon("gloveIcon", "booster_glove");
  setImageIcon("stripedBrushIcon", "booster_striped_brush");
  setImageIcon("sweetTeethIcon", "booster_sweet_teeth");
  setImageIcon("extraMovesIcon", "booster_extra_moves");
  setImageIcon("bombCoolerIcon", "booster_bomb_cooler");
  setImageIcon("preColorbombIcon", "booster_color_bomb");
  setImageIcon("prePairRocketIcon", "booster_rocket");
  setImageIcon("prePairBombIcon", "booster_bomb");
  setImageIcon("preFishIcon", "booster_jelly_fish");
  setGearIcon("settingsIconMap");
  setGearIcon("settingsIconGame");
  assignAssetIcons();
}
function init() {
  loadSave();
  wireEvents();
  initFirebaseAuth();
  preload();
}
window.addEventListener("DOMContentLoaded", init);
