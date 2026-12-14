import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import {createWorkspace,createEmptyProject,STORAGE_KEY} from '../src/components/vision/workspaceModel.js';
import {createEquipment} from '../src/components/vision/equipmentModel.js';
import {planFixtureConnection} from '../src/components/vision/fixtureConnections.js';
const w=createEmptyProject(createWorkspace(),{name:'Frame QA',width:8,depth:8,height:3});
let p=createEquipment(w.projects[w.activePlanId],'water-manifold',[3,1,4],'in');
p=createEquipment(p,'sink',[4.3,0,4],'out');
const port=(equipmentId,portId)=>({equipmentId,portId});
w.projects[w.activePlanId]=planFixtureConnection(p,{id:'internal',kind:'pipe-cws',source:port('in','cws-1'),destination:port('out','cws')}).project;
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const page=await browser.newPage();
const url=new URL(process.argv[2]||'http://127.0.0.1:5391/vision');
const errors=[];
try{
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(18000);
 await page.setViewport({width:1440,height:1000});
 await page.setRequestInterception(true);
 page.on('request',req=>req.method()==='GET'&&[url.origin,'null'].includes(new URL(req.url()).origin)?req.continue():req.abort());
 const click=id=>page.click('[data-testid="'+id+'"]');
 const wait=async(n,grouped)=>page.waitForFunction(({key,n,grouped})=>{
   const w=JSON.parse(localStorage.getItem(key)),p=w.projects[w.activePlanId];
   return p.equipment.length===n&&!!p.equipment[0].placementGroupId===grouped;
 },{},{key:STORAGE_KEY,n,grouped});
 const open=async()=>{
   await page.reload();await page.waitForSelector('.welcome-projects button');
   await page.$$eval('.welcome-projects button',bs=>bs.find(b=>b.textContent.includes('Frame QA')).click());
   await page.waitForSelector('canvas');await click('equipment-edit-3d');
   await page.waitForSelector('[data-testid="placement-frame"]');
   await new Promise(resolve=>setTimeout(resolve,1300));
 };
 await page.goto(url.href);await page.waitForSelector('.welcome-actions');
 await page.evaluate((k,w)=>localStorage.setItem(k,JSON.stringify(w)),STORAGE_KEY,w);
 await open();
 await click('placement-frame');
 const area=await page.waitForSelector('[data-testid="placement-marquee"]');
 const r=await area.boundingBox();
 console.log('frame',r);
 await page.mouse.move(r.x+r.width*.22,r.y+r.height*.22);await page.mouse.down();
 await page.mouse.move(r.x+r.width*.76,r.y+r.height*.76,{steps:5});await page.mouse.up();
 await page.waitForSelector('[data-selected-count="2"]');
 await page.keyboard.down('Control');await page.keyboard.press('KeyG');await page.keyboard.up('Control');
 await wait(2,true);
 await open();
 const pos=await page.$eval('canvas',async el=>{
   const resource=performance.getEntriesByType('resource').find(entry=>entry.name.includes('/@react-three_fiber.js?'));
   const {_roots}=await import(resource.name);
   const {camera}=_roots.get(el).store.getState(),r=el.getBoundingClientRect();
   const pt=camera.position.clone().set(.3,.72,0).project(camera);
   return [r.x+(1+pt.x)*r.width/2,r.y+(1-pt.y)*r.height/2];
 });
 await page.mouse.click(...pos);await page.waitForSelector('[data-selected-count="2"]');
 await page.waitForSelector('[data-testid=placement-group]');
 await page.$eval('[data-testid=placement-selection] input[name=x]',el=>{el.value='100'});
 await click('placement-offset');await page.waitForSelector('[data-testid=equipment-placement-status][data-valid=true]');
 await click('equipment-placement-confirm');
 await page.waitForFunction(key=>{
   const w=JSON.parse(localStorage.getItem(key)),p=w.projects[w.activePlanId];
   return p.equipment.every((e,i)=>Math.abs(e.position[0]-[3.1,4.4][i])<1e-6);
 },{},STORAGE_KEY);
 await page.keyboard.down('Control');await page.keyboard.press('KeyD');await page.keyboard.up('Control');
 await wait(4,true);
 const data=await page.evaluate(key=>{const w=JSON.parse(localStorage.getItem(key));return w.projects[w.activePlanId]},STORAGE_KEY);
 assert.equal(data.routes.length,2);
 assert.equal(data.routes[1].sourcePort.equipmentId,data.equipment[2].id);
 assert.notEqual(data.equipment[0].placementGroupId,data.equipment[2].placementGroupId);
 await click('placement-undo');await wait(2,true);
 await click('placement-group');await wait(2,false);
 assert.deepEqual(errors,[]);
 console.log('PASS marquee, group, reload, click member, copy pipe, undo, ungroup');
}catch(error){
 console.log(errors,await page.evaluate(()=>document.body.innerText.slice(-650)));
 await page.screenshot({path:'artifacts/group-error.png'});throw error;
}finally{await browser.close()}
