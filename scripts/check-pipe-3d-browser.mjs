import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import {createWorkspace,createEmptyProject,STORAGE_KEY,restoreWorkspace,routeLength} from '../src/components/vision/workspaceModel.js';
import {createEquipment,equipmentPorts} from '../src/components/vision/equipmentModel.js';
import {reportQuantities,quantitiesCsv,projectReportHtml} from '../src/components/vision/projectOutputs.js';

let w=createEmptyProject(createWorkspace(),{name:'Water source',width:8,depth:7,height:3});
const a=w.activePlanId;
for(const [type,pos,id] of [['water-inlet-cws',[1,1,1],'cold'],['water-inlet-hws',[3,1,1],'hot'],['water-manifold',[2,1,2],'collector'],['sink',[4,0,4],'outside']])
 w.projects[a]=createEquipment(w.projects[a],type,pos,id);
w=createEmptyProject(w,{name:'Water target',width:10,depth:8,height:3});
const b=w.activePlanId;
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const page=await browser.newPage(),errors=[];
const url=new URL(process.argv[2]||'http://127.0.0.1:5391/vision');
try{
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(25000);
 await page.setViewport({width:1440,height:1000});
 await page.setRequestInterception(true);
 page.on('request',req=>req.method()==='GET'&&[url.origin,'null'].includes(new URL(req.url()).origin)?req.continue():req.abort());
 const click=async css=>{await page.waitForSelector(css);await page.$eval(css,b=>{if(b.disabled)throw Error(b.parentElement.innerText);b.click();});};
 const button=id=>click('[data-testid="'+id+'"]');
 const read=async()=>restoreWorkspace(await page.evaluate(k=>localStorage.getItem(k),STORAGE_KEY));
 const open=async name=>{
   await page.reload();await page.waitForSelector('.welcome-projects button');
   await page.$$eval('.welcome-projects button',(bs,name)=>bs.find(b=>b.textContent.includes(name)).click(),name);
   await page.waitForSelector('canvas');
 };
 await page.goto(url.href);await page.waitForSelector('.welcome-actions');
 await page.evaluate((k,w)=>localStorage.setItem(k,JSON.stringify(w)),STORAGE_KEY,w);
 await open('Water source');

 for(const kind of ['pipe-cws','pipe-hws']){
   await button('equipment-edit-3d');await button('pipe-3d');
   await page.waitForSelector('.route-cursor[open]');
   await page.click('[data-pipe="'+kind+'"]');
   await page.waitForSelector('[data-port-item="collector"]');
   await page.click('[data-port-item="collector"]');
   await page.waitForSelector('[data-port-item="outside"]');
   const {x,y}=await page.$eval('[data-testid=workspace-scene] canvas',el=>{
     const r=el.getBoundingClientRect();return {x:r.x+r.width*.51,y:r.y+r.height*.54};
   });
   await page.click('.route-cursor input[type=number]',{clickCount:3});
   await page.keyboard.down('Control');await page.keyboard.press('a');await page.keyboard.up('Control');
   await page.keyboard.type(kind==='pipe-cws'?'180':'260');
   await page.mouse.click(x,y);
   const draftLength=()=>page.$eval('[data-testid=pipe-length]',el=>el.innerText);
   const before=await draftLength();
   for(const mode of ['eye','orbit','top']){
     await page.click('[data-route-view="'+mode+'"]');
     await page.waitForSelector('[data-route-view="'+mode+'"][aria-pressed=true]');
     await page.mouse.move(x,y);await page.mouse.down({button:'right'});
     await page.mouse.move(x+25,y+10,{steps:3});await page.mouse.up({button:'right'});
     await page.keyboard.press('w');
     await button('route-cut');await button('route-cut');
     assert.equal(await draftLength(),before);
   }
   await page.mouse.click(x+40,y+20);
   await page.keyboard.press('Backspace');
   await page.mouse.click(x+55,y+25);
   await page.click('[data-port-item="outside"]');
   const length=await page.$eval('[data-testid=pipe-length]',el=>parseFloat(el.innerText));
   await page.type('.route-cursor input[placeholder]','Test-Pipe');
   await page.click('[data-testid=pipe-save]');
   await page.waitForFunction((k,id,kind)=>JSON.parse(localStorage.getItem(k)).projects[id].routes.some(r=>r.kind===kind),{},STORAGE_KEY,a,kind);
   await open('Water source');
   const p=(await read()).projects[a],r=p.routes.find(r=>r.kind===kind);
   assert.equal(r.sourcePort.equipmentId,'collector');
   assert.equal(r.destinationPort.equipmentId,'outside');
   assert(r.points.some(point=>Math.abs(point[1]-(kind==='pipe-cws'?.18:.26))<1e-5));
   for(const [ref,pt] of [[r.sourcePort,r.points[0]],[r.destinationPort,r.points.at(-1)]]){
     const port=equipmentPorts(p.equipment.find(e=>e.id===ref.equipmentId)).find(p=>p.id===ref.portId);
     assert.deepEqual(port.point,pt);
   }
   assert.equal(+routeLength(r).toFixed(2),length);
   assert.equal(reportQuantities(p).routes.length,p.routes.length);
   assert(reportQuantities(p).routes.find(row=>row.id===r.id).waterBends>0);
   assert(quantitiesCsv(p).includes('Фитинги ХВС/ГВС')&&projectReportHtml(p).includes('фитинги ≈'));
   assert(quantitiesCsv(p).includes('Test-Pipe')&&projectReportHtml(p).includes('Test-Pipe'));
   console.log('PASS',kind,length,r.points.length);
 }
 await button('equipment-edit-3d');await button('pipe-3d');await page.waitForSelector('.route-cursor[open]');
 await page.keyboard.press('Escape');
 await page.waitForSelector('.route-cursor',{hidden:true});
 assert.equal((await read()).projects[a].routes.length,2);
 const last=(await read()).projects[a];
 await click('[data-guide="tool-engineering"]');
 await click('.ee-dialog .pe-engineering-tabs button:nth-of-type(2)');
 for(const r of last.routes){
   const points=r.points.map(p=>p[0]+','+p[2]).join(' ');
   await page.waitForFunction(value=>[...document.querySelectorAll('.se-dialog polyline')].some(el=>el.getAttribute('points')===value),{},points);
 }
 await click('.se-dialog>.pe-header>button');
 await click('.vw-outputs-launch');
 await page.waitForFunction(()=>document.body.innerText.includes('фитинги ≈'));
 console.log('PASS matching 2D plan polylines, fittings and cancelled draft');
 assert.deepEqual(errors,[]);
} catch(e){
 console.log(errors,await page.evaluate(()=>document.querySelector('.route-cursor')?.innerText||document.body.innerText.slice(-400)));throw e;
}finally{await browser.close();}
