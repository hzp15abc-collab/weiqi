'use strict';
// A minimal DOM adapter for deterministic controller/engine/storage integration.
// This executes the genuine browser scripts, dispatching simulated DOM events;
// it does not replace native browser visual/touch/accessibility verification.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.join(__dirname,'..');
function harness(storage = new Map()){
 const elements=new Map(), navs=[],timers=new Map();let timerId=0,clipboard='';
 const make=(tag='div')=>new Node(tag);
 class Node{
  constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.events={};this.disabled=false;this.hidden=false;this.value='';this.className='';this._text='';this.style={};this.classList={
   add:(...a)=>this.className=[...new Set([...this.className.split(/\s+/).filter(Boolean),...a])].join(' '),
   remove:(...a)=>this.className=this.className.split(/\s+/).filter(c=>!a.includes(c)).join(' '),
   toggle:(a,force)=>{const has=this.className.split(' ').includes(a);const on=force===undefined?!has:force;on?this.classList.add(a):this.classList.remove(a);return on;}
  };}
  get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}
  set textContent(value){this._text=String(value);this.children=[];}
  append(...nodes){for(const n of nodes){this.children.push(n);n.parent=this;}}
  appendChild(n){this.append(n);return n;}
  replaceChildren(...nodes){this._text='';this.children=[];this.append(...nodes);}
  setAttribute(k,v){this.attributes[k]=String(v);if(k==='class')this.className=String(v);if(k==='id')this.id=String(v);if(k.startsWith('data-'))this.dataset[k.slice(5)]=String(v);}
  contains(n){return n===this||this.children.some(c=>c.contains(n));}
  hasAttribute(k){return Object.hasOwn(this.attributes,k);}
  getAttribute(k){return this.attributes[k]??null;}
  addEventListener(t,fn){(this.events[t]??=[]).push(fn);}
  fire(t,extra={}){if(t==='click'&&this.disabled)return;const e={type:t,target:this,currentTarget:this,preventDefault(){},...extra};for(const f of this.events[t]||[])f(e);if(this['on'+t])return this['on'+t](e);}
  click(){return this.fire('click');}
  focus(){}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
  querySelectorAll(selector){const all=[];const walk=e=>{for(const c of e.children){if(matches(c,selector))all.push(c);walk(c);}};walk(this);return all;}
  querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
 }
 function matches(e,s){
   if(s==='button')return e.tagName==='button';
   if(s==='[data-view]')return e.dataset.view!==undefined;
   if(s.startsWith('[data-x=')){const a=s.match(/data-x="(\d+)".*data-y="(\d+)"/);return a&&e.dataset.x===a[1]&&e.dataset.y===a[2];}
   if(s.startsWith('.'))return e.className.split(' ').includes(s.slice(1));
   return false;
 }
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 for(const m of html.matchAll(/<([\w-]+)\b([^>]*\bid="([^"]+)"[^>]*)>/g)){
   const e=make(m[1]);e.id=m[3];elements.set(e.id,e);
 }
 for(const m of html.matchAll(/<button\b[^>]*data-view="([^"]+)"[^>]*>/g)){
   const e=make('button');e.dataset.view=m[1];navs.push(e);
 }
 for(const k of ['profile','mode','board-size','difficulty']){
  const e=elements.get(k),m=html.match(new RegExp('<select[^>]*id="'+k+'"[^>]*>\\s*<option value="([^"]+)"'));
  if(e&&m)e.value=m[1];
 }
 const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
 const ctx={console,localStorage,TextEncoder,TextDecoder,btoa,atob,URL,Blob,Date,Math,crypto:require('node:crypto').webcrypto,
  navigator:{clipboard:{writeText:async t=>{clipboard=t;}}},setTimeout:fn=>{timers.set(++timerId,fn);return timerId;},clearTimeout:id=>timers.delete(id),
  document:{getElementById:id=>elements.get(id)||null,createElement:make,createElementNS:(_ns,tag)=>make(tag),querySelectorAll:s=>s.includes('data-view')?navs:[],body:make('body')}
 };
 ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
 for(const file of ['engine.js','lessons.js','records.js','app.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx,{filename:file});
 return {ctx,storage,$:id=>elements.get(id),view:v=>navs.find(e=>e.dataset.view===v).click(),flush(){let guard=0;while(timers.size){assert(++guard<10,'unexpected recursive timer');const [k,f]=timers.entries().next().value;timers.delete(k);f();}},get clipboard(){return clipboard;},point(board,x,y){const e=elements.get(board).querySelector('[data-x="'+x+'"][data-y="'+y+'"]');assert(e,'missing board point');e.click();}};
}
(async()=>{
 let h=harness();const R=h.ctx.GoRecords;
 assert(!h.$('view-learn').hidden,'first opening starts learning');
 assert.equal(h.$('lessons').querySelectorAll('.lesson-level').length,4);
 const lesson=h.ctx.GoLessons.lessons[0];h.point('lesson-board',0,0);
 assert.equal(R.stats().totals.errors,1);
 h.point('lesson-board',...lesson.answers[0]);assert(R.progress().includes(lesson.id));
 assert.equal(R.stats().totals.correct,1);h.$('lesson-next').click();
 assert.equal(h.$('lesson-title').textContent,h.ctx.GoLessons.lessons[1].title);
 h.view('play');h.$('mode').value='local';h.$('board-size').value='9';h.$('new-game').click();
 h.point('board',4,4);h.point('board',5,4);
 let game=R.load().game;assert.equal(game.moves.length,2);assert.equal(game.board[4*9+4],1);assert.equal(game.board[4*9+5],2);
 h.$('undo').click();assert.equal(R.load().game.moves.length,1);
 h.$('pass').click();h.$('pass').click();assert(R.load().game.ended);
 h.$('undo').click();assert(!R.load().game.ended);
 h.view('history');const replay=h.$('replay');assert(/逐手复盘/.test(replay.textContent));
 const before=R.load().id;h.$('share-code').click();assert(h.$('transfer-code').value.startsWith('WQ1.'));
 await h.$('copy-prompt').click();assert(h.clipboard.includes('SGF'));
 h.$('import-code').click();assert.notEqual(R.load().id,before);assert.equal(R.load().game.moves.length,2);
 // Resume the older game rather than the newest imported copy.
 h.view('history');h.$('history').querySelectorAll('button')[1].click();
 h.$('replay').querySelectorAll('button').find(b=>b.textContent==='继续这局').click();
 assert.equal(R.load().id,before,'resuming historic game must update active record');
 h.point('board',1,1);assert.equal(R.load().game.moves.length,3);
 h.view('history');assert(h.$('replay').textContent.includes('3 / 3'),'history must not retain stale snapshot');
 assert(h.$('learning-summary').textContent.includes('错题 1'));
 
 h.$('profile').value='family';h.$('profile').fire('change');assert.equal(R.profile(),'family');assert.equal(R.progress().length,0);assert.equal(R.load().game.moves.length,0);
 assert(h.$('learning-summary').textContent.includes('错题 0'),'summary must track current profile');
 h.view('play');h.$('mode').value='ai';h.$('difficulty').value='medium';h.$('new-game').click();h.point('board',4,4);assert.equal(R.load().game.moves.length,1);h.flush();assert.equal(R.load().game.moves.length,2);
 h.$('undo').click();assert.equal(R.load().game.moves.length,0);
 h.$('resume-game').click();assert.equal(h.$('difficulty').value,'medium');
 h.$('mode').value='local';h.$('board-size').value='19';h.$('new-game').click();
 h.point('board',9,9);assert.equal(R.load().game.moves.length,0);h.point('board',9,9);assert.equal(R.load().game.moves.length,1);
 h=harness(h.storage);assert.equal(h.ctx.GoRecords.profile(),'family');assert.equal(h.ctx.GoRecords.load().game.size,19);assert.equal(h.ctx.GoRecords.load().game.moves.length,1);
 h.$('profile').value='personal';h.$('profile').fire('change');assert(h.ctx.GoRecords.progress().includes(lesson.id));assert.equal(h.ctx.GoRecords.load().game.size,9);
 console.log('PASS: first visit tutorial, wrong/correct answers, next lesson, local mode, undo, pass, replay, portable code, GPT clipboard, profile isolation, AI timer and undo, 19-line confirmation, reload');
})().catch(e=>{console.error(e);process.exitCode=1});
