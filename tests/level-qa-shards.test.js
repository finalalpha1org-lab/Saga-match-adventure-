const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {spawnSync} = require("node:child_process");
const root = path.resolve(__dirname, "..");
test("level QA shards use disjoint trial offsets and retain complete coverage", () => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"saga-qa-"));
  try {
    for (const start of [0, 2]) {
      const out=path.join(dir,"s"+start); fs.mkdirSync(out);
      const p=spawnSync(process.execPath, [path.join(root,"tools/level-bots.js"),
        "--from=1","--to=2","--trials=2","--trial-start="+start,"--use-runtime-overrides",
        "--out="+path.join(out,"summary.json"),"--issue-log="+path.join(out,"issues.jsonl"),
        "--patch-out="+path.join(out,"proposal.json"),"--js-out="+path.join(out,"proposal.js")],
        {cwd:root, encoding:"utf8",timeout:60000});
      assert.ok(fs.existsSync(path.join(out,"summary.json")),p.stderr);
      const r=JSON.parse(fs.readFileSync(path.join(out,"summary.json"),"utf8"));
      assert.equal(r.status,"complete"); assert.equal(r.trialStart,start);
      assert.equal(r.checkedSamples,4); assert.equal(r.trialsCompleted,2); assert.equal(r.runtimeOverrides,true);
      assert.ok(fs.existsSync(path.join(out,"issues.jsonl")));
    }
    const invalid=spawnSync(process.execPath,[path.join(root,"tools/level-bots.js"),"--trial-start=-1"],{cwd:root,encoding:"utf8"});
    assert.notEqual(invalid.status,0);
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});
