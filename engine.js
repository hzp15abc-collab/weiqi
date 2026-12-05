/* Original browser/Node teaching Go engine. Simplified Chinese-style area scoring,
 * no suicide, positional superko. Dead-stone adjudication is not automated. */
(function (root, factory) {
  const GoEngine = factory();
  if (typeof module === 'object' && module.exports) module.exports = GoEngine;
  else root.GoEngine = GoEngine;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const opposite = c => 3 - c;
  const copy = obj => JSON.parse(JSON.stringify(obj));
  const coord = (p, n) => ({x: p % n, y: Math.floor(p / n)});

  class GoEngine {
    constructor(size = 9, komi = 6.5) {
      if (!Number.isInteger(size) || size < 3 || size > 19) throw new RangeError('Invalid board size');
      if (!Number.isFinite(komi)) throw new RangeError('Invalid komi');
      this.size = size;
      this.komi = komi;
      this.board = Array(size * size).fill(0);
      this.turn = 1;
      this.moves = [];
      this.captures = {1:0, 2:0};
      this.ended = false;
      this.initial = {black:[], white:[], turn:1};
      this.history = [];
      this._save();
    }

    _valid(x,y) {
      return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < this.size && y < this.size;
    }
    _neighbors(p) {
      const n = this.size, x = p % n, y = Math.floor(p / n), result = [];
      if (x > 0) result.push(p - 1);
      if (x < n-1) result.push(p + 1);
      if (y > 0) result.push(p - n);
      if (y < n-1) result.push(p + n);
      return result;
    }
    _key(board) { return board.join(''); }
    _save() {
      this.history.push({
        board:this.board.slice(),
        turn:this.turn,
        captures:{...this.captures},
        ended:this.ended,
        key:this._key(this.board)
      });
    }
    _group(board, p) {
      const c = board[p];
      if (!c) return {color:0, stones:[], liberties:[]};
      const stones = [p], seen = new Set(stones), liberties = new Set();
      for (let j = 0; j < stones.length; j++) {
        for (const q of this._neighbors(stones[j])) {
          if (board[q] === 0) liberties.add(q);
          else if (board[q] === c && !seen.has(q)) {
            seen.add(q); stones.push(q);
          }
        }
      }
      return {color:c, stones, liberties:[...liberties]};
    }

    group(x,y) {
      if (!this._valid(x,y)) return {color:0,stones:[],liberties:[]};
      const g = this._group(this.board, y*this.size+x), n = this.size;
      return {
        color:g.color,
        stones:g.stones.map(p=>coord(p,n)),
        liberties:g.liberties.map(p=>coord(p,n))
      };
    }
    setup(black=[], white=[], turn=1) {
      if (![1,2].includes(turn) || !Array.isArray(black) || !Array.isArray(white)) throw new TypeError('Invalid setup');
      let board = Array(this.size*this.size).fill(0);
      for (const [color,list] of [[1,black],[2,white]]) {
        for (const point of list) {
          if (!Array.isArray(point) || !this._valid(point[0],point[1]) || board[point[1]*this.size+point[0]]) throw new Error('Invalid setup point');
          board[point[1]*this.size+point[0]] = color;
        }
      }
      this.board = board;
      this.turn = turn;
      this.moves = [];
      this.captures = {1:0,2:0};
      this.ended = false;
      this.initial = {black:copy(black),white:copy(white),turn};
      this.history = [];
      this._save();
      return this;
    }

    _simulate(x,y,color=this.turn) {
      const fail = reason => ({ok:false,reason,captured:[],liberties:[]});
      if (this.ended) return fail('ended');
      if (!this._valid(x,y) || ![1,2].includes(color)) return fail('bounds');
      const p = y*this.size+x;
      if (this.board[p]) return fail('occupied');
      const board = this.board.slice();
      board[p] = color;
      const captured = [], seen = new Set();
      for (const q of this._neighbors(p)) {
        if (board[q] !== opposite(color) || seen.has(q)) continue;
        const g = this._group(board,q);
        for (const s of g.stones) seen.add(s);
        if (g.liberties.length === 0) {
          for (const s of g.stones) { board[s] = 0; captured.push(s); }
        }
      }
      const own = this._group(board,p);
      if (!own.liberties.length) return fail('suicide');
      const key = this._key(board);
      if (this.history.some(h=>h.key===key)) return fail('superko');
      return {ok:true,reason:null,board,captured,liberties:own.liberties,stones:own.stones};
    }

    preview(x,y,color=this.turn) {
      const result = this._simulate(x,y,color);
      return {
        ...result,
        captured:result.captured.map(p=>coord(p,this.size)),
        liberties:result.liberties.map(p=>coord(p,this.size)),
        ...(result.stones ? {stones:result.stones.map(p=>coord(p,this.size))} : {})
      };
    }

    play(x,y) {
      const result = this.preview(x,y);
      if (!result.ok) return result;
      const color = this.turn;
      const move = {x,y,color,pass:false,captured:result.captured};
      this.board = result.board.slice();
      this.captures[color] += result.captured.length;
      this.moves.push(move);
      this.turn = opposite(color);
      this._save();
      return {ok:true,reason:null,captured:result.captured,liberties:result.liberties,move};
    }

    pass() {
      if (this.ended) return {ok:false, reason:'ended',captured:[]};
      const move = {x:null,y:null,color:this.turn,pass:true,captured:[]};
      this.turn = opposite(this.turn);
      this.ended = this.moves.length > 0 && this.moves[this.moves.length-1].pass;
      this.moves.push(move);
      this._save();
      return {ok:true,reason:null,captured:[],move};
    }

    undo(n=1) {
      if (!Number.isInteger(n) || n < 1 || this.moves.length === 0) return false;
      n = Math.min(n,this.moves.length);
      this.moves.splice(this.moves.length-n,n);
      this.history.splice(this.history.length-n,n);
      const h = this.history[this.history.length-1];
      this.board = h.board.slice();
      this.turn = h.turn;
      this.captures = {...h.captures};
      this.ended = h.ended;
      return true;
    }

    score() {
      const board=this.board, visited=new Set(), territory=Array(board.length).fill(0);
      const stones = {1:0,2:0}, area = {1:0,2:0};
      let neutral=0;
      for (let p=0;p<board.length;p++) {
        if (board[p]) { stones[board[p]]++; continue; }
        if (visited.has(p)) continue;
        const cells=[p], borders=new Set(); visited.add(p);
        for (let j=0;j<cells.length;j++) {
          for (const q of this._neighbors(cells[j])) {
            if (board[q]) borders.add(board[q]);
            else if (!visited.has(q)) {cells.push(q);visited.add(q);}
          }
        }
        if (borders.size===1) {
          const c=borders.values().next().value;
          area[c]+=cells.length;
          for (const q of cells) territory[q]=c;
        } else neutral+=cells.length;
      }
      const black=stones[1]+area[1], whiteRaw=stones[2]+area[2], white=whiteRaw+this.komi;
      // This does not infer dead stones: provisional estimate, not adjudicated result.
      return {
        black,white,whiteRaw,neutral,komi:this.komi,
        winner:black>white?'black':white>black?'white':'tie',
        margin:Math.abs(black-white),
        territory,stones,area,provisional:true
      };
    }

    aiMove(level='easy') {
      if (this.ended) return null;
      const n=this.size, c=this.turn, enemy=opposite(c), options=[];
      const moves=this.moves.filter(m=>!m.pass).length;
      const considered = new Map();
      // Cache group lookups on the original board. Do not mutate the position.
      const oldGroup = p => {
        if (considered.has(p)) return considered.get(p);
        const g=this._group(this.board,p);
        for (const s of g.stones) considered.set(s,g);
        return g;
      };
      for (let p=0;p<this.board.length;p++) {
        if (this.board[p]) continue;
        const x=p%n,y=Math.floor(p/n), result=this._simulate(x,y,c);
        if (!result.ok) continue;
        const neighbors=this._neighbors(p);
        const friendly=neighbors.filter(q=>this.board[q]===c);
        const hostile=neighbors.filter(q=>this.board[q]===enemy);
        const empties=neighbors.filter(q=>!this.board[q]).length;
        const existingFriendly=new Set(friendly.map(oldGroup));
        let saved=0;
        for (const g of existingFriendly) if (g.liberties.length===1 && result.liberties.length>1) saved+=g.stones.length;
        let atari=0;
        const seen=new Set();
        for (const q of hostile) {
          if (result.board[q]!==enemy || seen.has(q)) continue;
          const g=this._group(result.board,q);
          for (const s of g.stones) seen.add(s);
          if (g.liberties.length===1) atari+=g.stones.length;
        }
        // Avoid filling secure one-point eyes unless there is a capture.
        const eye=neighbors.every(q=>this.board[q]===c) && result.captured.length===0;
        let value=result.captured.length*10 + saved*7 + atari*1.7 + Math.min(result.liberties.length,5)*.45;
        if (result.liberties.length===1) value-=5+result.stones.length*1.2;
        if (eye) value-=30;
        value+=Math.max(0,existingFriendly.size-1)*1.6 + hostile.length*.45;
        const edge=Math.min(x,y,n-1-x,n-1-y);
        if (moves<n*1.8) {
          const target=n<=9?2:3;
          value+=2.6-Math.abs(edge-target)*.9;
          if (edge===0) value-=1.8;
          if (empties===neighbors.length) value+=1.8;
          const existing=this.board.reduce((a,v,i)=>v===c?Math.min(a,Math.abs(x-i%n)+Math.abs(y-Math.floor(i/n))):a,99);
          if (existing<=2) value-=1.1;
        } else if (emptyCount(this.board)<n*n*.45){
          value-=empties*.03;
        }
        let noise;
        if (level==='easy' || level==='beginner' || level===1) noise=8;
        else if (level==='medium' || level===2) noise=4;
        else noise=1.3;
        options.push({x,y,value:value+Math.random()*noise,eye});
      }
      if (!options.length) return null;
      options.sort((a,b)=>b.value-a.value);
      const best=options[0];
      // Stop only when every remaining move is a secure-eye fill.
      if (options.every(m=>m.eye) && moves>n) return null;
      return {x:best.x,y:best.y};
    }

    serialize() {
      return {version:1,size:this.size,komi:this.komi,setup:copy(this.initial),moves:copy(this.moves)};
    }

    static from(input) {
      const data=typeof input==='string'?JSON.parse(input):input;
      if (!data || typeof data!=='object' || !Array.isArray(data.moves)) throw new Error('Invalid game record');
      if (data.version!==undefined && data.version!==1) throw new Error('Unsupported game version');
      const game=new GoEngine(data.size,data.komi);
      if (data.setup) game.setup(data.setup.black,data.setup.white,data.setup.turn);
      for (const move of data.moves) {
        if (!move || move.color!==game.turn) throw new Error('Illegal move order');
        const res=move.pass===true?game.pass():game.play(move.x,move.y);
        if (!res.ok) throw new Error('Illegal recorded move: '+res.reason);
      }
      return game;
    }
    sgf() {
      const xy=(x,y)=>String.fromCharCode(97+x,97+y);
      const init=this.initial;
      let out='(;GM[1]FF[4]CA[UTF-8]AP[WeiqiSchool:1]RU[Chinese-style area, positional superko]SZ['+this.size+']KM['+this.komi+']';
      if (init.black.length) out+='AB'+init.black.map(p=>'['+xy(...p)+']').join('');
      if (init.white.length) out+='AW'+init.white.map(p=>'['+xy(...p)+']').join('');
      if (init.turn===2) out+='PL[W]';
      for (const move of this.moves) out+=';'+(move.color===1?'B':'W')+'['+(move.pass?'':xy(move.x,move.y))+']';
      return out+')';
    }
  }
  function emptyCount(board) {return board.reduce((n,c)=>n+(c===0?1:0),0);}
  return GoEngine;
});
