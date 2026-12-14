import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import {createExhibitionWorkspace,EXHIBITION_ID,openExhibition} from '../src/components/vision/visionExhibition.js';
import {restoreWorkspace} from '../src/components/vision/workspaceModel.js';
import {createFloorPourBenchmark} from '../src/components/vision/floorPourBenchmark.js';
import {fixtureConnections,fixtureFlowRoutes} from '../src/components/vision/fixtureConnections.js';
import {setWaterShutoff,waterInletValves,waterNetworkReport} from '../src/components/vision/waterNetwork.js';
import {cabinetBranches,editDevice,electricalLineState,lightingState,setDataPatchDisconnected} from '../src/components/vision/electricalModel.js';
import {editElectricalCircuit} from '../src/components/vision/electricalCircuitModel.js';
import {editEquipment} from '../src/components/vision/equipmentModel.js';

const fixture='b86-eq-kitchen-sink';
const routeIds=['b86-cws-kitchen','b86-hws-kitchen','b86-sewer-kitchen'];
const valve='b86-eq-valve-cws';
const hotValve='b86-eq-valve-hws';
const cwsInlet='exhibit-apartment-inlet-cws';
const hwsInlet='exhibit-apartment-inlet-hws';
const collector='b86-eq-water-manifold';
const fresh=createExhibitionWorkspace(), project=fresh.projects[EXHIBITION_ID];
const sink=project.equipment.find(item=>item.id===fixture);
assert.deepEqual(waterInletValves(project,cwsInlet).map(item=>item.id),[valve]);
assert.deepEqual(waterInletValves(project,hwsInlet).map(item=>item.id),[hotValve]);
const powerPanel=project.devices.find(item=>item.id==='exhibit-panel');
const dataPanel=project.devices.find(item=>item.id==='exhibit-data-panel');
assert.throws(()=>editDevice(project,dataPanel.id,{point:powerPanel.point}),/Корпус шкафа пересекает/);
assert.throws(()=>editEquipment(project,sink.id,{position:[powerPanel.point[0],powerPanel.point[1]-.4,powerPanel.point[2]]}),/Пересечение/);
assert.deepEqual(cabinetBranches(project,powerPanel).map(branch=>branch.routes.length),[1,2]);
assert.deepEqual(cabinetBranches(project,dataPanel).map(branch=>branch.root.id),['exhibit-el-data']);
const breakerOff=editElectricalCircuit(project,'exhibit-circuit-light',{breakerOpen:true});
assert.equal(lightingState(project,'exhibit-light').on,true);
assert.equal(lightingState(breakerOff,'exhibit-light').on,false);
const patchOff=setDataPatchDisconnected(breakerOff,dataPanel.id,'exhibit-el-data',true);
const withMass=editDevice(editEquipment(patchOff,'exhibit-basin',{massKg:8.25}),dataPanel.id,{massKg:3.2});
const reopened=restoreWorkspace(JSON.stringify({...fresh,projects:{[EXHIBITION_ID]:withMass}})).projects[EXHIBITION_ID];
assert.equal(reopened.devices.find(item=>item.id===dataPanel.id).massKg,3.2);
assert.equal(reopened.equipment.find(item=>item.id==='exhibit-basin').massKg,8.25);
assert.equal(lightingState(reopened,'exhibit-light').on,false);
for(const [id,state] of [['exhibit-el-data','off'],['exhibit-el-socket','on'],['exhibit-el-light','off']]){
  const route=reopened.routes.find(item=>item.id===id);
  assert.equal(electricalLineState(reopened,route),state);
  assert.deepEqual(route.points,project.routes.find(item=>item.id===id).points);
}
const links=fixtureConnections(project,sink).flatMap(port=>port.links);
assert.deepEqual(links.map(link=>link.id),routeIds);
assert.ok(links.every(link=>link.source.status==='connected'&&link.destination.status==='connected'));
assert.ok(links.at(-1).slopes.every(value=>Math.abs(value-2)<1e-7));
const report=waterNetworkReport(project,{includeValves:true});
assert.ok(report.valveRoutes[valve].includes(routeIds[0]));
assert.ok(!report.valveRoutes[valve].includes(routeIds[1])&&!report.valveRoutes[valve].includes('exhibit-cws-fixture'));
const isolated=waterNetworkReport(setWaterShutoff(project,valve,true)).routeStates;
assert.equal(isolated[routeIds[0]].status,'isolated');
assert.equal(isolated[routeIds[1]].status,'available');
assert.equal(isolated['exhibit-cws-fixture'].status,'available');
const connections=fixtureConnections(project,sink);
assert.deepEqual([...fixtureFlowRoutes(connections,report.routeStates)],routeIds);
assert.deepEqual([...fixtureFlowRoutes(connections,isolated)],routeIds.slice(1));
const bothClosed=setWaterShutoff(setWaterShutoff(project,valve,true),'b86-eq-valve-hws',true);
assert.equal(fixtureFlowRoutes(connections,waterNetworkReport(bothClosed).routeStates).size,0);
const badDrain={...project,routes:project.routes.map(route=>route.id===routeIds[2]?{...route,
 points:route.points.map((point,index)=>index===1?[point[0],point[1]-.08,point[2]]:point)}:route)};
