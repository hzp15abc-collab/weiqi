/* Go school: local history, portable game records and explicit ChatGPT hand-off. */
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GoRecords = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';
  const STORE = 'weiqi.records.v1';
  const MAX_IMPORT = 4 * 1024 * 1024;
  const PROFILES = ['personal', 'family'];
  const emptyLearning = () => ({ active: null, completed: [], lessons: {} });
  const fresh = () => ({version: 2, games: [], profile: 'personal', profiles: {personal:emptyLearning(), family:emptyLearning()}});
  let memory = fresh(), memoryOnly = false;
  const profileKey = p => PROFILES.includes(p) ? p : 'personal';
  function migrate(data) {
    if (!data || !Array.isArray(data.games)) return fresh();
    if (data.version === 2 && data.profiles && PROFILES.every(p=>data.profiles[p] && Array.isArray(data.profiles[p].completed))) return data;
    const next = fresh();
    next.games = data.games.map(r=>({...r,meta:{...r.meta,profile:'personal'}}));
    next.profiles.personal.completed = Array.isArray(data.completed) ? data.completed.slice() : [];
    next.profiles.personal.active = data.active || null;
    return next;
  }
  const clone = value => JSON.parse(JSON.stringify(value));
  function state() {
    if (!memoryOnly) {
      try {
        const raw = root.localStorage && root.localStorage.getItem(STORE);
        if (raw) { memory = migrate(JSON.parse(raw)); return clone(memory); }
      } catch (_) { memoryOnly = true; }
    }
    return clone(memory);
  }
  function write(data) {
    memory = clone(data);
    try {
      if (!root.localStorage) throw new Error('localStorage unavailable');
      root.localStorage.setItem(STORE, JSON.stringify(data));
      memoryOnly = false;
      return true;
    } catch (_) { memoryOnly = true; return false; }
  }
  function storageStatus() {
    if (memoryOnly) return {persistent:false,mode:'memory'};
    try {
      const storage = root.localStorage;
      if (!storage) throw new Error('localStorage unavailable');
      storage.setItem(STORE+'.check', '1'); storage.removeItem(STORE+'.check');
      return {persistent:true,mode:'local'};
    } catch (_) { return {persistent:false,mode:'memory'}; }
  }
  function engine() {
    return root.GoEngine || (typeof require === 'function' ? require('./engine.js') : null);
  }
  function newId() {
    if (root.crypto && typeof root.crypto.randomUUID === 'function') return root.crypto.randomUUID();
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 11);
  }
  function cleanMeta(meta) {
    const safe = {};
    for (const key of ['id', 'title', 'mode', 'level', 'difficulty', 'humanColor', 'lessonId', 'notes', 'createdAt', 'profile']) {
      if (meta && ['string','number','boolean'].includes(typeof meta[key])) safe[key] = typeof meta[key] === 'string' ? meta[key].slice(0, 500) : meta[key];
    }
    return safe;
  }
  function position(game) {
    if (!game || typeof game.serialize !== 'function') throw new Error('缺少有效棋局');
    const serialized = game.serialize();
    return typeof serialized === 'string' ? JSON.parse(serialized) : serialized;
  }
  function rebuild(data) {
    const E = engine();
    if (!E || typeof E.from !== 'function') throw new Error('围棋规则引擎未加载');
    if (!data || !Number.isInteger(data.size) || data.size < 3 || data.size > 19) throw new Error('无效棋盘尺寸');
    if (!Array.isArray(data.moves) || data.moves.length > 5000) throw new Error('棋谱步数异常');
    return E.from(data);
  }
  function normalize(record) {
    if (!record) return null;
    try { return { id: record.id, game: rebuild(record.data), meta: cleanMeta(record.meta), updatedAt: record.updatedAt, createdAt: record.createdAt }; }
    catch (_) { return null; }
  }
  function profile() { return profileKey(state().profile); }
  function setProfile(p) {
    if (!PROFILES.includes(p)) throw new Error('未知学习身份');
    const s = state(); s.profile = p; write(s); return p;
  }
  function save(game, meta = {}) {
    const s = state(), p = profileKey(meta.profile || s.profile), learner = s.profiles[p];
    const proposed = meta.id || learner.active;
    const collision = s.games.some(r=>r.id===proposed && profileKey(r.meta?.profile)!==p);
    const id = proposed && !collision ? proposed : newId();
    const old = s.games.find(r => r.id === id);
    const now = new Date().toISOString();
    const record = { id, data: position(game), meta: cleanMeta({...old?.meta, ...meta, id, profile:p}), createdAt: old?.createdAt || now, updatedAt: now };
    const mine = [record, ...s.games.filter(r => r.id!==id && profileKey(r.meta?.profile)===p)];
    s.games = [...mine, ...s.games.filter(r=>profileKey(r.meta?.profile)!==p)];
    learner.active = id;
    write(s);
    return id;
  }
  function load(p = profile()) {
    const s = state(); p = profileKey(p);
    const mine = s.games.filter(r=>profileKey(r.meta?.profile)===p);
    return normalize(mine.find(r => r.id === s.profiles[p].active) || mine[0]);
  }
  function list(p = profile()) {
    p = profileKey(p);
    return state().games.filter(r=>profileKey(r.meta?.profile)===p).map(r => ({ id: r.id, meta: cleanMeta(r.meta), size: r.data.size, moves: Array.isArray(r.data.moves) ? r.data.moves.length : null, createdAt: r.createdAt, updatedAt: r.updatedAt }));
  }
  function loadGame(id, p = profile()) { return normalize(state().games.find(r => r.id === id && profileKey(r.meta?.profile)===profileKey(p))); }
  function remove(id, p = profile()) {
    const s = state(); p = profileKey(p);
    s.games = s.games.filter(r => r.id !== id || profileKey(r.meta?.profile)!==p);
    if (s.profiles[p].active === id) s.profiles[p].active = s.games.find(r=>profileKey(r.meta?.profile)===p)?.id || null;
    return write(s);
  }
  function progress(p = profile()) { return state().profiles[profileKey(p)].completed.slice(); }
  function validLesson(id) { return /^(?!__proto__$|constructor$|prototype$)[a-zA-Z0-9_-]{1,128}$/.test(String(id)); }
  function complete(lessonId, p = profile()) {
    if (typeof lessonId !== 'string' && typeof lessonId !== 'number') return progress(p);
    if (!validLesson(lessonId)) return progress(p);
    const s = state(), learner = s.profiles[profileKey(p)];
    if (!learner.completed.includes(lessonId)) { learner.completed.push(lessonId); write(s); }
    return learner.completed.slice();
  }
  function attempt(lessonId, correct, details = {}, p = profile()) {
    if (!validLesson(lessonId) || typeof correct !== 'boolean') throw new Error('无效练习记录');
    const s = state(), learner = s.profiles[profileKey(p)], id = String(lessonId);
    const entry = Object.hasOwn(learner.lessons,id) ? learner.lessons[id] : {attempts:0,correct:0,errors:0,lastAt:null,recent:[]};
    entry.attempts++; entry[correct?'correct':'errors']++; entry.lastAt = new Date().toISOString();
    const recent = {correct,at:entry.lastAt};
    for (const k of ['x','y','reason']) if (typeof details?.[k] === 'number' || typeof details?.[k] === 'string') recent[k] = typeof details[k]==='string'?details[k].slice(0,200):details[k];
    entry.recent = [...(entry.recent || []), recent].slice(-10);
    learner.lessons[id] = entry;
    write(s); return clone(entry);
  }
  function stats(p = profile()) {
    const learner = state().profiles[profileKey(p)];
    const totals = {attempts:0,correct:0,errors:0,completed:learner.completed.length};
    Object.values(learner.lessons).forEach(x=>{for (const key of ['attempts','correct','errors']) totals[key] += x[key] || 0;});
    return {completed:learner.completed.slice(),lessons:clone(learner.lessons),totals};
  }
  function resetActive(p = profile()) { const s = state(); s.profiles[profileKey(p)].active = null; return write(s); }
  function exportData(p = profile()) {
    p = profileKey(p); const s = state();
    return JSON.stringify({format:'weiqi-school-learning',version:2,profile:p,exportedAt:new Date().toISOString(),learning:stats(p),games:s.games.filter(r=>profileKey(r.meta?.profile)===p)},null,2);
  }
  function exportJSON(game, meta = {}) {
    return JSON.stringify({ format: 'weiqi-school', version: 1, exportedAt: new Date().toISOString(), metadata: cleanMeta(meta), game: position(game) }, null, 2);
  }
  function exportSGF(game) {
    if (!game || typeof game.sgf !== 'function') throw new Error('无法导出棋谱');
    return game.sgf();
  }
  function importJSON(text) {
    if (typeof text !== 'string' || text.length > MAX_IMPORT) throw new Error('棋谱文件过大或格式不正确');
    const json = JSON.parse(text);
    if (json.format !== 'weiqi-school' || json.version !== 1) throw new Error('不支持的棋谱版本');
    return { game: rebuild(json.game), meta: cleanMeta(json.metadata) };
  }
  const COLS = 'ABCDEFGHJKLMNOPQRST';
  function boardText(game) {
    const n = game.size;
    const board = game.board;
    let out = '   ' + COLS.slice(0, n).split('').join(' ');
    for (let y = 0; y < n; y++) {
      out += '\n' + String(n-y).padStart(2) + ' ' + Array.from({length:n}, (_, x) => ['·','●','○'][board[y*n+x]] || '?').join(' ');
    }
    return out;
  }
  function prompt(game, meta = {}) {
    const lines = Array.from(game.moves || []).map((m, i) => {
      const side = m.color === 1 ? '黑' : '白';
      const point = m.pass ? '停着' : `${COLS[m.x]}${game.size-m.y}`;
      return `${i+1}. ${side}${point}${m.captured?.length ? '（提'+m.captured.length+'子）' : ''}`;
    });
    return [
      '你是一名循循善诱的围棋教练。我是零基础学习者，请用简体中文、通俗比喻与小步教学。',
      '下面是围棋学堂导出的真实棋盘与完整落子记录，规则为面积数子、禁止自杀、位置超级劫。坐标从左至右 A–T（跳过 I），从下向上 1–N。',
      '请优先核对棋谱与当前棋盘是否一致；如发现矛盾先说明，不要编造落子或棋力判断。',
      '1. 告诉我现在轮到谁、局面中有哪些危险棋块（只剩1口气）、为什么。',
      '2. 优先讲清当前最重要的一条规则或战术；给出最多3个合法候选点及其原因。',
      '3. 先让我思考或选择，再给答案；不要直接用复杂术语或声称获得专业引擎胜率。',
      `棋盘：${game.size}路；贴目：${game.komi}；轮到：${game.turn===1?'黑棋':'白棋'}；状态：${game.ended?'终局':'进行中'}；模式：${meta.mode || '未指定'}`,
      '当前局面（●黑，○白，·空）：', boardText(game),
      '落子历史：', lines.length ? lines.join('\n') : '尚未落子',
      'SGF 棋谱：', exportSGF(game)
    ].join('\n');
  }
  async function copy(text) {
    try {
      if (root.navigator?.clipboard?.writeText) { await root.navigator.clipboard.writeText(text); return true; }
    } catch (_) { /* Safari file/HTTP fallback */ }
    if (!root.document?.body) return false;
    const area = root.document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;inset:0;opacity:0;pointer-events:none;';
    root.document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, area.value.length);
    let ok = false;
    try { ok = !!root.document.execCommand('copy'); } catch (_) {}
    area.remove();
    return ok;
  }
  function download(text, filename = 'weiqi.json', mime = 'application/json') {
    const blob = new Blob([text], {type: mime});
    const url = root.URL.createObjectURL(blob);
    const a = root.document.createElement('a');
    a.href = url; a.download = filename;
    root.document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => root.URL.revokeObjectURL(url), 30000);
  }
  async function share(game, meta = {}) {
    const content = exportJSON(game, meta);
    const name = `weiqi-${new Date().toISOString().slice(0,10)}.json`;
    try {
      if (root.navigator?.share && typeof File !== 'undefined') {
        const files = [new File([content], name, { type: 'application/json' })];
        if (!root.navigator.canShare || root.navigator.canShare({ files })) {
          await root.navigator.share({ files, title: '围棋棋谱' }); return true;
        }
      }
    } catch (e) { if (e?.name === 'AbortError') return false; }
    download(content, name); return true;
  }
  function encode(game, meta = {}) {
    const bytes = new TextEncoder().encode(JSON.stringify({ format:'weiqi-school', version:1, game:position(game), metadata:cleanMeta(meta) }));
    let binary = '';
    for (let i=0;i<bytes.length;i++) binary += String.fromCharCode(bytes[i]);
    return 'WQ1.' + btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  }
  function decode(code) {
    code = String(code).trim();
    if (!code.startsWith('WQ1.') || code.length > MAX_IMPORT) throw new Error('无效对局码');
    let binary;
    try { binary = atob(code.slice(4).replaceAll('-','+').replaceAll('_','/')); }
    catch (_) { throw new Error('对局码损坏'); }
    return importJSON(new TextDecoder().decode(Uint8Array.from(binary, c=>c.charCodeAt(0))));
  }
  return Object.freeze({load, save, list, remove, loadGame, progress, complete, attempt, stats, profile, setProfile, storageStatus, exportData, resetActive, newId, exportJSON, importJSON, exportSGF, prompt, boardText, copy, download, share, encode, decode});
});
