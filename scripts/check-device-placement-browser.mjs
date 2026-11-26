import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import {createWorkspace,createEmptyProject,restoreWorkspace,STORAGE_KEY} from '../src/components/vision/workspaceModel.js';
const workspace=createEmptyProject(createWorkspace(),{name:'Placement isolated QA',width:6,depth:4,height:3});
const project=workspace.projects[workspace.activePlanId];
project.geometry.walls.push({...project.geometry.walls[0],id:'partition-qa',x1:3,z1:0,x2:3,z2:4,thickness:.12});
assert.equal(restoreWorkspace(JSON.stringify(workspace)).activePlanId,workspace.activePlanId);
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try {
  const page=await browser.newPage(); page.setDefaultTimeout(60000);
  await page.setViewport({width:1440,height:1000});
  await page.goto(process.env.VISION_TEST_URL||'http://127.0.0.1:5174/vision');
  await page.waitForSelector('.vw-plan-launch');
  await page.evaluate((key,value)=>localStorage.setItem(key,value),STORAGE_KEY,JSON.stringify(workspace));
  await page.reload(); await page.waitForSelector('.vw-electric-launch');
  await page.$eval('.vw-electric-launch',el=>el.click()); await page.waitForSelector('.pe-svg');
  const coord=(x,z)=>page.$eval('.pe-svg',(el,[x,z])=>{const p=el.createSVGPoint();p.x=x;p.y=z;const r=p.matrixTransform(el.getScreenCTM());return {x:r.x,y:r.y};},[x,z]);
  const stored=()=>page.evaluate(key=>{const w=JSON.parse(localStorage.getItem(key));return w.projects[w.activePlanId];},STORAGE_KEY);
  for(const [x,z] of [[2.9,1],[3.1,2]]) {
    await page.select('select[aria-label="Инструмент инженерии"]','switch');
    const p=await coord(x,z);await page.mouse.move(p.x,p.y);
    await page.waitForSelector('[data-testid="device-placement-preview"]');
    await page.mouse.click(p.x,p.y);
  }
  let devices=(await stored()).devices.filter(d=>d.type==='switch');
  assert.equal(devices.length,2); assert.ok(devices[0].point[0]<3);assert.ok(devices[1].point[0]>3);
  const before=devices[1];
  await page.click('[data-electric-tool="select"]');
  const a=await coord(before.point[0],before.point[2]),b=await coord(3.1,2.8);
  await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(b.x,b.y,{steps:8});await page.mouse.up();
  const moved=(await stored()).devices.find(d=>d.id===before.id);
  assert.ok(moved.point[0]>3); assert.ok(moved.point[2]>2.5);
  await page.click('[aria-label="Отменить электрику"]');
  assert.deepEqual((await stored()).devices.find(d=>d.id===before.id).point,before.point);
  await page.reload();await page.waitForSelector('.vw-electric-launch');
  devices=(await stored()).devices.filter(d=>d.type==='switch');
  assert.equal(devices.length,2);assert.ok(devices[0].point[0]<3);assert.ok(devices[1].point[0]>3);
  console.log('PASS browser: actual editor places switches on both sides, drags without flipping, undo and reload');
} finally {await browser.close();}
