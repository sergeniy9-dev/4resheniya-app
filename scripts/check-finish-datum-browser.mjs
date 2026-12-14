import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000);
 await page.setViewport({width:1440,height:1000});await page.goto('http://127.0.0.1:5174/scripts/finish-datum-qa.html');
 await page.waitForFunction(()=>window.finishDatumScene?.().boards.length>4 && window.finishDatumScene().finishes.length>0);
 const state=()=>page.evaluate(()=>window.finishDatumQA()),scene=()=>page.evaluate(()=>window.finishDatumScene());
 const before=await state(),boardIds=before.project.baseboards.map(b=>b.id);
 const heights=async y=>{await page.waitForFunction((id,y)=>window.finishDatumScene().boards.filter(b=>b.id===id).every(b=>Math.abs(b.y-y)<1e-8),{},boardIds[0],y);const s=await scene();assert.ok(s.boards.filter(b=>b.id===boardIds[1]).every(b=>Math.abs(b.y-.035)<1e-8));assert.ok(Math.abs(Math.min(...s.finishes.map(f=>f.low))-Math.max(0,y-.035))<1e-6,JSON.stringify(s.finishes));};
 const input=async(selector,value)=>{await page.$eval(selector,e=>e.scrollIntoView({block:'center'}));await page.click(selector);await page.keyboard.down('Control');await page.keyboard.press('A');await page.keyboard.up('Control');await page.keyboard.type(value);};
 await heights(.035);await page.click('[data-testid="floor-anchor-toggle"]');await input('input[name="baseElevationMm"]','230');
 assert.deepEqual(await state(),before,'Draft elevation does not change geometry, quantities or scene');await heights(.035);
 await page.$$eval('[data-testid="floor-construction"] button',bs=>bs.find(b=>b.textContent==='Сохранить состав пола').click());await heights(.335);
 const saved=await state();for(const key of ['routes','equipment','devices','geometry','finishes'])assert.deepEqual(saved.project[key],before.project[key]);
 const s=await scene();assert.ok(s.finishes.filter(f=>f.wallFinishZone==='lower').every(f=>Math.abs(f.bottomM-.3)<1e-8&&f.topM<=1.8+1e-8));assert.ok(s.finishes.filter(f=>f.wallFinishZone==='upper').every(f=>f.bottomM>=1.8-1e-8));
 assert.ok(Math.abs(saved.quantities.rows.reduce((n,r)=>n+r.area,0)-((saved.face.to-saved.face.from)*2.7-1.8))<1e-8);
 await page.click('[data-testid="qa-wall"]');assert.ok(await page.$eval('.vw-wall-finish-quick',e=>e.textContent.includes('300 мм от общего нуля')));
 await page.click('[data-coverage="half"]');await page.waitForFunction(()=>Math.abs(window.finishDatumQA().project.finishes.wallAssignments[0].splitFinish.heightM-1.5)<1e-8);
 await page.click('[data-coverage="full"]');await page.waitForFunction(()=>window.finishDatumQA().project.finishes.wallAssignments[0].fullHeight===true&&!window.finishDatumQA().project.finishes.wallAssignments[0].splitFinish);
 await page.screenshot({path:'artifacts/finish-datum-desktop.png'});
 await page.reload();await page.waitForFunction(()=>window.finishDatumScene?.().boards.length>4);await heights(.335);await page.click('[data-testid="qa-wall"]');assert.ok(await page.$eval('[data-coverage="full"]',e=>e.getAttribute('aria-pressed')==='true'));
 await page.click('[data-testid="qa-floor"]');await input('input[name="baseElevationMm"]','-170');await page.$$eval('[data-testid="floor-construction"] button',bs=>bs.find(b=>b.textContent==='Сохранить состав пола').click());await heights(-.065);await page.click('[data-testid="qa-wall"]');assert.ok(await page.$eval('.vw-wall-finish-quick',e=>e.textContent.includes('не смоделирован')));assert.ok((await state()).quantities.warnings.some(w=>w.code==='wall-finish-elevation'));
 await page.setViewport({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=390));await page.screenshot({path:'artifacts/finish-datum-mobile.png'});assert.deepEqual(errors,[]);
 console.log('PASS actual floor/wall editors: draft isolation, raised 3D plinth and split finishes, independent room, net quantities, full-height persistence/reload and 390px');
}finally{await browser.close();}
