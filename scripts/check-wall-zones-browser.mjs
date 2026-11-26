import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setViewport({width:420,height:1000});await page.goto('http://127.0.0.1:5174/scripts/wall-zones-qa.html');
 await page.waitForSelector('[data-coverage="half"]');await page.click('[data-coverage="half"]');
 await page.click('[aria-label="Редактируемая зона"] button:nth-child(2)');
 await page.click('.vw-finish-palette button:nth-child(3)');
 let assignment=await page.evaluate(()=>window.zoneProbe().finishes.wallAssignments[0]);
 assert.equal(assignment.finishType,'paint');assert.equal(assignment.splitFinish.finishType,'wallpaper');
 await page.click('.wf-texture-library summary');await page.click('[data-texture="wallpaper-stripes"]');
 assert.equal((await page.evaluate(()=>window.zoneProbe().finishes.wallAssignments[0])).splitFinish.texture.sampleId,'wallpaper-stripes');
 await page.evaluate(async()=>{
  const canvas=document.createElement('canvas');canvas.width=canvas.height=16;const ctx=canvas.getContext('2d');ctx.fillStyle='#ff0000';ctx.fillRect(0,0,16,16);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));const data=new DataTransfer();data.items.add(new File([blob],'red-sample.png',{type:'image/png'}));
  const input=document.querySelector('.wf-texture-library input[type="file"]');input.files=data.files;input.dispatchEvent(new Event('change',{bubbles:true}));
 });
 await page.waitForFunction(()=>window.zoneProbe().finishes.wallAssignments[0].splitFinish.texture.kind==='image');
 await page.waitForFunction(()=>window.wallTextureProbe?.()?.[0]===255&&window.wallTextureProbe()[1]===0);
 await page.click('[aria-label="Редактируемая зона"] button:first-child');await page.click('.vw-finish-palette button:nth-child(2)');
 assignment=await page.evaluate(()=>window.zoneProbe().finishes.wallAssignments[0]);
 assert.equal(assignment.finishType,'tile');assert.equal(assignment.splitFinish.finishType,'wallpaper');
 assert.equal(assignment.texture,undefined);assert.equal(assignment.splitFinish.texture.kind,'image');
 await page.evaluate(()=>window.zoneReload());assert.deepEqual(await page.evaluate(()=>window.zoneProbe().finishes.wallAssignments[0]),assignment);
 await page.click('[aria-label="Редактируемая зона"] button:nth-child(2)');await page.click('.wf-texture-library summary');
 await page.screenshot({path:'artifacts/wall-texture-library.png',fullPage:true});
 assert.deepEqual(errors,[]);console.log('PASS zone switching, sample selection, custom PNG upload, actual 3D pixels, independent finishes, narrow screen, workspace restore');
}finally{await browser.close();}
