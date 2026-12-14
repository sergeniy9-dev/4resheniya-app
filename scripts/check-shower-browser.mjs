import puppeteer from 'puppeteer';import assert from 'node:assert/strict';
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000);
 await page.setViewport({width:900,height:1000});await page.goto('http://127.0.0.1:5174/scripts/shower-qa.html');await page.waitForSelector('summary');await page.click('summary');
 assert.ok(await page.$eval('form',e=>e.textContent.includes('не связан')));
 const original=await page.evaluate(()=>window.showerProbe());
 await page.$eval('[data-testid="shower-plan-move"]',e=>e.focus());await page.keyboard.press('ArrowRight');await page.click('[aria-label="Увеличить уклон душевой"]');
 assert.deepEqual(await page.evaluate(()=>window.showerProbe()),original,'3D model remains saved until draft is applied');
 await page.click('button[type="submit"]');const saved=(await page.evaluate(()=>window.showerProbe())).finishes.showerAssemblies;
 assert.equal(saved.length,1);assert.ok(Math.abs(saved[0].x-original.finishes.showerAssemblies[0].x-.01)<1e-8);assert.equal(saved[0].slopePercent,2.1);
 await page.screenshot({path:'artifacts/shower-assembly.png'});assert.deepEqual(errors,[]);console.log('PASS shower editor with actual 3D scene: warnings, draft isolation, moved coordinates/slope save and WebGL render');
}finally{await browser.close();}
