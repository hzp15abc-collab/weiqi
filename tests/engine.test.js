'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const GoEngine = require('../engine.js');

const sorted = pts => pts.map(({x,y})=>x+','+y).sort();
const boardAt = (g,x,y)=>g.board[y*g.size+x];
const fresh = (size=9)=>new GoEngine(size,6.5);

test('initial state and legal turns on every supported board size',()=>{
  for (const n of [9,13,19]) {
    const g=fresh(n);
    assert.equal(g.board.length,n*n);
    assert.equal(g.turn,1);
    assert.equal(g.play(n-1,n-1).ok,true);
    assert.equal(boardAt(g,n-1,n-1),1);
    assert.equal(g.turn,2);
    assert.equal(g.play(0,0).ok,true);
    assert.equal(boardAt(g,0,0),2);
    assert.equal(g.turn,1);
    assert.equal(g.moves.length,2);
  }
});

test('occupied, out of bounds and nonintegral moves do not mutate game',()=>{
  const g=fresh();
  g.play(0,0);
  const before=g.serialize();
  assert.equal(g.play(0,0).reason,'occupied');
  for (const [x,y] of [[-1,0],[0,9],[.5,0],[NaN,5],['1',1]]) assert.equal(g.play(x,y).reason,'bounds');
  assert.deepEqual(g.serialize(),before);
});

test('corner and edge liberties; diagonal stones do not connect',()=>{
  const g=fresh().setup([[0,0],[1,1],[8,4],[5,5]],[],1);
  assert.deepEqual(sorted(g.group(0,0).liberties),['0,1','1,0']);
  assert.deepEqual(sorted(g.group(8,4).liberties),['7,4','8,3','8,5']);
  assert.equal(g.group(5,5).liberties.length,4);
  assert.equal(g.group(0,0).stones.length,1);
  assert.deepEqual(g.group(0,1),{color:0,stones:[],liberties:[]});
});

test('orthogonally connected stones share deduplicated liberties',()=>{
  const g=fresh().setup([[1,1],[2,1],[1,2]],[],1);
  assert.equal(g.group(1,1).stones.length,3);
  // The empty point (2,2) touches two stones but is only one liberty.
  assert.deepEqual(sorted(g.group(1,1).liberties),['0,1','0,2','1,0','1,3','2,0','2,2','3,1']);
});

test('single capture and undo restore board, captures, history and turn',()=>{
  const g=fresh().setup([[0,1],[1,0],[2,1]],[[1,1]],1);
  const before=g.serialize(), board=g.board.slice();
  const preview=g.preview(1,2);
  assert.equal(preview.ok,true);
  assert.deepEqual(preview.captured,[{x:1,y:1}]);
  assert.deepEqual(g.serialize(),before);
  assert.equal(g.play(1,2).ok,true);
  assert.equal(boardAt(g,1,1),0);
  assert.equal(g.captures[1],1);
  assert.equal(g.turn,2);
  assert.equal(g.undo(),true);
  assert.deepEqual(g.board,board);
  assert.deepEqual(g.serialize(),before);
  assert.equal(g.history.length,1);
  assert.equal(g.captures[1],0);
});

test('a capture touching the same enemy group twice is counted once',()=>{
  const g=fresh().setup([[2,0],[0,2]],[[0,0],[1,0],[0,1]],1);
  const result=g.play(1,1);
  assert.equal(result.ok,true);
  assert.deepEqual(sorted(result.captured),['0,0','0,1','1,0']);
  assert.equal(g.captures[1],3);
});

test('one move captures several distinct neighboring groups',()=>{
  const g=fresh().setup([[0,0],[0,2],[2,0]],[[0,1],[1,0]],1);
  const result=g.play(1,1);
  assert.equal(result.ok,true);
  assert.deepEqual(sorted(result.captured),['0,1','1,0']);
  assert.equal(g.captures[1],2);
});

test('suicide is rejected, but apparent suicide that captures is legal',()=>{
  const g=fresh().setup([],[[1,0],[0,1]],1);
  assert.equal(g.preview(0,0).reason,'suicide');
  assert.equal(g.play(0,0).ok,false);
  // White A1 has no liberty after B1; placing B1 is surrounded but taking A1 gives it air.
  const h=fresh().setup([[0,2],[1,1],[2,0]],[[0,1],[1,0]],1);
  const res=h.play(0,0);
  assert.equal(res.ok,true);
  assert.deepEqual(sorted(res.captured),['0,1','1,0']);
  assert.equal(boardAt(h,0,0),1);
  assert.equal(h.group(0,0).liberties.length,2);
});

test('positional superko prevents immediate capture returning previous board',()=>{
  const g=fresh().setup([[1,2],[2,1],[3,2]],[[2,2],[1,3],[3,3],[2,4]],1);
  assert.equal(g.play(2,3).ok,true);
  assert.equal(g.preview(2,2).reason,'superko');
  assert.equal(g.play(2,2).ok,false);
  assert.equal(g.turn,2);
  // A tenuki (move elsewhere) from each side changes the position; ordinary ko recapture resumes.
  assert.equal(g.play(8,8).ok,true);
  assert.equal(g.play(0,8).ok,true);
  assert.equal(g.play(2,2).ok,true);
});

