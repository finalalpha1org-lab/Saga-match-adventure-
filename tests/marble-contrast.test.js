const test = require("node:test");
const assert = require("node:assert/strict");
const engine = require("../game-engine.js");
const fs = require("node:fs");
const vm = require("node:vm");
const config = vm.runInNewContext(fs.readFileSync(require("node:path").join(__dirname,"..","config.js"),"utf8")+"\n;config", {window:{}});

function grid() {
  return Array.from({length: 9}, (_, row) => Array.from({length: 9}, (_, col) => ({type:(row*2+col)%6,row,col})));
}
test("four-match rocket direction follows the matched line, not swap direction", () => {
  let board=grid(); for(let c=2;c<=5;c++) board[4][c].type=0;
  board[4][1].type=2; board[4][6].type=3;
  let info=engine.computeMatchGroups(board,{size:9,swapAxis:"v"});
  assert.ok(Object.values(info.creations).some(x=>x.kind==="rocket-h"));
  board=grid(); for(let r=2;r<=5;r++) board[r][4].type=0;
  board[1][4].type=2; board[6][4].type=3;
  info=engine.computeMatchGroups(board,{size:9,swapAxis:"h"});
  assert.ok(Object.values(info.creations).some(x=>x.kind==="rocket-v"));
});
test("matches exclude collectibles and indestructible cells even with permissive callback", () => {
  for (const blocker of [{collectible:true}, {blocker:{unbreakable:true}}, {blocker:{indestructible:true}}]) {
    const board=grid(); board[0][0].type=board[0][1].type=board[0][2].type=1;
    Object.assign(board[0][1],blocker);
    const info=engine.computeMatchGroups(board,{size:9,isMatchable:()=>true});
    assert.ok(!info.matched["0_1"]);
  }
  assert.equal(engine.isMatchableTile({type:1,blocker:{kind:"jelly"}}),true);
});
test("marble and gem themes have six distinct versioned SVG assets", () => {
  for(const theme of ["bubble","gem"]) {
    assert.equal(config.tileThemes[theme].length,6);
    assert.equal(new Set(config.tileThemes[theme].map(x=>x.asset)).size,6);
  }
  for (const name of ["bubble_ruby","bubble_emerald","bubble_rainbow","bubble_sapphire","bubble_amethyst","bubble_sun","gem_ruby","gem_emerald","gem_diamond","gem_sapphire","gem_amethyst","gem_opal"]) {
    assert.match(fs.readFileSync(require("node:path").join(__dirname,"..","images",name+["-contrast","svg"].join(".")),"utf8"), /<svg/);
  }
});
