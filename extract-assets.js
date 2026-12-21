#!/usr/bin/env node
/* Print and optionally export a categorized inventory of game art references. */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = __dirname;
const SOURCE_EXTENSIONS = new Set([".js", ".html", ".css", ".json"]);
const IMAGE_EXTENSIONS = new Set([".png", ".svg", ".webp", ".jpg", ".jpeg", ".gif", ".avif"]);
const IGNORED_DIRS = new Set([
  ".git", "node_modules", ".arena", ".cache", ".next", ".nuxt", ".output",
  ".parcel-cache", ".playwright-cli", ".pytest_cache", ".ruff_cache", ".svelte-kit",
  ".turbo", "build", "coverage", "dist", "out", "target", "vendor"
]);
const CATEGORIES = [
  "Core Tiles & Specials",
  "Blockers & Grid Elements",
  "Helper Tools (Boosters)",
  "UI & Map Icons",
  "Unsorted"
];
const EMOJI_RE = /\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?(?:\p{Emoji_Modifier}|\uFE0F|\uFE0E|\u200D\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?)*/gu;
const IMAGE_RE = /["'`]([^"'`\s]+?\.(?:png|svg|webp|jpe?g|gif|avif)(?:\?[^"'`\s]*)?)["'`]/gi;

// Fallback IDs may deliberately share an image, or compose an icon from parts.
const FALLBACK_IMAGE_ALIASES = {
  blockersAndGrid: { default: ["blocker_default"] },
  helperTools: {
    rocket: ["booster_rocket"], bomb: ["booster_bomb"], colorbomb: ["booster_color_bomb"],
    hammer: ["booster_hammer"], shuffle: ["booster_shuffle"], ufo: ["booster_ufo"],
    party: ["booster_party"], glove: ["booster_glove"], stripedBrush: ["booster_striped_brush"],
    extraMoves: ["booster_extra_moves"], bombCooler: ["booster_bomb_cooler"],
    sweetTeeth: ["booster_sweet_teeth"], preColorbomb: ["booster_color_bomb"],
    prePair: ["booster_rocket", "booster_bomb"], preFish: ["booster_jelly_fish"],
    wrapped: ["special_wrapped"], fish: ["booster_jelly_fish"]
  },
  uiAndMapIcons: {
    mapPin: ["ui_map_pin"], coins: ["coin_icon"], life: ["heart_icon"],
    heart_reset: ["ui_heart_broken"], sparkle: ["ui_star"]
  }
};

function categoryFor(context) {
  const value = String(context || "").toLowerCase();
  if (/booster_|helpertools|rocket|hammer|glove|stripedbrush|sweetteeth|bombcooler|extra.?moves|precolorbomb|prepair|prefish|free switch|ufo|party/.test(value)) {
    return "Helper Tools (Boosters)";
  }
  if (/blocker_|blockersandgrid|conveyor|portal|cannon|spawner|fence|licorice|jellyjar|chocolatefountain|magicmixer|🧱/.test(value)) {
    return "Blockers & Grid Elements";
  }
  if (/ui_|uiandmapicons|avatar|character_|map|chapter|chest|star|coin|heart|calendar|wheel|profile|sound|timer|objective|shop|collectible_|player_marker|level_node|settings_gear|gift/.test(value)) {
    return "UI & Map Icons";
  }
  if (/coretilesandspecials|candy_|fruit_|vegetable_|veggie_tile|flower_|relic_|cafe_|wildlife_|bubble_|arcane_|gem_|special_|collectible_|wrapped|colorbomb|striped/.test(value)) {
    return "Core Tiles & Specials";
  }
  return "Unsorted";
}

function collectFiles(directory, found = []) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && IGNORED_DIRS.has(entry.name)) continue;
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) collectFiles(fullPath, found);
    else if (entry.name !== "asset-inventory.json") found.push(fullPath);
  }
  return found;
}

