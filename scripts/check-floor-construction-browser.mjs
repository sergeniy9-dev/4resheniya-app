import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import puppeteer from 'puppeteer';
const browser=await puppeteer.launch({headless:true});
try {
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000);
 await page.setViewport({width:900,height:1000});
 await page.goto((process.env.VISION_TEST_URL||'http://127.0.0.1:5174')+'/scripts/floor-construction-qa.html');
 const open=async()=>{await page.waitForSelector('[data-testid="floor-construction"]');await page.$eval('[data-testid="floor-construction"]',el=>el.parentElement.open=true);};
 const button=async text=>{await page.$$eval('[data-testid="floor-construction"] button',(buttons,text)=>buttons.find(b=>b.textContent===text).click(),text);};
 const fill=async(name,value)=>{const selector=`[data-testid="floor-construction"] input[name="${name}"]`;await page.$eval(selector,el=>{const pick=el.closest('fieldset')?.querySelector('.floor-stack-card__pick');if(pick?.getAttribute('aria-expanded')==='false')pick.click();for(let parent=el.parentElement;parent;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;});await page.$eval(selector,el=>el.scrollIntoView({block:'center'}));await page.click(selector,{clickCount:3});await page.keyboard.down('Control');await page.keyboard.press('A');await page.keyboard.up('Control');await page.type(selector,String(value));};
 await open();await button('Добавить слой');
 await page.select('select[name="role-0"]','screed');await fill('material-0','Стяжка QA');await fill('thickness-0',60);await fill('density-0',2000);
 await button('Добавить слой');await page.select('select[name="role-1"]','finish');await fill('material-1','Плитка QA');await fill('thickness-1',10);
 await button('Сохранить состав пола');await page.waitForFunction(()=>document.querySelector('#report').textContent.includes('Стяжка QA'));
 await fill('axisMm',-40);await fill('outerDiameterMm',20);assert.ok((await page.$eval('[data-testid="floor-envelope"]',el=>el.textContent)).includes('В границах слоя'));
 await fill('axisMm',-65);assert.ok((await page.$eval('[data-testid="floor-envelope"]',el=>el.textContent)).includes('ниже конструкции'));
 await page.reload();await open();assert.equal(await page.$eval('input[name="thickness-0"]',el=>el.value),'60');
 await fill('thickness-0',80);await button('Отменить ввод');assert.equal(await page.$eval('input[name="thickness-0"]',el=>el.value),'60');
 await page.setViewport({width:390,height:844});await mkdir('artifacts',{recursive:true});await page.screenshot({path:'artifacts/floor-construction-mobile.png',fullPage:true});
 assert.deepEqual(errors,[]);console.log('PASS floor UI: actual inspector editing, saved quantities, envelope conflicts, reload, cancel draft and mobile');
}finally{await browser.close();}
