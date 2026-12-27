/* DOM-free board rules for Saga Match Adventure. Pure state/grid operations only. */
(function (root, factory) {
  var engine = factory();
  if (typeof module === "object" && module.exports) module.exports = engine;
  if (root) root.SagaGameEngine = engine;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var GRAVITY = { down: 0, up: 1, left: 2, right: 3 };

  function keyOf(row, col) { return row + "_" + col; }
  function splitKey(key) {
    var parts = String(key).split("_");
    return { row: Number(parts[0]), col: Number(parts[1]) };
  }
  function indexOf(row, col, width) { return row * width + col; }
  function playable(state, row, col) {
    var size = state.size;
    if (row < 0 || row >= size || col < 0 || col >= size) return false;
    var topology = state.topology;
    if (!topology) return true;
    if (Array.isArray(topology[row])) return topology[row][col] !== false && topology[row][col] !== 0;
    return topology[indexOf(row, col, state.width || size)] !== 0;
  }
  function fenceKey(a, b) {
    var ka = keyOf(a.row, a.col), kb = keyOf(b.row, b.col);
    return ka < kb ? ka + "|" + kb : kb + "|" + ka;
  }
  function hasFence(state, a, b) {
    var fences = state.fences;
    if (typeof fences === "function") return Boolean(fences(a, b));
    return Boolean(fences && fences[fenceKey(a, b)]);
  }
  function isMatchable(tile) {
    return Boolean(tile && !tile.collectible && Number.isInteger(tile.type) && tile.type >= 0 &&
      !(tile.blocker && (tile.blocker.unbreakable || tile.blocker.indestructible ||
        ["stone", "steel", "obsidian"].indexOf(tile.blocker.kind) >= 0)));
  }
  function isImmovable(tile) {
    if (!tile || !tile.blocker) return false;
    if (tile.blocker.indestructible || ["stone", "steel", "obsidian"].indexOf(tile.blocker.kind) >= 0) return true;
    return ["chain", "ice", "bubblegum", "chocolate", "darkChocolate", "marmalade",
      "sugarCoat", "crystalCandy", "icing", "miniIcing", "fondant", "waffle", "toffee",
      "rainbowChain", "cakeBomb", "magicMixer", "bobber", "bonbonBlitz", "candyCobra",
      "jellyJar", "chocolateFountain"].indexOf(tile.blocker.kind) >= 0;
  }
  function isGravityBarrier(tile) {
    return Boolean(tile && tile.blocker && (tile.blocker.indestructible ||
      ["stone", "steel", "obsidian"].indexOf(tile.blocker.kind) >= 0 ||
      tile.blocker.kind !== "jelly" && tile.blocker.hits > 0));
  }
  function adjacent(a, b) {
    return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
  }
  function swapTiles(board, a, b) {
    if (!board || !a || !b || !board[a.row] || !board[b.row] ||
        board[a.row][a.col] === undefined || board[b.row][b.col] === undefined ||
        (a.row === b.row && a.col === b.col)) return false;
    var tmp = board[a.row][a.col];
    board[a.row][a.col] = board[b.row][b.col];
    board[b.row][b.col] = tmp;
    var row = a.row, col = a.col;
    a.row = b.row; a.col = b.col;
    b.row = row; b.col = col;
    return true;
  }

  function buildMatchRuns(board, state, matchable) {
    var size = state.size, runs = [];
    for (var row = 0; row < size; row++) {
      var start = 0;
      var currentTile = board[row] && board[row][0];
      var current = playable(state, row, 0) && matchable(currentTile) ? currentTile.type : -1;
      for (var col = 1; col <= size; col++) {
        var tile = col < size && board[row] ? board[row][col] : null;
        var type = col < size && playable(state, row, col) && matchable(tile) ? tile.type : -1;
        if (type === current && type >= 0 && !hasFence(state,
          { row: row, col: col - 1 }, { row: row, col: col })) continue;
        if (current >= 0 && col - start >= 3) {
          var cells = [];
          for (var c = start; c < col; c++) cells.push({ row: row, col: c, key: keyOf(row, c) });
          runs.push({ dir: "h", type: current, cells: cells });
        }
        start = col;
        current = type;
      }
    }
    for (var col = 0; col < size; col++) {
      var verticalStart = 0;
      var first = board[0] && board[0][col];
      var verticalType = playable(state, 0, col) && matchable(first) ? first.type : -1;
      for (var row = 1; row <= size; row++) {
        var verticalTile = row < size && board[row] ? board[row][col] : null;
        var nextType = row < size && playable(state, row, col) && matchable(verticalTile) ? verticalTile.type : -1;
        if (nextType === verticalType && nextType >= 0 && !hasFence(state,
          { row: row - 1, col: col }, { row: row, col: col })) continue;
        if (verticalType >= 0 && row - verticalStart >= 3) {
          var verticalCells = [];
          for (var r = verticalStart; r < row; r++) {
            verticalCells.push({ row: r, col: col, key: keyOf(r, col) });
          }
          runs.push({ dir: "v", type: verticalType, cells: verticalCells });
        }
        verticalStart = row;
        verticalType = nextType;
      }
    }
    return runs;
  }
  function runsIntersect(a, b) {
    var keys = Object.create(null);
    for (var i = 0; i < a.cells.length; i++) keys[a.cells[i].key] = true;
    for (var j = 0; j < b.cells.length; j++) if (keys[b.cells[j].key]) return true;
    return false;
  }
  function computeMatchGroups(board, options) {
    options = options || {};
    var state = { size: options.size || board.length, width: options.width || board.length,
      topology: options.topology || null, fences: options.fences || null };
    var customMatchable = options.isMatchable;
    var matchable = function(tile) { return isMatchable(tile) && (!customMatchable || customMatchable(tile)); };
    var runs = buildMatchRuns(board, state, matchable);
    for (var row = 0; row < state.size - 1; row++) {
      for (var col = 0; col < state.size - 1; col++) {
        var square = [board[row][col], board[row][col + 1], board[row + 1][col], board[row + 1][col + 1]];
        if (!playable(state, row, col) || !playable(state, row, col + 1) ||
            !playable(state, row + 1, col) || !playable(state, row + 1, col + 1) ||
            !matchable(square[0]) || !square.every(function (tile) {
          return matchable(tile) && tile.type === square[0].type;
        })) continue;
        if (hasFence(state, { row: row, col: col }, { row: row, col: col + 1 }) ||
            hasFence(state, { row: row + 1, col: col }, { row: row + 1, col: col + 1 }) ||
            hasFence(state, { row: row, col: col }, { row: row + 1, col: col }) ||
            hasFence(state, { row: row, col: col + 1 }, { row: row + 1, col: col + 1 })) continue;
        runs.push({ dir: "s", type: square[0].type, cells: [
          { row: row, col: col, key: keyOf(row, col) },
          { row: row, col: col + 1, key: keyOf(row, col + 1) },
          { row: row + 1, col: col, key: keyOf(row + 1, col) },
          { row: row + 1, col: col + 1, key: keyOf(row + 1, col + 1) }
        ] });
      }
    }
    var parents = runs.map(function (_, index) { return index; });
    function find(index) {
      while (parents[index] !== index) {
        parents[index] = parents[parents[index]];
        index = parents[index];
      }
      return index;
    }
    function union(a, b) {
      var rootA = find(a), rootB = find(b);
      if (rootA !== rootB) parents[rootB] = rootA;
    }
    for (var i = 0; i < runs.length; i++) for (var j = i + 1; j < runs.length; j++) {
      if (runs[i].type === runs[j].type && runsIntersect(runs[i], runs[j])) union(i, j);
    }
    var grouped = Object.create(null);
    runs.forEach(function (run, runIndex) {
      var rootIndex = find(runIndex);
      if (!grouped[rootIndex]) grouped[rootIndex] = {
        type: run.type, runs: [], cells: [], cellMap: Object.create(null),
        hasH: false, hasV: false, hasSquare: false, maxLen: 0
      };
      var group = grouped[rootIndex];
      group.runs.push(run);
      group.hasH = group.hasH || run.dir === "h";
      group.hasV = group.hasV || run.dir === "v";
      group.hasSquare = group.hasSquare || run.dir === "s";
      group.maxLen = Math.max(group.maxLen, run.cells.length);
      run.cells.forEach(function (cell) {
        if (!group.cellMap[cell.key]) {
          group.cellMap[cell.key] = true;
          group.cells.push(cell);
        }
      });
    });
    var groups = Object.keys(grouped).map(function (key) { return grouped[key]; });
    var creations = Object.create(null), matched = Object.create(null);
    var preferredKeys = options.preferredKeys || null;
    var swapAxis = options.swapAxis || null;
    var canSpawnAt = options.spawnCellUsable || function (cell) {
      var tile = board[cell.row] && board[cell.row][cell.col];
      return Boolean(tile && !tile.blocker && !tile.collectible);
    };
    groups.forEach(function (group) {
      var specialKind = null, spawnRun = group.runs[0];
      if (group.maxLen >= 5) {
        specialKind = "color-bomb";
        spawnRun = group.runs.reduce(function (best, run) {
          return run.cells.length > best.cells.length ? run : best;
        }, group.runs[0]);
      } else if (group.hasSquare) specialKind = "jelly-fish";
      else if (group.hasH && group.hasV) specialKind = "wrapped";
      else if (group.maxLen === 4) {
        spawnRun = group.runs.reduce(function (best, run) {
          return run.cells.length > best.cells.length ? run : best;
        }, group.runs[0]);
        // Direction follows the four matched tiles, not the swap direction.
        specialKind = spawnRun.dir === "h" ? "rocket-h" : "rocket-v";
      }
      var spawnCell = preferredKeys
        ? group.cells.filter(function (cell) { return preferredKeys[cell.key]; })[0] || null : null;
      if (!spawnCell) {
        if (specialKind === "wrapped") {
          var counts = Object.create(null);
          group.runs.forEach(function (run) { run.cells.forEach(function (cell) {
            counts[cell.key] = (counts[cell.key] || 0) + 1;
          }); });
          var intersection = Object.keys(counts).filter(function (key) { return counts[key] > 1; })[0];
          spawnCell = intersection ? splitKey(intersection) : group.cells[Math.floor(group.cells.length / 2)];
        } else spawnCell = spawnRun.cells[Math.floor(spawnRun.cells.length / 2)];
      }
      if (specialKind && !canSpawnAt(spawnCell)) {
        var fallback = group.cells.filter(canSpawnAt)[0];
        if (fallback) spawnCell = fallback;
        else specialKind = null;
      }
      group.cells.forEach(function (cell) { matched[cell.key] = true; });
      if (specialKind) {
        creations[keyOf(spawnCell.row, spawnCell.col)] = { kind: specialKind };
        group.spawnKey = keyOf(spawnCell.row, spawnCell.col);
      }
      group.specialKind = specialKind;
    });
    return { matched: matched, creations: creations, groups: groups };
  }
  function wouldSwapCreateMatch(board, a, b, previousMatches, options) {
    if (!a || !b) return false;
    options = options || {};
    var state = { size: options.size || board.length, width: options.width || board.length,
      topology: options.topology || null, fences: options.fences || null };
    var customMatchable = options.isMatchable;
    var matchable = function (tile) { return isMatchable(tile) && (!customMatchable || customMatchable(tile)); };
    var oldMatches = previousMatches || Object.create(null);
    var checked = Object.create(null), positions = [a, b];
    for (var p = 0; p < positions.length; p++) {
      var origin = positions[p];
      var tile = board[origin.row] && board[origin.row][origin.col];
      if (!playable(state, origin.row, origin.col) || !matchable(tile)) continue;
      var originKey = keyOf(origin.row, origin.col);
      if (checked[originKey]) continue;
      checked[originKey] = true;
      var axes = [[0, 1], [1, 0]];
      for (var axis = 0; axis < axes.length; axis++) {
        var dr = axes[axis][0], dc = axes[axis][1];
        var run = [{ row: origin.row, col: origin.col }];
        for (var sign = -1; sign <= 1; sign += 2) {
          var row = origin.row, col = origin.col;
          while (true) {
            var nr = row + dr * sign, nc = col + dc * sign;
            if (!playable(state, nr, nc) ||
                hasFence(state, { row: row, col: col }, { row: nr, col: nc })) break;
            var next = board[nr] && board[nr][nc];
            if (!matchable(next) || next.type !== tile.type) break;
            run.push({ row: nr, col: nc });
            row = nr; col = nc;
          }
        }
        if (run.length >= 3 && run.some(function (cell) { return !oldMatches[keyOf(cell.row, cell.col)]; })) return true;
      }
      for (var top = origin.row - 1; top <= origin.row; top++) {
        for (var left = origin.col - 1; left <= origin.col; left++) {
          if (top < 0 || left < 0 || top + 1 >= state.size || left + 1 >= state.size) continue;
          var square = [board[top][left], board[top][left + 1], board[top + 1][left], board[top + 1][left + 1]];
          if (!playable(state, top, left) || !playable(state, top, left + 1) ||
              !playable(state, top + 1, left) || !playable(state, top + 1, left + 1)) continue;
          if (!square[0] || square[0].type !== tile.type || !square.every(function (part) {
            return matchable(part) && part.type === tile.type;
          })) continue;
          if (hasFence(state, { row: top, col: left }, { row: top, col: left + 1 }) ||
              hasFence(state, { row: top + 1, col: left }, { row: top + 1, col: left + 1 }) ||
              hasFence(state, { row: top, col: left }, { row: top + 1, col: left }) ||
              hasFence(state, { row: top, col: left + 1 }, { row: top + 1, col: left + 1 })) continue;
          var freshCell = false;
          for (var cellRow = top; cellRow <= top + 1; cellRow++) {
            for (var cellCol = left; cellCol <= left + 1; cellCol++) {
              if (!oldMatches[keyOf(cellRow, cellCol)]) freshCell = true;
            }
          }
          if (freshCell) return true;
        }
      }
    }
    return false;
  }
  function wouldSwapMoveCreateMatch(board, a, b, previousMatches, options) {
    options = options || {};
    var collectible = Boolean((a && a.collectible) || (b && b.collectible));
    if (collectible) {
      swapTiles(board, a, b);
      var result = wouldSwapCreateMatch(board, a, b, previousMatches, options);
      swapTiles(board, a, b);
      return result;
    }
    if (!a || !b) return false;
    var type = a.type;
    a.type = b.type;
    b.type = type;
    var found = wouldSwapCreateMatch(board, a, b, previousMatches, options);
    type = a.type;
    a.type = b.type;
    b.type = type;
    return found;
  }
  function gravityVector(direction) {
    if (direction === GRAVITY.up) return { row: -1, col: 0 };
    if (direction === GRAVITY.left) return { row: 0, col: -1 };
    if (direction === GRAVITY.right) return { row: 0, col: 1 };
    return { row: 1, col: 0 };
  }
  function gravityDestination(state, row, col, direction) {
    var vector = gravityVector(direction);
    var nextRow = row + vector.row, nextCol = col + vector.col;
    var outside = nextRow < 0 || nextRow >= state.size || nextCol < 0 || nextCol >= state.size;
    var voidNext = !outside && !playable(state, nextRow, nextCol);
    var index = indexOf(row, col, state.width);
    var routes = state.portalRoutes;
    if ((outside || voidNext) && routes && routes[index] >= 0) {
      return { index: routes[index], portal: true };
    }
    while (!outside && !playable(state, nextRow, nextCol)) {
      nextRow += vector.row;
      nextCol += vector.col;
      outside = nextRow < 0 || nextRow >= state.size || nextCol < 0 || nextCol >= state.size;
    }
    if (outside) return null;
    return { index: indexOf(nextRow, nextCol, state.width), portal: false };
  }
  function hasPlayableUpstreamAcrossGap(state, row, col, direction) {
    var vector = gravityVector(direction);
    var sourceRow = row - vector.row, sourceCol = col - vector.col, crossedGap = false;
    while (sourceRow >= 0 && sourceRow < state.size && sourceCol >= 0 && sourceCol < state.size &&
           !playable(state, sourceRow, sourceCol)) {
      crossedGap = true;
      sourceRow -= vector.row;
      sourceCol -= vector.col;
    }
    return crossedGap && sourceRow >= 0 && sourceRow < state.size && sourceCol >= 0 &&
      sourceCol < state.size && playable(state, sourceRow, sourceCol);
  }
  function hasIncomingPortalTile(state, board, destinationIndex) {
    var routes = state.portalRoutes;
    if (!routes) return false;
    var cellCount = (state.width || state.size) * (state.width || state.size);
    for (var source = 0; source < cellCount; source++) {
      if (routes[source] !== destinationIndex) continue;
      var row = Math.floor(source / state.width), col = source % state.width;
      if (board[row] && board[row][col]) return true;
    }
    return false;
  }
  function applyGravityAndRefill(state, options) {
    options = options || {};
    var board = state.board, size = state.size, width = state.width || size;
    var isBarrier = options.isGravityBarrier || isGravityBarrier;
    var isFixed = options.isImmovable || isImmovable;
    var spawn = options.spawnTile || function (row, col) { return { type: 0, row: row, col: col }; };
    var moves = [], spawns = [], maxPasses = width * width;
    for (var pass = 0; pass < maxPasses; pass++) {
      var movedAny = false;
      for (var row = size - 1; row >= 0; row--) for (var col = size - 1; col >= 0; col--) {
        var tile = board[row] && board[row][col];
        if (!tile || tile.dying || isFixed(tile) || isBarrier(tile, row, col, state)) continue;
        var index = indexOf(row, col, width);
        var direction = state.gravity ? state.gravity[index] : GRAVITY.down;
        var vector = gravityVector(direction);
        var destination = tile.collectible && typeof options.collectibleGravityDestination === "function"
          ? options.collectibleGravityDestination(row, col, direction, tile)
          : gravityDestination(state, row, col, direction);
        var route = destination && destination.portal ? destination.index : -1;
        var nextRow = destination ? Math.floor(destination.index / width) : row + vector.row;
        var nextCol = destination ? destination.index % width : col + vector.col;
        var directRow = row + vector.row, directCol = col + vector.col;
        var directOutside = directRow < 0 || directRow >= size || directCol < 0 || directCol >= size;
        var directVoid = !directOutside && !playable(state, directRow, directCol);
        // Empty playable cells are traversable gaps along the gravity lane. A
        // tile falls to the nearest open cell before a blocker, void boundary,
        // or portal destination rather than stopping at a stale null slot.
        if (!destination && !directOutside && playable(state, directRow, directCol) && !board[directRow][directCol]) {
          var scanRow = directRow, scanCol = directCol;
          while (scanRow >= 0 && scanRow < size && scanCol >= 0 && scanCol < size &&
              playable(state, scanRow, scanCol) && !board[scanRow][scanCol]) {
            scanRow += vector.row;
            scanCol += vector.col;
          }
          scanRow -= vector.row;
          scanCol -= vector.col;
          nextRow = scanRow;
          nextCol = scanCol;
          destination = { index: indexOf(scanRow, scanCol, width) };
        }
        var canMove = Boolean(destination && playable(state, nextRow, nextCol) && !board[nextRow][nextCol] &&
          !isBarrier(board[nextRow][nextCol], nextRow, nextCol, state));
        var diagonalSlide = false;
        var directTile = !directOutside && playable(state, directRow, directCol)
          ? board[directRow] && board[directRow][directCol] : null;
        var directPermanentWall = Boolean(directTile && directTile.blocker &&
          (directTile.blocker.indestructible || ["stone", "steel", "obsidian"].indexOf(directTile.blocker.kind) >= 0));
        if (!canMove && route < 0 && !directOutside && directPermanentWall) {
          var sideRow = vector.col ? 1 : 0, sideCol = vector.row ? 1 : 0;
          var preferLeft = ((row + col + (state.cascadeCount || state.gravityStepSeed || 0)) % 2) === 0;
          var sides = preferLeft ? [-1, 1] : [1, -1];
          for (var sideIndex = 0; sideIndex < sides.length; sideIndex++) {
            var side = sides[sideIndex];
            var diagonalRow = row + vector.row + sideRow * side;
            var diagonalCol = col + vector.col + sideCol * side;
            var sideTileRow = row + sideRow * side;
            var sideTileCol = col + sideCol * side;
            if (diagonalRow < 0 || diagonalRow >= size || diagonalCol < 0 || diagonalCol >= size ||
                !playable(state, diagonalRow, diagonalCol) || board[diagonalRow][diagonalCol]) continue;
            var cornerTile = board[sideTileRow] && board[sideTileRow][sideTileCol];
            if (cornerTile && (isFixed(cornerTile) || isBarrier(cornerTile, sideTileRow, sideTileCol, state))) continue;
            destination = null;
            nextRow = diagonalRow;
            nextCol = diagonalCol;
            canMove = true;
            diagonalSlide = true;
            break;
          }
        }
        if (!canMove && state.diagonalGravity && route < 0 && directVoid &&
            (state.diagonalGravityBias === "left" || state.diagonalGravityBias === "right")) {
          var cutoutSide = state.diagonalGravityBias === "right" ? 1 : -1;
          var cutoutRowOffset = vector.col ? 1 : 0, cutoutColOffset = vector.row ? 1 : 0;
          var cutoutRow = row + vector.row + cutoutRowOffset * cutoutSide;
          var cutoutCol = col + vector.col + cutoutColOffset * cutoutSide;
          var sourceRow = cutoutRow - vector.row, sourceCol = cutoutCol - vector.col;
          var sourceIsVoid = sourceRow >= 0 && sourceRow < size && sourceCol >= 0 && sourceCol < size &&
            !playable(state, sourceRow, sourceCol);
          if (sourceIsVoid && cutoutRow >= 0 && cutoutRow < size && cutoutCol >= 0 && cutoutCol < size &&
              playable(state, cutoutRow, cutoutCol) && !board[cutoutRow][cutoutCol] &&
              !isBarrier(board[cutoutRow][cutoutCol], cutoutRow, cutoutCol, state)) {
            destination = null;
            nextRow = cutoutRow;
            nextCol = cutoutCol;
            canMove = true;
            diagonalSlide = true;
          }
        }
        if (!canMove) continue;
        board[nextRow][nextCol] = tile;
        board[row][col] = null;
        tile.row = nextRow;
        tile.col = nextCol;
        moves.push({ tile: tile, fromRow: row, fromCol: col, row: nextRow, col: nextCol,
          portal: route >= 0, diagonal: !destination && (nextRow !== row + vector.row || nextCol !== col + vector.col) });
        movedAny = true;
      }
      if (movedAny) continue;
      var spawnedAny = false;
      for (var spawnRow = 0; spawnRow < size; spawnRow++) for (var spawnCol = 0; spawnCol < size; spawnCol++) {
        if (board[spawnRow][spawnCol] || !playable(state, spawnRow, spawnCol)) continue;
        var spawnIndex = indexOf(spawnRow, spawnCol, width);
        var spawnDirection = state.gravity ? state.gravity[spawnIndex] : GRAVITY.down;
        var spawnVector = gravityVector(spawnDirection);
        var sourceRow = spawnRow - spawnVector.row, sourceCol = spawnCol - spawnVector.col;
        var upstreamOutside = sourceRow < 0 || sourceRow >= size || sourceCol < 0 || sourceCol >= size;
        var upstreamVoid = !upstreamOutside && !playable(state, sourceRow, sourceCol);
        var upstreamTile = !upstreamOutside && !upstreamVoid && board[sourceRow] && board[sourceRow][sourceCol];
        var upstreamBarrier = Boolean(upstreamTile && (isBarrier(upstreamTile, sourceRow, sourceCol, state) || isFixed(upstreamTile)));
        // Solid blockers partition a lane: supply its downstream segment without moving or replacing the blocker.
        if ((!upstreamOutside && !upstreamVoid && !upstreamBarrier) || hasPlayableUpstreamAcrossGap(state, spawnRow, spawnCol, spawnDirection) ||
            (state.portalRoutes && state.portalRoutes[spawnIndex] >= 0) ||
            hasIncomingPortalTile(state, board, spawnIndex)) continue;
        var newTile = spawn(spawnRow, spawnCol, spawnDirection);
        if (!newTile) continue;
        newTile.row = spawnRow;
        newTile.col = spawnCol;
        board[spawnRow][spawnCol] = newTile;
        spawns.push({ tile: newTile, row: spawnRow, col: spawnCol, direction: spawnDirection });
        spawnedAny = true;
      }
      if (!spawnedAny) break;
    }
    return { moves: moves, spawns: spawns };
  }
  function legalSwap(board, a, b, options) {
    options = options || {};
    var state = { size: options.size || board.length, width: options.width || board.length,
      topology: options.topology || null, fences: options.fences || null };
    if (!a || !b || !adjacent(a, b)) return { valid: false, reason: "not-adjacent" };
    if (hasFence(state, a, b)) return { valid: false, reason: "fence" };
    var first = board[a.row] && board[a.row][a.col], second = board[b.row] && board[b.row][b.col];
    if (!first || !second || !playable(state, a.row, a.col) || !playable(state, b.row, b.col)) {
      return { valid: false, reason: "void" };
    }
    var canSwap = options.canSwapTile || function (tile) {
      return Boolean(tile && (!tile.blocker || tile.blocker.kind === "jelly") && !isImmovable(tile));
    };
    if (!canSwap(first) || !canSwap(second)) return { valid: false, reason: "blocker" };
    if (options.isBlockedSpecial && (options.isBlockedSpecial(first) || options.isBlockedSpecial(second))) {
      return { valid: false, reason: "blocked-special" };
    }
    return { valid: true, first: first, second: second };
  }
  return {
    headless: true,
    GRAVITY: GRAVITY,
    keyOf: keyOf,
    indexOf: indexOf,
    isPlayableCell: playable,
    isMatchableTile: isMatchable,
    isImmovable: isImmovable,
    isGravityBarrier: isGravityBarrier,
    areAdjacent: adjacent,
    swapTiles: swapTiles,
    legalSwap: legalSwap,
    computeMatchGroups: computeMatchGroups,
    wouldSwapCreateMatch: wouldSwapCreateMatch,
    wouldSwapMoveCreateMatch: wouldSwapMoveCreateMatch,
    gravityVector: gravityVector,
    gravityDestination: gravityDestination,
    hasPlayableUpstreamAcrossGap: hasPlayableUpstreamAcrossGap,
    hasIncomingPortalTile: hasIncomingPortalTile,
    applyGravityAndRefill: applyGravityAndRefill
  };
});
