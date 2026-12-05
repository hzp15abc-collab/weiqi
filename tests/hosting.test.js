'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
test('Firebase hosting build is self-contained and excludes private/development files',()=>{
  const base=path.resolve(__dirname,'..'), cfg=JSON.parse(fs.readFileSync(path.join(base,'firebase.json')));
  assert.equal(cfg.hosting.public,'dist'); execFileSync(process.execPath,['scripts/build-hosting.cjs'],{cwd:base});
  const actual=fs.readdirSync(path.join(base,'dist')).sort();
  assert.deepEqual(actual,['app.js','engine.js','index.html','lessons.js','records.js','styles.css']);
  const html=fs.readFileSync(path.join(base,'dist','index.html'),'utf8');
  for(const m of html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g))assert.ok(actual.includes(m[1]),m[1]+' not in dist');
});
