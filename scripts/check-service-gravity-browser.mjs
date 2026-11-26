import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000);
 await page.setViewport({width:1440,height:1000});await page.goto('http://127.0.0.1:5174/scripts/route-purpose-qa.html');await page.waitForSelector('[data-testid="service-kind"]');
 const before=await page.evaluate(()=>window.purposeProbe());
 const input=async(value)=>{await page.click('[data-testid="service-height"]');await page.keyboard.down('Control');await page.keyboard.press('A');await page.keyboard.up('Control');await page.keyboard.type(value);};
 const point=async(x,z)=>{const p=await page.$eval('svg.se-svg',(svg,p)=>{const q=svg.createSVGPoint();q.x=p[0];q.y=p[1];const s=q.matrixTransform(svg.getScreenCTM());return {x:s.x,y:s.y};},[x,z]);await page.mouse.click(p.x,p.y);};
 await page.select('[data-testid="service-kind"]','pipe-sewer');await page.click('[data-service-tool="draw"]');await page.select('[aria-label="Назначение новой трассы"]','wastewater');
 await input('0.4');await point(1,3);await input('0.34');await point(3,3);await page.click('.se-finish');
 await page.waitForFunction(n=>window.purposeProbe().routes.length===n+1,{},before.routes.length);
 const route=await page.evaluate(()=>window.purposeProbe().routes.at(-1));assert.equal(route.points.length,2);assert.equal(route.points[0][1],.4);assert.equal(route.points[1][1],.34);assert.equal(route.points[0][2],route.points[1][2]);assert.ok(Math.abs(route.points[0][0]-1)<=.02&&Math.abs(route.points[1][0]-3)<=.02&&Math.abs(route.points[0][2]-3)<=.02,'Pointer pixels are snapped to 10 mm; no extra vertical node');assert.equal(route.purpose,'wastewater');
 assert.ok(await page.$eval('.se-slopes',e=>e.textContent.includes('3')));assert.ok(await page.$('.se-slopes tr[data-slope-status="downhill"]'));
 await page.click('[data-service-tool="undo"]');await page.waitForFunction(n=>window.purposeProbe().routes.length===n,{},before.routes.length);await page.click('[data-service-tool="redo"]');await page.waitForFunction(n=>window.purposeProbe().routes.length===n+1,{},before.routes.length);
 assert.deepEqual(await page.evaluate(()=>window.purposeProbe().routes.at(-1).points),route.points);
 await page.screenshot({path:'artifacts/service-gravity-desktop.png'});await page.reload();await page.waitForFunction(()=>window.purposeProbe?.().routes.length===3);assert.deepEqual(await page.evaluate(()=>window.purposeProbe().routes.at(-1).points),route.points);
 await page.setViewport({width:390,height:844});assert.ok(await page.$('[data-testid="service-height"]'));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=390));assert.deepEqual(errors,[]);
 console.log('PASS actual service editor: draw gravity profile at two heights, signed slope, undo/redo, save/reload and mobile');
}finally{await browser.close();}
