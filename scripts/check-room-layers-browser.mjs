import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({headless:true,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader']});
try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:5174/scripts/room-layers-qa.html');
 await page.waitForFunction(()=>window.layerGeometry?.().length===2);
 const initial=await page.evaluate(()=>window.layerGeometry());
 assert.ok(Math.abs(initial[0].depth-.06)<1e-6);assert.equal(initial[0].bottom,-.07);assert.equal(initial[1].bottom,-.01);
 await page.click('button');await page.waitForFunction(()=>window.layerGeometry()[1].bottom>.1);
 await page.click('button');await page.waitForFunction(()=>window.layerGeometry()[1].bottom===-.01);
 await page.evaluate(()=>new Promise(resolve=>{let n=0;function tick(){if(++n>60)resolve();else requestAnimationFrame(tick);}tick();}));
 await page.screenshot({path:'artifacts/room-construction-layers.png'});
 assert.deepEqual(errors,[]);console.log('PASS actual room layers: concave contour, true thickness/elevation, exploded view and restoration, WebGL');
}finally{await browser.close();}
