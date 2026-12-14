import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import {mkdir} from 'node:fs/promises';
import {createDrainageBenchmark} from '../src/components/vision/drainageBenchmark.js';
await mkdir('artifacts',{recursive:true});
const p=createDrainageBenchmark();
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
let page;
try{
  page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(45000);
  await page.evaluateOnNewDocument(()=>window.__VISION_ISOLATED_QA__=true);await page.setViewport({width:1440,height:1000});
  const url='http://127.0.0.1:5174/scripts/drainage-nodes-qa.html';
  const click=async s=>{await page.waitForSelector(s,{visible:true});await page.$eval(s,e=>e.scrollIntoView({block:'center'}));await page.click(s);};
  const saved=()=>page.evaluate(()=>JSON.stringify(window.drainSaved()));
  const selectNode=async()=>{
    const open=await page.$eval('main',e=>e.classList.contains('vw-inspector-open'));
    if(!open){if(page.viewport().width<=700)await click('[aria-label="Настройки 3D-вида"]');await click('[data-testid="hidden-route-browser"]');}
    await click('[data-inspector-tab="context"]');await click('[data-context-mode-button="system"]');await page.select('[aria-label="Система в связях проекта"]','sewer');
    await click('[data-context-object="drain-lab-ac"]');await page.waitForSelector('[data-testid="drainage-node"]');
  };
  const inspect=async()=>{
    await click('[data-testid="drainage-inspect"]');await page.waitForSelector('[data-testid="drainage-inspection"] canvas');
    await page.waitForFunction(()=>window.drainProbe()?.frames>2);
    await page.waitForFunction(()=>window.drainProbe().projection.every(p=>Math.abs(p[0])<.95&&Math.abs(p[1])<.95&&p[2]>-1&&p[2]<1));
    return page.evaluate(()=>window.drainProbe());
  };
  await page.goto(url);await click('.welcome-primary');await page.waitForSelector('canvas');const before=await saved();
  await selectNode();assert.equal(await page.$eval('[data-testid="drainage-node"]',e=>e.dataset.state),'linked');
  await page.screenshot({path:'artifacts/drainage-node-card.png'});const probe=await inspect();
  assert.equal(probe.root.state,'linked');assert.deepEqual(probe.root.routeIds,p.routes.map(r=>r.id));assert.equal(probe.segments.length,7);assert.equal(probe.ports.length,6);assert.equal(probe.bodies.length,2);
  for(const s of probe.segments){const r=p.routes.find(r=>r.id===s.routeId);assert.deepEqual(s.start,r.points[s.index]);assert.deepEqual(s.end,r.points[s.index+1]);assert.equal(s.radiusM,r.diameterMm/2000);}
  for(const port of probe.ports)assert.deepEqual(port.world,port.point);
  await page.screenshot({path:'artifacts/drainage-node-3d.png'});assert.equal(await saved(),before);
  await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')),'Закрыть узел отвода');
  await page.keyboard.down('Shift');await page.keyboard.press('Tab');await page.keyboard.up('Shift');assert.equal(await page.evaluate(()=>document.activeElement?.dataset.testid),'drainage-edit-route');
  await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')),'Закрыть узел отвода');
  await click('[data-drainage-line="drain-lab-pressure"]');assert.match(await page.$eval('[data-testid="drainage-inspection"] footer',e=>e.textContent),/0,56 м/);
  await click('[data-testid="drainage-bodies"]');await page.waitForFunction(()=>window.drainProbe().bodies.length===0);assert.equal(await saved(),before);
  await page.keyboard.down('Control');await page.keyboard.press('z');await page.keyboard.up('Control');assert.equal(await saved(),before,'Dialog must not undo the background project');
  await click('[data-testid="drainage-edit-route"]');await page.waitForSelector('[data-context-selected="drain-lab-pressure"]');assert.equal(await saved(),before);
  await click('[data-testid="context-properties"]');assert.ok(await page.$eval('.vw-inspector-content',e=>e.textContent.includes('Название трассы')));
  await click('[data-inspector-tab="context"]');await inspect();await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('[data-testid="drainage-inspection"]'));assert.equal(await saved(),before);
  // Stored stale coordinates must survive restore and lose the linked status.
  await page.evaluate(()=>window.drainMakeStale());const stale=await saved();await page.reload();await click('.welcome-primary');await selectNode();
  assert.equal(await page.$eval('[data-testid="drainage-node"]',e=>e.dataset.state),'error');assert.match(await page.$eval('[data-testid="drainage-node"]',e=>e.textContent),/устарела/);const bad=await inspect();assert.equal(bad.root.state,'error');await click('[aria-label="Закрыть узел отвода"]');assert.equal(await saved(),stale);
  // Narrowest QA phone: no overlap/overflow; one-finger orbit & two-finger dolly.
  await page.setViewport({width:375,height:667,isMobile:true,hasTouch:true,deviceScaleFactor:2});await page.reload();await click('.welcome-primary');await selectNode();const mobile=await inspect();
  const rect=await page.$eval('[data-testid="drainage-inspection"]',e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};});assert.ok(rect.left>=0&&rect.right<=375&&rect.top>=0&&rect.bottom<=667);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const client=await page.createCDPSession(),canvas=await page.$eval('[data-testid="drainage-inspection"] canvas',e=>{const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};});
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:canvas.x-30,y:canvas.y,id:1}]});await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:canvas.x+30,y:canvas.y+20,id:1}]});await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(camera=>window.drainProbe().camera.some((v,i)=>Math.abs(v-camera[i])>.01),{},mobile.camera);
  const rotated=await page.evaluate(()=>window.drainProbe().camera);
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:canvas.x-25,y:canvas.y,id:1},{x:canvas.x+25,y:canvas.y,id:2}]});await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:canvas.x-65,y:canvas.y,id:1},{x:canvas.x+65,y:canvas.y,id:2}]});await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(camera=>window.drainProbe().camera.some((v,i)=>Math.abs(v-camera[i])>.01),{},rotated);
  assert.equal(await saved(),stale);await page.screenshot({path:'artifacts/drainage-node-mobile.png'});await click('[aria-label="Закрыть узел отвода"]');
  // The library opens the new exhibition, preserving the earlier drainage project.
  await page.setViewport({width:1440,height:1000});await page.reload();await page.$$eval('.vision-welcome header button',bs=>bs[0].click());await click('[data-testid="library-exhibition"]');
  await page.waitForFunction(()=>window.drainSaved().activePlanId==='vision-exhibition');
  const w=JSON.parse(await saved());assert.deepEqual(w.projects.qa,JSON.parse(stale).projects.qa);assert.ok(w.projects[w.activePlanId].routes.some(route=>route.id==='exhibit-condensate'));
  assert.deepEqual(errors,[]);console.log('PASS actual drainage nodes: shared workspace context, real WebGL ports/profile/framing, line picker/editor navigation, keyboard isolation, unchanged save, stale restore, 375px orbit/pinch and independent library exhibition');
}catch(e){try{console.log(await page.evaluate(()=>({text:document.body.innerText.slice(-6000),probe:window.drainProbe?.()})));await page.screenshot({path:'artifacts/drainage-node-failure.png'});}catch{}throw e;}finally{await browser.close();}
