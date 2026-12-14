import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import { createWorkspace, restoreWorkspace, STORAGE_KEY, routeLength } from '../src/components/vision/workspaceModel.js';
import { addDevice, editDevice, createElectricalRoute, reconnectRoute, connectionIssues, removeDevice, removeElectricalRoute, editElectricalRoute } from '../src/components/vision/electricalModel.js';

const workspace = createWorkspace(), id = workspace.activePlanId, base = workspace.projects[id];
for (const version of [1, 2]) {
  const old = structuredClone(workspace); old.version = version;
  for (const project of Object.values(old.projects)) { delete project.devices; if (version === 1) delete project.geometry; }
  assert.deepEqual(restoreWorkspace(JSON.stringify(old)), workspace);
}
let project = addDevice(base, { id:'panel', type:'panel', name:'Щит', point:[.5,1.5,.5], rotation:0 });
project = addDevice(project, { id:'socket', type:'socket', name:'Розетка', point:[3.5,.3,3.5], rotation:0 });
project = createElectricalRoute(project, 'panel', 'socket', [{x:.5,z:3.5}], .2, 'custom');
assert.equal(base.devices.length, 0);
assert.ok(Math.abs(routeLength(project.routes.at(-1)) - 7.4) < 1e-9);
assert.throws(() => createElectricalRoute(project, 'panel', 'socket', [], .2, 'duplicate'));
assert.throws(() => createElectricalRoute(project, 'socket', 'panel', [], .2, 'reverse'));
assert.throws(() => removeDevice(project, 'socket'));
assert.throws(() => editDevice(project, 'socket', {point:[2,8,2]}));
const originalPoints = structuredClone(project.routes.at(-1).points);
const moved = editDevice(project, 'socket', {point:[3,.3,3.5], name:'Новая розетка'});
assert.deepEqual(moved.routes.at(-1).points, originalPoints);
assert.equal(connectionIssues(moved.routes.at(-1), moved.devices).length, 1);
workspace.projects[id] = moved;
assert.deepEqual(restoreWorkspace(JSON.stringify(workspace)), workspace);
const bad = structuredClone(workspace); bad.projects[id].devices.pop();
assert.throws(() => restoreWorkspace(JSON.stringify(bad)));
const fixed = reconnectRoute(moved, 'custom');
assert.equal(connectionIssues(fixed.routes.at(-1), fixed.devices).length, 0);
const raised = editElectricalRoute(fixed, 'custom', {routingHeight:2});
assert.ok(raised.routes.at(-1).points.slice(1,-1).every(point => point[1] === 2));
assert.equal(removeDevice(removeElectricalRoute(fixed, 'custom'), 'socket').devices.length, 1);
console.log('PASS electrical model: migration, graph, length, validation, stale connections, reconnect, persistence');

const browser = await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try {
  const page = await browser.newPage(); page.setDefaultTimeout(60000);
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.setRequestInterception(true);
  page.on('request', request => /^(http:\/\/127\.0\.0\.1:5174\/|data:|blob:)/.test(request.url()) ? request.continue() : request.abort());
  await page.setViewport({width:1440,height:1000});
  await page.goto('http://127.0.0.1:5174/vision', {waitUntil:'domcontentloaded'});
  await page.waitForSelector('.vw-electric-launch'); await page.click('.vw-electric-launch');
  await page.waitForSelector('.ee-svg');
  const point = async (x,z) => {
    const position = await page.$eval('.ee-svg', (svg, coords) => {
      const p = svg.createSVGPoint(); p.x = coords[0]; p.y = coords[1];
      const s = p.matrixTransform(svg.getScreenCTM()); return {x:s.x,y:s.y};
    }, [x,z]); await page.mouse.click(position.x,position.y);
  };
  const fill = async (selector,value) => {
    const input = await page.waitForSelector(selector); await input.click({clickCount:3});
    await page.keyboard.down('Control'); await page.keyboard.press('A'); await page.keyboard.up('Control');
    await page.keyboard.type(String(value));
  };
  const stored = () => page.evaluate(key => { const w = JSON.parse(localStorage.getItem(key)); return w.projects[w.activePlanId]; }, STORAGE_KEY);
  await page.click('.pe-tools button:nth-child(2)'); await point(.5,.5);
  await page.click('.pe-tools button:nth-child(3)'); await point(3.5,3.5);
  assert.equal(await page.$$eval('[data-electric-device]', nodes => nodes.length), 2);
  await page.click('.pe-tools button:nth-child(4)');
  await point(.5,.5); await point(1,.5); await point(1,3.5); await point(3.5,3.5);
  await page.waitForSelector('.ee-route-summary');
  assert.equal((await stored()).routes.filter(r=>r.origin==='user').length,1);
  await fill('input[name="material"]','Тестовый кабель');
  await page.select('select[name="installation"]','По полу');
  await fill('input[name="protection"]','Тестовая оболочка');
  await page.click('.pe-form button[type="submit"]');
  const before = (await stored()).routes.at(-1).points;
  await point(3.5,3.5);
  await fill('input[name="x"]','3');
  await page.click('.pe-form button[type="submit"]');
  assert.deepEqual((await stored()).routes.at(-1).points,before);
  await page.click('.pe-delete');
  await page.waitForSelector('.pe-error');
  assert.equal((await stored()).devices.length,2);
  await page.click('.ee-object-list button:last-child');
  await page.waitForSelector('.ee-stale'); await page.click('.ee-stale button');
  assert.equal(await page.$('.ee-stale'), null);
  const saved = await stored();
  assert.deepEqual(saved.routes.at(-1).points.at(-1),saved.devices.at(-1).point);
  assert.deepEqual(saved.routes.slice(0,-1),base.routes);
  await page.screenshot({path:'artifacts/vision-electric-desktop.png'});
  await page.click('.pe-delete');
  assert.equal((await stored()).routes.length,base.routes.length);
  await page.click('[aria-label="Отменить электрику"]');
  assert.equal((await stored()).routes.length,base.routes.length+1);
  await page.click('.pe-header button');
  await page.reload({waitUntil:'domcontentloaded'}); await page.waitForSelector('.vw-electric-launch');
  assert.deepEqual(await stored(),saved);
  await page.click('.vw-electric-launch');
  await page.setViewport({width:390,height:844});
  await page.waitForSelector('.ee-svg');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true);
  await page.screenshot({path:'artifacts/vision-electric-mobile.png'});
  assert.deepEqual(errors,[]);
  console.log('PASS electrical browser: drawing, properties, movement, deletion guard, reconnect, undo, reload, mobile; no runtime errors');
} finally { await browser.close(); }
