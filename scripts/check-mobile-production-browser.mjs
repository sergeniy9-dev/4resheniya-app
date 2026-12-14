import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createWorkspace,STORAGE_KEY} from '../src/components/vision/workspaceModel.js';
import {createVentilationBenchmark} from '../src/components/vision/climateBenchmark.js';
const url=process.argv[2]||'http://127.0.0.1:5175/vision';
assert.ok(/^http:\/\/127\.0\.0\.1:\d+\/vision$/.test(url),'Local preview only');
const workspace=createWorkspace();workspace.projects.qaMobile=createVentilationBenchmark();workspace.activePlanId='qaMobile';
await mkdir('artifacts',{recursive:true});
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
let page;
try{
 page=await browser.newPage();const errors=[];page.setDefaultTimeout(20000);page.on('pageerror',e=>errors.push(e.message));
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2});
 await page.evaluateOnNewDocument((key,value)=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(value));},STORAGE_KEY,workspace);
 await page.goto(url);await page.waitForSelector('.welcome-primary');await page.click('.welcome-primary');await page.waitForSelector('canvas');
 const tap=async selector=>{await page.waitForSelector(selector,{visible:true});await page.$eval(selector,e=>e.scrollIntoView({block:'nearest'}));const r=await page.$eval(selector,e=>{const b=e.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2};});await page.touchscreen.tap(r.x,r.y);};
 const saved=()=>page.evaluate(key=>localStorage.getItem(key),STORAGE_KEY);const before=await saved();
 await tap('[data-guide="mode-tour"]');await page.waitForFunction(()=>{const r=document.querySelector('[data-testid="walk-touch-stick"]')?.getBoundingClientRect();return r?.width>0;});
 assert.equal(await page.$('[data-testid="walk-mouse-capture"]'),null);
 assert.ok(await page.$eval('canvas',e=>e.width<=e.clientWidth+1),'Phone renders at bounded DPR even on a 2x screen');
 const client=await page.createCDPSession();
 await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:180,y:420,id:1}]});
 await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:235,y:440,id:1}]});
 await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert.equal(await page.$eval('.vw-inspector',e=>getComputedStyle(e).display),'none','Swipe does not open an inspector');
 for(let i=0;i<5;i++){
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:65,y:420,id:1}]});
  await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:325,y:420,id:1}]});
  await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.ok(await page.$eval('[data-testid="walk-touch-stick"]',e=>e.getBoundingClientRect().width>0),'Screen joystick remains visible when looking away from the scene origin');
 }
 await page.screenshot({path:'artifacts/mobile-production-tour.png'});
 await tap('[aria-label="Настройки 3D-вида"]');await page.waitForSelector('.vw-scene-tools.is-open');
 await tap('[aria-label="Сцена и время"]');await page.waitForSelector('.vw-world-controls.is-open');
 await page.screenshot({path:'artifacts/mobile-production-menu.png'});await tap('[aria-label="Закрыть настройки вида"]');
 await tap('[aria-label="Мини-план"]');await page.waitForSelector('.vw-tour-navigator svg[role="group"]');await tap('[aria-label="Мини-план"]');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.equal(await saved(),before,'Production navigation preserves project JSON');assert.deepEqual(errors,[]);
 console.log('PASS production /vision: real bundle, touch-only tour, menu, map, no overflow, bounded 2x DPR, unchanged JSON and no runtime errors');
}catch(error){console.error(error);try{console.log(await page.evaluate(()=>{const ancestors=[];let e=document.querySelector('[data-testid="walk-touch-stick"]');while(e){const s=getComputedStyle(e);ancestors.push({tag:e.tagName,cls:e.className,style:e.getAttribute('style'),display:s.display,visibility:s.visibility,position:s.position,rect:e.getBoundingClientRect().toJSON()});e=e.parentElement;}return {root:document.querySelector('main')?.className,size:[innerWidth,innerHeight],media:matchMedia('(pointer: coarse)').matches,body:document.body.innerText.slice(0,1600),ancestors};}));await page.screenshot({path:'artifacts/mobile-production-failure.png'});}catch{}throw error;}finally{await browser.close();}
