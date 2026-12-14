import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import { wallRouteBindingFixture } from './wall-route-binding-fixture.mjs';
import { STORAGE_KEY, restoreWorkspace } from '../src/components/vision/workspaceModel.js';
import { applyWallRouteBinding, previewWallRouteBinding } from '../src/components/vision/wallRouteBinding.js';
import { wallFinishQuantities } from '../src/components/vision/wallFinishQuantities.js';
import { editWall } from '../src/components/vision/planGeometry.js';
import { prepareGeometryChange } from '../src/components/vision/geometryChange.js';
import { previewWallRouteRelocations, applyWallRouteRelocations } from '../src/components/vision/wallRouteRelocation.js';
import { wallRouteBindingReports } from '../src/components/vision/wallRouteBinding.js';
import { equipmentPorts } from '../src/components/vision/equipmentModel.js';
import { createServiceRoute, editServiceRoute, slopeSegments } from '../src/components/vision/servicesModel.js';
import { createElectricalRoute } from '../src/components/vision/electricalModel.js';
import { setInstallationSection } from '../src/components/vision/routeInstallation.js';
import { reportQuantities } from '../src/components/vision/projectOutputs.js';

const { workspace, project, wall, options, face, point:wallPoint } = wallRouteBindingFixture();
project.surfaceFinishes = [];
project.geometry.openings.push({id:'qa-door',wallId:wall.id,type:'door',position:4,width:.8,height:2,sillHeight:0});
Object.assign(project.finishes.wallAssignments[0], { inheritFinish:false, material:'Плитка QA', finishType:'tile' });
let prepared = applyWallRouteBinding(project, previewWallRouteBinding(project,'qa-wall',0,options));
prepared.routes.find(route=>route.id==='qa-wall').hiddenWorkStatus='accepted';
const equipmentAtPort = (id,type,portId,target)=>{
  const item = {id,type,name:id,roomId:face.roomId,position:[0,0,0],rotation:0,
    ...(type==='sewer-riser'?{size:[.2,2,.2]}:{})};
  const port = equipmentPorts(item).find(item=>item.id===portId);
  return {...item,position:target.map((value,i)=>value-port.point[i])};
};
const atWall = (x,y)=>wallPoint(x,y,wall.thickness/2+.015);
const bindSegments = (draft,id,indices,binding=options)=>{
  const route = draft.routes.find(item=>item.id===id);
  for (const index of indices) {
    route.installationSections=setInstallationSection(route,index,{
      method:'chase',faceId:face.id,hostLayer:'plaster',widthMm:30,chaseDepthMm:30,note:'QA',});
  }
  return indices.reduce((current,index)=>{
    const preview=previewWallRouteBinding(current,id,index,binding);
    assert.ok(preview.canApply,JSON.stringify([...preview.errors,...preview.unknown]));
    return applyWallRouteBinding(current,preview);
  },draft);
};
const waterSource=[1,.76,1], waterEnd=[3,.76,1];
const sewerSource=[1,.69,1], sewerEnd=[3,.48,1];
prepared.equipment.push(equipmentAtPort('qa-inlet','water-inlet-cws','out',waterSource),
  equipmentAtPort('qa-fixture','sink','cws',waterEnd),equipmentAtPort('qa-trap','sink','sewer',sewerSource),
  equipmentAtPort('qa-stack','sewer-riser','branch',sewerEnd));
prepared=createServiceRoute(prepared,'pipe-cws',[waterSource,atWall(1,.76),atWall(2,.76),atWall(3,.76),waterEnd],'qa-cws',{orthogonal:false});
prepared=editServiceRoute(prepared,'qa-cws',{diameterMm:6,name:'ХВС · проверка подключений'});
prepared=bindSegments(prepared,'qa-cws',[1,2]);
prepared=createServiceRoute(prepared,'pipe-sewer',[sewerSource,atWall(1,.61),atWall(3,.55),sewerEnd],'qa-sewer',{orthogonal:false,purpose:'wastewater'});
prepared=editServiceRoute(prepared,'qa-sewer',{diameterMm:10,name:'Самотёк · проверка уклонов'});
prepared=bindSegments(prepared,'qa-sewer',[1],{...options,outerDiameterMm:15});
prepared.devices.push({id:'qa-panel',type:'panel',name:'Щит QA',point:[1,1.6,.85],rotation:0},
  {id:'qa-socket',type:'socket',name:'Розетка QA',point:[3,1.6,.85],rotation:0});
