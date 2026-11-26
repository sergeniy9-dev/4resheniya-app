import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import {mkdir} from 'node:fs/promises';
import {mountingNodesFixture} from './mounting-nodes-fixture.mjs';
import {mountingNodes} from '../src/components/vision/mountingNodes.js';
await mkdir('artifacts',{recursive:true});
const expected = mountingNodes(mountingNodesFixture().projects.qa), floor = expected.find(n => n.routeId === 'pour-bench-heating-embedded'), wall = expected.find(n => n.routeId === 'pour-bench-wall-embedded');
const browser = await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
let page;
try {
  page = await browser.newPage(); const errors = []; page.on('pageerror',e => errors.push(e.message)); page.setDefaultTimeout(30000);
  await page.evaluateOnNewDocument(() => window.__VISION_ISOLATED_QA__ = true); await page.setViewport({width:1440,height:1000});
  const url = 'http://127.0.0.1:5174/scripts/mounting-nodes-qa.html';
  const click = async selector => {await page.waitForSelector(selector,{visible:true}); await page.$eval(selector,e => e.scrollIntoView({block:'center'})); await page.click(selector);};
  const input = async (selector,value) => {await click(selector); await page.keyboard.down('Control'); await page.keyboard.press('A'); await page.keyboard.up('Control'); await page.keyboard.type(value);};
  const saved = () => page.evaluate(() => JSON.stringify(window.mountSaved()));
  const find = async query => {
    const inspectorOpen=await page.$eval('main',e=>e.classList.contains('vw-inspector-open'));
    if(inspectorOpen){await click('[data-inspector-tab="context"]');await click('[data-context-mode-button="find"]');}
    else{
      if(page.viewport().width <= 700)await click('[aria-label="Настройки 3D-вида"]');
      await click('[data-testid="hidden-route-browser"]');
    }
    await page.waitForSelector('[data-testid="mounting-nodes"]');
    await input('[aria-label="Поиск монтажных узлов"]',query);
  };
  const inspect = async node => {
    await click(`[data-mount-node="${node.id}"]`); await page.waitForSelector('[data-testid="mounting-node-card"]');
    await click('[data-testid="mount-node-inspect"]'); await page.waitForSelector('[data-testid="mounting-inspection"] canvas');
    await page.waitForFunction(() => window.mountProbe?.()?.frames > 2);
    await page.waitForFunction(() => window.mountProbe().projection.length === 8 && window.mountProbe().projection.every(p => Math.abs(p[0]) < .94 && Math.abs(p[1]) < .94 && p[2] > -1 && p[2] < 1));
    return page.evaluate(() => window.mountProbe());
  };
  await page.goto(url); await click('.welcome-primary'); await page.waitForSelector('canvas'); const before = await saved();
  assert.equal(JSON.parse(before).activePlanId,'qa','Actual workspace must restore the intended isolated fixture');
  // Search is independent of all hidden line filters and depth limit.
  await page.select('[aria-label="Режим монтажной видимости"]','finish');
  await find('Учебный участок отопления'); const pf = await inspect(floor);
  assert.equal(pf.root.mountingNodeId,floor.id); assert.equal(pf.root.status,'geometry-fit');
  assert.deepEqual(pf.envelopes[0].start,floor.start); assert.deepEqual(pf.envelopes[0].end,floor.end);
  assert.ok(Math.abs(pf.envelopes[0].radiusM-.015)<1e-8); assert.ok(pf.layers.length>1);
  assert.equal(pf.root.longitudinal,true);
  assert.equal(await saved(),before); await page.screenshot({path:'artifacts/mounting-node-floor.png'});
  await page.keyboard.press('Tab'); assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')),'Закрыть монтажный узел');
  await page.keyboard.press('Tab'); assert.equal(await page.evaluate(()=>document.activeElement?.dataset.testid),'mounting-longitudinal');
  await page.keyboard.press('Enter'); await page.waitForFunction(()=>window.mountProbe().root.longitudinal===false);
  await page.keyboard.press('Tab'); assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')),'Закрыть монтажный узел');
  await page.keyboard.down('Shift'); await page.keyboard.press('Tab'); await page.keyboard.up('Shift'); assert.equal(await page.evaluate(()=>document.activeElement?.dataset.testid),'mounting-longitudinal');
  await page.keyboard.press('Enter'); await page.waitForFunction(()=>window.mountProbe().root.longitudinal===true);
  await page.keyboard.down('Control'); await page.keyboard.press('z'); await page.keyboard.up('Control'); assert.equal(await saved(),before,'Inspection must not undo the background project');
  await click('[data-testid="mounting-longitudinal"]'); await page.waitForFunction(()=>window.mountProbe().root.longitudinal===false); assert.equal(await saved(),before);
  await click('[data-testid="mounting-longitudinal"]'); await page.waitForFunction(()=>window.mountProbe().root.longitudinal===true);
  await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('[data-testid="mounting-inspection"]'));
  assert.ok(await page.$eval('[data-testid="mounting-node-card"]',e => e.textContent.includes('не приёмка')));
  await page.screenshot({path:'artifacts/mounting-node-card.png'});
  await input('[aria-label="Поиск монтажных узлов"]','в штукатурке'); const pw = await inspect(wall);
  assert.equal(pw.envelopes[0].radiusM,.007); assert.deepEqual(pw.envelopes[0].start,wall.start); assert.ok(pw.layers.some(l=>l.wallMountLayer==='plaster'));
  await page.screenshot({path:'artifacts/mounting-node-wall.png'}); await click('[aria-label="Закрыть монтажный узел"]'); assert.equal(await saved(),before);
  // Both existing editors receive the actual selected segment, not a new route.
  await input('[aria-label="Поиск монтажных узлов"]','QA питание'); await click('[data-mount-node="record:qa-mount-power:0"]');
  await click('[data-testid="mount-node-edit"]'); await page.waitForSelector('[data-testid="electrical-global-panel"]');
  await page.waitForSelector('select[name="method"]'); assert.equal(await page.$eval('select[name="method"]',e=>e.value),'open');
  assert.equal(await page.$eval('[data-testid="route-installation-panel"]',e=>e.dataset.segmentIndex),'1');
  await page.$$eval('[role="dialog"]>.pe-header button',bs => bs.find(b => b.textContent.includes('В проект')).click());
  await find('Учебный участок отопления'); await click(`[data-mount-node="${floor.id}"]`); await click('[data-testid="mount-node-edit"]');
  await page.waitForSelector('[data-testid="floor-binding-saved"][data-status="geometry-fit"]'); assert.equal(await page.$eval('select[name="method"]',e=>e.value),'floor');
  assert.equal(await saved(),before);
  await page.$$eval('[role="dialog"]>.pe-header button',bs => bs.find(b => b.textContent.includes('В проект')).click());
  await find('Учебный участок отопления'); await click(`[data-mount-node="${floor.id}"]`); await click('[data-testid="mount-node-host"]');
  await page.waitForSelector('.floor-inspector'); assert.equal(await saved(),before);
  await find('cs'); await click('[data-mount-node="record:cs:1"]'); await page.waitForSelector('[data-testid="mounting-node-card"][data-state="stale"]');
  assert.equal(await page.$eval('[data-testid="mount-node-inspect"]',e=>e.disabled),true);
  assert.ok(await page.$eval('[data-testid="mounting-node-card"]',e=>e.textContent.includes('не назначена первому')));
  await input('[aria-label="Поиск монтажных узлов"]','ничего такого'); assert.equal(await page.$$eval('[data-mount-node]',bs=>bs.length),0);
  assert.equal(await saved(),before);
  // Reload and changed host never reuse a green saved check silently.
  await page.evaluate(() => window.mountMakeStale()); const staleSaved = await saved(); await page.reload(); await click('.welcome-primary');
  await find('Учебный участок отопления'); await click(`[data-mount-node="${floor.id}"]`); await page.waitForSelector('[data-testid="mounting-node-card"][data-state="stale"]');
  const ps = await inspect(floor); assert.equal(ps.envelopes[0].status,'stale'); await click('[aria-label="Закрыть монтажный узел"]'); assert.equal(await saved(),staleSaved);
  // Narrow touch view: modal fits, touch orbit/pinch, inspector and menus exclusive.
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2}); await page.reload(); await click('.welcome-primary');
  await find('в штукатурке'); await inspect(wall);
  const rect = await page.$eval('[data-testid="mounting-inspection"]',e=>{const r=e.getBoundingClientRect(); return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};});
  assert.ok(rect.left>=0 && rect.right<=390 && rect.top>=0 && rect.bottom<=844); assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const client = await page.createCDPSession();
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:140,y:360,id:1}]});
  await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:200,y:390,id:1}]});
  await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.equal(await saved(),staleSaved); await page.screenshot({path:'artifacts/mounting-node-mobile.png'}); await click('[aria-label="Закрыть монтажный узел"]');
  await page.select('[aria-label="Система монтажных узлов"]','heating'); await page.select('[aria-label="Состояние монтажных узлов"]','geometry-fit');
  assert.equal(await page.$$eval('[data-mount-node]',bs=>bs.length),1); assert.equal(await saved(),staleSaved);
  assert.deepEqual(errors,[]); console.log('PASS actual mounting explorer: closed-layer search, floor/wall WebGL envelopes and fit, read-only cancel/reload, exact water/electrical editor segments, host transition, stale/orphan records, filtering and 390px touch modal');
} catch(error) {
  try {console.log(await page.evaluate(() => ({text:document.body.innerText.slice(-6500),nodes:[...document.querySelectorAll('[data-mount-node]')].map(e => ({id:e.dataset.mountNode,text:e.textContent})),input:document.querySelector('[aria-label="Поиск монтажных узлов"]')?.value}))); await page.screenshot({path:'artifacts/mounting-node-failure.png'});}catch{}
  throw error;
} finally {await browser.close();}
