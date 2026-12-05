'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const GoEngine=require('../engine.js');
const ctx={window:{},globalThis:null,module:{exports:{}}};ctx.globalThis=ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../lessons.js'),'utf8'),ctx);
const l=ctx.window.GoLessons || ctx.GoLessons || ctx.module.exports;
assert(Array.isArray(l?.lessons),'missing lessons catalog');
let errors=[],moves=0;
for(const q of l.lessons){
 if(q.kind==='move')moves++;
 let occupied=new Set(),g=new GoEngine(q.size).setup(q.black,q.white,q.turn);
 for(const [stones,color] of [[q.black,1],[q.white,2]])for(const [x,y]of stones){
  if(x<0||y<0||x>=q.size||y>=q.size||occupied.has(x+','+y))errors.push([q.id,'invalid/duplicate coordinate',x,y]);
  occupied.add(x+','+y);assert.equal(g.board[y*q.size+x],color);
 }
 for(const [x,y] of q.black.concat(q.white))if(!g.group(x,y).liberties.length)errors.push([q.id,'initial group has no liberty',x,y]);
 if(q.kind!=='move')continue;
 for(const [x,y] of q.answers){
  const check=g.preview(x,y,q.turn);
  if(!check.ok)errors.push([q.id,'illegal answer',x,y,check.reason]);
  else {
    const trial=new GoEngine(q.size).setup(q.black,q.white,q.turn);
    const result=trial.play(x,y);
    const captures={'capture-one':1,'edge-capture':1,'corner-capture':1,'capture-chain':2,'capture-exception':4,'endgame-capture':1,'ko':1};
    if(captures[q.id]!==undefined)assert.equal(result.captured.length,captures[q.id],q.id+' capture goal');
    if(q.id==='liberty')assert.equal(trial.group(4,4).liberties.length,3);
    if(q.id==='escape-atari')assert(trial.group(4,4).liberties.length>1);
    if(['connect','diagonal'].includes(q.id))assert.equal(trial.group(x,y).stones.length,3,q.id+' connection goal');
    if(q.id==='cut-and-shape')assert.equal(trial.group(x,y).stones.length,4);
    if(q.id==='two-eyes'){assert.equal(trial.preview(1,0).reason,'suicide');assert.equal(trial.preview(3,0).reason,'suicide');}
    if(q.id==='ko')assert.equal(trial.preview(4,4).reason,'superko');
    if(q.id==='double-atari'){assert.equal(trial.group(3,4).liberties.length,1);assert.equal(trial.group(5,4).liberties.length,1);}
    if(q.id==='atari-not-capture'){assert.equal(trial.group(4,4).liberties.length,1);assert.equal(result.captured.length,0);}
  }
 }
 assert(q.answers.length,'move exercise missing answer: '+q.id);
 console.log(q.id,q.title,JSON.stringify(q.answers),!errors.some(e=>e[0]===q.id)?'PASS':'FAIL');
}
assert(moves>=6,'insufficient interactive lessons');
console.log('TOTAL',l.lessons.length,'move exercises',moves,'errors',errors.length,JSON.stringify(errors));
assert.equal(errors.length,0);
