'use strict';
// Independently implemented reference checker; deliberately does not call the
// engine's internal simulation implementation for expected results.
const GoEngine=require('../engine.js');
const assert=require('node:assert/strict');
function neighbors(n,i) {
 const x=i%n,y=Math.floor(i/n);
 return [x>0?i-1:-1,x<n-1?i+1:-1,y>0?i-n:-1,y<n-1?i+n:-1].filter(j=>j>=0);
}
function group(n,b,i){
 const st=[i],g=new Set([i]),l=new Set();
 while(st.length)for(const j of neighbors(n,st.pop())) {
   if(!b[j])l.add(j);else if(b[j]===b[i]&&!g.has(j)){g.add(j);st.push(j);}
 }
 return {g,l};
}
function move(n,b,i,c,history){
 if(i<0||i>=b.length||b[i])return null;
 const p=b.slice();p[i]=c;let caps=0;
 for(let j of neighbors(n,i))if(p[j]===3-c){
   const q=group(n,p,j);
   if(!q.l.size){caps+=q.g.size;for(const k of q.g)p[k]=0;}
 }
 if(!group(n,p,i).l.size||history.has(p.join('')))return null;
 return {p,caps};
}
let count=0,ai=0;let seed=1838201;
function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
for(const n of [9,13,19]){
 for(let trial=0;trial<10;trial++){
  let g=new GoEngine(n), b=Array(n*n).fill(0),turn=1,h=new Set([b.join('')]);
  assert.equal(g.board.length,n*n);
  for(let step=0;step<n*n+30;step++){
   const i=Math.floor(rnd()*b.length);
   const m=move(n,b,i,turn,h),r=g.play(i%n,Math.floor(i/n));
   assert.equal(r.ok,!!m,'legality mismatch n='+n+' step='+step);
   if(m){b=m.p;turn=3-turn;h.add(b.join(''));assert.equal(r.captured?.length,m.caps,'capture mismatch');}
   assert.equal(g.board.join(''),b.join(''));assert.equal(g.turn,turn);
   if(step%25===0){
    const data=g.serialize(),restored=GoEngine.from(data);
    assert.equal(restored.board.join(''),b.join(''));assert.equal(restored.turn,turn);
    const a=g.aiMove('easy');
    if(a!==null){assert(move(n,b,a.y*n+a.x,turn,h),'AI illegal');ai++;}
    assert.equal(g.board.join(''),b.join(''),'AI modified the state');
   }
   count++;
  }
  const before=g.board.join(''),oldTurn=g.turn;
  assert(g.pass().ok);assert(g.pass().ok);assert(g.ended);
  assert(g.undo(2));assert(!g.ended);assert.equal(g.board.join(''),before);assert.equal(g.turn,oldTurn);
 }
}
console.log({checks:count,aiChecks:ai,result:'PASS'});