const waypoints = [atWall(1,1.6),atWall(3,1.6)].map(([x,,z])=>({x,z}));
prepared=bindSegments(createElectricalRoute(prepared,'qa-panel','qa-socket',waypoints,1.6,'qa-cable'),'qa-cable',[1]);
workspace.projects[workspace.activePlanId] = prepared;
const fixture = restoreWorkspace(JSON.stringify(workspace));
const original = fixture.projects[fixture.activePlanId];
const translated = prepareGeometryChange(original,editWall(original.geometry,wall.id,{z1:wall.z1+.25,z2:wall.z2+.25}));
const anchors = translated.changes.flatMap(change=>change.wallBinding?[change.wallBinding]:[]);
const anchor = anchors.find(item=>item.routeId==='qa-wall');
const moved = previewWallRouteRelocations(translated.project,anchors);
assert.equal(moved.rows.length,4);
assert.equal(moved.canApply,true,JSON.stringify(moved.rows.map(({id,issues,conflicts})=>({id,issues,conflicts}))));
assert.ok(Math.abs(moved.rows[0].previews[0].start[2]-anchor.start[2]-.25)<1e-7);
assert.equal(moved.rows.find(item=>item.id==='qa-cws').previews.length,2);
const blocked = {...translated.project,routes:translated.project.routes.map(route=>route.id===anchor.routeId
  ? {...route,sourcePort:{equipmentId:'qa-fixed-connection',portId:'out'}} : route)};
assert.match(previewWallRouteRelocations(blocked,anchors).rows[0].issues.join(' '),/портом/);
assert.throws(()=>applyWallRouteRelocations(blocked,anchors),/замечания/);
const z = moved.rows[0].previews[0].start[2];
const crossing = {...translated.project,routes:[...translated.project.routes,
  {...translated.project.routes[1],id:'qa-crossing',points:[[2,1,z-.05],[2,1,z+.05]]}]};
assert.match(previewWallRouteRelocations(crossing,anchors).rows[0].conflicts[0].message,/Пересечение трасс/);
assert.throws(()=>applyWallRouteRelocations(crossing,anchors),/замечания/);
const wrongSlope = {...translated.project,routes:translated.project.routes.map(route=>route.id==='qa-sewer'
  ? {...route,points:[[...route.points[0].slice(0,1),.62,route.points[0][2]],...route.points.slice(1)],sourcePort:null} : route)};
