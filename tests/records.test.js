'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const GoEngine=require('../engine.js');
function dummyStorage(seed={}) {
  const data=new Map(Object.entries(seed));
  let broken=false;
  return {getItem(k){return data.get(k)||null},setItem(k,v){if(broken)throw new Error('quota');data.set(k,String(v))},removeItem(k){data.delete(k)},fail(){broken=true},recover(){broken=false}};
}
function records(storage=dummyStorage()) {
  Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true});
  delete require.cache[require.resolve('../records.js')];
  return require('../records.js');
}
const game=()=>{const g=new GoEngine(9);g.play(4,4);g.play(2,3);g.pass();return g;};
test('save, refresh, resume complete move history',()=>{
  const storage=dummyStorage(), r=records(storage), g=game();
  const id=r.save(g,{mode:'human',title:'第一局'});
  const reload=records(storage), saved=reload.load();
  assert.equal(saved.id,id); assert.equal(saved.meta.title,'第一局');
  assert.deepEqual(saved.game.serialize(),g.serialize());
  assert.equal(reload.list()[0].moves,3); assert.equal(reload.storageStatus().persistent,true);
});
test('new game preserves earlier record',()=>{
  const r=records(), g=game();const id=r.save(g);
  r.resetActive();const id2=r.save(new GoEngine(13));
  assert.notEqual(id2,id);assert.equal(r.list().length,2);assert.deepEqual(r.loadGame(id).game.board,g.board);
});
test('profiles isolate history and lesson progress',()=>{
  const r=records(); const id=r.save(game());r.complete('lesson-a'); r.attempt('lesson-a',false,{x:2,y:0,reason:'没堵住气'});r.attempt('lesson-a',true);
  assert.deepEqual(r.progress(),['lesson-a']);assert.deepEqual(r.stats().totals,{attempts:2,correct:1,errors:1,completed:1});
  r.setProfile('family');assert.deepEqual(r.list(),[]);assert.deepEqual(r.progress(),[]);assert.equal(r.loadGame(id),null);
  r.complete('lesson-b');r.attempt('lesson-b',true);
  assert.deepEqual(r.progress(),['lesson-b']);assert.deepEqual(r.stats('personal').completed,['lesson-a']);
  r.save(new GoEngine(9),{id});assert.notEqual(r.load().id,id);r.setProfile('personal');assert.equal(r.load().id,id);
  const data=JSON.parse(r.exportData());assert.equal(data.version,2);assert.equal(data.profile,'personal');assert.equal(data.games.length,1);
});
test('v1 storage migrates to personal profile without losing progress',()=>{
  const g=game();const seeded=dummyStorage({'weiqi.records.v1':JSON.stringify({active:'abc',completed:['old1'],games:[{id:'abc',data:g.serialize(),meta:{mode:'human'}}]})});
  const r=records(seeded);assert.equal(r.load().id,'abc');assert.deepEqual(r.progress(),['old1']);r.complete('new2');assert.deepEqual(records(seeded).progress(),['old1','new2']);
});
test('failed storage write stays consistent in memory',()=>{
  const storage=dummyStorage();const r=records(storage);let g=game();r.save(g);storage.fail();g.play(3,2);r.save(g);
  assert.equal(r.load().game.moves.length,4);assert.equal(r.storageStatus().persistent,false);
  storage.recover();r.save(g);assert.equal(r.storageStatus().persistent,true);assert.equal(records(storage).load().game.moves.length,4);
});
test('portable JSON and game code round-trip including unicode metadata',()=>{
  const r=records();const g=game(), meta={mode:'human',title:'爸爸与孩子'};
  const decoded=r.decode(r.encode(g,meta));assert.deepEqual(decoded.game.serialize(),g.serialize());assert.equal(decoded.meta.title,meta.title);
  const imported=r.importJSON(r.exportJSON(g,meta));assert.deepEqual(imported.game.serialize(),g.serialize());assert.match(r.exportSGF(g),/;B\[ee\];W\[cd\];B\[\]/);
  assert.throws(()=>r.decode('bad'));assert.throws(()=>r.importJSON('{}'));
  const tampered=JSON.parse(r.exportJSON(g));tampered.game.moves[0].color=2;assert.throws(()=>r.importJSON(JSON.stringify(tampered)));
});
test('GPT prompt contains board coordinates, turn history and SGF',()=>{
  const r=records();const g=game(), prompt=r.prompt(g); assert.match(prompt,/A B C D E F G H J/);assert.match(prompt,/黑E5/);assert.match(prompt,/白C6/);assert.match(prompt,/黑停着/);assert.match(prompt,/轮到：白棋/);assert.match(prompt,/SGF 棋谱/);
});
test('bounded attempt details and unsafe arbitrary IDs rejected',()=>{
  const r=records();for(let i=0;i<15;i++)r.attempt('x',i%2===0,{reason:'a'.repeat(300)});
  const data=r.stats().lessons.x;assert.equal(data.attempts,15);assert.equal(data.recent.length,10);assert.equal(data.recent[0].reason.length,200);assert.throws(()=>r.attempt('__proto__',true));
});
test('long-term local history is not silently pruned at 30 records',()=>{
  const r=records(), ids=[];
  for(let i=0;i<35;i++)ids.push(r.save(new GoEngine(9),{id:r.newId()}));
  assert.equal(r.list().length,35);
  assert.ok(r.loadGame(ids[0]));
});
