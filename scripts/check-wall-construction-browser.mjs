import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
const browser=await puppeteer.launch({headless:true});
try{const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:5174/scripts/wall-construction-qa.html');
await page.waitForSelector('summary');await page.click('summary');
const click=async text=>page.$$eval('button',(buttons,text)=>buttons.find(b=>b.textContent===text).click(),text);
await click('Добавить слой');
await page.type('fieldset input:not([type])','Материал QA');await page.type('fieldset input[type="number"]','100');
await click('Сохранить слои стены');await page.waitForSelector('[role="alert"]');
assert.ok((await page.$eval('[role="alert"]',e=>e.textContent)).includes('совпадать'));
await page.click('fieldset input[type="number"]');await page.keyboard.down('Control');await page.keyboard.press('A');await page.keyboard.up('Control');await page.keyboard.press('Backspace');await page.type('fieldset input[type="number"]','120');
await click('Сохранить слои стены');await page.waitForFunction(()=>document.querySelector('#result').textContent.includes('wall-axis'));
assert.ok((await page.$eval('#result',e=>e.textContent)).includes('Материал QA'));assert.deepEqual(errors,[]);
console.log('PASS wall layer UI: explicit composition, mismatch feedback, save');
}finally{await browser.close();}
