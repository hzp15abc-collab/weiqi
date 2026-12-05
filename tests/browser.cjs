'use strict';
// Real Chromium integration, optional locally; CI installs pinned Playwright.
const { chromium }=require('playwright');
const { spawn }=require('node:child_process');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
  const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'8088'},stdio:'ignore'});
  let browser;
  try{
    for(let i=0;i<40;i++){try{if((await fetch('http://127.0.0.1:8088')).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
    browser=await chromium.launch({headless:true});
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:8088');
    await page.locator('#view-learn').waitFor({state:'visible'});
    assert.match(await page.locator('#lesson-title').innerText(),/交叉点/);
    await page.locator('#lesson-board [data-x="0"][data-y="0"]').click();
    assert.match(await page.locator('#lesson-feedback').getAttribute('class'),/wrong/);
    await page.locator('#lesson-board [data-x="5"][data-y="4"]').click();
    assert.match(await page.locator('#lesson-feedback').getAttribute('class'),/correct/);
    assert.match(await page.locator('#lesson-progress').innerText(),/1 \/ 24/);
    await page.locator('#lesson-next').click();
    assert.match(await page.locator('#lesson-title').innerText(),/气/);
    await page.locator('.main-tabs [data-view="play"]').click();
    await page.locator('#mode').selectOption('local');
    await page.locator('#new-game').click();
    await page.locator('#board [data-x="2"][data-y="2"]').click();
    await page.locator('#board [data-x="3"][data-y="2"]').click();
    assert.match(await page.locator('#move-count').innerText(),/2/);
    await page.locator('#undo').click();
    assert.match(await page.locator('#move-count').innerText(),/1/);
    await page.reload();
    await page.locator('#view-play').waitFor({state:'visible'});
    assert.match(await page.locator('#move-count').innerText(),/1/);
    await page.locator('.main-tabs [data-view="history"]').click();
    await page.locator('#share-code').click();
    assert.match(await page.locator('#transfer-code').inputValue(),/^WQ1\./);
    await page.locator('#import-code').click();
    await page.locator('#view-play').waitFor({state:'visible'});
    assert.match(await page.locator('#move-count').innerText(),/1/);
    await page.locator('#mode').selectOption('ai');
    await page.locator('#difficulty').selectOption('medium');
    await page.locator('#new-game').click();
    await page.locator('#board [data-x="4"][data-y="4"]').click();
    await page.waitForFunction(()=>document.querySelector('#move-count').textContent.includes('2'));
    await page.reload();
    assert.equal(await page.locator('#difficulty').inputValue(),'medium');
    await page.locator('#profile').selectOption('family');
    await page.locator('.main-tabs [data-view="history"]').click();
    assert.match(await page.locator('#learning-summary').innerText(),/完成 0 课/);
    await page.locator('#profile').selectOption('personal');
    assert.match(await page.locator('#learning-summary').innerText(),/完成 1 课/);
    for(const width of [320,390,768,1440]){
      await page.setViewportSize({width,height:844});
      for(const tab of ['play','learn','history']){
        await page.locator('.main-tabs [data-view="'+tab+'"]').click();
        const dims=await page.evaluate(()=>({w:document.documentElement.scrollWidth,v:document.documentElement.clientWidth}));
        assert.ok(dims.w<=dims.v+1,'horizontal overflow width '+width+' tab '+tab+': '+JSON.stringify(dims));
      }
    }
    await page.setViewportSize({width:390,height:844});
    fs.mkdirSync('test-results',{recursive:true});
    await page.locator('.main-tabs [data-view="learn"]').click();await page.screenshot({path:'test-results/mobile-learning.png',fullPage:true});
    await page.locator('.main-tabs [data-view="play"]').click();await page.screenshot({path:'test-results/mobile-play.png',fullPage:true});
    assert.deepEqual(errors,[]);
    console.log('PASS: real Chromium: course, wrong/correct feedback, undo, reload, local/AI, transfer, profile isolation, 4 responsive widths.');
  }finally{if(browser)await browser.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
