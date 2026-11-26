import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
const browser=await puppeteer.launch({headless:true});
try {
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000);
 await page.goto('http://127.0.0.1:5174/scripts/device-box-qa.html');await page.waitForSelector('details');await page.click('summary');
 const fill=async(k,v)=>{const s=`input[name="${k}"]`;await page.click(s);await page.keyboard.down('Control');await page.keyboard.press('A');await page.keyboard.up('Control');await page.type(s,String(v));};
 for(const [k,v] of Object.entries({name:'QA box',holeDiameterMm:72,holeDepthMm:50,boxDiameterMm:68,boxDepthMm:45})) await fill(k,v);
 const face=await page.$eval('select[name="faceId"]',s=>s.options[1].value);await page.select('select[name="faceId"]',face);await page.click('button[type="submit"]');
 await page.waitForFunction(()=>document.querySelector('#report').textContent.includes('Подрозетник QA box'));
 await page.reload();await page.waitForSelector('summary');await page.click('summary');assert.equal(await page.$eval('input[name="boxDepthMm"]',e=>e.value),'45');
 await fill('boxDepthMm',60);await page.click('button[type="submit"]');await page.waitForSelector('[role="alert"]');assert((await page.$eval('[role="alert"]',e=>e.textContent)).includes('не помещается'));
 await page.reload();await page.waitForSelector('#move');await page.click('#move');await page.click('summary');await page.waitForFunction(()=>document.querySelector('#report').textContent.includes('удалён'));
 await page.click('button[type="button"]');await page.waitForFunction(()=>!document.querySelector('#report').textContent.includes('удалён'));
 await page.reload();await page.waitForSelector('summary');assert.equal(await page.$('button[type="button"]'),null);assert.deepEqual(errors,[]);
 console.log('PASS browser device box: create, reload, invalid edit rejection, move warning, removal persistence');
}finally{await browser.close();}