assert.deepEqual([...fixtureFlowRoutes(fixtureConnections(badDrain,sink),report.routeStates)],routeIds.slice(0,2));

const legacy=createFloorPourBenchmark();
const upgradeRoutes=new Set([...routeIds,'b86-cws-inlet-valve','b86-hws-inlet-valve']);
const upgradeItems=['exhibit-kitchen-riser','exhibit-apartment-inlet-cws','exhibit-apartment-inlet-hws'];
const old={...project,
 routes:project.routes.map(route=>upgradeRoutes.has(route.id)?legacy.routes.find(item=>item.id===route.id):route),
 equipment:project.equipment.filter(item=>!upgradeItems.includes(item.id)),
 hydraulics:{...project.hydraulics,inlets:Object.fromEntries(Object.entries(project.hydraulics.inlets).filter(([id])=>!upgradeItems.includes(id)))},
};
const oldWorkspace=restoreWorkspace(JSON.stringify({...fresh,projects:{[EXHIBITION_ID]:old}}));
const upgraded=openExhibition(oldWorkspace);
assert.ok(upgraded.projects[EXHIBITION_ID].equipment.find(item=>item.id==='exhibit-kitchen-riser'));
assert.notEqual(upgraded.projects,oldWorkspace.projects);
assert.equal(openExhibition(upgraded).projects,upgraded.projects);
const edited=structuredClone(oldWorkspace);
edited.projects[EXHIBITION_ID].routes.find(route=>route.id===routeIds[0]).name='Моя ветка ХВС';
assert.equal(openExhibition(edited).projects,edited.projects);
const absent={...project,routes:project.routes.filter(route=>route.id!==routeIds[2])};
assert.equal(fixtureConnections(absent,sink).find(port=>port.id==='sewer').links.length,0);

