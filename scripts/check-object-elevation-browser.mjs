import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {objectElevationFixture} from './object-elevation-fixture.mjs';
import {STORAGE_KEY,restoreWorkspace} from '../src/components/vision/workspaceModel.js';
import {equipmentPorts,createEquipment} from '../src/components/vision/equipmentModel.js';
await mkdir('artifacts',{recursive:true});
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
let page;
try{
 page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000);await page.setViewport({width:1440,height:1000});
 await page.evaluateOnNewDocument(()=>window.__VISION_ISOLATED_QA__=true);
 const click=async s=>{await page.waitForSelector(s,{visible:true});await page.$eval(s,e=>e.scrollIntoView({block:'center'}));await page.click(s);};
 const input=async(s,v)=>{await click(s);await page.keyboard.down('Control');await page.keyboard.press('KeyA');await page.keyboard.up('Control');await page.keyboard.type(String(v));await page.keyboard.press('Tab');};
 const saved=()=>page.evaluate(key=>{const w=JSON.parse(localStorage.getItem(key));return w.projects[w.activePlanId];},STORAGE_KEY);
 const local='[aria-label="Высота оборудования в миллиметрах"]';
 const propose=async value=>{await input(local,value);await click('[data-testid="equipment-height-preview"]');};
 const fixture=objectElevationFixture({electrical:true});fixture.workspace.projects[fixture.workspace.activePlanId]=createEquipment(fixture.project,'air-conditioner',[5,2.5,5],'qa-tall');
 await page.goto('http://127.0.0.1:5174/vision');await page.evaluate((key,w)=>localStorage.setItem(key,JSON.stringify(w)),STORAGE_KEY,restoreWorkspace(JSON.stringify(fixture.workspace)));await page.reload();await click('.welcome-primary');await page.waitForSelector('canvas');
 await click('[data-testid="equipment-edit-3d"]');await page.waitForFunction(()=>document.querySelector('[data-testid="equipment-edit-3d"]').getAttribute('aria-pressed')==='true');
 await new Promise(r=>setTimeout(r,1100));const point=await page.$eval('canvas',e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];});await page.mouse.click(...point);
 await page.waitForSelector('[data-testid="equipment-elevation"]');assert.match(await page.$eval('[data-testid="equipment-floor-level"]',e=>e.textContent),/-90/);
 const original=await saved();await click('[data-testid="equipment-to-floor"]');await page.waitForSelector('[data-testid="equipment-placement-status"][data-valid="true"]');assert.deepEqual(await saved(),original);
 await click('[data-testid="equipment-placement-confirm"]');await page.waitForFunction(key=>{const w=JSON.parse(localStorage.getItem(key));return w.projects[w.activePlanId].equipment.find(e=>e.id==='qa-washer').position[1]===-.09;},{},STORAGE_KEY);
 let result=await saved();assert.deepEqual(result.routes[0].points.at(-1),equipmentPorts(result.equipment[0]).find(p=>p.id==='cws').point);assert.deepEqual(result.routes[1].points.at(-1),result.devices.find(d=>d.equipmentId).point);
 await page.$$eval('button',bs=>bs.find(b=>b.textContent==='Отменить изменение').click());await page.waitForFunction(key=>{const w=JSON.parse(localStorage.getItem(key));return w.projects[w.activePlanId].equipment[0].position[1]===.2;},{},STORAGE_KEY);
 assert.deepEqual((await saved()).routes,original.routes);
 await propose(-1);await page.waitForSelector('[data-testid="equipment-placement-status"][data-valid="false"]');assert.equal(await page.$eval('[data-testid="equipment-panel-confirm"]',e=>e.disabled),true);assert.deepEqual(await saved(),original);
 await page.keyboard.press('Escape');await page.waitForSelector('[data-testid="equipment-placement-status"][data-valid="none"]');
 await propose(125.5);await click('[data-testid="equipment-placement-confirm"]');await page.waitForFunction(key=>{const w=JSON.parse(localStorage.getItem(key));return w.projects[w.activePlanId].equipment[0].position[1]===.0355;},{},STORAGE_KEY);result=await saved();
 await page.screenshot({path:'artifacts/equipment-elevation-workspace.png'});await page.reload();await click('.welcome-primary');assert.deepEqual(await saved(),result);
 // Height edit preflight through the real plan dialog; no save/undo-history mutation on failure.
 await page.$$eval('.vw-tool-rail button',bs=>bs.find(b=>b.textContent==='План').click());await page.waitForSelector('[aria-label="Высота помещения, м"]');await input('[aria-label="Высота помещения, м"]',2.1);await page.$eval('[aria-label="Высота помещения, м"]',e=>e.closest('form').requestSubmit());
 await page.waitForFunction(()=>document.querySelector('.pe-error')?.textContent.includes('Верх оборудования'));assert.deepEqual(await saved(),result);
 assert.equal(await page.$eval('[aria-label="Отменить планировку"]',e=>e.disabled),true);
 // Both actual engineering editors, including live meshes and save/reload.
 for(const mode of ['services','electrical']){
  await page.goto('http://127.0.0.1:5174/scripts/object-elevation-qa.html?mode='+mode);await page.waitForSelector('[data-testid="equipment-elevation"]');const start=await saved();
  await click('[data-testid="equipment-to-floor"]');await page.waitForSelector('[data-testid="equipment-height-status"][data-valid="true"]');
  await page.waitForFunction(()=>window.elevationScene?.().previews.some(p=>p.equipmentId==='qa-washer'&&p.valid));
  assert.equal((await page.evaluate(()=>window.elevationScene())).items.find(i=>i.id==='qa-washer').position[1],-.09);assert.deepEqual(await saved(),start);
  await click('[data-testid="equipment-height-cancel"]');await page.waitForFunction(()=>!document.querySelector('[data-testid="equipment-height-status"]'));assert.deepEqual(await saved(),start);
  await propose(-1);await page.waitForSelector('[data-testid="equipment-height-status"][data-valid="false"]');assert.equal(await page.$eval('[data-testid="equipment-height-confirm"]',e=>e.disabled),true);
  await page.waitForFunction(()=>window.elevationScene().previews.some(p=>p.valid===false));assert.deepEqual(await saved(),start);await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('[data-testid="equipment-height-status"]'));
  await click('[data-testid="equipment-to-floor"]');await click('[data-testid="equipment-height-confirm"]');await page.waitForFunction(()=>window.elevationSaved().equipment[0].position[1]===-.09);
  const applied=await saved();assert.deepEqual(applied.routes[0].points.at(-1),equipmentPorts(applied.equipment[0]).find(p=>p.id==='cws').point);assert.equal(applied.routes[0].hiddenWorkStatus,'planned');assert.deepEqual(applied.routes[1].points.at(-1),applied.devices.find(d=>d.equipmentId).point);
  assert.equal(await page.$eval('input[name="elevation"]',e=>Number(e.value)),-.09,'Absolute form cannot revert confirmed height using stale defaults');
  await page.reload();await page.waitForSelector('[data-testid="equipment-elevation"]');assert.deepEqual(await saved(),applied);
  await propose(2500);await page.waitForSelector('[data-testid="equipment-height-status"][data-valid="false"]');assert.deepEqual(await saved(),applied);await click('[data-testid="equipment-height-cancel"]');
  await page.select('[aria-label="База высоты оборудования"]','project');await propose(100);await page.waitForSelector('[data-testid="equipment-height-status"][data-valid="true"]');
  await page.setViewport({width:390,height:844});await click('[data-testid="equipment-height-confirm"]');await page.waitForFunction(()=>window.elevationSaved().equipment[0].position[1]===.1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.$eval('[data-testid="equipment-elevation"]',e=>e.scrollIntoView({block:'start'}));await page.screenshot({path:`artifacts/equipment-elevation-${mode}-mobile.png`});
  await page.setViewport({width:1440,height:1000});
  if(mode==='electrical'){
   await page.$$eval('.ee-object-list button',bs=>bs.find(b=>b.textContent.includes('QA питание')).click());await page.waitForSelector('[data-testid="edit-port-equipment"]');assert.equal(await page.$eval('input[name=y]',e=>e.readOnly),true);assert.equal(await page.$('[data-testid="copy-device"]'),null);await click('[data-testid="edit-port-equipment"]');await page.waitForSelector('[data-testid="equipment-elevation"]');
  }
 }
 assert.deepEqual(errors,[]);console.log('PASS equipment elevation UI: real workspace/model height preflight, derived floor, preview/confirm/cancel/Escape/undo, ports and reload, actual service/electrical green/red meshes, stale form prevention, both bases and 390px');
}catch(e){if(page)await page.screenshot({path:'artifacts/equipment-elevation-failure.png'}).catch(()=>{});throw e;}finally{await browser.close();}
