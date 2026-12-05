/* 棋语 — original mobile-first controller. No remote data submission. */
(() => {
'use strict';
const E=window.GoEngine,R=window.GoRecords,L=window.GoLessons;
const $=id=>document.getElementById(id), cols='ABCDEFGHJKLMNOPQRST';
const colorName=c=>c===1?'黑棋':'白棋';
const point=(x,y,n)=>cols[x]+(n-y);
const reason={occupied:'这个交叉点已经有棋子。',suicide:'这一步会让自己的棋串没有气，又不能提掉对方的棋；规则不允许。',superko:'这一步会重复以前的棋盘局面（超级劫）。先在别处走棋。',bounds:'请点击棋盘上的交叉点。',ended:'本局已双停结束；可以悔棋后继续，或开新局。'};
let game,meta,view='play',pending=0,serial=0,marked=null,scoreShown=false,selectedPoint=null,lessonIndex=0,lessonGame,lessonSolved=false,lessonMarks=[],historyGame=null,historyMeta=null,replayStep=0;
const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;};
const message=(id,text,type='')=>{const e=$(id);if(e){e.textContent=text;e.classList.remove('correct','wrong');if(type)e.classList.add(type);}};
const status=t=>message('record-status',t);
const boardSizeValid=s=>[9,13,19].includes(s);
function save(){meta.id=R.save(game,meta);historyGame=null;historyMeta=null;return meta.id;}
function stopAI(){serial++;clearTimeout(pending);pending=0;}
function difficulty(){return meta.level==='normal'?'medium':meta.level;}
function isAITurn(){return meta.mode==='ai'&&game.turn===2&&!game.ended;}
function renderBoard(target,g,action,options={}){
  if(!target)return;
  const active=document.activeElement, oldFocus=target.contains(active)&&active?.hasAttribute('data-x')?{x:active.getAttribute('data-x'),y:active.getAttribute('data-y')}:null;
  const n=g.size, W=400,pad=n===19?19:25,step=(W-2*pad)/(n-1),r=step*0.45;
  const ns='http://www.w3.org/2000/svg';
  const s=(tag,attrs={},text)=>{const e=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,String(v)));if(text!==undefined)e.textContent=text;return e;};
  const svg=s('svg',{viewBox:'0 0 400 400',role:'group','aria-label':n+'路围棋棋盘',class:'goban-svg'});
  const id=target.id||'preview', defs=s('defs');
  for(const [name,colors] of [['black',['#606761','#202822','#101712']],['white',['#ffffff','#f5f0e1','#c3bfb0']]]){
    const grad=s('radialGradient',{id:id+'-'+name,cx:'30%',cy:'25%',r:'80%'});
    colors.forEach((c,i)=>grad.append(s('stop',{offset:[0,56,100][i]+'%','stop-color':c})));defs.append(grad);
  }
  svg.append(defs);
  const pos=i=>pad+i*step;
  for(let i=0;i<n;i++){
    const z=pos(i);
    svg.append(s('line',{x1:pad,y1:z,x2:W-pad,y2:z,stroke:'#785936','stroke-width':1.05}),s('line',{x1:z,y1:pad,x2:z,y2:W-pad,stroke:'#785936','stroke-width':1.05}));
    const fs=n===19?7:10;
    svg.append(s('text',{x:z,y:pad-8,'text-anchor':'middle','font-size':fs,fill:'#68482b'},cols[i]),s('text',{x:pad-9,y:z+3,'text-anchor':'middle','font-size':fs,fill:'#68482b'},n-i));
  }
  let star=n===9?[2,4,6]:n===13?[3,6,9]:n===19?[3,9,15]:[];
  for(const x of star)for(const y of star){if(n===9&&((x===4)!==(y===4)))continue;svg.append(s('circle',{cx:pos(x),cy:pos(y),r:n===19?2:2.8,fill:'#715032'}));}
  const last=g.moves.at(-1);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const c=g.board[y*n+x],cx=pos(x),cy=pos(y);
    if(options.territory?.[y*n+x]&&!c){svg.append(s('rect',{x:cx-step*.16,y:cy-step*.16,width:step*.32,height:step*.32,rx:2,fill:options.territory[y*n+x]===1?'#252C24':'#FFF7E5',opacity:.85}));}
    if(c){
      const isLast=last&&!last.pass&&last.x===x&&last.y===y;
      svg.append(s('circle',{cx,cy:cy+1.5,r,fill:'#4b362d',opacity:.23}),s('circle',{cx,cy,r,fill:'url(#'+id+'-'+(c===1?'black':'white')+')',stroke:c===1?'#22271f':'#bdb6a9','stroke-width':.7,class:isLast?'stone':''}));
      if(isLast)svg.append(s('circle',{cx,cy,r:r*.36,fill:'none',stroke:c===1?'#eacb87':'#40674f','stroke-width':Math.max(1.6,r*.13)}));
    }
    const mark=options.marks?.find(p=>p.x===x&&p.y===y);
    if(mark)svg.append(s('circle',{cx,cy,r:r*.7,fill:c?'none':'#59996555',stroke:'#1b8058','stroke-width':2.4,'stroke-dasharray':mark.dash?'3 2':'none'}));
    if(action){
      const area=s('circle',{cx,cy,r:step*.49,fill:'transparent',class:'intersection',role:'button',tabindex:(x===0&&y===0)?0:-1,'aria-label':point(x,y,n)+(c?'，'+colorName(c):'，空点'),'data-x':x,'data-y':y});
      area.addEventListener('click',()=>action(x,y));
      area.addEventListener('keydown',e=>{
        if(e.key==='Enter'||e.key===' '){e.preventDefault();action(x,y);}
        const d={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
        if(d){e.preventDefault();const nx=Math.max(0,Math.min(n-1,x+d[0])),ny=Math.max(0,Math.min(n-1,y+d[1]));const next=svg.querySelector('[data-x="'+nx+'"][data-y="'+ny+'"]');if(next){area.setAttribute('tabindex','-1');next.setAttribute('tabindex','0');next.focus();}}
      });
      svg.append(area);
    }
  }
  target.replaceChildren(svg);
  if(oldFocus&&action){const oldDefault=svg.querySelector('[tabindex="0"]');const f=svg.querySelector('[data-x="'+oldFocus.x+'"][data-y="'+oldFocus.y+'"]');if(f){if(oldDefault)oldDefault.setAttribute('tabindex','-1');f.setAttribute('tabindex','0');f.focus();}}
}
function setView(next){
  view=next;
  ['play','learn','history'].forEach(k=>{$('view-'+k).hidden=k!==next;});
  document.querySelectorAll('.main-tabs [data-view]').forEach(b=>{const active=b.dataset.view===next;b.classList.toggle('active',active);b.setAttribute('aria-selected',String(active));});
  if(next==='learn'){renderLessons();if(!lessonGame)openLesson(lessonIndex);}
  if(next==='history')renderHistory();
}
function renderGame(){
  const t=$('turn');t.replaceChildren(el('span','stone-icon '+(game.turn===1?'black':'white')),el('strong','',game.ended?'双停结束':isAITurn()?'电脑思考中…':colorName(game.turn)+'落子'));
  $('captures').textContent='提子 · 黑 '+game.captures[1]+' / 白 '+game.captures[2];
  $('move-count').textContent='第 '+game.moves.length+' 手';
  $('board-caption').textContent=scoreShown?'棋盘上的方块是暂估归属':game.size===19?'19路：点击选点，再点击确认':'点击交叉点；点击棋子查看气';
  $('undo').disabled=!game.moves.length;$('pass').disabled=game.ended||isAITurn();$('hint').disabled=game.ended||isAITurn();
  const marks=marked||[];
  renderBoard($('board'),game,gameClick,{marks,territory:scoreShown?game.score().territory:null});
}
function coachMove(m){
  if(m.move.pass){message('coach','停一手不等于认输；连续双方停着后才结束。');return;}
  let text='刚才 '+colorName(m.move.color)+' 落在 '+point(m.move.x,m.move.y,game.size)+'。';
  if(m.captured.length)text+=' 提掉 '+m.captured.length+' 颗对方棋子。对方整个棋串没有气了。';
  else if(m.liberties?.length===1)text+=' 这一串只剩一口气！对方下一手可能提掉它。';
  else text+=' 试着看一下周围的棋：自己的棋还有多少气？对方有没有只剩一口气的棋串？';
  message('coach',text+(!R.storageStatus().persistent?' 注意：本机存储不可用，请及时导出备份。':''));
}
function applied(m){marked=null;selectedPoint=null;scoreShown=false;save();renderGame();coachMove(m);message('feedback',m.move.pass?colorName(m.move.color)+'停一手。':m.captured.length?'成功提掉 '+m.captured.length+' 子！':colorName(m.move.color)+'已落子。','correct');if(game.ended)showScore();else scheduleAI();if(view==='history')renderHistory();}
function showScore(){
  scoreShown=true;renderGame();const s=game.score();
  message('feedback','面积暂估：黑 '+s.black+'，白 '+s.white+'（含贴目 '+s.komi+'），未定归属 '+s.neutral+'。');
  message('coach','这不是最终裁判结果：空点按相邻棋子归属暂估，未确认死棋。双方需协商死子，再正式计分。对局未结束时，大片空地不代表已经占领。');
}
function gameClick(x,y){
  if(game.board[y*game.size+x]){
    const g=game.group(x,y);marked=g.liberties;selectedPoint=null;renderGame();message('feedback',colorName(g.color)+'相连 '+g.stones.length+' 子，共 '+g.liberties.length+' 口气。绿色点是气。');return;
  }
  if(isAITurn()){message('feedback','请等电脑走完再落子。');return;}
  if(game.ended){message('feedback',reason.ended,'wrong');return;}
  if(game.size===19&&(!selectedPoint||selectedPoint.x!==x||selectedPoint.y!==y)){
    selectedPoint={x,y};marked=[{x,y,dash:true}];renderGame();message('feedback','已选 '+point(x,y,game.size)+'，再次点击该点确认落子。');return;
  }
  const m=game.play(x,y);
  if(!m.ok){message('feedback',reason[m.reason]||'不能落在这里。','wrong');selectedPoint=null;marked=null;renderGame();return;}
  applied(m);
}
function scheduleAI(){
  if(!isAITurn()||pending)return;
  const token=serial;
  pending=setTimeout(()=>{pending=0;if(token!==serial||!isAITurn())return;
    const p=game.aiMove(difficulty());const m=p?game.play(p.x,p.y):game.pass();if(m.ok)applied(m);
  },420);
}
function ensureNew(){
  stopAI();marked=null;scoreShown=false;selectedPoint=null;
  const size=Number($('board-size').value);game=new E(boardSizeValid(size)?size:9,6.5);
  meta={id:R.newId(),mode:$('mode').value,level:$('difficulty').value,humanColor:1};
  save();renderGame();message('feedback','新局开始。黑棋先走，一人一手。');message('coach','先观察棋盘角落和边线。围棋是在交叉点落子，不是在方格里。');
}
function restore(record){
  stopAI();marked=null;scoreShown=false;selectedPoint=null;game=record.game;
  meta={...record.meta,id:record.id,mode:record.meta.mode==='ai'?'ai':'local',level:record.meta.level==='normal'?'medium':['easy','medium','hard'].includes(record.meta.level)?record.meta.level:'easy'};
  $('board-size').value=String(game.size);$('mode').value=meta.mode;$('difficulty').value=meta.level;
  save();renderGame();message('feedback','已恢复 '+game.moves.length+' 手棋局。');scheduleAI();
}
function renderLessons(){
  const done=R.progress(), stats=R.stats(), list=$('lessons');list.replaceChildren();
  $('lesson-progress').textContent=done.length+' / '+L.lessons.length+' 课';
  const summary=$('learning-summary');if(summary)summary.textContent='完成 '+stats.totals.completed+' 课 · 练习 '+stats.totals.attempts+' 次 · 错题 '+stats.totals.errors+' 次';
  let prevLevel=null;
  for(let i=0;i<L.lessons.length;i++){
    const l=L.lessons[i];if(l.level!==prevLevel){const group=L.levels.find(g=>g.id===l.level);if(group)list.append(el('h3','lesson-level',group.title));prevLevel=l.level;}
    const b=el('button','lesson-card'+(i===lessonIndex?' active':''));b.type='button';
    const info=el('div','grow');info.append(el('h3','',l.title),el('p','',l.summary||''));b.append(el('span','lesson-num',done.includes(l.id)?'✓':String(i+1).padStart(2,'0')),info);
    b.addEventListener('click',()=>openLesson(i));list.append(b);
  }
}
function openLesson(i){
  lessonIndex=Math.max(0,Math.min(L.lessons.length-1,i));const l=L.lessons[lessonIndex];
  lessonGame=new E(l.size||9,6.5);lessonGame.setup(l.black||[],l.white||[],l.turn||1);lessonMarks=[];lessonSolved=false;
  $('lesson-title').textContent=l.title;
  const c=$('lesson-content');c.replaceChildren(el('p','',l.explanation||l.summary),el('p','lesson-question',l.question||'理解后点击下方完成。'));
  if(l.parentTip)c.append(el('p','lesson-parent','给孩子的讲解：'+l.parentTip));
  $('lesson-hint').disabled=!l.hint;$('lesson-next').textContent=l.kind==='concept'?'理解了，下一课 →':'完成练习后进入下一课';
  $('lesson-next').disabled=l.kind!=='concept';message('lesson-feedback',l.kind==='concept'?'读完示例后，按下「理解了」。':'请在棋盘上找到答案。');
  renderLessonBoard();renderLessons();
}
function renderLessonBoard(){renderBoard($('lesson-board'),lessonGame,lessonClick,{marks:lessonMarks});}
function lessonClick(x,y){
  const l=L.lessons[lessonIndex];if(lessonSolved)return;
  if(lessonGame.board[y*lessonGame.size+x]){const g=lessonGame.group(x,y);lessonMarks=g.liberties;renderLessonBoard();message('lesson-feedback',colorName(g.color)+'有 '+g.liberties.length+' 口气。');return;}
  if(l.kind==='concept'){message('lesson-feedback','这是概念示例，可点击棋子查看气；阅读完毕后点「理解了」。');return;}
  const legal=lessonGame.preview(x,y), correct=legal.ok&&l.answers.some(p=>p[0]===x&&p[1]===y);
  R.attempt(l.id,correct,{x,y,reason:correct?'correct':legal.ok?'wrong-answer':legal.reason});lessonMarks=[];
  if(!correct){message('lesson-feedback',(legal.ok?'':(reason[legal.reason]||'不合法。')+' ')+(l.wrong||'再观察一下棋串的气和题目的目标。'),'wrong');renderLessonBoard();renderLessons();return;}
  lessonGame.play(x,y);lessonSolved=true;R.complete(l.id);$('lesson-next').disabled=false;$('lesson-next').textContent='下一课 →';message('lesson-feedback',l.success||'正确！','correct');renderLessonBoard();renderLessons();
}
function nextLesson(){
  const l=L.lessons[lessonIndex];if(l.kind==='concept'){R.complete(l.id);R.attempt(l.id,true,{reason:'concept-read'});}else if(!lessonSolved)return;
  if(lessonIndex+1<L.lessons.length)openLesson(lessonIndex+1);else{message('lesson-feedback','课程全部完成！去实战中使用学到的技巧。','correct');$('lesson-next').disabled=true;renderLessons();}
}
function renderHistory(){
  const list=$('history'),rs=R.list();list.replaceChildren();const stats=R.stats(),summary=$('learning-summary');if(summary)summary.textContent='完成 '+stats.totals.completed+' 课 · 练习 '+stats.totals.attempts+' 次 · 错题 '+stats.totals.errors+' 次';
  if(!rs.length)list.append(el('p','muted','还没有棋谱，先开始一局。'));
  rs.forEach(r=>{const b=el('button','lesson-card');b.type='button';const info=el('div','grow');info.append(el('h3','',r.size+' 路 · '+(r.meta.mode==='ai'?'人机':'双人')),el('p','',r.moves+' 手 · '+new Date(r.updatedAt).toLocaleString('zh-CN')));b.append(el('span','lesson-num','↺'),info);b.addEventListener('click',()=>chooseHistory(r.id));list.append(b);});
  if(!historyGame){historyGame=game;historyMeta=meta;replayStep=game.moves.length;}
  renderReplay();
  const st=R.storageStatus();status(st.persistent?'本机保存已启用；未连接云端。':'浏览器存储不可用，仅本次会话有效，请导出备份。');
}
function chooseHistory(id){const r=R.loadGame(id);if(!r){status('该棋局无法读取。');return;}historyGame=r.game;historyMeta=r.meta;replayStep=r.game.moves.length;renderReplay();}
function renderReplay(){
  if(!historyGame)return;const root=$('replay');root.replaceChildren();
  const data=historyGame.serialize();data.moves=data.moves.slice(0,replayStep);const g=E.from(data);
  root.append(el('h3','','逐手复盘 · '+replayStep+' / '+historyGame.moves.length));
  const wrap=el('div','board-wrap');const target=el('div','board');target.id='replay-board';wrap.append(target);root.append(wrap);
  renderBoard(target,g,null);
  const row=el('div','row'),prev=el('button','btn','← 上一步'),next=el('button','btn','下一步 →'),resume=el('button','btn secondary','继续这局');
  prev.disabled=replayStep===0;next.disabled=replayStep===historyGame.moves.length;
  prev.onclick=()=>{replayStep--;renderReplay();};next.onclick=()=>{replayStep++;renderReplay();};
  resume.onclick=()=>{const r=R.loadGame(historyMeta.id);if(r){restore(r);setView('play');}else status('此棋局没有本机记录。');};row.append(prev,next,resume);root.append(row);
  const m=g.moves.at(-1);root.append(el('p','helper-text',m?colorName(m.color)+(m.pass?'停一手':'落在 '+point(m.x,m.y,g.size)+'，提 '+m.captured.length+' 子'):'初始局面'));
}
function selectedGame(){return historyGame||game;}
function selectedMeta(){return historyMeta||meta;}
function profileChange(){
  stopAI();R.setProfile($('profile').value);historyGame=null;historyMeta=null;lessonGame=null;
  const rec=R.load();if(rec)restore(rec);else ensureNew();
  const done=R.progress();lessonIndex=Math.max(0,L.lessons.findIndex(l=>!done.includes(l.id)));if(view==='learn')openLesson(lessonIndex);if(view==='history')renderHistory();
}
function init(){
  document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
  const p=$('profile');if(p){p.value=R.profile();p.addEventListener('change',profileChange);}
  ['board-size','mode','difficulty'].forEach(id=>$(id).addEventListener('change',()=>message('feedback','设置已选择，将在点击「开新一局」后生效；当前棋局不变。')));
  $('new-game').onclick=()=>{historyGame=null;historyMeta=null;ensureNew();};
  $('resume-game').onclick=()=>{const r=R.load();if(r)restore(r);else message('feedback','暂时没有本机棋谱。');};
  $('undo').onclick=()=>{stopAI();const n=meta.mode==='ai'&&game.turn===1?2:1;if(game.undo(n)){marked=null;selectedPoint=null;scoreShown=false;save();renderGame();message('feedback','已撤销上一轮。');scheduleAI();}};
  $('pass').onclick=()=>{if(isAITurn())return;const m=game.pass();if(m.ok)applied(m);};
  $('hint').onclick=()=>{if(isAITurn()||game.ended)return;const p=game.aiMove('hard');marked=p?[p]:[];renderGame();if(p){const v=game.preview(p.x,p.y);message('coach','可考虑 '+point(p.x,p.y,game.size)+'。'+(v.captured.length?'这里能提掉 '+v.captured.length+' 子。':'落子后棋串预计还有 '+v.liberties.length+' 口气；也请观察对方的危险棋串。')+' 这是本地启发式建议，不是专业棋力分析。');}else message('coach','没有合适的着点，可考虑停一手。');};
  $('scoring').onclick=showScore;
  $('lesson-hint').onclick=()=>{const l=L.lessons[lessonIndex];message('lesson-feedback',l.hint||'观察棋盘。');};
  $('lesson-next').onclick=nextLesson;
  $('share-code').onclick=()=>{$('transfer-code').value=R.encode(selectedGame(),selectedMeta());status('已生成棋局代码。手动复制给棋友。');};
  $('import-code').onclick=()=>{try{const {game:g}=R.decode($('transfer-code').value);if(!boardSizeValid(g.size))throw Error('请选择9、13或19路完整对局');stopAI();game=g;meta={id:R.newId(),mode:'local',level:'easy',humanColor:1};$('mode').value='local';$('board-size').value=String(g.size);$('difficulty').value='easy';marked=null;selectedPoint=null;scoreShown=false;save();historyGame=null;historyMeta=null;renderGame();setView('play');message('feedback','已导入棋谱。双方可继续落子，再到棋谱页生成新代码。','correct');}catch(e){status('导入失败：'+e.message);}};
  $('copy-prompt').onclick=async()=>{const t=R.prompt(selectedGame(),selectedMeta())+'\n\n本机学习档案摘要：'+JSON.stringify(R.stats());const ok=await R.copy(t);if(ok)status('已复制。粘贴到 ChatGPT，开始复盘。');else{$('transfer-code').value=t;status('剪贴板不可用；请手动复制文本。');}};
  $('export-sgf').onclick=()=>{R.download(R.exportSGF(selectedGame()),'棋语棋谱.sgf','text/plain');status('已发起 SGF 下载。');};
  $('export-json').onclick=()=>{R.download(R.exportJSON(selectedGame(),selectedMeta()),'棋语棋谱.json','application/json');status('已发起棋谱 JSON 下载。');};
  if($('export-data'))$('export-data').onclick=()=>{R.download(R.exportData(),'棋语学习档案.json','application/json');status('已发起完整学习档案下载。');};
  const rec=R.load(),done=R.progress();if(rec)restore(rec);else ensureNew();
  lessonIndex=Math.max(0,L.lessons.findIndex(l=>!done.includes(l.id)));setView((!rec||rec.game.moves.length===0)&&done.length<L.lessons.length?'learn':'play');
}
init();
})();
