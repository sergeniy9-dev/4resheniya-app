import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try {
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000);
 await page.setViewport({width:1440,height:1000});await page.goto('http://127.0.0.1:5174/scripts/shower-floor-qa.html',{waitUntil:'networkidle0'});
 await page.waitForFunction(()=>window.showerFloorProbe&&window.showerFloorQA);await page.$eval('.shower-editor',e=>e.open=true);
 const state=()=>page.evaluate(()=>window.showerFloorQA());
 const click=async selector=>{await page.$eval(selector,e=>e.scrollIntoView({block:'center'}));await page.click(selector);};
 const saved=(await state()).project,roomId=saved.finishes.showerAssemblies[0].surfaceId;
 assert.ok((await page.evaluate(()=>window.showerFloorProbe())).floorHits.length>0,'Legacy above-floor retains ordinary floor');
 await click('.shower-editor input[value="replace-room-floor"]');
 assert.deepEqual((await state()).project,saved,'Mode change and section preview only edit a draft');
 assert.ok((await page.evaluate(()=>window.showerFloorProbe())).floorHits.length>0,'No 3D cut before saving');
 assert.match(await page.$eval('[data-testid="shower-floor-consequences"]',e=>e.textContent),/исключается 1 м²/);
 assert.ok(await page.$('[data-testid="shower-floor-section"]'));
 await page.$$eval('.shower-editor button',bs=>bs.find(b=>b.textContent==='Отменить изменения душевой').click());
 assert.equal(await page.$eval('input[value="above-floor"]',e=>e.checked),true);
 await click('.shower-editor input[value="replace-room-floor"]');
 await page.$$eval('.shower-editor button',bs=>bs.find(b=>b.textContent==='Разместить / сохранить душевую').click());
 await page.waitForFunction(()=>window.showerFloorQA().project.finishes.showerAssemblies[0].floorPlacement==='replace-room-floor');
 await page.waitForFunction(()=>window.showerFloorProbe().floorHits.length===0);
 let probe=await page.evaluate(()=>window.showerFloorProbe());
 assert.ok(probe.showerHits.some(y=>Math.abs(y-.122)<1e-5),'Actual mesh uses the same base as the room, not its finished floor');
 assert.ok((await page.evaluate(()=>window.showerFloorProbe(2,3))).floorHits.some(y=>Math.abs(y-.155)<1e-5),'Room floor remains outside the zone');
 assert.deepEqual((await state()).project.routes,saved.routes,'Saving a cut must not shift the pipe');
 const report=(await state()).report.find(r=>r.surfaceId===roomId);assert.equal(report.excludedAreaM2,1);assert.ok(Math.abs(report.rows[0].volumeM3-(report.grossAreaM2-1)*.11)<1e-7);
 await click('[data-testid="qa-layers"]');await page.waitForFunction(()=>window.showerFloorProbe().layers.length===2);
 assert.equal((await page.evaluate(()=>window.showerFloorProbe())).floorHits.length,0,'Every construction layer has the same cut');
 assert.ok((await page.evaluate(()=>window.showerFloorProbe(2,3))).floorHits.length>0);
 await click('[data-testid="qa-walk"]');await page.evaluate(()=>window.showerFloorWalkPlace(1,1));
 await page.waitForFunction(()=>Math.abs(window.showerFloorProbe().camera[1]-1.772)<1e-5);
 await page.evaluate(()=>window.showerFloorWalkPlace(2,3));await page.waitForFunction(()=>Math.abs(window.showerFloorProbe().camera[1]-1.805)<1e-5);
 await click('[data-testid="qa-finish"]');
 await click('[data-testid="shower-drain-preview-button"]');
 assert.equal(await page.$eval('[data-testid="shower-drain-apply"]',e=>e.disabled),true,'Retained downstream above the new outlet is blocked, not automatically lowered');
 const persisted=(await state()).project;await page.reload();await page.waitForFunction(()=>window.showerFloorProbe?.().floorHits.length===0);
 assert.deepEqual((await state()).project,persisted,'Reload/import retain explicit mode and exact route coordinates');
 await page.$eval('.shower-editor',e=>e.open=true);assert.equal(await page.$eval('input[value="replace-room-floor"]',e=>e.checked),true);
 // Move a saved zone into a corner touching both room boundaries.
 const s=persisted.finishes.showerAssemblies[0];
 for(const [name,value] of [['x','0.06'],['z','0.06']]){
  await page.$eval(`.shower-editor input[name=${name}]`,e=>{e.closest('details').open=true;e.scrollIntoView({block:'center'});});await page.click(`.shower-editor input[name=${name}]`);await page.keyboard.down('Control');await page.keyboard.press('A');await page.keyboard.up('Control');await page.keyboard.type(value);
 }
 await page.$$eval('.shower-editor button',bs=>bs.find(b=>b.textContent==='Разместить / сохранить душевую').click());
 await page.waitForFunction(()=>window.showerFloorQA().project.finishes.showerAssemblies[0].x===.06);
 await page.waitForFunction(()=>window.showerFloorProbe(.4,.4).floorHits.length===0);
 await page.screenshot({path:'artifacts/shower-floor-desktop.png',fullPage:true});
 await page.setViewport({width:390,height:844});await page.screenshot({path:'artifacts/shower-floor-mobile.png',fullPage:true});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No mobile horizontal overflow');
 const touch=await page.$eval('.shower-editor__placement label',e=>e.getBoundingClientRect().height);assert.ok(touch>=44);
 await page.setViewport({width:1440,height:1000});await page.goto('http://127.0.0.1:5174/scripts/shower-floor-qa.html?main=1',{waitUntil:'networkidle0'});await page.waitForSelector('canvas');
 await page.waitForSelector('[data-testid="floor-net-area"]');await page.screenshot({path:'artifacts/shower-floor-main.png',fullPage:true});
 assert.deepEqual(errors,[]);
 console.log('PASS shower floor browser: draft/cancel, actual cut in finish and every layer, common origin, lowered camera, fixed pipe and blocked uphill preview, corner contact, quantities, reload/import, main scene, 390px');
} finally {await browser.close();}