test('triple ko: full-position recurrence is rejected even after several intervening legal moves',()=>{
  // Three independent ko shapes, alternating colors. A six-stone cycle would
  // restore the exact initial board, so the sixth capture is not legal.
  const black=[], white=[];
  for (const [x,y,reverse] of [[2,2,false],[8,2,true],[2,8,false]]) {
    const surrounding=[[x-1,y],[x,y-1],[x+1,y]];
    const targetAndRing=[[x,y],[x-1,y+1],[x+1,y+1],[x,y+2]];
    if(reverse){white.push(...surrounding);black.push(...targetAndRing);}
    else {black.push(...surrounding);white.push(...targetAndRing);}
  }
  const g=fresh(13).setup(black,white,1);
  for (const [x,y] of [[2,3],[8,3],[2,9],[2,2],[8,2]]) assert.ok(g.play(x,y).ok);
  assert.equal(g.preview(2,8).reason,'superko');
  assert.equal(g.play(2,8).ok,false);
  assert.equal(g.moves.length,5);
});

test('pass toggles color; two consecutive passes end game; undo reopens it',()=>{
  const g=fresh();
  assert.ok(g.pass().ok);
  assert.equal(g.turn,2);
  assert.equal(g.ended,false);
  assert.ok(g.play(4,4).ok);
  assert.equal(g.ended,false);
  assert.ok(g.pass().ok);
  assert.equal(g.ended,false);
  assert.ok(g.pass().ok);
  assert.equal(g.ended,true);
  assert.equal(g.play(0,0).reason,'ended');
  assert.equal(g.pass().reason,'ended');
  assert.equal(g.aiMove(),null);
  assert.ok(g.undo());
  assert.equal(g.ended,false);
  assert.equal(g.turn,2);
  assert.ok(g.play(3,3).ok);
});

test('area estimate neutral empty board and contested region; komi exactly once',()=>{
  const g=fresh();
  const empty=g.score();
  assert.equal(empty.black,0);
  assert.equal(empty.whiteRaw,0);
  assert.equal(empty.white,6.5);
  assert.equal(empty.neutral,81);
  const h=new GoEngine(3,0).setup([[0,0]],[[2,2]],1);
  assert.equal(h.score().neutral,7);
  assert.equal(h.score().winner,'tie');
  // A black boundary encloses the central point; white stone makes the outside region contested.
  const k=new GoEngine(5,6.5).setup([[2,1],[1,2],[3,2],[2,3]],[[0,0]],1);
  const s=k.score();
  assert.equal(s.territory[2*5+2],1);
  assert.equal(s.area[1],1);
  assert.equal(s.stones[1],4);
  assert.equal(s.black,5);
  assert.equal(s.white,7.5);
  assert.equal(s.neutral,19);
  assert.equal(s.provisional,true);
  assert.equal(s.black+s.whiteRaw+s.neutral,25);
});

test('serialize, deserialize and SGF are reproducible; invalid record rejected',()=>{
  const g=fresh().setup([[3,3]],[[4,4]],2);
  g.play(0,0);g.pass();g.play(1,1);
  const data=g.serialize();
  const h=GoEngine.from(JSON.stringify(data));
  assert.deepEqual(h.serialize(),data);
  assert.deepEqual(h.board,g.board);
  assert.equal(h.turn,g.turn);
  assert.equal(h.history.length,g.history.length);
  assert.equal(h.sgf(),g.sgf());
  assert.ok(g.sgf().includes('AB[dd]AW[ee]PL[W];W[aa];B[];W[bb]'));
  assert.throws(()=>GoEngine.from({...data,moves:[{x:0,y:0,color:1}]}),/order/i);
  assert.throws(()=>GoEngine.from({...data,moves:[{x:3,y:3,color:2}]}),/occupied/i);
  assert.throws(()=>GoEngine.from({...data,moves:[{x:-1,y:3,color:2}]}),/bounds/i);
  // Derived capture counts from incoming records are ignored; legality is recomputed.
  data.moves[0].captured=[{x:1,y:1}];
  assert.equal(GoEngine.from(data).captures[2],0);
  h.undo(2);
  assert.equal(h.moves.length,1);
  assert.equal(h.turn,1);
});

test('AI suggestions are legal and pure across levels and board sizes',()=>{
  for (const size of [9,13,19]) for (const level of ['easy','medium','hard']) {
    const g=fresh(size);
    for(let t=0;t<20&&!g.ended;t++) {
      const before=g.serialize();
      const m=g.aiMove(level);
      assert.deepEqual(before,g.serialize());
      if(m===null) assert.ok(g.pass().ok);
      else {
        assert.ok(g.preview(m.x,m.y).ok);
        assert.ok(g.play(m.x,m.y).ok);
      }
    }
  }
});

test('strong AI recognizes immediate capture and basic atari escape',()=>{
  const g=fresh().setup([[0,1],[1,0],[2,1]],[[1,1]],1);
  for(let n=0;n<5;n++) assert.deepEqual(g.aiMove('hard'),{x:1,y:2});
  const h=fresh().setup([[1,1]],[[0,1],[1,0],[2,1]],1);
  assert.deepEqual(h.aiMove('hard'),{x:1,y:2});
});

test('undo can revert all moves and pass history back to initial setup',()=>{
  const g=fresh().setup([[1,1]],[[0,0]],2);
  const initial=g.serialize();
  g.play(2,2);g.pass();g.play(3,3);
  assert.ok(g.undo(10));
  assert.deepEqual(g.serialize(),initial);
  assert.equal(g.history.length,1);
  assert.equal(g.undo(),false);
});
