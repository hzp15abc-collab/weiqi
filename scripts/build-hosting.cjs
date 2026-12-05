'use strict';
// Deliberate allowlist: only public runtime assets, never tests/docs/credentials.
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const out=path.join(root,'dist');
const assets=['index.html','styles.css','engine.js','lessons.js','records.js','app.js'];
fs.mkdirSync(out,{recursive:true});
for(const e of fs.readdirSync(out)){if(!assets.includes(e))fs.rmSync(path.join(out,e),{recursive:true,force:true});}
for(const f of assets)fs.copyFileSync(path.join(root,f),path.join(out,f));
console.log('Hosting build ready: '+assets.length+' public files.');
