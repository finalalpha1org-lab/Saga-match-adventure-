#!/usr/bin/env node
// Aggregate only complete, non-overlapping trial shards; never infer missing work.
const fs = require("node:fs");
const path = require("node:path");
const dir = process.argv[2] || "qa-artifacts";
const levels = Number(process.env.QA_EXPECT_LEVELS);
const trials = Number(process.env.QA_EXPECT_TRIALS);
if (!Number.isInteger(levels) || levels < 1 || !Number.isInteger(trials) || trials < 1) throw Error("Missing expected levels/trials");
const reports = [];
function walk(p) {
  if (!fs.existsSync(p)) return;
  for (const e of fs.readdirSync(p, {withFileTypes:true})) {
    const file = path.join(p, e.name);
    if (e.isDirectory()) walk(file);
    else if (e.name === "summary.json") reports.push(JSON.parse(fs.readFileSync(file, "utf8")));
  }
}
walk(dir);
const coverage = Array(trials).fill(0);
const totals = {checkedSamples:0, checkedStages:0, runtimeRepairs:0, deadlockRepairs:0,
  objectiveAdjustments:0, objectiveGridIssues:0, deadlockIssues:0};
const errors = [];
for (const r of reports) {
  if (r.status !== "complete" || r.trialsCompleted !== r.requestedTrials ||
      r.range[0] !== 1 || r.range[1] !== levels || r.runtimeOverrides !== true ||
      !Number.isInteger(r.trialStart) || r.trialStart < 0 ||
      r.trialStart + r.requestedTrials > trials ||
      r.checkedSamples !== levels * r.requestedTrials) {
    errors.push("Incomplete or invalid shard: " + JSON.stringify({range:r.range, trialStart:r.trialStart, status:r.status}));
    continue;
  }
  for (let i=r.trialStart; i<r.trialStart+r.requestedTrials; i++) coverage[i]++;
  for (const k of Object.keys(totals)) totals[k] += Number(r[k] || 0);
}
const missing = coverage.flatMap((n,i) => n === 1 ? [] : [{trial:i+1,count:n}]);
if (missing.length) errors.push("Missing or duplicated trial coverage: " + JSON.stringify(missing));
if (totals.objectiveAdjustments || totals.objectiveGridIssues || totals.deadlockIssues) {
  errors.push("Unresolved issues or objective changes detected; inspect shard issue logs.");
}
const result = {mode:"headless board-setup audit (not full gameplay or visual testing)",
  expectedLevels:levels, expectedTrialsPerLevel:trials, expectedSamples:levels*trials,
  receivedShards:reports.length, ...totals, complete:missing.length===0 && !errors.some(x=>x.startsWith("Incomplete")),
  outcome:errors.length ? "needs-attention" : "passed", errors};
fs.mkdirSync("qa-results", {recursive:true});
fs.writeFileSync("qa-results/aggregate.json", JSON.stringify(result,null,2)+"\n");
const md = [
  "## Headless level setup QA", "",
  "- Outcome: **"+result.outcome+"**",
  "- Coverage: "+totals.checkedSamples+" / "+result.expectedSamples+" level-seed setups",
  "- Trials per level: "+trials,
  "- Stage setups: "+totals.checkedStages,
  "- Runtime objective repairs: "+totals.runtimeRepairs+"; shuffle repairs: "+totals.deadlockRepairs,
  "- Objective changes: "+totals.objectiveAdjustments+"; objective/grid issues: "+totals.objectiveGridIssues+"; deadlock issues: "+totals.deadlockIssues,
  "- "+result.mode,
  "- Move-budget proposals are unverified; no live code or objective changes are automatically applied.",
  ...errors.map(x=>"- ERROR: "+x)
].join("\n")+"\n";
fs.writeFileSync("qa-results/summary.md",md);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,md);
console.log(md);
if (errors.length) process.exitCode=1;
