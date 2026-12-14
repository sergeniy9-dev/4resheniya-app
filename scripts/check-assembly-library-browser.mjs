import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import {createWorkspace,createEmptyProject,STORAGE_KEY,restoreWorkspace,routeLength} from '../src/components/vision/workspaceModel.js';
import {createEquipment,equipmentPorts} from '../src/components/vision/equipmentModel.js';
import {assemblyRows,quantitiesCsv,projectReportHtml} from '../src/components/vision/projectOutputs.js';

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
 await click('[data-guide="tool-engineering"]');
 await click('.ee-dialog .pe-engineering-tabs button:nth-of-type(2)');
 let count=0;
 for(const [kind,start,end] of [['cws','cold','collector'],['hws','hot','collector'],['cws','collector','outside']]){
   if(!await page.$('[data-connection-field="kind"]'))await button('fixture-connect');
   await page.select('[data-connection-field="kind"]','pipe-'+kind);
   for(const [field,eid,pid] of [['source',start,start==='collector'?'cws-1':'out'],['destination',end,end==='collector'?kind+'-in':kind]]){
    const sel='[data-connection-field="'+field+'"]';
    const value=await page.$$eval(sel+' option',(list,e,p)=>list.find(o=>o.value&&!o.disabled&&JSON.parse(o.value).equipmentId===e&&JSON.parse(o.value).portId===p)?.value,eid,pid);
    assert(value,eid+pid);await page.select(sel,value);
   }
   await button('fixture-connection-commit');
   await page.waitForFunction((k,id,n)=>JSON.parse(localStorage.getItem(k)).projects[id].routes.length===n,{},STORAGE_KEY,a,++count);
 }
 await click('.se-dialog>.pe-header>button');
 console.log('PASS three UI connections');
 await button('equipment-edit-3d');await button('open-assemblies');
 for(const id of ['cold','hot','collector'])await click('[data-assembly-member="'+id+'"]');
 await button('assembly-save');await page.waitForSelector('.assembly-lib [role=status]');
 assert((await page.$eval('.assembly-lib',e=>e.innerText)).includes('Подключить в новой'));
 const source=(await read()).projects[a];
 await open('Water target');await button('equipment-edit-3d');await button('open-assemblies');
 const mouse=process.env.ASSEMBLY_MOUSE;
 if(mouse){
   await button('assembly-place-3d');
   await page.waitForSelector('.assembly-cursor[open]');
   const rect=await page.$eval('[data-testid=workspace-scene] canvas',el=>el.getBoundingClientRect().toJSON());
   const move=async(x,y)=>{
     await page.mouse.move(x,y);
     await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
   };
   const status=()=>page.$eval('[data-testid=assembly-position]',e=>[e.dataset.wall,e.dataset.valid,e.innerText]);
   const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
   await move(x,y);
   await page.keyboard.press('r');
   await page.waitForFunction(()=>document.querySelector('.assembly-cursor section').innerText.includes('90°'));
   assert.equal((await read()).projects[b].equipment.length,0);
   await page.keyboard.press('Escape');
   await page.waitForSelector('.assembly-cursor',{hidden:true});
   await button('open-assemblies');await button('assembly-place-3d');
   await page.keyboard.press('r');
   let found=false;
   for(let i=0;i<36;i++){
     await move(x+rect.width*i/75,y);
     const [wall,valid]=await status();
     if(wall&&valid==='true'){found=true;break;}
   }
   console.log('Snap',await status(),errors);
   assert(found);
   await page.keyboard.press('r');
   await page.waitForFunction(()=>document.querySelector('[data-testid=assembly-position]').dataset.valid==='true');
   await page.keyboard.press('r');
   await page.waitForFunction(()=>document.querySelector('[data-testid=assembly-position]').dataset.valid==='true');
   await page.mouse.down();await page.mouse.up();
 }else await button('assembly-insert');
 await page.waitForFunction((k,id)=>JSON.parse(localStorage.getItem(k)).projects[id].equipment.length===3,{},STORAGE_KEY,b);
 await open('Water target');
 const restored=await read(),project=restored.projects[b];
 assert.deepEqual(restored.projects[a],source);
 assert.equal(project.routes.length,2);
 for(const r of project.routes){
   for(const [ref,end] of [[r.sourcePort,r.points[0]],[r.destinationPort,r.points.at(-1)]]){
     const item=project.equipment.find(e=>e.id===ref.equipmentId);
     const port=equipmentPorts(item).find(p=>p.id===ref.portId);
     assert(port.point.every((v,i)=>Math.abs(v-end[i])<.00001));
   }
   assert(project.equipment.some(e=>e.id===r.destinationPort.equipmentId));
   assert(Math.abs(routeLength(r)-routeLength(source.routes.find(old=>old.kind===r.kind)))<.00001);
 }
 assert.equal(assemblyRows(project).length,5);
 assert(quantitiesCsv(project).includes('Щит воды')&&projectReportHtml(project).includes('Щит воды'));
 if(!mouse){
 await button('equipment-edit-3d');await button('open-assemblies');await button('assembly-insert');
 await page.waitForSelector('.assembly-lib [role=alert]');
 assert.equal((await read()).projects[b].equipment.length,3);
 await click('[aria-label="Закрыть библиотеку"]');
 }
 await click('.vw-outputs-launch');await page.waitForSelector('[data-testid=assembly-report]');
 assert.equal((await page.$$('[data-testid=assembly-report] tbody tr')).length,5);
 assert.deepEqual(errors,[]);
 console.log('PASS library',mouse?'3D wall snap and rotation':'coordinate collision','reload, port coordinates, CSV and HTML');
} catch(error){
 console.log(errors,await page.evaluate(()=>document.querySelector('.assembly-lib')?.innerText||document.body.innerText.slice(-450)));
 throw error;
} finally {await browser.close()}
