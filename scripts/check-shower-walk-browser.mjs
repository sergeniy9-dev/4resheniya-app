import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try {
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:5174/scripts/shower-walk-qa.html');
 await page.waitForFunction(()=>window.walkPlace&&window.walkProbe);
 await page.evaluate(()=>window.walkPlace(2.75,2.1));
 await page.waitForFunction(()=>Math.abs(window.walkProbe()[1]-1.765)<.00001);
 await page.evaluate(()=>window.walkPlace(2.75,3.1));
 await page.waitForFunction(()=>Math.abs(window.walkProbe()[1]-1.785)<.00001);
 await page.evaluate(()=>window.walkPlace(2.75,1.5));
 await page.waitForFunction(()=>Math.abs(window.walkProbe()[1]-1.65)<.00001);
 await page.waitForSelector('canvas[tabindex="0"]');await page.focus('canvas[tabindex="0"]');
 await page.evaluate(()=>window.walkPlace(3.1,2.6));
 await page.keyboard.down('KeyA');await new Promise(r=>setTimeout(r,500));await page.keyboard.up('KeyA');
 const pos=await page.evaluate(()=>window.walkProbe());assert.ok(pos[0]+3<3.32&&pos[0]+3>3.1,'Actual FirstPerson stops at glass');
 await page.keyboard.press('Escape');assert.deepEqual(errors,[]);
 console.log('PASS browser shower walk: camera follows sloped surface, returns to floor, focused movement stops at glass');
} finally {await browser.close();}