function ownerHint(line, prefix, file, lines, lineIndex) {
  const dataEmoji = line.match(/data-emoji=["']([^"']+)/i);
  if (dataEmoji) return dataEmoji[1];
  const elementId = line.match(/\bid=["']([^"']+)/i);
  if (elementId) return elementId[1];
  if (path.basename(file) === "assets.js") {
    for (let i = lineIndex; i >= Math.max(0, lineIndex - 10); i--) {
      const assetId = lines[i].match(/^\s*["']([^"']+)["']\s*:\s*\{/);
      if (assetId) return assetId[1];
    }
  }
  const property = prefix.match(/(?:["']?)([A-Za-z_$][\w$-]*)(?:["']?)\s*:\s*$/);
  return property ? property[1] : "";
}

function addReference(collection, key, reference) {
  if (!collection.has(key)) collection.set(key, []);
  collection.get(key).push(reference);
}

function normalizeLocalPath(value) {
  return String(value).replace(/^\.?\//, "").replace(/\\/g, "/");
}

function loadAssetRegistry() {
  const source = fs.readFileSync(path.join(ROOT, "assets.js"), "utf8");
  return vm.runInNewContext(`${source}\n; assets;`, { URL });
}

function findMissingArtwork(assetRegistry) {
  const emojiGroups = assetRegistry.emoji || {};
  const imageAliases = FALLBACK_IMAGE_ALIASES;
  const priority = {
    "Core Tiles & Specials": "High",
    "Blockers & Grid Elements": "High",
    "Helper Tools (Boosters)": "Medium",
    "UI & Map Icons": "Low",
    Unsorted: "Review"
  };
  const entries = [];

  for (const [groupKey, fallbacks] of Object.entries(emojiGroups)) {
    for (const [assetId, emoji] of Object.entries(fallbacks || {})) {
      const candidates = (imageAliases[groupKey] && imageAliases[groupKey][assetId]) || [assetId];
      const resolved = candidates.map(id => ({ id, asset: assetRegistry[id] }))
        .filter(entry => entry.asset && entry.asset.type === "image" && typeof entry.asset.url === "string" && entry.asset.url.trim());
      if (resolved.length === candidates.length) continue;

      const category = categoryFor(`${groupKey} ${assetId}`);
      const canonicalId = groupKey === "blockersAndGrid" && assetId === "default" ? "blocker_default" : assetId;
      const fileName = canonicalId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
      entries.push({
        assetId: canonicalId,
        fallbackKey: assetId,
        category,
        priority: priority[category] || "Review",
        fallbackEmoji: emoji,
        suggestedPath: `images/${fileName}.svg`,
        resolvedImageIds: resolved.map(entry => entry.id)
      });
    }
  }
  return entries.sort((a, b) => {
    const order = { High: 0, Medium: 1, Low: 2, Review: 3 };
    return order[a.priority] - order[b.priority] || a.assetId.localeCompare(b.assetId);
  });
}

function collectInventory() {
  const files = collectFiles(ROOT);
  const sources = files.filter(file => path.basename(file) !== "extract-assets.js" && SOURCE_EXTENSIONS.has(path.extname(file).toLowerCase()));
  // Third-party source masters are build inputs, not runtime game images.
  const localImages = files.filter(file => IMAGE_EXTENSIONS.has(path.extname(file).toLowerCase()) &&
    !path.relative(ROOT, file).split(path.sep).includes("third_party"));
  const localImageSet = new Set(localImages.map(file => normalizeLocalPath(path.relative(ROOT, file).split(path.sep).join("/"))));
  const emojiRefs = new Map();
  const imageRefs = new Map();

  for (const file of sources) {
    const relativeFile = path.relative(ROOT, file).split(path.sep).join("/");
    const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
    for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
      const line = lines[lineIndex];
      const emojiRegex = new RegExp(EMOJI_RE.source, EMOJI_RE.flags);
      for (const match of line.matchAll(emojiRegex)) {
        const owner = ownerHint(line, line.slice(0, match.index), file, lines, lineIndex);
        const category = categoryFor(`${relativeFile} ${owner} ${line}`);
        addReference(emojiRefs, match[0], { file: relativeFile, line: lineIndex + 1, category, owner });
      }
      const imageRegex = new RegExp(IMAGE_RE.source, IMAGE_RE.flags);
      for (const match of line.matchAll(imageRegex)) {
        const rawPath = match[1].split(/[?#]/, 1)[0];
        const owner = ownerHint(line, line.slice(0, match.index), file, lines, lineIndex);
        const category = categoryFor(`${relativeFile} ${owner} ${line} ${rawPath}`);
        addReference(imageRefs, rawPath, { file: relativeFile, line: lineIndex + 1, category, owner });
      }
    }
  }

  // Reuse registry categories for literal fallback glyphs in tests/runtime code.
  const emojiRegistryCategory = new Map();
  for (const [emoji, references] of emojiRefs) {
    const registryReference = references.find(reference => reference.file === "assets.js" && reference.category !== "Unsorted");
    if (registryReference && !emojiRegistryCategory.has(emoji)) emojiRegistryCategory.set(emoji, registryReference.category);
  }
  for (const [emoji, references] of emojiRefs) {
    for (const reference of references) {
      if (reference.category === "Unsorted" && emojiRegistryCategory.has(emoji)) {
        reference.category = emojiRegistryCategory.get(emoji);
      }
    }
  }

  const grouped = Object.fromEntries(CATEGORIES.map(category => [category, { emojis: new Set(), images: new Set() }]));
  for (const [emoji, references] of emojiRefs) {
    for (const reference of references) grouped[reference.category].emojis.add(emoji);
  }
  for (const [image, references] of imageRefs) {
    for (const reference of references) grouped[reference.category].images.add(image);
  }

  const localReferences = [...imageRefs.keys()].filter(value => !/^https?:\/\//i.test(value));
  const normalizedReferences = localReferences.map(normalizeLocalPath);
  const missingLocal = [...new Set(normalizedReferences.filter(value => !localImageSet.has(value)))].sort();
  const usedLocal = new Set(normalizedReferences);
  const unusedLocal = [...localImageSet].filter(value => !usedLocal.has(value)).sort();
  const assets = loadAssetRegistry();

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      sourceFilesScanned: sources.length,
      localImageFiles: localImages.length,
      uniqueEmojiFallbacks: emojiRefs.size,
      uniqueImageReferences: imageRefs.size
    },
    categories: Object.fromEntries(CATEGORIES.map(category => [category, {
      emojis: [...grouped[category].emojis].sort(),
      images: [...grouped[category].images].sort()
    }])),
    missingArtwork: findMissingArtwork(assets),
    missingLocalImageReferences: missingLocal,
    unreferencedLocalImages: unusedLocal,
    emojiReferences: Object.fromEntries([...emojiRefs.entries()].sort(([a], [b]) => a.localeCompare(b))),
    imageReferences: Object.fromEntries([...imageRefs.entries()].sort(([a], [b]) => a.localeCompare(b)))
  };
}

function formatInventory(inventory) {
  const { summary, categories } = inventory;
  const lines = [
    "Saga Match Adventure · Asset Inventory",
    `Scanned ${summary.sourceFilesScanned} source files · ${summary.localImageFiles} local image files`,
    `Found ${summary.uniqueEmojiFallbacks} unique emoji fallback(s) · ${summary.uniqueImageReferences} unique image reference(s)`,
    ""
  ];
  for (const category of CATEGORIES) {
    const group = categories[category];
    lines.push(`${category}:`);
    lines.push(`  Emojis (${group.emojis.length}): ${group.emojis.join(" ") || "—"}`);
    lines.push(`  Images (${group.images.length}): ${group.images.join(", ") || "—"}`);
  }
  lines.push(`\nMissing artwork with emoji fallback (${inventory.missingArtwork.length}):`);
  lines.push(inventory.missingArtwork.length
    ? inventory.missingArtwork.map(item => `  [${item.priority}] ${item.assetId} → ${item.suggestedPath} (${item.fallbackEmoji})`).join("\n")
    : "  —");
  lines.push(`\nMissing local image references (${inventory.missingLocalImageReferences.length}):`);
  lines.push(inventory.missingLocalImageReferences.length ? inventory.missingLocalImageReferences.map(value => `  ${value}`).join("\n") : "  —");
  lines.push(`\nUnreferenced local images (${inventory.unreferencedLocalImages.length}):`);
  lines.push(inventory.unreferencedLocalImages.length ? inventory.unreferencedLocalImages.map(value => `  ${value}`).join("\n") : "  —");
  lines.push("\nImage-reference locations:");
  for (const [image, refs] of Object.entries(inventory.imageReferences)) {
    lines.push(`  ${image} ← ${refs.map(ref => `${ref.file}:${ref.line}`).join(", ")}`);
  }
  return lines.join("\n");
}

function formatEmojiLocations(emojiReferences) {
  const lines = ["Emoji-reference locations:"];
  for (const [emoji, references] of Object.entries(emojiReferences)) {
    const locations = references.map(reference => {
      const owner = reference.owner ? ` (${reference.owner})` : "";
      return `${reference.file}:${reference.line}${owner}`;
    });
    lines.push(`  ${emoji} ← ${locations.join(", ")}`);
  }
  return lines.join("\n");
}

function parseArgs(args) {
  const flag = args.find(arg => arg === "--json" || arg.startsWith("--json="));
  let jsonPath = null;
  if (flag) {
    if (flag.includes("=")) jsonPath = path.resolve(ROOT, flag.slice(flag.indexOf("=") + 1));
    else {
      const flagIndex = args.indexOf(flag);
      const next = args[flagIndex + 1];
      jsonPath = next && !next.startsWith("-") ? path.resolve(ROOT, next) : path.join(ROOT, "asset-inventory.json");
    }
  }
  return { jsonPath, emojiLocations: args.includes("--emoji-locations") };
}

function main(args = process.argv.slice(2)) {
  const inventory = collectInventory();
  console.log(formatInventory(inventory));
  const { jsonPath, emojiLocations } = parseArgs(args);
  if (emojiLocations) console.log(`\n${formatEmojiLocations(inventory.emojiReferences)}`);
  if (jsonPath) {
    fs.mkdirSync(path.dirname(jsonPath), { recursive: true });
    fs.writeFileSync(jsonPath, `${JSON.stringify(inventory, null, 2)}\n`);
    console.log(`\nJSON report written to ${path.relative(ROOT, jsonPath) || path.basename(jsonPath)}`);
  }
}

if (require.main === module) main();

module.exports = { normalizeLocalPath, findMissingArtwork, collectInventory, formatInventory, formatEmojiLocations, parseArgs };
