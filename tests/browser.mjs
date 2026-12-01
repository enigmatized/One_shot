import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir, readFile, access } from 'node:fs/promises';
import assert from 'node:assert/strict';
const port=4175;
const base=`http://127.0.0.1:${port}`;
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:String(port)},stdio:'pipe'});
const errors=[];let browser;
try {
  for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
  let executablePath=process.env.CHROME_PATH;
  if(!executablePath){try{await access('/usr/bin/google-chrome');executablePath='/usr/bin/google-chrome';}catch{}}
  browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
  await mkdir('test-results',{recursive:true});
  const page=await browser.newPage({viewport:{width:1440,height:1050},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))errors.push(`HTTP ${r.status()}: ${r.url()}`);});
  const go=async hash=>{await page.goto(base+'/'+hash);await page.locator('main h1').waitFor();};
  const overflow=async(label)=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`Horizontal overflow: ${label}`);
  await go('#map');
  assert.equal(await page.locator('.chapter-top').count(),5);
  assert.equal(await page.locator('.branch-node').count(),10);
  await page.screenshot({path:'test-results/map-desktop.png',fullPage:true});
  await overflow('desktop map');
  await page.getByRole('link',{name:'Start the story'}).click();
  await page.locator('#cover-canvas').waitFor();
  await page.getByRole('button',{name:'Pause',exact:true}).click();
  await page.screenshot({path:'test-results/cover-desktop.png',fullPage:true});
  await page.getByRole('link',{name:'Understand RMSPE'}).click();
  assert(page.url().includes('from=cover'));
  await page.locator('#metric-actual').fill('10');await page.locator('#metric-pred').fill('20');
  assert((await page.locator('#metric-result').textContent()).includes('100.0%'));
  await page.getByRole('link',{name:'Investigate stock 11'}).click();
  await page.getByRole('link',{name:'Return to slide 1'}).click();
  assert(page.url().endsWith('#slide/cover'));
  await page.keyboard.press('ArrowRight');await page.locator('h1').filter({hasText:'After the first tree'}).waitFor();
  await page.getByRole('link',{name:'Why hold out whole stocks?'}).click();
  await page.getByRole('button',{name:'Fold 3'}).click();
  assert((await page.locator('#fold-reading').textContent()).includes('Predict fold 3'));
  await page.getByRole('link',{name:'Return to slide 2'}).click();
  assert(page.url().endsWith('#slide/scoreboard'));
  const slides=JSON.parse(await readFile('site/assets/slides.json','utf8'));
  for(const slide of slides){
    await go(`#slide/${slide.id}`);
    assert.equal(await page.locator('.branch-chip').count()>0,true,`No branch for ${slide.id}`);
    await page.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.complete?null:new Promise(resolve=>{img.onload=resolve;img.onerror=resolve;}))));
    assert(await page.locator('img').evaluateAll(imgs=>imgs.every(img=>img.naturalWidth>0)),`Broken chart in ${slide.id}`);
    await overflow(`desktop ${slide.id}`);
    if(['windows','featurestested','featurestested2','specialists','blendmix','nexttime'].includes(slide.id))await page.screenshot({path:`test-results/${slide.id}-desktop.png`,fullPage:true});
  }
  await go('#deep/blend?from=blendmix');
  await page.locator('#blend-regime').selectOption('2');
  assert((await page.locator('#weight-reading').textContent()).includes('Specialists 67%'));
  await go('#deep/estimate?from=difficulty');
  await page.locator('#bootstrap-set').selectOption('86');
  assert((await page.locator('#bootstrap-summary').textContent()).includes('0.2345'));
  await go('#slide/scoreboard');
  await page.locator('.slide-body img').click();
  assert(await page.locator('dialog').isVisible());await page.keyboard.press('Escape');await page.locator('dialog').waitFor({state:'detached'});
  await go('#explore/paths?from=windows');
  await page.screenshot({path:'test-results/lab-desktop.png',fullPage:true});
  const before=await page.locator('#lab-canvas').screenshot();
  await page.locator('#lab-yaw').fill('65');
  assert.notEqual((await page.locator('#lab-canvas').screenshot()).toString('base64'),before.toString('base64'),'Rotation must update canvas');
  await page.locator('#lab-regime').selectOption('2');
  assert((await page.locator('#selected-path').textContent()).includes('WILD WINDOW'));
  await page.locator('#lab-mode').selectOption('2d');assert(await page.locator('#lab-yaw').isDisabled());
  await page.locator('#lab-selected').fill('0');assert((await page.locator('#selected-path').textContent()).includes('1 /'));
  await page.getByRole('link',{name:'Return to slide 5'}).click();assert(page.url().endsWith('#slide/windows'));
  await page.setViewportSize({width:390,height:844});
  await go('#map');await overflow('mobile map');await page.screenshot({path:'test-results/map-mobile.png',fullPage:true});
  for(const slide of slides){await go(`#slide/${slide.id}`);await overflow(`mobile ${slide.id}`);if(['windows','featurestested','featurestested2','specialists','nexttime'].includes(slide.id))await page.screenshot({path:`test-results/${slide.id}-mobile.png`,fullPage:true});}
  for(const id of ['validation','rmspe','stock11','features','experiments','blend','nested','estimate']){await go(`#deep/${id}?from=scoreboard`);await overflow(`mobile deep ${id}`);}
  await go('#explore/paths');await overflow('mobile lab');await page.screenshot({path:'test-results/lab-mobile.png',fullPage:true});
  await page.emulateMedia({reducedMotion:'reduce'});await go('#slide/cover');assert.equal(await page.locator('#cover-pause').textContent(),'Replay');await page.screenshot({path:'test-results/cover-mobile.png',fullPage:true});
  await go('#deep/missing');assert((await page.locator('h1').textContent()).includes('isn’t here'));
  assert.deepEqual(errors,[],'Browser/runtime/asset failures');
  console.log('Passed: all 24 slides at desktop/mobile; all 8 branches; return navigation; keyboard; real controls; 3D/2D; chart zoom; reduced motion; missing route.');
} finally {await browser?.close();server.kill('SIGTERM');}
