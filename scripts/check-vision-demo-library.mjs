import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import { consolidateDemoLibrary, readRetiredDemos, RETIRED_DEMOS_KEY, saveRetiredDemos } from '../src/components/vision/demoLibrary.js';
import { createEmptyProject, createWorkspace, restoreWorkspace, STORAGE_KEY } from '../src/components/vision/workspaceModel.js';
import { EXHIBITION_ID, openExhibition } from '../src/components/vision/visionExhibition.js';
import { VISION_BENCHMARK_86_ID } from '../src/components/vision/visionBenchmark86.js';
import { addFloorPourBenchmark } from '../src/components/vision/floorPourBenchmark.js';
import { openingWallObstructions } from '../src/components/vision/planGeometry.js';
import { floorSurfaces } from '../src/components/vision/surfaceCommands.js';

const legacy=addFloorPourBenchmark(createWorkspace());
const oldIds=Object.keys(legacy.projects);
legacy.projects[VISION_BENCHMARK_86_ID].name='Мои правки в старом бенче';
const mixed=createEmptyProject(legacy,{name:'Работа заказчика',width:7,depth:6,height:3});
const userId=mixed.activePlanId;
const raw=JSON.stringify(mixed);
const hydrated=restoreWorkspace(raw);
const retirement=consolidateDemoLibrary(hydrated,raw);
assert.deepEqual(Object.keys(retirement.workspace.projects),[userId,EXHIBITION_ID]);
assert.equal(retirement.workspace.activePlanId,userId);
assert.equal(retirement.workspace.projects[userId],hydrated.projects[userId]);
assert.deepEqual(Object.keys(restoreWorkspace(retirement.archive).projects),oldIds);
assert.equal(JSON.stringify(JSON.parse(retirement.archive).projects[VISION_BENCHMARK_86_ID]),
  JSON.stringify(mixed.projects[VISION_BENCHMARK_86_ID]));
assert.equal(consolidateDemoLibrary(restoreWorkspace(JSON.stringify(legacy)),JSON.stringify(legacy)).workspace.activePlanId,EXHIBITION_ID);
assert.equal(consolidateDemoLibrary(retirement.workspace,JSON.stringify(retirement.workspace)),null);

const writes=new Map([[STORAGE_KEY,raw]]);
const storage={getItem:key=>writes.get(key)??null,setItem:(key,value)=>writes.set(key,value)};
assert.throws(()=>saveRetiredDemos({...storage,setItem(){throw Error('Quota');}},retirement),/Quota/);
assert.equal(storage.getItem(STORAGE_KEY),raw);
saveRetiredDemos(storage,retirement);
saveRetiredDemos(storage,retirement);
assert.deepEqual(readRetiredDemos(storage),[retirement.archive]);
storage.setItem(STORAGE_KEY,JSON.stringify(retirement.workspace));
assert.throws(()=>saveRetiredDemos(storage,retirement),/другой вкладке/);

const current=retirement.workspace.projects[EXHIBITION_ID];
const frame=current.geometry.walls.find(wall=>wall.id==='exhibit-gkl-sample');
assert.ok(frame?.frameAssembly);
const withoutFrame={...current,geometry:{...current.geometry,walls:current.geometry.walls.filter(wall=>wall.id!==frame.id)}};
const upgrade=project=>openExhibition({...retirement.workspace,projects:{...retirement.workspace.projects,[EXHIBITION_ID]:project}}).projects[EXHIBITION_ID];
assert.deepEqual(upgrade(withoutFrame).geometry, current.geometry);
const withSampleAt=z=>({...current,geometry:{...current.geometry,walls:current.geometry.walls.map(wall=>
  wall.id===frame.id?{...wall,z1:z,z2:z}:wall)}});
const former=withSampleAt(12.25);
assert.deepEqual(openingWallObstructions(former.geometry).map(({wallId,openingId})=>[wallId,openingId]),
  [[frame.id,'exhibit-west-window']]);
const corrected=upgrade(former);
assert.deepEqual(corrected.geometry,current.geometry);
assert.deepEqual(openingWallObstructions(corrected.geometry),[]);
assert.deepEqual(floorSurfaces(corrected).map(room=>room.id),floorSurfaces(former).map(room=>room.id));
assert.equal(upgrade(corrected),corrected);
const edited=withSampleAt(15.5);
assert.equal(upgrade(edited),edited);
const attachment={...former,geometry:{...former.geometry,walls:[...former.geometry.walls,
  {...frame,id:'user-extension',x1:5.85,z1:12.25,x2:6.85,z2:12.25}]}};
assert.equal(upgrade(attachment),attachment);
const occupied={...withoutFrame,equipment:[...withoutFrame.equipment,
  {...withoutFrame.equipment[0],id:'client-item',position:[4,.1,frame.z1],size:[.3,.6,.4]}]};
assert.equal(upgrade(occupied),occupied);
const occupiedFormer={...former,equipment:occupied.equipment};
assert.equal(upgrade(occupiedFormer),occupiedFormer);
console.log('PASS archival, active job preservation, quota safety, and exact geometry upgrade');

const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
  const page=await browser.newPage(),errors=[];
  page.setDefaultTimeout(45000);page.on('pageerror',error=>errors.push(error.message));
  await page.setViewport({width:1360,height:900});
  await page.evaluateOnNewDocument((key,value)=>{
    if(!sessionStorage.getItem('vision-retirement-qa')){
      localStorage.setItem(key,value);
      sessionStorage.setItem('vision-retirement-qa','1');
    }
  },STORAGE_KEY,raw);
  await page.goto('http://127.0.0.1:5174/vision',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('[data-testid=welcome-exhibition]',{visible:true});
  await page.waitForFunction((key,archive)=>localStorage.getItem(archive)&&
    Object.keys(JSON.parse(localStorage.getItem(key)).projects).length===2,{},STORAGE_KEY,RETIRED_DEMOS_KEY);
  assert.deepEqual(await page.$$eval('.welcome-projects button strong',names=>names.map(node=>node.textContent)),
    ['Работа заказчика',current.name]);
  const archive=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),RETIRED_DEMOS_KEY);
  assert.deepEqual(archive,[retirement.archive]);
  await page.$eval('.vision-welcome header button',button=>button.click());
  await page.waitForSelector('[data-library-project="'+EXHIBITION_ID+'"]',{visible:true});
  assert.deepEqual(await page.$$eval('[data-library-project]',nodes=>nodes.map(node=>node.dataset.libraryProject)),[userId,EXHIBITION_ID]);
  assert.match(await page.$eval('.pl-backup',node=>node.textContent),/Архив прежних демонстраций/);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForSelector('[data-testid=welcome-exhibition]');
  assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),RETIRED_DEMOS_KEY),archive);
  await page.evaluate((key,workspace,id,project)=>{
    localStorage.setItem(key,JSON.stringify({...workspace,projects:{...workspace.projects,[id]:project}}));
  },STORAGE_KEY,retirement.workspace,EXHIBITION_ID,former);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('[data-testid=welcome-exhibition]').click();
  await page.waitForSelector('[data-testid=exhibition-stop-hall][aria-pressed="true"]');
  await page.waitForFunction((key,id,wallId,z)=>{
    const saved=JSON.parse(localStorage.getItem(key));
    return saved.activePlanId===id&&saved.projects[id].geometry.walls.find(wall=>wall.id===wallId)?.z1===z;
  },{},STORAGE_KEY,EXHIBITION_ID,frame.id,frame.z1);
  assert.deepEqual(errors,[]);
  console.log('PASS production welcome, archive, and saved exhibition correction');
} finally { await browser.close(); }