assert.match(previewWallRouteRelocations(wrongSlope,anchors).rows.find(row=>row.id==='qa-sewer').issues.join(' '),/перепада/);
const relocated = applyWallRouteRelocations(translated.project,anchors);
assert.equal(wallRouteBindingReports(relocated,anchor.routeId)[0].status,'geometry-fit');
assert.deepEqual(translated.project.routes.find(route=>route.id===anchor.routeId).points,[anchor.start,anchor.end]);
for (const id of ['qa-cws','qa-sewer','qa-cable']) {
  const before = translated.project.routes.find(route=>route.id===id), after=relocated.routes.find(route=>route.id===id);
  assert.deepEqual([after.points[0],after.points.at(-1)],[before.points[0],before.points.at(-1)]);
  for (const field of ['sourcePort','destinationPort','sourceId','destinationId']) assert.deepEqual(after[field],before[field]);
  assert.ok(wallRouteBindingReports(relocated,id).every(row=>row.status==='geometry-fit'));
  assert.notEqual(reportQuantities(translated.project).routes.find(item=>item.id===id).length,
    reportQuantities(relocated).routes.find(item=>item.id===id).length);
}
assert.ok(slopeSegments(relocated.routes.find(route=>route.id==='qa-sewer')).every(segment=>segment.drop>0));
const browser = await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewport({width:1440,height:960});
  await page.goto((process.env.VISION_TEST_URL || 'http://127.0.0.1:5174')+'/vision');
  await page.evaluate((key,data)=>localStorage.setItem(key, JSON.stringify(data)), STORAGE_KEY, fixture);
  await page.reload();
  const saved = () => page.evaluate(key => {
    const workspace = JSON.parse(localStorage.getItem(key));
    return workspace.projects[workspace.activePlanId];
  }, STORAGE_KEY);
  const click = async selector => {
    await page.waitForSelector(selector,{visible:true});
    await page.click(selector);
  };
  await click('.welcome-primary');
  await page.waitForSelector('.vw-tool-rail');
  await page.$$eval('.vw-tool-rail button',buttons=>buttons.find(button=>button.textContent.trim()==='План').click());
  await page.waitForSelector('.pe-svg');
  const point = await page.$eval('.pe-svg', (svg, wall) => {
    const p=svg.createSVGPoint();p.x=wall.x1+1;p.y=wall.z1;
    const q=p.matrixTransform(svg.getScreenCTM());
    return {x:q.x,y:q.y};
  }, wall);
  await page.mouse.click(point.x,point.y);
  const field = '[aria-label="Точная длина, м"]';
  const setLength = value => page.$eval(field,(input,value)=>{input.value=value;input.form.requestSubmit();},value);
  await page.waitForSelector(field);
  const before = await saved();
  await setLength('3');
  await page.waitForFunction(()=>document.querySelector('.pe-error')?.textContent.includes('qa-door'));
  assert.deepEqual(await saved(), before);
  await setLength('5');
  await page.waitForSelector('.pe-geometry-review[open]');
  assert.match(await page.$eval('.pe-geometry-review',element=>element.textContent),/qa-door.*Плитка QA.*устареет/s);
  assert.deepEqual(await saved(), before);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.pe-geometry-review',{hidden:true});
  await page.setViewport({width:390,height:844});
  await setLength('5');
  await page.waitForSelector('.pe-geometry-review[open]');
  assert.ok(await page.$eval('.pe-geometry-review',element=>element.getBoundingClientRect().width < innerWidth));
  await click('[data-testid="apply-wall-geometry"]');
  const after = await saved();
  assert.equal(after.geometry.walls.find(item=>item.id===wall.id).x2,5);
  assert.notEqual(after.finishes.wallAssignments[0].faceId,before.finishes.wallAssignments[0].faceId);
  assert.ok(wallFinishQuantities(after).rows[0].area < wallFinishQuantities(before).rows[0].area);
  assert.equal(after.routes.find(route=>route.id==='qa-wall').hiddenWorkStatus,'planned');
  assert.deepEqual(after.routes.map(route=>route.points),before.routes.map(route=>route.points));
  await click('[aria-label="Отменить планировку"]');
  assert.deepEqual(await saved(),before);
  await click('[aria-label="Повторить планировку"]');
  assert.deepEqual(await saved(),after);
  await click('[aria-label="Отменить планировку"]');
  await page.setViewport({width:1440,height:960});
  await page.$eval('[aria-label="Начало Z, м"]',(input,z)=>{
    input.value=z;
    input.form.elements.z2.value=z;
    input.form.requestSubmit();
  },wall.z1+.25);
  await click('[data-testid="review-wall-binding"]');
  await page.waitForSelector('[data-testid="wall-binding-relocation"]',{visible:true});
  assert.match(await page.$eval('[data-testid="wall-binding-relocation"]',element=>element.textContent),/250 мм/);
  assert.deepEqual(await saved(),before);
  const affectedRoutes = '[data-testid="wall-binding-relocation"] select';
  await page.select(affectedRoutes,'qa-cws');
  await page.waitForFunction(()=>document.querySelector('[data-testid="wall-binding-relocation"]')?.textContent.includes('qa-inlet → qa-fixture'));
  await page.setViewport({width:390,height:844});
  await click('[data-testid="compare-wall-routes"]');
  const comparison = '[data-testid="wall-route-comparison"]';
  await page.waitForSelector(comparison+' canvas',{visible:true});
  assert.ok(await page.$eval(comparison,element=>element.getBoundingClientRect().width<innerWidth));
  await click('[aria-label="Закрыть сравнение"]');
  await page.setViewport({width:1440,height:960});
  await page.select(affectedRoutes,'qa-wall');
  await click('[data-testid="wall-mount-inspect"]');
  await page.waitForSelector('[data-testid="wall-mount-dialog"] canvas',{visible:true});
  assert.deepEqual(await saved(),before);
  await click('[aria-label="Закрыть срез стены"]');
  await click('[data-testid="wall-relocation-apply"]');
  const repaired = await saved();
  assert.equal(wallRouteBindingReports(repaired,anchor.routeId)[0].status,'geometry-fit');
  assert.deepEqual(repaired.routes.map(route=>route.points),relocated.routes.map(route=>route.points));
  await click('.vw-inspector [data-testid="return-to-plan"]');
  await click('[aria-label="Отменить планировку"]');
  assert.deepEqual(await saved(),before);
  await click('[aria-label="Повторить планировку"]');
  assert.deepEqual(await saved(),repaired);
  await page.reload();
  await click('.welcome-primary');
  assert.deepEqual(await saved(),repaired);
  assert.deepEqual(errors,[]);
  console.log('PASS geometry impact: batch water/drain/electrical relocation, fixed ports, slope and collision guards, quantities, 3D/mobile, undo/redo and reload');
} finally {
  await browser.close();
}
