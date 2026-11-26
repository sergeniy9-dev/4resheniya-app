import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import {createWorkspace,createEmptyProject,STORAGE_KEY} from '../src/components/vision/workspaceModel.js';
import {addDevice,createElectricalRoute,connectionIssues} from '../src/components/vision/electricalModel.js';
import {createServiceRoute} from '../src/components/vision/servicesModel.js';
let w=createEmptyProject(createWorkspace(),{name:'Drag test',width:6,depth:4,height:3});let p=w.projects[w.activePlanId];
p=addDevice(p,{id:'p',type:'panel',name:'Panel',point:[.5,1.5,1],rotation:0});p=addDevice(p,{id:'s',type:'socket',name:'Socket',point:[3,.3,1],rotation:0});p=createElectricalRoute(p,'p','s',[{x:2,z:2}],.2,'line');p=createServiceRoute(p,'pipe-cws',[[1,.5,3],[4,.5,3]],'water');w.projects[w.activePlanId]=p;
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
 const page=await browser.newPage(),errors=[];page.setDefaultTimeout(60000);page.on('pageerror',e=>errors.push(e.message));
 const client=await page.createCDPSession();await client.send('Network.enable');await client.send('Network.setBlockedURLs',{urls:['https://*']});
 await page.setViewport({width:1440,height:1000});await page.goto('http://127.0.0.1:5174/vision',{waitUntil:'domcontentloaded'});await page.waitForSelector('.vw-plan-launch');await page.evaluate((k,v)=>localStorage.setItem(k,v),STORAGE_KEY,JSON.stringify(w));await page.reload({waitUntil:'domcontentloaded'});await page.waitForSelector('.vw-plan-launch');
 const stored=()=>page.evaluate(k=>{const w=JSON.parse(localStorage.getItem(k));return w.projects[w.activePlanId];},STORAGE_KEY);
 const coord=(x,z)=>page.$eval('.pe-svg',(el,[x,z])=>{const p=el.createSVGPoint();p.x=x;p.y=z;const v=p.matrixTransform(el.getScreenCTM());return{x:v.x,y:v.y};},[x,z]);
 const click=async(x,z)=>{const p=await coord(x,z);await page.mouse.click(p.x,p.y);};
 const drag=async(a,b,cancel=false,button='left')=>{const from=await coord(...a),to=await coord(...b);await page.mouse.move(from.x,from.y);await page.mouse.down({button});await page.mouse.move(to.x,to.y,{steps:8});if(cancel)await page.keyboard.press('Escape');await page.mouse.up({button});};
 const open=async name=>{await page.$eval('.vw-'+name+'-launch',el=>el.click());await page.waitForSelector('.pe-svg');};
 const close=async()=>{await page.click('.pe-header button');await page.waitForSelector('.pe-svg',{hidden:true});};
 await open('plan');await click(6,2);assert.ok(await page.$('input[name="x1"]'),'normal wall click selects');await drag([6,2],[6.5,2]);assert.equal((await stored()).geometry.walls[1].x1,6.5);assert.equal((await stored()).geometry.walls[0].x2,6.5,'shared endpoint follows');await page.click('[aria-label="Отменить планировку"]');assert.deepEqual((await stored()).geometry,p.geometry);
 await drag([6,2],[6.5,2],true);assert.deepEqual((await stored()).geometry,p.geometry);await drag([6,2],[6.5,2],false,'middle');assert.deepEqual((await stored()).geometry,p.geometry);await close();
 await open('electric');await click(3,1);assert.ok(await page.$('[data-testid="copy-device"]'));await drag([3,1],[4,1]);let next=await stored();assert.equal(next.devices.find(d=>d.id==='s').point[0],4);assert.ok(connectionIssues(next.routes.find(r=>r.id==='line'),next.devices).length);await page.click('[aria-label="Отменить электрику"]');assert.deepEqual((await stored()).devices,p.devices);
 await page.click('[data-testid="copy-device"]');await click(2,3);next=await stored();assert.equal(next.devices.length,3);assert.equal(next.routes.length,p.routes.length);assert.deepEqual(next.devices.at(-1).point,[2,.3,3]);
 await page.$eval('[data-electric-route="line"]',el=>el.dispatchEvent(new MouseEvent('click',{bubbles:true})));await drag([2,2],[2.5,2.5]);assert.deepEqual((await stored()).routes.find(r=>r.id==='line').points[2],[2.5,.2,2.5]);await close();
 await open('services');await page.click('[data-service-list-route="water"]');await drag([1,3],[1.5,2.5]);assert.deepEqual((await stored()).routes.find(r=>r.id==='water').points[0],[1.5,.5,2.5]);await page.click('[data-service-tool="undo"]');assert.deepEqual((await stored()).routes.find(r=>r.id==='water').points,p.routes.find(r=>r.id==='water').points);
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});await page.waitForSelector('.vw-mobile-nav button:first-child');await page.click('.vw-mobile-nav button:first-child');await open('services');await page.$eval('[data-service-list-route="water"]',el=>el.click());const from=await coord(1,3),to=await coord(1.5,2.5);await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[from]});await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[to]});await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});assert.deepEqual((await stored()).routes.find(r=>r.id==='water').points[0],[1.5,.5,2.5]);
 assert.deepEqual(errors,[]);console.log('PASS dragging: wall and connected ends, one-step undo, Escape, pan isolation, devices and stale connections, independent copy, electric/service points, touch');
}finally{await browser.close();}