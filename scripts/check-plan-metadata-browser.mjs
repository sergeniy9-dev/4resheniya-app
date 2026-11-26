import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('artifacts',{recursive:true});
const b=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
  const p=await b.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(60000);
  await p.evaluateOnNewDocument(()=>window.__VISION_ISOLATED_QA__=true);await p.setViewport({width:1600,height:1000});
  const click=async s=>{await p.$eval(s,e=>e.scrollIntoView({block:'center'}));await p.click(s);};
  const set=async(s,v)=>{await p.$eval(s,e=>e.scrollIntoView({block:'center'}));await p.click(s);await p.keyboard.down('Control');await p.keyboard.press('KeyA');await p.keyboard.up('Control');await p.keyboard.type(v);};
  const state=()=>p.evaluate(()=>{const w=window.planSaved();return w.projects[w.activePlanId];});
  await p.goto('http://127.0.0.1:5174/scripts/plan-metadata-qa.html');await p.waitForSelector('.welcome-primary');await click('.welcome-primary');await p.waitForSelector('.vw-tool-rail');const original=await state();
  await p.$$eval('.vw-tool-rail button',bs=>bs.find(b=>b.textContent==='План').click());await p.waitForSelector('[data-testid="plan-room-label"]');
  const rooms=await p.evaluate(()=>window.planRooms());const target=rooms.find(r=>r.name==='Кухня-гостиная');assert.ok(target);
  await click(`[data-room-id="${target.id}"] [data-testid="plan-room-label"]`);await p.waitForSelector('[data-testid="room-name-form"]');assert.equal(await p.$eval('[name=roomName]',e=>e===document.activeElement),true);
  await set('[name=roomName]','Кухня · моя версия');await click('[data-testid="room-name-form"] button[type=submit]');await p.waitForFunction(()=>[...document.querySelectorAll('[data-testid="plan-room-label"]')].some(e=>e.textContent.includes('Кухня · моя версия')));
  const after=await state();for(const key of ['geometry','surfaceFinishes','routes','equipment','devices','finishes'])assert.ok(JSON.stringify(after[key])===JSON.stringify(original[key]),key+' must remain unchanged');
  assert.equal(after.roomRegistry.find(r=>r.id===target.id).name,'Кухня · моя версия');console.log('PASS direct plan label rename with stable floor/service identities');
  await p.screenshot({path:'artifacts/plan-room-rename.png'});
  // The ordinary mini-preview must never expose a frame or overlay it with an inspector.
  const wallPoint=await p.evaluate(()=>{const w=window.planSaved().projects.qa.geometry.walls.find(w=>w.id==='b86-wet-split'),svg=document.querySelector('.pe-svg'),point=svg.createSVGPoint();point.x=w.x1+(w.x2-w.x1)*.15;point.y=w.z1+(w.z2-w.z1)*.15;const q=point.matrixTransform(svg.getScreenCTM());return {x:q.x,y:q.y};});
  await p.mouse.click(wallPoint.x,wallPoint.y);await p.waitForSelector('[data-testid="inspect-partition"]');await p.waitForFunction(()=>window.planProbe?.().planning);let probe=await p.evaluate(()=>window.planProbe());
  assert.equal(probe.frames.length,0);assert.ok(probe.walls.every(w=>w.opacity===1&&w.depthWrite));assert.equal(await p.$('.pe-preview details'),null);
  await click('[data-testid="inspect-partition"]');await p.waitForSelector('[data-testid="partition-inspection-dialog"]');await p.waitForFunction(()=>window.planProbe().inspection&&window.planProbe().profiles.length>0);
  probe=await p.evaluate(()=>window.planProbe());assert.ok(probe.sheets.length>0);assert.ok(probe.sheets.every(s=>!s.transparent&&s.opacity===1&&s.depthWrite));
  await p.$eval('[data-testid="partition-inspection-dialog"]',e=>e.focus());await p.keyboard.down('Control');await p.keyboard.press('KeyD');await p.keyboard.up('Control');assert.ok(JSON.stringify(await state())===JSON.stringify(after),'Inspection shortcuts must not edit the underlying plan');
  // Actual metal mesh bounds, not merely the model's optimistic summary.
  const door=after.geometry.openings.find(o=>o.id==='b86-door-wet-split'),wall=after.geometry.walls.find(w=>w.id===door.wallId),L=Math.hypot(wall.x2-wall.x1,wall.z2-wall.z1),from=door.position-L/2,to=from+door.width;
  const crossing=probe.profiles.filter(m=>m.max[2]>from+.001&&m.min[2]<to-.001&&m.max[1]>.05&&m.min[1]<door.height-.001);
  if(crossing.length){console.log(JSON.stringify({from,to,height:door.height,crossing}));await p.screenshot({path:'artifacts/partition-inspection-failure.png'});}
  assert.equal(crossing.length,0,'A profile must not cross the actual door clearance');
  await p.screenshot({path:'artifacts/partition-inspection-door.png'});await click('[data-testid="partition-stage-0"]');await p.waitForFunction(()=>window.planProbe().frames.length===0);
  await click('[data-testid="partition-stage-2"]');await p.waitForFunction(()=>window.planProbe().profiles.length>0);await p.keyboard.press('Escape');await p.waitForSelector('[data-testid="partition-inspection-dialog"]',{hidden:true});assert.ok(await p.$('.pe-dialog'));assert.ok(JSON.stringify(await state())===JSON.stringify(after));console.log('PASS opaque mini-preview, separate local inspection, free door meshes, close/reassemble and read-only model');
  await p.setViewport({width:390,height:844});await click(`[data-room-id="${target.id}"].pe-room-list-item`);await set('[name=roomName]','Кухня · сохранено');await click('[data-testid="room-name-form"] button[type=submit]');assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await p.screenshot({path:'artifacts/plan-room-rename-mobile.png'});
  await click('.pe-header > button');await p.waitForSelector('.vw-tool-rail');await p.$$eval('.vw-mode-nav button',bs=>bs.find(b=>b.textContent==='Тур').click());await p.waitForSelector('.vw-tour-navigator');assert.ok(await p.$eval('.vw-tour-navigator',e=>e.textContent.includes('Кухня · сохранено')));
  await p.reload();await p.waitForSelector('.welcome-primary');await click('.welcome-primary');assert.equal((await state()).roomRegistry.find(r=>r.id===target.id).name,'Кухня · сохранено');assert.ok((await p.evaluate(()=>window.planRooms())).some(r=>r.surfaceId===target.surfaceId&&r.name==='Кухня · сохранено'));assert.deepEqual(errors,[]);
  console.log('PASS renamed room in actual mini-map, mobile editor, persisted reload and no WebGL/runtime errors');
}finally{await b.close();}
