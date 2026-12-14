import puppeteer from 'puppeteer';import assert from 'node:assert/strict';
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000);
 await page.setViewport({width:1440,height:1000});await page.goto('http://127.0.0.1:5174/scripts/bathtub-qa.html');await page.waitForSelector('[data-service-equipment="b86-eq-bathtub"]');
 const before=await page.evaluate(()=>window.bathtubProbe());const tub=before.equipment.find(e=>e.id==='b86-eq-bathtub');
 const coord=async(x,z)=>page.$eval('.pe-svg',(el,[x,z])=>{const p=el.createSVGPoint();p.x=x;p.y=z;const r=p.matrixTransform(el.getScreenCTM());return {x:r.x,y:r.y};},[x,z]);
 // Pick where the linked pipe crosses the bathtub footprint: equipment must win the hit test.
 const portX=tub.position[0]-.2,portZ=tub.position[2]-.82;
 const a=await coord(portX,portZ+.05),b=await coord(portX+.2,portZ+.2);
 const hit=await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.closest('[data-service-equipment]')?.getAttribute('data-service-equipment'),a);
 assert.equal(hit,tub.id);
 await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(b.x,b.y,{steps:8});
 await page.waitForSelector('[data-testid="equipment-drag-preview"]');
 assert.deepEqual(await page.evaluate(()=>window.bathtubProbe()),before,'Preview does not change the project');
 const previewTransform=await page.$eval('[data-service-equipment="b86-eq-bathtub"]',e=>e.getAttribute('transform'));
 assert.notEqual(previewTransform,`translate(${tub.position[0]} ${tub.position[2]}) rotate(${tub.rotation})`);
 const pipeFollows=await page.evaluate(()=>{
   const svg=document.querySelector('.pe-svg'),tub=document.querySelector('[data-service-equipment="b86-eq-bathtub"]');
   const circle=tub.querySelector('circle'),p=svg.createSVGPoint();p.x=Number(circle.getAttribute('cx'));p.y=Number(circle.getAttribute('cy'));
   const world=p.matrixTransform(circle.getCTM()).matrixTransform(svg.getCTM().inverse());
   const line=document.querySelector('[data-service-route="b86-cws-bathtub"] polyline'),end=line.points.getItem(line.points.numberOfItems-1);
   return Math.hypot(end.x-world.x,end.y-world.y)<1e-6;
 });assert.ok(pipeFollows,'Visible cold-water endpoint follows the preview port');
 await page.screenshot({path:'artifacts/corner-bathtub-drag-preview.png'});
 await page.mouse.up();
 const after=await page.evaluate(()=>window.bathtubProbe());assert.ok(after.equipment.find(e=>e.id===tub.id).position[0]>tub.position[0]+.1);
 for(const r of before.routes)assert.equal(after.routes.find(v=>v.id===r.id).points.length,r.points.length);
 await page.click('[data-service-tool="undo"]');assert.deepEqual((await page.evaluate(()=>window.bathtubProbe())).equipment.find(e=>e.id===tub.id).position,tub.position);
 await page.click('[data-service-tool="redo"]');assert.deepEqual((await page.evaluate(()=>window.bathtubProbe())).equipment.find(e=>e.id===tub.id).position,after.equipment.find(e=>e.id===tub.id).position);
 const moved=after.equipment.find(e=>e.id===tub.id),c=await coord(moved.position[0]-.2,moved.position[2]-.77),d=await coord(moved.position[0],moved.position[2]-.57);
 await page.mouse.move(c.x,c.y);await page.mouse.down();await page.mouse.move(d.x,d.y,{steps:8});await page.waitForSelector('[data-testid="equipment-drag-preview"]');
 await page.keyboard.press('Escape');await page.mouse.up();assert.deepEqual(await page.evaluate(()=>window.bathtubProbe()),after,'Escape cancels preview without changing the project');
 await page.screenshot({path:'artifacts/corner-bathtub-editor.png'});assert.deepEqual(errors,[]);
 console.log('PASS actual pointer overlap, live pipe/port preview, immutable draft, Escape, unchanged point counts, undo/redo and WebGL');
}finally{await browser.close();}
