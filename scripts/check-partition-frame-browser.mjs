import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import puppeteer from 'puppeteer';
const browser=await puppeteer.launch({headless:true,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader']});
try{const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewport({width:1000,height:1000});
await page.goto('http://127.0.0.1:5174/scripts/partition-frame-qa.html');await page.waitForSelector('summary');await page.click('summary');
await page.$$eval('button',buttons=>buttons.find(b=>b.textContent.includes('Применить каркас')).click());await page.waitForFunction(()=>document.querySelector('#result').textContent==='saved');
await page.click('summary');await page.waitForSelector('svg[aria-label="Раскладка ПС и шурупов первой стороны"]');
assert.ok((await page.$eval('details',e=>e.textContent)).includes('403 шт.'));
await page.$$eval('summary',items=>items.find(s=>s.textContent.includes('Заполнение каркаса')).click());await page.type('input[name="insulation-material"]','Mineral wool UI QA');await page.type('input[name="insulation-source"]','Product UI QA');
await page.$$eval('button',buttons=>buttons.find(b=>b.textContent==='Применить изоляцию').click());
await page.$$eval('button',buttons=>buttons.find(b=>b.textContent==='Подсветить крепёж').click());
await page.waitForFunction(()=>document.querySelector('canvas').width>0);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await mkdir('artifacts',{recursive:true});await page.screenshot({path:'artifacts/partition-frame-desktop.png',fullPage:true});
await page.reload();await page.waitForFunction(()=>document.querySelector('#result').textContent==='saved');await page.click('summary');
await page.setViewport({width:390,height:844});await page.screenshot({path:'artifacts/partition-frame-mobile.png',fullPage:true});
assert.deepEqual(errors,[]);console.log('PASS frame UI and WebGL: assignment, actual layout count, highlight, reload, mobile');
}finally{await browser.close();}
