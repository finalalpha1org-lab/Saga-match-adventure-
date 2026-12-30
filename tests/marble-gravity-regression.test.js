const test = require("node:test");
const assert = require("node:assert/strict");
const engine = require("../game-engine.js");
function tile(type,row,col,extra={}) { return Object.assign({type,row,col},extra); }
test("swap match validation excludes topology voids even with stale tiles", () => {
  const b = [[tile(2,0,0),tile(2,0,1),tile(2,0,2)],
    [tile(3,1,0),tile(4,1,1),tile(5,1,2)],[tile(1,2,0),tile(3,2,1),tile(4,2,2)]];
  const topology = new Uint8Array(9).fill(1); topology[1]=0;
  assert.equal(engine.wouldSwapCreateMatch(b,b[0][0],b[1][0],null,{size:3,width:3,topology}),false);
});
test("swap validation cannot treat collectibles or walls as matching types", () => {
  for (const extra of [{collectible:true},{blocker:{indestructible:true}}]) {
    const b=[[tile(1,0,0),tile(1,0,1,extra),tile(1,0,2)],
      [tile(2,1,0),tile(3,1,1),tile(4,1,2)],[tile(2,2,0),tile(3,2,1),tile(4,2,2)]];
    assert.equal(engine.wouldSwapCreateMatch(b,b[0][0],b[1][0],null,{size:3,isMatchable:()=>true}),false);
  }
});
test("a multihit barrier does not permanently starve the chute beneath it or consume a basket", () => {
  const n=4, topology=new Uint8Array(n*n), board=Array.from({length:n},()=>Array(n).fill(null));
  for(let r=0;r<n;r++) topology[r*n+1]=1;
  board[0][1]=tile(1,0,1);
  const blocker=board[1][1]=tile(2,1,1,{blocker:{kind:"ice",hits:3}});
  const basket=board[3][1]=tile(-1,3,1,{collectible:true});
  engine.applyGravityAndRefill({board,size:n,width:n,topology},{spawnTile:(r,c)=>tile(3,r,c)});
  assert.equal(board[1][1],blocker);
  assert.ok(board[2][1],"chute below the barrier must refill");
  assert.equal(board[3][1],basket,"basket must be conserved");
});

const fs=require("node:fs"), path=require("node:path"), vm=require("node:vm");
function sandbox() {
  const context=vm.createContext({console,Date,Error,JSON,Map,Math,Number,Object,Promise,RegExp,Set,String,Array,
    Uint8Array,Int16Array,localStorage:{getItem(){return null},setItem(){}},
    window:{SAGA_HEADLESS:true,addEventListener(){},navigator:{}},
    document:{hidden:false,getElementById(){return null},addEventListener(){}},
    requestAnimationFrame(){return 1},cancelAnimationFrame(){},setTimeout,clearTimeout});
  for(const file of ["config.js","game-engine.js","main.js"])
    vm.runInContext(fs.readFileSync(path.join(__dirname,"..",file),"utf8"),context,{filename:file});
  return context;
}
test("inventory normalization repairs negative and non-finite badges without inventing unlimited", () => {
  const game=sandbox();
  const result=vm.runInContext(`save = defaultSave(); save.coins=-45; save.lives=NaN;
    save.boosters.rocket=-9; save.boosters.bomb=Infinity; save.boosters.glove=2.9;
    normalizeInventory(); [save.coins,save.lives,save.boosters.rocket,save.boosters.bomb,save.boosters.glove]`,game);
  assert.deepEqual(Array.from(result),[0,0,0,0,2]);
});
test("direct special resolution clears stale selection state", () => {
  const game=sandbox();
  const result=vm.runInContext(`selectedTile={row:0,col:0}; freeSwitchFirst={row:0,col:1}; clearCustom({},null,false,true);
    [selectedTile,freeSwitchFirst,gameState]`,game);
  assert.deepEqual(Array.from(result),[null,null,"idle"]);
});
test("color bomb selection ignores non-playable, unbreakable, and collectible lookalikes", () => {
  const game=sandbox();
  const result=vm.runInContext(`
    boardSize=3; board=Array.from({length:3},(_,r)=>Array.from({length:3},(_,c)=>makeTile(0,r,c,false)));
    resetBoardLayers(new Uint8Array(BOARD_CELL_COUNT)); boardGeometry[boardIndex(0,0)]=1;
    boardGeometry[boardIndex(0,1)]=1; boardGeometry[boardIndex(1,0)]=1;
    boardGeometry[boardIndex(1,1)]=1; boardGeometry[boardIndex(1,2)]=1;
    levelConfig={theme:"bubble",typeCount:4};
    board[0][0].special={kind:"color-bomb"};
    board[1][0].blocker={kind:"steel",indestructible:true};
    board[1][1].collectible=true;
    var captured={};
    clearCustom=function(keys){captured=keys}; addColorBombBeams=function(){};
    addBlastRing=function(){}; addFloatText=function(){}; updateHudStats=function(){};
    freeSwitchAction=true;
    activateColorBomb(board[0][0],board[0][1],false);
    Object.keys(captured).sort()
  `,game);
  assert.deepEqual(Array.from(result),["0_0","0_1","1_2"]);
});
