import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import { mkdir } from 'node:fs/promises';
import { createExhibitionProject, createExhibitionWorkspace, exhibitionStops, EXHIBITION_ID, openExhibition } from '../src/components/vision/visionExhibition.js';
import { createWorkspace, restoreWorkspace, STORAGE_KEY } from '../src/components/vision/workspaceModel.js';
import { floorSurfaces } from '../src/components/vision/surfaceCommands.js';
import { equipmentPorts } from '../src/components/vision/equipmentModel.js';
import { routeVisibleInInstallationView } from '../src/components/vision/routeVisibility.js';
import { moveFirstPerson, planCenterOffset } from '../src/components/vision/firstPersonNavigation.js';
import { lightingState } from '../src/components/vision/electricalModel.js';
import { setWaterShutoff, waterNetworkReport } from '../src/components/vision/waterNetwork.js';
import { routeCollisions } from '../src/components/vision/routeCollisions.js';
import { waterNetworkRows } from '../src/components/vision/projectOutputs.js';

const restored = restoreWorkspace(JSON.stringify(createExhibitionWorkspace()));
assert.deepEqual(Object.keys(restored.projects), [EXHIBITION_ID]);
const project = restored.projects[EXHIBITION_ID];
const rooms = floorSurfaces(project);
assert.equal(rooms.length,8);
assert.equal(new Set(exhibitionStops(rooms).map(stop=>stop.roomId)).size,2);
assert.ok(rooms.find(room=>room.name==='Инженерный зал').area>90);

const waterStandRoute = id => /^exhibit-(cws|hws)-/.test(id);
assert.deepEqual(routeCollisions(project.routes).items.filter(({id,otherId})=>waterStandRoute(id)||waterStandRoute(otherId)),[]);
const oldStand=restoreWorkspace(JSON.stringify({...restored,projects:{[EXHIBITION_ID]:createExhibitionProject({legacyWater:true})}}));
const oldProject=oldStand.projects[EXHIBITION_ID];
oldStand.projects[EXHIBITION_ID]=setWaterShutoff(oldProject,'exhibit-cws-valve',true);
const upgraded=openExhibition(oldStand).projects[EXHIBITION_ID];
assert.equal(upgraded.equipment.find(e=>e.id==='exhibit-manifold').type,'water-manifold-compact');
assert.equal(waterNetworkReport(upgraded).routeStates['exhibit-cws-washer'].status,'isolated');
assert.equal(waterNetworkReport(upgraded).routeStates['exhibit-hws-fixture'].status,'available');
assert.strictEqual(upgraded.geometry,oldStand.projects[EXHIBITION_ID].geometry);
const changed={...oldProject,routes:oldProject.routes.map(route=>route.id==='exhibit-cws-inlet'?{...route,name:'Моя трасса ХВС'}:route)};
assert.equal(openExhibition({...oldStand,projects:{[EXHIBITION_ID]:changed}}).projects[EXHIBITION_ID],changed);
const brokenFilter={...project,routes:project.routes.filter(route=>route.id!=='exhibit-hws-valve-line')};
assert.equal(waterNetworkReport(brokenFilter).routeStates['exhibit-hws-fixture'].status,'unverified');
assert.ok(waterNetworkRows(project).some(row=>row[0]==='Фильтр'&&row[1].includes('ГВС')));

const routes=project.routes.filter(route=>route.id.startsWith('exhibit-'));
assert.deepEqual([...new Set(routes.map(route=>route.kind))].sort(),
  ['cable','cable-data','pipe-cws','pipe-heating','pipe-hws','pipe-sewer','vent']);
const guestShowerDrain = routes.find(route=>route.id==='exhibit-guest-shower-drain');
assert.ok(guestShowerDrain?.sourceShowerId);
assert.equal(routeVisibleInInstallationView(guestShowerDrain,'finish'),false);
assert.equal(routeVisibleInInstallationView(guestShowerDrain,'floor'),true);
assert.ok(routes.filter(route=>route!==guestShowerDrain).every(route=>routeVisibleInInstallationView(route,'finish')));
for(const route of routes) {
  for(const [field,point] of [['sourcePort',route.points[0]],['destinationPort',route.points.at(-1)]]) {
    const ref=route[field];
    if(!ref)continue;
    const port=equipmentPorts(project.equipment.find(item=>item.id===ref.equipmentId)).find(item=>item.id===ref.portId);
    assert.deepEqual(point,port.point);
  }
}
for(const id of ['wastewater','condensate','condensate-waste']) {
  const route=routes.find(route=>route.id==='exhibit-'+id);
  assert.ok(route.sourcePort&&route.destinationPort&&route.points.slice(1).every((point,i)=>point[1]<route.points[i][1]));
  for(const [index,end] of route.points.slice(2).entries()) {
    const start=route.points[index+1], run=Math.hypot(end[0]-start[0],end[2]-start[2]);
    assert.ok(Math.abs(start[1]-end[1]-.02*run)<1e-8);
  }
}
assert.equal(lightingState(project,'exhibit-light').on,true);
assert.equal(waterNetworkReport(project).routeStates['exhibit-cws-fixture'].status,'available');
const shut = waterNetworkReport(setWaterShutoff(project,'exhibit-cws-valve',true)).routeStates;
assert.equal(shut['exhibit-cws-fixture'].status,'isolated');
assert.equal(shut['exhibit-hws-fixture'].status,'available');
const plan={...project.geometry,floorSurfaces:rooms,surfaceFinishes:project.surfaceFinishes};
const offset=planCenterOffset(plan);
const through=moveFirstPerson(plan,{x:9.4-offset.x,z:8.6-offset.z},{x:0,z:-1.15});
assert.ok(through.z+offset.z<7.8,'The exhibition and apartment connect by a walkable doorway');

