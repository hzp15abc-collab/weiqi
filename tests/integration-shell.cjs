'use strict';
// Validate that all shipped browser assets and markup contracts exist.
// This is source-level validation, not a screenshot or real-browser test.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const read=n=>fs.readFileSync(path.join(root,n),'utf8');
const html=read('index.html');
const app=read('app.js');
assert(/name="viewport"[^>]*width=device-width/.test(html),'mobile viewport missing');
assert(/lang="zh-CN"/.test(html),'language missing');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(new Set(ids).size,ids.length,'duplicate HTML id');
for(const id of ['board','lesson-board','history','transfer-code','profile','mode','board-size','difficulty','hint','undo','pass','new-game','feedback','lesson-progress','lesson-feedback','lesson-next','lesson-hint','copy-prompt','export-json','export-sgf','learning-summary','export-data','record-status'])assert(ids.includes(id),'missing important UI id: '+id);
for(const n of ['engine.js','lessons.js','records.js','app.js','styles.css'])assert(fs.statSync(path.join(root,n)).size>50,'missing asset '+n);
for(const n of ['engine.js','lessons.js','records.js','app.js'])assert(html.includes('src="'+n+'"'),'missing script reference '+n);
assert(html.indexOf('src="app.js"')>html.indexOf('src="records.js"'),'application boot order');
assert(/不是自动联网对弈/.test(html),'remote mode claim is unclear');
assert(/当前浏览器/.test(html),'local storage scope is unclear');
const css=read('styles.css');
assert(css.includes('prefers-reduced-motion'),'reduced-motion not supported');
assert(css.includes('@media'),'responsive css missing');
assert(css.includes('touch-action'),'mobile touch action unspecified');
for(const m of app.matchAll(/(?:getElementById|\$)\(\s*['"]([^'"]+)['"]\s*\)/g)){
 const id=m[1];
 if(!/^[\w-]+$/.test(id))continue;
 if(!ids.includes(id))console.warn('Check dynamic id reference:',id);
}
console.log('PASS: mobile viewport, script load order, all required IDs/assets, local storage scope, honest remote wording, responsive/reduced-motion CSS');
