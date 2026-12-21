#!/usr/bin/env node
// Build the game's dimensional, glossy SVG treatment from the pinned, unmodified OpenMoji masters.
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const sourceDir = path.join(root, "third_party", "openmoji", "color", "svg");
const outputDir = path.join(root, "images", "openmoji");

const depthFilter = `
  <filter id="openmoji-gloss-depth" x="-20%" y="-20%" width="140%" height="160%" color-interpolation-filters="sRGB">
    <feDropShadow dx="0" dy=".8" stdDeviation=".7" flood-color="#27334c" flood-opacity=".18"/>
  </filter>
  <linearGradient id="openmoji-gloss-outline" x1="0%" y1="0%" x2="18%" y2="100%">
    <stop offset="0%" stop-color="#AAB7CA"/>
    <stop offset="20%" stop-color="#E8EEF7"/>
    <stop offset="48%" stop-color="#526078"/>
    <stop offset="78%" stop-color="#172236"/>
    <stop offset="100%" stop-color="#8996AA"/>
  </linearGradient>`;

function mix(hex, target, amount) {
  const source = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
  const destination = [1, 3, 5].map((index) => parseInt(target.slice(index, index + 2), 16));
  return "#" + source.map((value, index) => Math.round(value + (destination[index] - value) * amount)
    .toString(16).padStart(2, "0")).join("").toUpperCase();
}

function normalizeHex(color) {
  const short = color.match(/^#([\da-f])([\da-f])([\da-f])$/i);
  if (short) return "#" + short.slice(1).map((value) => value + value).join("").toUpperCase();
  return /^#[\da-f]{6}$/i.test(color) ? color.toUpperCase() : null;
}

function glossFill(color, gradients) {
  const hex = normalizeHex(color);
  if (!hex) return color;
  const rgb = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
  // Keep pure linework and white details crisp; give colored surfaces a rounded, top-lit finish.
  if (Math.max(...rgb) < 38 || Math.min(...rgb) > 246) return color;
  const id = `openmoji-gloss-fill-${hex.slice(1)}`;
  if (!gradients.has(id)) {
    gradients.set(id, `
    <linearGradient id="${id}" x1="0%" y1="0%" x2="28%" y2="100%">
      <stop offset="0%" stop-color="${mix(hex, "#FFFFFF", .64)}"/>
      <stop offset="9%" stop-color="${mix(hex, "#FFFFFF", .40)}"/>
      <stop offset="20%" stop-color="${mix(hex, "#FFFFFF", .16)}"/>
      <stop offset="48%" stop-color="${hex}"/>
      <stop offset="78%" stop-color="${mix(hex, "#000000", .13)}"/>
      <stop offset="100%" stop-color="${mix(hex, "#000000", .24)}"/>
    </linearGradient>`);
  }
  return `url(#${id})`;
}

function withDimensions(openTag) {
  let tag = openTag;
  if (!/\bwidth=/.test(tag)) tag = tag.replace(/\s*\/?\s*>$/, ' width="72"$&');
  if (!/\bheight=/.test(tag)) tag = tag.replace(/\s*\/?\s*>$/, ' height="72"$&');
  return tag;
}

function makeGlossySvg(source) {
  const match = source.match(/<svg\b[^>]*>[\s\S]*<\/svg\s*>/i);
  if (!match) throw new Error("Source is not a complete SVG document");
  const document = match[0];
  const opening = document.match(/^<svg\b[^>]*>/i)[0];
  const closing = document.match(/<\/svg\s*>$/i)[0];
  const inner = document.slice(opening.length, document.length - closing.length);
  const gradients = new Map();
  const glossyInner = inner
    .replace(/\bfill=(['"])(#[\da-f]{3,8})\1/gi, (attribute, quote, color) =>
      `fill=${quote}${glossFill(color, gradients)}${quote}`)
    .replace(/\bstroke=(['"])(#[\da-f]{3,8})\1/gi, (attribute, quote, color) => {
      const hex = normalizeHex(color);
      const dark = hex && [1, 3, 5].every((index) => parseInt(hex.slice(index, index + 2), 16) < 38);
      return dark ? `stroke=${quote}url(#openmoji-gloss-outline)${quote}` : attribute;
    });
  const fillDefs = [...gradients.values()].join("");
  const definitions = `<defs>${depthFilter}${fillDefs}\n  </defs>`;
  const sizedOpening = withDimensions(opening);
  return `${sizedOpening}\n${definitions}\n  <g filter="url(#openmoji-gloss-depth)">${glossyInner}</g>\n${closing}\n`;
}

fs.mkdirSync(outputDir, { recursive: true });
const files = fs.readdirSync(sourceDir).filter((name) => name.endsWith(".svg")).sort();
if (!files.length) throw new Error(`No OpenMoji source SVGs found in ${sourceDir}`);
for (const name of files) {
  const sourcePath = path.join(sourceDir, name);
  const outputPath = path.join(outputDir, name);
  const source = fs.readFileSync(sourcePath, "utf8");
  fs.writeFileSync(outputPath, makeGlossySvg(source));
}
console.log(`Generated ${files.length} glossy OpenMoji SVGs in ${path.relative(root, outputDir)}.`);
