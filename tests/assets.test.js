const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const { execFileSync } = require("node:child_process");
const { normalizeLocalPath, parseArgs } = require("../extract-assets.js");

const ROOT = path.resolve(__dirname, "..");
const SCANNER = path.join(ROOT, "extract-assets.js");

test("report flags select the default JSON destination and emoji location output", () => {
  assert.equal(parseArgs(["--json"]).jsonPath, path.join(ROOT, "asset-inventory.json"));
  assert.equal(parseArgs(["--emoji-locations"]).emojiLocations, true);
});

test("normalizes root-relative and dot-relative local image paths", () => {
  const image = "ui_star" + ".svg";
  const localPath = ["images", image].join("/");
  assert.equal(normalizeLocalPath(localPath), localPath);
  assert.equal(normalizeLocalPath([".", "images", image].join("/")), localPath);
  assert.equal(normalizeLocalPath(["", "images", image].join("/")), localPath);
});

test("static data-asset UI icons resolve to registered image assets with emoji fallbacks", () => {
  const registrySource = fs.readFileSync(path.join(ROOT, "assets.js"), "utf8");
  const registry = vm.runInNewContext(`${registrySource}\n; assets;`);
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const elements = [...html.matchAll(/<[^>]*data-asset=["']([^"']+)["'][^>]*>/g)];
  assert.ok(elements.length > 0);
  for (const match of elements) {
    const asset = registry[match[1]];
    assert.ok(asset && asset.type === "image" && asset.url, `${match[1]} must resolve to a registered image`);
    assert.match(match[0], /data-emoji=["'][^"']+["']/);
  }
});

test("OpenMoji game assets are glossy derivatives of preserved licensed source SVGs", () => {
  const registrySource = fs.readFileSync(path.join(ROOT, "assets.js"), "utf8");
  const registry = vm.runInNewContext(registrySource + "\n; assets;");
  const urls = [...new Set(Object.values(registry)
    .filter((asset) => asset && asset.type === "image" && asset.url.startsWith("images/openmoji/"))
    .map((asset) => asset.url))];
  assert.ok(urls.length > 0);
  for (const url of urls) {
    const name = path.basename(url);
    const glossy = fs.readFileSync(path.join(ROOT, url), "utf8");
    const source = fs.readFileSync(path.join(ROOT, "third_party/openmoji/color/svg", name), "utf8");
    assert.match(glossy, /id="openmoji-gloss-depth"/);
    assert.match(glossy, /id="openmoji-gloss-outline"/);
    assert.match(glossy, /openmoji-gloss-(?:fill|outline)/);
    assert.doesNotMatch(source, /openmoji-gloss-depth/);
  }
  assert.ok(fs.existsSync(path.join(ROOT, "third_party/openmoji/LICENSE.txt")));
});

test("asset scanner exports a structured JSON inventory and missing-art list", () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "saga-asset-inventory-"));
  const outputFile = path.join(tempDir, "asset-inventory.json");
  try {
    const output = execFileSync(process.execPath, [SCANNER, "--json", outputFile, "--emoji-locations"], {
      cwd: ROOT,
      encoding: "utf8"
    });
    const report = JSON.parse(fs.readFileSync(outputFile, "utf8"));

    assert.match(output, /JSON report written to/);
    assert.match(output, /Emoji-reference locations:/);
    assert.match(output, /assets\.js:\d+/);
    assert.ok(report.summary.sourceFilesScanned > 0);
    assert.ok(report.summary.localImageFiles > 0);
    assert.ok(report.summary.uniqueEmojiFallbacks > 0);
    assert.equal(report.missingLocalImageReferences.length, 0);
    assert.equal(report.unreferencedLocalImages.length, 0);
    assert.deepEqual(report.missingArtwork, []);
    assert.ok(report.categories["Blockers & Grid Elements"].images.includes("images/openmoji/1F9F1.svg"));
    assert.ok(Object.keys(report.categories).includes("Core Tiles & Specials"));
    assert.ok(Object.keys(report.imageReferences).length > 0);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