const url='http://127.0.0.1:5174/scripts/planning-overview-qa.html?exhibition';
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const panel='[data-testid="fixture-connections"]';
const pane='[data-testid="level-issue-editor"][data-source="fixture"]';
const click=async(page,selector)=>{
 await page.waitForSelector(selector,{visible:true});
 await page.$eval(selector,node=>node.scrollIntoView({block:'nearest',behavior:'instant'}));
 const {x,y}=await page.$eval(selector,node=>{
  const rect=node.getBoundingClientRect();return {x:rect.left+rect.width/2,y:rect.top+rect.height/2};
 });
 if(page.viewport().hasTouch)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
};
const go=async page=>{
 await page.evaluateOnNewDocument(()=>window.__VISION_ISOLATED_QA__=true);
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await click(page,'[data-testid="welcome-exhibition"]');
 if(page.viewport().hasTouch)await click(page,'[aria-label="Мини-план"]');
 await click(page,'[data-testid="exhibition-stop-apartment"]');
 await page.waitForSelector('[data-testid="workspace-scene"] canvas[tabindex="0"]');
 await page.waitForFunction(()=>window.fixtureProbe?.().click?.x>0);
};
try{
 const page=await browser.newPage(),errors=[];
 page.setDefaultTimeout(35000);
 page.on('pageerror',error=>errors.push(error.message));
 await page.setViewport({width:1440,height:950});
 await go(page);
 const p0=await page.evaluate(()=>window.fixtureProbe());
 const saved=()=>page.evaluate(()=>window.planningSaved().projects[window.planningSaved().activePlanId]);
 await page.mouse.click(p0.click.x,p0.click.y);
 await page.waitForSelector(panel,{visible:true});
 const initial=await saved();
 for(const port of ['cws','hws','sewer']) await page.waitForSelector(`${panel} [data-fixture-port="${port}"][data-connection-state="connected"]`);
 const drain=`${panel} [data-fixture-port="sewer"]`;
 assert.match(await page.$eval(drain,node=>node.textContent),/Уклон по отметкам 2 %/);

 await click(page,`${panel} [data-testid="fixture-reveal"]`);
 await page.waitForFunction(()=>window.fixtureProbe().revealed.length===3&&window.fixtureProbe().motion.length===3);
 const show=await page.evaluate(()=>window.fixtureProbe());
 assert.deepEqual(show.revealed.map(item=>item.id).sort(),[...routeIds].sort());
 assert.deepEqual(show.position,p0.position);assert.deepEqual(show.quaternion,p0.quaternion);
 assert.deepEqual(await saved(),initial);
 const markers=()=>page.evaluate(()=>window.fixtureProbe().motion);
 const first=await markers();
 await page.waitForFunction(last=>window.fixtureProbe().motion.some((marker,index)=>
   Math.hypot(...marker.position.map((value,i)=>value-last[index].position[i]))>.03),{},first);
 const playback=`${panel} [data-testid="fixture-flow-toggle"]`;
 await click(page,playback);
 await page.waitForFunction(()=>window.fixtureProbe().motion.every(marker=>!marker.playing));
 const paused=await markers();
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 assert.deepEqual(await markers(),paused);
 await click(page,playback);
 await page.waitForFunction(last=>window.fixtureProbe().motion.some((marker,index)=>
   Math.hypot(...marker.position.map((value,i)=>value-last[index].position[i]))>.03),{},paused);

 await click(page,`${drain} [data-testid="fixture-open-route"]`);
 await page.waitForSelector(`${pane}[open][data-segment-index="${links.at(-1).segmentIndex}"]`);
 assert.match(await page.$eval(`${pane} input[name="name"]`,input=>input.value),/Мойка → стояк/);
 await page.waitForSelector(`${pane} input[name="segmentCoordinate"]`);
 await click(page,`${pane} .pe-header > button`);
 await page.waitForSelector(pane,{hidden:true});
 assert.deepEqual((await page.evaluate(()=>window.fixtureProbe())).position,p0.position);
 assert.deepEqual(await saved(),initial);

 const toggle='[data-testid="water-valve-toggle"]';
 const back='[data-testid="fixture-return"]';
 assert.equal(await page.$(toggle),null);
 for(const [index,inlet,valveId] of [[0,cwsInlet,valve],[1,hwsInlet,hotValve]]){
   await click(page,`${panel} [data-water-node="${inlet}"]`);
   await page.waitForSelector(`${toggle}[data-valve-id="${valveId}"]`,{visible:true});
   assert.equal(await page.$(panel),null);
   await click(page,toggle);
   await page.waitForSelector(`[data-water-route="${routeIds[index]}"][data-water-state="isolated"]`);
   await page.waitForFunction((id,other,valveId)=>{
     const {revealed,motion,turns}=window.fixtureProbe();
     return revealed.find(item=>item.id===id)?.state==='isolated'&&
       revealed.find(item=>item.id===other)?.state==='available'&&
       motion.length===2&&!motion.some(marker=>marker.id===id)&&
       turns.some(turn=>turn.id===valveId&&turn.closed&&Math.abs(turn.angle-Math.PI/2)<.01);
   },{},routeIds[index],routeIds[1-index],valveId);
   assert.deepEqual((await saved()).routes,initial.routes);
   assert.equal((await saved()).hydraulics.shutoffs[valveId],true);
   await click(page,toggle);
   await page.waitForFunction(()=>window.fixtureProbe().motion.length===3);
   await click(page,back);
 }
 await click(page,`${panel} [data-water-node="${collector}"]`);
 const outlet='[data-testid="water-outlet-toggle"][data-port-id="hws-1"]';
 await click(page,outlet);
 await page.waitForFunction(id=>window.fixtureProbe().revealed.find(item=>item.id===id)?.state==='isolated',{},routeIds[1]);
 await page.waitForSelector(`[data-water-route="${routeIds[0]}"][data-water-state="available"]`);
 assert.equal((await saved()).hydraulics.shutoffs[JSON.stringify([collector,'hws-1'])],true);
 await click(page,outlet);
 await page.waitForFunction(()=>window.fixtureProbe().motion.length===3);
 await click(page,'[data-testid="exhibition-stop-hall"]');
 await page.waitForFunction(()=>window.cabinetProbe('exhibit-panel')?.x>innerWidth);
 await page.mouse.move(650,435);
 await page.mouse.down({button:'right'});
 await page.mouse.move(890,435,{steps:8});
 await page.mouse.up({button:'right'});
 const pickCabinet=async id=>{
   await page.waitForFunction(id=>{
     const p=window.cabinetProbe(id);
     return p&&p.x>245&&p.x<innerWidth-240&&p.y>125&&p.y<innerHeight-100;
   },{},id);
   const point=await page.evaluate(id=>window.cabinetProbe(id),id);
   await page.mouse.click(point.x,point.y);
 };
 const cabinet='[data-testid="cabinet-controls"]';
 const revealCabinet=cabinet+' header button';
 await pickCabinet(powerPanel.id);
 await page.waitForSelector(cabinet+'[data-cabinet="panel"]',{visible:true});
 await click(page,revealCabinet);
 const breaker=cabinet+' [data-root-route="exhibit-el-switch"]';
 await click(page,breaker);
 await page.waitForFunction(()=>window.fixtureProbe().cabinetLines.some(line=>line.id==='exhibit-el-light'&&line.state==='off'));
 assert.equal(lightingState(await saved(),'exhibit-light').on,false);
 assert.equal(electricalLineState(await saved(),initial.routes.find(item=>item.id==='exhibit-el-socket')),'on');
 await pickCabinet(dataPanel.id);
 await page.waitForSelector(cabinet+'[data-cabinet="data-panel"]',{visible:true});
 await click(page,revealCabinet);
 const patch=cabinet+' [data-root-route="exhibit-el-data"]';
 await click(page,patch);
 await page.waitForFunction(()=>window.fixtureProbe().cabinetLines.some(line=>line.id==='exhibit-el-data'&&line.state==='off'));
 assert.equal((await saved()).routes.find(item=>item.id==='exhibit-el-data').patchDisconnected,true);
 await page.close();

 const phone=await browser.newPage();phone.setDefaultTimeout(35000);
 phone.on('pageerror',error=>errors.push(error.message));
 await phone.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1});
 await go(phone);
 const tap=await phone.evaluate(()=>window.fixtureProbe().click);
 await phone.touchscreen.tap(tap.x,tap.y);
 await phone.waitForSelector(panel,{visible:true});
 await click(phone,`${panel} [data-testid="fixture-reveal"]`);
 await phone.waitForSelector('[data-testid="fixture-reopen"]',{visible:true});
 await phone.waitForFunction(()=>window.fixtureProbe().revealed.length===3);
 const mobilePlayback='[data-testid="fixture-flow-mobile-toggle"]';
 await click(phone,mobilePlayback);
 await phone.waitForSelector(mobilePlayback+'[aria-pressed="false"]');
 await click(phone,'[data-testid="fixture-reopen"]');
 await phone.waitForSelector(panel,{visible:true});
 assert.ok(await phone.$eval(panel,node=>node.getBoundingClientRect().right<=innerWidth));
 await click(phone,`${panel} [data-water-node="${hwsInlet}"]`);
 await click(phone,toggle);
 await phone.waitForSelector(`[data-water-route="${routeIds[1]}"][data-water-state="isolated"]`);
 await click(phone,back);

 assert.deepEqual(errors,[]);
 console.log('PASS showroom controls: water inlet + manifold, staged 3D animation, power and data state, collision, persistence and 390px');
} finally { await browser.close(); }
