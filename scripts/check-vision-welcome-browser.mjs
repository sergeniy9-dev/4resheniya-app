import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000);
 await page.setViewport({width:1440,height:950});await page.goto('http://127.0.0.1:5174/vision');await page.waitForSelector('.vision-welcome');assert.equal(await page.$('canvas'),null,'No 3D scene on startup');
 await page.screenshot({path:'artifacts/vision-welcome-desktop.png'});
 await page.setViewport({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:'artifacts/vision-welcome-mobile.png',fullPage:true});
 await page.$$eval('.welcome-actions button',buttons=>buttons[1].click());await page.waitForSelector('.welcome-create');await page.click('.welcome-create button');await page.waitForSelector('.vw-header');
 assert.ok(await page.$eval('.vw-project-heading',e=>e.textContent.includes('Моя квартира')));await page.waitForFunction(()=>document.querySelector('.vw-save-status')?.textContent.includes('Сохранено'));
 await page.click('[aria-label="VISION — стартовый экран"]');await page.waitForSelector('.vision-welcome');await page.reload();await page.waitForSelector('.vision-welcome');assert.equal(await page.$('canvas'),null);assert.ok(await page.$eval('.welcome-hero',e=>e.textContent.includes('Моя квартира')));
 assert.deepEqual(errors,[]);console.log('PASS welcome startup without scene, desktop/mobile, create/save, home return, reload and last project');
}finally{await browser.close();}
