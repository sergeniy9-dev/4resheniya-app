import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('artifacts',{recursive:true});
const b=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
 const p=await b.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(60000);await p.evaluateOnNewDocument(()=>{window.__VISION_ISOLATED_QA__=true;});await p.setViewport({width:1200,height:850});
 const click=async s=>{await p.waitForSelector(s,{visible:true});await p.click(s);};const probe=()=>p.evaluate(()=>window.windowProbe());const saved=()=>p.evaluate(()=>window.windowSaved());
 await p.goto('http://127.0.0.1:5174/scripts/window-consistency-qa.html',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.windowProbe?.().frames.length===1);const initial=await saved();
 await click('[data-testid="window-add"]');await p.waitForFunction(()=>window.windowProbe().frames.length===2);const added=await saved();const full=await probe();assert.deepEqual(full.glazing.sort(),['qa-window','qa-window-two']);
 for(const mode of ['walk','environment','isolated','top','orbit']){await click(`[data-mode="${mode}"]`);await p.waitForSelector(`[data-selected-mode="${mode}"]`);await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await p.waitForFunction(()=>window.windowProbe().frames.length===2);const next=await probe();assert.deepEqual(next.frames,full.frames,`Same window geometry in ${mode}`);assert.deepEqual(next.glazing.sort(),full.glazing.sort());assert.deepEqual(await saved(),added);}
 await p.screenshot({path:'artifacts/windows-common-views.png'});await click('[data-testid="window-resize"]');await p.waitForFunction(()=>window.windowProbe().frames.find(f=>f.openingId==='qa-window').width===1.6);const resized=await saved();
 await click('[data-mode="plan"]');await p.waitForSelector('#pe-title');await p.waitForFunction(()=>window.windowProbe().frames.length===2&&window.windowProbe().frames.find(f=>f.openingId==='qa-window').width===1.6);assert.deepEqual(await saved(),resized);await p.screenshot({path:'artifacts/windows-plan-preview.png'});await p.$$eval('.pe-header button',bs=>bs.find(e=>e.textContent.includes('Вернуться')).click());await p.waitForFunction(()=>!document.querySelector('#pe-title'));
 await click('[data-mode="cut"]');await p.waitForFunction(()=>window.windowProbe().frames.length<2||window.windowProbe().frames.some(f=>f.clipped));assert.deepEqual(await saved(),resized,'Cutaway must not change window records');await click('[data-mode="orbit"]');await p.waitForFunction(()=>window.windowProbe().frames.length===2);await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.windowProbe?.().frames.length===2);assert.deepEqual(await saved(),resized);assert.deepEqual(errors,[]);assert.equal(initial.projects[initial.activePlanId].geometry.openings.length,1);
 console.log('PASS windows: insertion and resize, exactly one frame/glazing per opening in orbit/tour/environment/isolated/top/plan preview, explicit cutaway and saved reload');
}finally{await b.close();}
