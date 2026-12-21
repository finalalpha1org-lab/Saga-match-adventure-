#!/usr/bin/env node
/* Print a categorized inventory of emoji fallbacks and image assets used by the game. */
const fs = require("node:fs");
const path = require("node:path");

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
    else found.push(fullPath);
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
  if (property) return property[1];
  return "";
}

function addReference(collection, key, reference) {
  if (!collection.has(key)) collection.set(key, []);
  collection.get(key).push(reference);
}

function main() {
  const files = collectFiles(ROOT);
  const sources = files.filter(file => SOURCE_EXTENSIONS.has(path.extname(file).toLowerCase()));
  const localImages = files.filter(file => IMAGE_EXTENSIONS.has(path.extname(file).toLowerCase()));
  const localImageSet = new Set(localImages.map(file => path.relative(ROOT, file).split(path.sep).join("/")));
  const emojiRefs = new Map();
  const imageRefs = new Map();

  for (const file of sources) {
    const relativeFile = path.relative(ROOT, file).split(path.sep).join("/");
    const content = fs.readFileSync(file, "utf8");
    const lines = content.split(/\r?\n/);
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

  // Reuse the registry's category for matching literal fallback glyphs in
  // tests and runtime code where the surrounding expression has no asset ID.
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
  const missingLocal = localReferences.filter(value => !localImageSet.has(value.replace(/^\.\//, "")));
  const usedLocal = new Set(localReferences.map(value => value.replace(/^\.\//, "")));
  const unusedLocal = [...localImageSet].filter(value => !usedLocal.has(value));

  console.log("Saga Match Adventure · Asset Inventory");
  console.log(`Scanned ${sources.length} source files · ${localImages.length} local image files`);
  console.log(`Found ${emojiRefs.size} unique emoji fallback(s) · ${imageRefs.size} unique image reference(s)\n`);
  for (const category of CATEGORIES) {
    const group = grouped[category];
    console.log(`${category}:`);
    console.log(`  Emojis (${group.emojis.size}): ${[...group.emojis].sort().join(" ") || "—"}`);
    console.log(`  Images (${group.images.size}): ${[...group.images].sort().join(", ") || "—"}`);
  }
  console.log(`\nMissing local image references (${missingLocal.length}):`);
  console.log(missingLocal.length ? missingLocal.map(value => `  ${value}`).join("\n") : "  —");
  console.log(`\nUnreferenced local images (${unusedLocal.length}):`);
  console.log(unusedLocal.length ? unusedLocal.sort().map(value => `  ${value}`).join("\n") : "  —");
  console.log("\nImage-reference locations:");
  for (const image of [...imageRefs.keys()].sort()) {
    const refs = imageRefs.get(image).map(ref => `${ref.file}:${ref.line}`).join(", ");
    console.log(`  ${image} ← ${refs}`);
  }
}

main();
