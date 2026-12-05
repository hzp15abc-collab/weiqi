'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const GoEngine=require('../engine.js');
const storage=new Map();
global.localStorage={
 getItem:key=>storage.get(key)??null,
 setItem:(key,value)=>storage.set(key,String(value)),
 removeItem:key=>storage.delete(key)
};
function reloadRecords(){const p=require.resolve('../records.js');delete require.cache[p];return require(p);}
let r=reloadRecords();
let g=new GoEngine(9);
g.play(4,4);g.play(3,4);g.play(3,3);
const first=r.save(g,{mode:'human'});
r.complete('qa-first');
r=reloadRecords();
let loaded=r.load();
assert.equal(loaded.id,first);
assert.deepEqual(loaded.game.board,g.board);
assert.equal(loaded.game.turn,g.turn);
assert.deepEqual(r.progress(),['qa-first']);
r.resetActive();
const second=r.save(new GoEngine(13),{mode:'ai'});
assert.notEqual(second,first);
assert.equal(r.list().length,2);
assert.deepEqual(r.loadGame(first).game.board,g.board);
const restored=r.importJSON(r.exportJSON(g,{mode:'human'}));
assert.deepEqual(restored.game.board,g.board);
assert.deepEqual(restored.game.moves,g.moves);
assert.equal(restored.meta.mode,'human');
const code=r.encode(g,{mode:'human'});
assert.deepEqual(r.decode(code).game.serialize(),g.serialize());
const prompt=r.prompt(g,{mode:'human'});
assert(prompt.includes('SGF'));assert(prompt.includes('棋盘'));assert(prompt.includes('落子历史'));
assert(prompt.includes('黑E5'));assert(prompt.includes('白D5'));
assert.equal(r.exportSGF(g),g.sgf());
assert.throws(()=>r.decode('bad'));
assert.throws(()=>r.importJSON('{"format":"wrong"}'));
assert(r.remove(second));
assert.equal(r.list().length,1);
assert.deepEqual(r.load().game.board,g.board);
console.log('PASS: record save/reload/new-game history, progress, JSON, share code, SGF, GPT prompt, malformed imports, delete');
// V3.1 learning identities and error history.
assert.equal(r.profile(),'personal');
r.attempt('qa-first',false,{x:0,y:0,reason:'wrong'});
r.attempt('qa-first',true,{x:2,y:2});
assert.deepEqual(r.stats().totals,{attempts:2,correct:1,errors:1,completed:1});
r.setProfile('family');
assert.equal(r.profile(),'family');
assert.equal(r.list().length,0);
assert.equal(r.progress().length,0);
assert.equal(r.loadGame(first),null);
const familyId=r.save(new GoEngine(9),{id:first,mode:'human'});
assert.notEqual(first,familyId);
r.complete('qa-family');r.attempt('qa-family',true);
r=reloadRecords();
assert.equal(r.profile(),'family');
assert.deepEqual(r.progress(),['qa-family']);
assert.equal(r.list().length,1);
assert.equal(JSON.parse(r.exportData()).profile,'family');
r.setProfile('personal');
assert.equal(r.list().length,1);
assert.deepEqual(r.progress(),['qa-first']);
assert.equal(r.stats().totals.errors,1);
assert.equal(r.storageStatus().persistent,true);
console.log('PASS: personal/family isolation across reload, wrong-answer history, export learning data and status');
