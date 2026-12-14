import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import {createWorkspace,createEmptyProject,STORAGE_KEY} from '../src/components/vision/workspaceModel.js';
import {createEquipment} from '../src/components/vision/equipmentModel.js';

let w=createEmptyProject(createWorkspace(),{name:'Water source',width:8,depth:7,height:3});
const a=w.activePlanId;
for(const [type,pos,id] of [['water-inlet-cws',[1,1,1],'cold'],['water-inlet-hws',[3,1,1],'hot'],['water-manifold',[2,1,2],'collector'],['sink',[4,0,4],'outside'],['toilet',[4,0,4.76],'wc']])
 w.projects[a]=createEquipment(w.projects[a],type,pos,id);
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
 const wc='[data-service-equipment="wc"]';
 await page.waitForSelector(wc);
 await page.click(wc);
 const check=async()=>{
   const result=await page.evaluate(()=>{
     const labels=[...document.querySelectorAll('[data-equipment-label][visibility=visible]')].map(e=>e.getBoundingClientRect());
     const ring=document.querySelector('[data-service-equipment="wc"] .equipment-focus-ring');
     return [labels.length,labels.some((a,i)=>labels.slice(i+1).some(b=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)),getComputedStyle(ring.parentNode).outlineStyle,getComputedStyle(ring).vectorEffect];
   });
   assert(result[0]>=1);
   assert.deepEqual(result.slice(1),[false,'none','non-scaling-stroke']);
 };
 await check();
 await button('focus-equipment-plan');
 await page.waitForFunction(()=>document.querySelector('.se-svg').viewBox.baseVal.width<3);
 await check();
 const action=i=>click('.se-map-actions button:nth-child('+i+')');
 await action(1);assert.equal((await page.$$('[data-equipment-label]')).length,0);
 await action(1);await action(2);await action(3);
 await page.waitForSelector('.se-wide-plan');
 await page.setViewport({width:390,height:844});
 await page.waitForFunction(()=>document.querySelector('.se-svg').clientWidth<=390);
 await check();
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=390));
 await action(3);assert.deepEqual(errors,[]);
 console.log('PASS selection, labels, focus, layers, wide plan and mobile');
}finally{await browser.close()}
