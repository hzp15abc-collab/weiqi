'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), GoEngine=require('../engine.js');
const {levels,lessons}=require('../lessons.js');
const setup=(l,turn=l.turn)=>new GoEngine(l.size).setup(l.black,l.white,turn);
const point=(g,x,y)=>g.board[y*g.size+x];
const key=(x,y)=>x+','+y;
const keys=pts=>pts.map(([x,y])=>key(x,y)).sort();
const coordkeys=pts=>pts.map(({x,y})=>key(x,y)).sort();
const lesson=id=>lessons.find(l=>l.id===id);
const capture=(n)=>({r})=>r.captured.length===n;
const connectAll=({g,l})=>g.group(...l.black[0]).stones.length===l.black.length+1;
const atari=({g})=>g.group(4,4).liberties.length===1;
const goal={
  'first-move':({x,y})=>x===5&&y===4,
  'liberty':({g})=>g.group(4,4).liberties.length===3,
  'capture-one':capture(1),'edge-capture':capture(1),'corner-capture':capture(1),'capture-chain':capture(2),
  'escape-atari':({g})=>g.group(4,4).liberties.length>1,
  'connect':connectAll,'diagonal':connectAll,'capture-exception':capture(4),
  'two-eyes':({g})=>{
    const group=g.group(0,0);
    const eye=p=>{
      const ns=[[p.x-1,p.y],[p.x+1,p.y],[p.x,p.y-1],[p.x,p.y+1]].filter(([x,y])=>x>=0&&y>=0&&x<g.size&&y<g.size);
      return ns.every(([x,y])=>point(g,x,y)===1);
    };
    return group.liberties.filter(eye).length>=2;
  },
  'ko':({g,r})=>r.captured.length===1&&g.preview(4,4).reason==='superko',
  'cut':({x,y})=>x===4&&y===4,
  'double-atari':({g})=>g.group(3,4).liberties.length===1&&g.group(5,4).liberties.length===1,
  'atari-not-capture':atari,'cut-and-shape':connectAll,'endgame-capture':capture(1)
};
test('24+ lessons have unique IDs, complete fields and progressive level membership',()=>{
  assert.ok(lessons.length>=24);
  assert.equal(new Set(lessons.map(l=>l.id)).size,lessons.length);
  assert.equal(new Set(levels.map(l=>l.id)).size,levels.length);
  let last=-1;
  for(const l of lessons){
    const i=levels.findIndex(v=>v.id===l.level);
    assert.ok(i>=last&&i>=0,l.id);
    last=i;
    for(const f of ['title','summary','explanation','question','hint','success','parentTip'])assert.ok(l[f]&&typeof l[f]==='string',l.id+' missing '+f);
    assert.ok([9,13,19].includes(l.size),l.id);
    assert.ok([1,2].includes(l.turn),l.id);
    assert.ok(['move','concept'].includes(l.kind),l.id);
    assert.equal(l.kind==='move',l.answers.length>0,l.id);
  }
});
test('all authored setup positions contain distinct valid points and no zero-liberty group',()=>{
  for(const l of lessons){
    const g=setup(l);
    assert.equal(g.board.filter(Boolean).length,l.black.length+l.white.length,l.id);
    for(const [x,y] of [...l.black,...l.white])assert.ok(g.group(x,y).liberties.length>0,l.id+' zero-liberty '+key(x,y));
  }
});
test('all move exercise answers are legal and exhaustive for their specified local objective',()=>{
  const moves=lessons.filter(l=>l.kind==='move');
  assert.ok(moves.length>=16);
  for(const l of moves){
    const expected=keys(l.answers), actual=[];
    const predicate=goal[l.id]; assert.ok(predicate,l.id+' missing validator');
    for(let y=0;y<l.size;y++)for(let x=0;x<l.size;x++){
      const g=setup(l),r=g.play(x,y);
      if(r.ok&&predicate({g,r,x,y,l}))actual.push(key(x,y));
    }
    assert.deepEqual(actual.sort(),expected,l.id);
  }
});
test('concept examples: suicide is prohibited and two true eyes cannot be played into by white',()=>{
  const a=setup(lesson('suicide'));
  assert.equal(a.preview(4,4).reason,'suicide');
  const b=setup(lesson('two-eyes'));
  assert.ok(b.play(2,0).ok);
  assert.equal(b.preview(1,0).reason,'suicide');
  assert.equal(b.preview(3,0).reason,'suicide');
});
test('ladder example permits several consecutive forced extensions and ataris',()=>{
  const g=setup(lesson('ladder'));
  for(const [x,y] of [[4,3],[5,3],[4,4],[4,5],[5,4],[6,4],[5,5]])assert.ok(g.play(x,y).ok);
  assert.equal(g.group(3,3).liberties.length,2);
});
test('mutual life example: both groups have identical two liberties; moving first loses its group locally',()=>{
  const l=lesson('mutual-life');
  for(const turn of [1,2])for(const first of [[0,1],[1,1]]){
    const g=setup(l,turn),other=first[0]===0?[1,1]:[0,1];
    assert.deepEqual(coordkeys(g.group(0,0).liberties),['0,1','1,1']);
    assert.deepEqual(coordkeys(g.group(0,2).liberties),['0,1','1,1']);
    assert.ok(g.play(...first).ok);
    const r=g.play(...other);
    assert.ok(r.ok);
    assert.equal(r.captured.length,turn===1?5:4);
  }
});