await mkdir('artifacts',{recursive:true});
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const url='http://127.0.0.1:5174/vision';
const venue='[data-testid="welcome-exhibition"]';
const hall='[data-testid="exhibition-stop-hall"]';
const apartment='[data-testid="exhibition-stop-apartment"]';
const water='[data-testid="exhibition-stop-water"]';
const valve=system=>`[data-valve-id="exhibit-${system}-valve"]`;
const outlet=id=>`[data-testid="water-outlet-toggle"][data-port-id="${id}"]`;
const available=(branch,state)=>outlet(branch)+`[data-water-state="${state}"]`;
const footprint='[aria-label="Обзор помещения в туре"]';
const capture=async (page,name)=>{
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await page.screenshot({path:`artifacts/vision-exhibition-${name}.png`});
};
try {
  const page=await browser.newPage(), errors=[];
  page.setDefaultTimeout(30000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.setViewport({width:1440,height:950});
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.locator(venue).click();
  await page.waitForSelector(hall+'[aria-pressed="true"]');
  await page.waitForSelector('[data-testid="workspace-scene"] canvas[tabindex="0"]');
  assert.equal(await page.$eval(footprint,element=>element.selectedOptions[0].text),'Инженерный зал');
  await capture(page,'hall');
  await page.locator(apartment).click();
  await page.waitForSelector(apartment+'[aria-pressed="true"]');
  assert.equal(await page.$eval(footprint,element=>element.selectedOptions[0].text),'Кухня-гостиная');
  await capture(page,'apartment');
  const first=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),STORAGE_KEY);
  assert.deepEqual(Object.keys(first.projects),[EXHIBITION_ID]);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator(venue).click();
  await page.waitForSelector(hall+'[aria-pressed="true"]');
  assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),STORAGE_KEY),first);
  await page.locator(water).click();
  await page.waitForSelector(water+'[aria-pressed="true"]');
  await page.waitForSelector(available('cws-1','available'));
  await capture(page,'water-board');
  await page.locator(outlet('cws-2')).click();
  await page.waitForSelector(available('cws-2','isolated'));
  assert.ok(await page.$(available('cws-1','available')));
  assert.ok(await page.$(available('hws-2','available')));
  await page.locator(outlet('cws-2')).click();
  await page.locator(valve('cws')).click();
  await page.waitForSelector(available('cws-1','isolated'));
  assert.ok(await page.$(available('cws-2','isolated')));
  assert.ok(await page.$(available('hws-2','available')));
  await page.locator(valve('hws')).click();
  await page.waitForSelector(available('hws-2','isolated'));
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator(venue).click();
  await page.locator(water).click();
  await page.waitForSelector(available('cws-1','isolated'));
  await page.waitForSelector(available('hws-2','isolated'));
  await page.locator(valve('hws')).click();
  await page.waitForSelector(available('hws-2','available'));
  await page.close();

  const mobile=await browser.createBrowserContext();
  const phone=await mobile.newPage();
  phone.setDefaultTimeout(40000);
  phone.on('pageerror',error=>errors.push(error.message));
  await phone.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await phone.goto(url,{waitUntil:'domcontentloaded'});
  const tap=async selector=>{
    await phone.waitForSelector(selector,{visible:true});
    await phone.$eval(selector,node=>node.scrollIntoView({block:'center',behavior:'instant'}));
    await phone.waitForFunction(target=>{
      const node=document.querySelector(target), box=node?.getBoundingClientRect();
      return box&&node.contains(document.elementFromPoint(box.left+box.width/2,box.top+box.height/2));
    },{},selector);
    const {x,y}=await phone.$eval(selector,node=>{
      const box=node.getBoundingClientRect();return {x:box.left+box.width/2,y:box.top+box.height/2};
    });
    await phone.touchscreen.tap(x,y);
  };
  await tap(venue);
  const joystick='[data-testid="walk-touch-stick"]';
  await phone.waitForSelector(joystick,{visible:true}).catch(async error=>{
    console.log(await phone.evaluate(()=>({ width:innerWidth, coarse:matchMedia('(pointer:coarse)').matches, text:document.body.innerText.slice(0,1400) })));
    await capture(phone,'phone-failure');throw error;
  });
  await tap('[aria-label="Мини-план"]');
  await phone.waitForSelector(apartment,{visible:true});
  assert.ok(await phone.$eval(apartment,element=>element.getBoundingClientRect().right<=innerWidth));
  await tap(apartment);
  await phone.waitForSelector(joystick,{visible:true});
  assert.equal(await phone.$eval(footprint,element=>element.selectedOptions[0].text),'Кухня-гостиная');
  await capture(phone,'phone');
  await tap('[aria-label="Мини-план"]');
  await tap(water);
  await phone.waitForSelector('[data-testid="water-stand-controls"]',{visible:true});
  assert.ok(await phone.$eval('[data-testid="water-stand-controls"]',button=>{
    const box=button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(box.right-20,box.top+box.height/2));
  }),'The water controls are unobstructed across their width');
  await capture(phone,'water-board-phone');
  await tap('[data-testid="water-stand-controls"]');
  await tap(outlet('cws-1'));
  await phone.waitForSelector(available('cws-1','isolated'));
  assert.ok(await phone.$(available('cws-2','available')));
  await mobile.close();
  assert.deepEqual(errors,[]);
  console.log('PASS exhibition routes and tour, filtered water topology, independent mains and branches, migration, reload and phone controls.');
} finally { await browser.close(); }

const legacy=restoreWorkspace(JSON.stringify(createWorkspace()));
const combined=openExhibition(legacy);
for(const [id,saved] of Object.entries(legacy.projects))assert.equal(combined.projects[id],saved);
assert.equal(openExhibition(combined).projects,combined.projects);
