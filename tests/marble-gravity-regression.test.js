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
