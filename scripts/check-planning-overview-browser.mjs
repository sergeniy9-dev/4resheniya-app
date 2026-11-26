import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('artifacts',{recursive:true});
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000);
 await page.evaluateOnNewDocument(()=>{window.__VISION_ISOLATED_QA__=true;});
 await page.setViewport({width:1600,height:1000});
 const click=async s=>{await page.$eval(s,e=>e.scrollIntoView({block:'center'}));await page.click(s);};
 const snap=()=>page.evaluate(()=>JSON.stringify(window.planningSaved()));
 await page.goto('http://127.0.0.1:5174/scripts/planning-overview-qa.html');await page.waitForSelector('.welcome-primary');await click('.welcome-primary');
 await page.waitForFunction(()=>window.planningProbe?.().walls.some(w=>w.display<3)&&window.planningProbe().floors.length===7).catch(async error=>{console.log(await page.evaluate(()=>({probe:window.planningProbe?.(),sceneError:document.querySelector('.vw-scene-error')?.textContent,scene:document.querySelector('[data-testid="workspace-scene"]')?.dataset.openOverview,alerts:[...document.querySelectorAll('[role="alert"]')].map(e=>e.textContent)})));console.log({errors});await page.screenshot({path:'artifacts/planning-overview-failure.png'});throw error;});
 const saved=await snap(),p=await page.evaluate(()=>window.planningProbe());
 assert.equal((await page.$$('[data-testid="open-climate"]')).length,0);assert.equal((await page.$$('[data-testid="air-card"]')).length,0);
 assert.equal(await page.$eval('[data-testid="air-mode-interior"]',e=>e.getAttribute('aria-pressed')),'true');assert.equal(p.ceilings.length,0);
 assert.ok(p.windows.length>=2);assert.ok(p.walls.every(w=>w.height===3&&w.mapped));assert.ok(p.walls.some(w=>w.display===3));
 assert.ok(p.floors.every(f=>Math.abs(f.screen.ndc[0])<1&&Math.abs(f.screen.ndc[1])<1));
 await click('.air-hidden-toggle');assert.equal(await page.$eval('[data-testid="finish-preview"]',e=>e.getAttribute('aria-pressed')),'false');await click('[data-testid="air-mode-interior"]');assert.equal(await page.$eval('[aria-label="Режим монтажной видимости"]',e=>e.value),'finish');
 // Idle overview must sleep, but keyboard pan and real orbit must wake it up.
 await new Promise(r=>setTimeout(r,500));const idle=await page.evaluate(()=>window.planningProbe().frames);await new Promise(r=>setTimeout(r,500));assert.ok((await page.evaluate(()=>window.planningProbe().frames))-idle<=3);
 const beforePan=await page.evaluate(()=>window.planningProbe().camera);await page.keyboard.down('KeyA');await new Promise(r=>setTimeout(r,300));await page.keyboard.up('KeyA');assert.notDeepEqual(await page.evaluate(()=>window.planningProbe().camera),beforePan);await click('[aria-label="Показать всю квартиру"]');
 await page.waitForFunction(before=>window.planningProbe().camera.every((v,i)=>Math.abs(v-before[i])<.01),{},beforePan);
 const beforeOrbit=await page.evaluate(()=>window.planningProbe().camera);await page.mouse.move(900,310);await page.mouse.down();await page.mouse.move(1100,330,{steps:12});await page.mouse.up();assert.notDeepEqual(await page.evaluate(()=>window.planningProbe().camera),beforeOrbit);await click('[aria-label="Показать всю квартиру"]');
 await page.screenshot({path:'artifacts/planning-overview-desktop.png'});
 await click('[data-testid="open-overview"]');await page.waitForFunction(()=>window.planningProbe().ceilings.length===7&&window.planningProbe().walls.every(w=>w.display===3));
 await click('[data-testid="open-overview"]');await page.waitForFunction(()=>window.planningProbe().ceilings.length===0&&window.planningProbe().walls.some(w=>w.display<3));
 // Pick a real floor in WebGL; a display cut must not break the existing inspector.
 let picked=false;
 for(const f of p.floors){await page.mouse.click(f.screen.x,f.screen.y);if(await page.$('[data-testid="floor-layer-ribbon"]')){picked=true;break;}}
 assert.ok(picked,'At least one actual floor must be selectable through the open model');
 await click('[aria-label="Закрыть инспектор"]');
 await page.$$eval('.vw-tool-rail button',bs=>bs.find(b=>b.textContent==='Выбор').click());
 await click('[data-testid="project-more-tools"] summary');assert.ok(await page.$eval('[data-testid="project-more-tools"]',e=>e.open));
 assert.deepEqual(await page.$$eval('[data-testid="project-more-tools"] button',bs=>bs.map(b=>b.textContent.trim())),['Слои и трассы','Отчёты','Работы','Проекты']);
 await page.keyboard.press('Escape');
 await click('[data-testid="air-mode-air"]');await page.waitForSelector('[data-testid="air-card"]');await page.waitForSelector('canvas[tabindex="0"]');
 assert.equal(await page.$eval('[data-testid="workspace-scene"]',e=>e.dataset.openOverview),'false');
 await click('[data-testid="air-open-calculation"]');await page.waitForSelector('[data-testid="climate-status"]');await click('[aria-label="Закрыть расчёт климата"]');
 await click('[data-testid="air-mode-interior"]');await page.waitForSelector('[data-testid="air-card"]',{hidden:true});
 await page.$$eval('.vw-mode-nav button',bs=>bs.find(b=>b.textContent==='Проект').click());
 await page.waitForFunction(()=>window.planningProbe().walls.some(w=>w.display<3));assert.equal(await snap(),saved);
 await page.setViewport({width:390,height:844});await page.waitForFunction(()=>window.planningProbe().canvas.width<400);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 const controls=await page.$$eval('[data-testid="air-mode-interior"],[data-testid="air-mode-air"],[data-testid="air-mode-heat"],[data-testid="open-overview"]',es=>es.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,right:r.right,y:r.y,bottom:r.bottom};}));
 assert.ok(controls.every(r=>r.x>=0&&r.right<=390&&r.y>=0&&r.bottom<=844));
 assert.equal(await page.$eval('.vw-scene-tools',e=>getComputedStyle(e).display),'none','Mobile scene tools are explicit');
 await click('[aria-label="Настройки 3D-вида"]');await page.waitForSelector('.vw-scene-tools.is-open');
 for(const selector of ['[data-testid="open-overview"]','[data-testid="equipment-edit-3d"]','[data-testid="hidden-route-browser"]']){
  await page.$eval(selector,e=>e.scrollIntoView({block:'center'}));
  assert.ok(await page.$eval(selector,e=>{const r=e.getBoundingClientRect();return r.x>=0&&r.right<=innerWidth&&r.height>=40&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),'Mobile scene action must be reachable');
 }
 await click('.vw-environment-toggle');await page.waitForSelector('.vw-world-controls.is-open');await click('.vw-environment-toggle');
 await click('[aria-label="Закрыть настройки вида"]');
 await page.screenshot({path:'artifacts/planning-overview-mobile.png'});
 await page.reload();await page.waitForSelector('.welcome-primary');await click('.welcome-primary');await page.waitForFunction(()=>window.planningProbe?.().walls.some(w=>w.display<3));
 assert.equal((await page.$$('[data-testid="air-card"]')).length,0);assert.equal(await snap(),saved);assert.deepEqual(errors,[]);
 console.log('PASS actual planning overview: cut wall meshes, preserved full model, visible floors/picking, window frames, ceilings restored, explicit air-only entry, contextual calculation, compact tools, read-only reload and 390px controls');
}finally{await browser.close();}
