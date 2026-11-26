import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import { createExhibitionProject } from '../src/components/vision/visionExhibition.js';
import { floorSurfaces } from '../src/components/vision/surfaceCommands.js';
import { FRIDGE_OPEN_ANGLE, INSPECTION_FRIDGE_ID, INSPECTION_TABLE_ID, fridgeSwingIssue, inspectionFocus } from '../src/components/vision/walkInspection.js';

const project=createExhibitionProject();
const fridge=project.equipment.find(item=>item.id===INSPECTION_FRIDGE_ID);
const table=project.equipment.find(item=>item.id===INSPECTION_TABLE_ID);
const rooms=floorSurfaces(project);
const start=inspectionFocus('fridge',table,fridge).start;
assert.equal(fridgeSwingIssue(project,rooms,fridge,0,FRIDGE_OPEN_ANGLE,start),'');
assert.match(fridgeSwingIssue(project,rooms,fridge,0,FRIDGE_OPEN_ANGLE,{x:6.46,z:.95}),/Отойдите/);
const occupied={...project,equipment:[...project.equipment,{...table,id:'swing-obstacle',position:[6.42,0,1.02],size:[.25,.7,.22]}]};
assert.match(fridgeSwingIssue(occupied,rooms,fridge,0,FRIDGE_OPEN_ANGLE,start),/Дверце мешает/);

const url='http://127.0.0.1:5174/scripts/planning-overview-qa.html?exhibition';
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const selector={
  exhibition:'[data-testid=welcome-exhibition]',start:'[data-testid=inspection-start]',
  panel:'[data-testid=walk-inspection]',fridge:'[data-testid=inspection-fridge-focus]',table:'[data-testid=inspection-table-focus]',
  signal:'[data-testid=inspection-signal]',audio:'[data-testid=inspection-audio]',
  close:'[aria-label="Завершить осмотр"]',
};
async function click(page,target){
  const button=await page.waitForSelector(target,{visible:true});
  if(!page.viewport().hasTouch){await button.click();return;}
  await button.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
  await page.waitForFunction(target=>{
    const node=document.querySelector(target),rect=node?.getBoundingClientRect();
    return rect&&node.contains(document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2));
  },{},target);
  const point=await page.$eval(target,node=>{const r=node.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};});
  await page.touchscreen.tap(point.x,point.y);
}
async function clickModel(page,model){
  await page.waitForFunction(model=>{
    const p=window.inspectionProbe?.()[model];
    return p&&p.x>0&&p.y>0&&p.x<innerWidth&&p.y<innerHeight&&document.elementFromPoint(p.x,p.y)?.tagName==='CANVAS';
  },{},model);
  const point=await page.evaluate(model=>window.inspectionProbe()[model],model);
  if(page.viewport().hasTouch)await page.touchscreen.tap(point.x,point.y);
  else await page.mouse.click(point.x,point.y);
}
async function enter(page){
  await page.bringToFront();
  await page.evaluateOnNewDocument(()=>{ window.__VISION_ISOLATED_QA__=true; });
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await click(page,selector.exhibition);
  await click(page,selector.start);
  await page.waitForSelector(selector.panel,{visible:true});
}
const errors=[];
let activePage;
try{
  const desktop=await browser.newPage();
  activePage=desktop;
  desktop.setDefaultTimeout(25000);
  desktop.on('pageerror',error=>errors.push(error.message));
  await desktop.setViewport({width:1440,height:950});
  await enter(desktop);
  const saved=await desktop.evaluate(()=>window.planningSaved());
  await clickModel(desktop,'meter');
  await desktop.waitForFunction(()=>window.inspectionProbe().handVisible&&window.inspectionProbe().meterHeld&&!window.inspectionProbe().meter);
  await click(desktop,selector.audio);
  await desktop.waitForSelector(selector.audio+'[aria-pressed=true]');
  await desktop.waitForFunction(s=>Number(document.querySelector(s)?.dataset.signal)>5,{polling:100},selector.signal);
  const far=await desktop.$eval(selector.signal,node=>Number(node.dataset.signal));
  await click(desktop,selector.fridge);
  await desktop.waitForFunction((s,far)=>Number(document.querySelector(s)?.dataset.signal)>far+7,{polling:100},selector.signal,far);
  await clickModel(desktop,'handle');
  await desktop.waitForFunction(()=>window.inspectionProbe().doorAngle>.9);
  await desktop.waitForFunction(angle=>Math.abs(window.inspectionProbe().doorAngle-angle)<.01,{},FRIDGE_OPEN_ANGLE);
  await clickModel(desktop,'door');
  await desktop.waitForFunction(()=>window.inspectionProbe().doorAngle<.01);
  await click(desktop,selector.table);
  await desktop.waitForFunction(()=>document.querySelector('[data-testid=inspection-audio]')?.getAttribute('aria-pressed')==='true');
  await click(desktop,'[data-testid=inspection-put-back]');
  await desktop.waitForFunction(()=>!window.inspectionProbe().meterHeld&&!!window.inspectionProbe().meter);
  await click(desktop,selector.close);
  await desktop.waitForSelector(selector.panel,{hidden:true});
  assert.deepEqual(await desktop.evaluate(()=>window.planningSaved()),saved);
  await desktop.close();

  const mobileContext=await browser.createBrowserContext();
  const phone=await mobileContext.newPage();
  activePage=phone;
  phone.setDefaultTimeout(25000);
  phone.on('pageerror',error=>errors.push(error.message));
  await phone.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await enter(phone);
  await clickModel(phone,'meter');
  await phone.waitForSelector(selector.signal,{visible:true});
  assert.ok(await phone.$eval(selector.panel,node=>node.getBoundingClientRect().right<=innerWidth));
  await click(phone,selector.close);
  await phone.waitForSelector(selector.panel,{hidden:true});
  await mobileContext.close();
  assert.deepEqual(errors,[]);
  console.log('PASS walk inspection: table pickup, hand-held meter, audio signal by distance, door swing and collision, return, unchanged project and 390px');
} catch(error){
  if(activePage)console.error(await activePage.evaluate(()=>({
    hidden:document.hidden,panel:document.querySelector('[data-testid=walk-inspection]')?.innerText,scene:window.inspectionProbe?.(),
  })));
  throw error;
} finally { await browser.close(); }
