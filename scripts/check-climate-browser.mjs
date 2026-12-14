import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
// Temporary fresh browser profile, never the person's open browser/session.
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000);await page.setViewport({width:1440,height:1000});
 const click=async s=>{await page.$eval(s,e=>e.scrollIntoView({block:'center'}));await page.click(s);};
 const faceDoor=async()=>{
   const canvas='canvas[tabindex="0"]';
   await page.waitForSelector(canvas);
   await page.focus(canvas);
   await page.waitForFunction(()=>Math.abs(window.climateDirection()[1])<.01);
   const [dx,,dz]=await page.evaluate(()=>window.climateDirection());
   const yaw=Math.atan2(-dx,-dz), turn=Math.atan2(Math.sin(yaw-Math.PI),Math.cos(yaw-Math.PI));
   if(Math.abs(turn)>.01){
     const box=await page.$eval(canvas,node=>node.getBoundingClientRect().toJSON());
     const steps=Math.ceil(Math.abs(turn)/1.5);
     for(let i=0;i<steps;i++){
       const x=box.left+box.width/2,y=box.top+box.height/2;
       await page.mouse.move(x,y);await page.mouse.down({button:'right'});
       await page.mouse.move(x+turn/.003/steps,y,{steps:6});await page.mouse.up({button:'right'});
     }
   }
   await page.waitForFunction(()=>window.climateDirection()[2]>.99);
 };
 await page.goto('http://127.0.0.1:5174/scripts/climate-qa.html');await page.waitForSelector('.welcome-primary');
 const original=await page.evaluate(()=>window.climateWorkspace().projects);
 await page.click('.welcome-primary');await page.waitForSelector('[data-testid="air-mode-air"]');
 const w=await page.evaluate(()=>window.climateWorkspace());assert.deepEqual(w.projects,original);assert.match(w.projects[w.activePlanId].name,/Climate Lab/);
 await page.click('[data-testid="air-mode-heat"]');await page.click('[data-testid="air-open-calculation"]');await page.waitForSelector('[data-testid="climate-status"][data-status="calculated"]');assert.equal((await page.$$('[data-room-result]')).length,7);
 // Drei's default Html range can cover modal controls with millions-level z-index.
 await page.waitForSelector('.climate-room-value');
 assert.ok(await page.$$eval('.climate-scene-label',labels=>labels.every(label=>{for(let p=label.parentElement;p&&p!==document.body;p=p.parentElement)if(p.style.zIndex&&Number(p.style.zIndex)>5)return false;return true;})),'Scene labels must stay below the calculation drawer');
 const target='[role="dialog"] [data-testid="door-controls"][data-opening-id="b86-door-bath"]';await click(target+' [data-door-angle="0"]');
 await page.waitForFunction(()=>window.climateWorkspace().projects[window.climateWorkspace().activePlanId].climate.doors.find(d=>d.openingId==='b86-door-bath').angleDeg===0);
 assert.equal(await page.$eval('[data-testid="climate-status"]',e=>e.dataset.status),'calculated');
 await page.screenshot({path:'artifacts/climate-balance-desktop.png'});
 await page.reload();await page.waitForSelector('.welcome-primary');await page.click('.welcome-primary');await page.waitForSelector('[data-testid="air-mode-air"]');await page.click('[data-testid="air-mode-air"]');await page.click('[data-testid="air-open-calculation"]');
 assert.equal(await page.$eval(target+' [data-door-angle="0"]',e=>e.getAttribute('aria-pressed')),'true');
 await page.setViewport({width:390,height:844});await page.waitForSelector('[data-room-result]');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.screenshot({path:'artifacts/climate-balance-mobile.png'});
 await page.setViewport({width:1440,height:1000});await page.goto('http://127.0.0.1:5174/scripts/climate-qa.html?mode=scene');await page.waitForFunction(()=>window.climateMeshes?.().leaves.length===9);
 const before=await page.evaluate(()=>window.climateMeshes());assert.ok(before.air.length>=7);
 const bottom='main>section[data-testid="door-controls"]';await click(bottom+' [data-door-angle="0"]');await page.waitForFunction(()=>window.climateProbe().project.climate.doors.find(d=>d.openingId==='b86-door-bath').angleDeg===0);
 await page.waitForFunction((old)=>window.climateMeshes().leaves.find(d=>d.id==='b86-door-bath').rotation!==old,before.leaves.find(d=>d.id==='b86-door-bath').rotation);
 const closed=await page.evaluate(()=>window.climateMeshes());assert.notDeepEqual(closed.leaves.find(d=>d.id==='b86-door-bath').position,before.leaves.find(d=>d.id==='b86-door-bath').position);assert.ok(closed.air.every(a=>a.flowM3h>0));
 // Pick the actual R3F leaf, not an artificial selection callback.
 // A closed leaf is hidden by its lintel from a top camera: expose it at 45°.
 await click(bottom+' [data-door-angle="45"]');await page.waitForFunction((old)=>window.climateMeshes().leaves.find(d=>d.id==='b86-door-bath').rotation!==old,closed.leaves.find(d=>d.id==='b86-door-bath').rotation);
 const screen=await page.evaluate(()=>window.climateMeshes().leaves.find(d=>d.id==='b86-door-bath').screen);await page.mouse.click(screen.x,screen.y);await page.waitForFunction(()=>window.climateProbe().selection?.type==='door');assert.equal(await page.$eval('[data-testid="qa-selection"]',e=>e.textContent),'door:b86-door-bath');
 await page.screenshot({path:'artifacts/climate-air-doors-scene.png'});
 await page.reload();await page.waitForFunction(()=>window.climateMeshes?.().leaves.length===9);assert.equal(await page.$eval(bottom+' [data-door-angle="45"]',e=>e.getAttribute('aria-pressed')),'true');
 await click(bottom+' [data-door-angle="0"]');await click('[data-testid="qa-walk"]');await faceDoor();await page.evaluate(()=>window.climateSetWalkStart());
 await page.keyboard.down('KeyW');await new Promise(r=>setTimeout(r,1800));await page.keyboard.up('KeyW');const closedZ=await page.evaluate(()=>window.climateCamera()[2]+4);assert.ok(closedZ<2.85,closedZ+' crossed the closed leaf');await page.keyboard.press('Escape');
 await click(bottom+' [data-door-angle="90"]');await faceDoor();await page.evaluate(()=>window.climateSetWalkStart());await page.keyboard.down('KeyW');await page.waitForFunction(()=>window.climateCamera()[2]+4>3.3,{timeout:15000}).catch(async e=>{console.log(await page.evaluate(()=>({camera:window.climateCamera(),dir:window.climateDirection(),door:window.climateProbe().project.climate.doors.find(d=>d.openingId==='b86-door-bath'),errors:[...document.querySelectorAll('[role=alert]')].map(e=>e.textContent)})));throw e;});await page.keyboard.up('KeyW');await page.keyboard.press('Escape');
 await click('[data-testid="qa-top"]');
 await click('[data-testid="qa-climate-panel"]');await page.waitForSelector('[data-testid="climate-apply"]');
 const input='[aria-label="Плотность, кг/м³"]';await page.$eval(input,e=>e.focus());await page.keyboard.down('Control');await page.keyboard.press('A');await page.keyboard.up('Control');await page.keyboard.press('Backspace');await click('[data-testid="climate-apply"]');await page.waitForSelector('[data-testid="climate-status"][data-status="incomplete"]');assert.equal(await page.evaluate(()=>window.climateProbe().project.climate.air.densityKgM3),null);
 await click('[aria-label="Закрыть расчёт климата"]');await page.waitForFunction(()=>window.climateMeshes().air.length===0,'Incomplete results must not leave stale flow arrows');
 assert.deepEqual(errors,[]);console.log('PASS climate actual workspace/scene: saved climate fixture remains unchanged on open, seven room balances, door controls+WebGL pose+real picking+flow directions, reload, null input removes stale arrows, 390px');
}finally{await browser.close();}
