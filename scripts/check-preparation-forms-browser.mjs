import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
const browser=await puppeteer.launch({headless:true});
try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000);
 await page.goto('http://127.0.0.1:5174/scripts/preparation-form-qa.html');
 await page.waitForSelector('input[name="thicknessMm"]');
 await page.$$eval('details',els=>els.forEach(e=>e.open=true));
 const fill=async(name,value)=>{const selector=`input[name="${name}"]`;await page.click(selector);await page.keyboard.down('Control');await page.keyboard.press('A');await page.keyboard.up('Control');await page.type(selector,String(value));};
 // Scope material/source to the preparation form, not the decorative finish form.
 const form=await page.$('input[name="thicknessMm"]');
 await form.evaluate(el=>el.form.setAttribute('data-qa','preparation'));
 for(const [name,value] of Object.entries({material:'QA plaster',source:'Test instruction',thicknessMm:10,kgM2At10Mm:8,bagKg:30,wastePct:5,chaseFillLitres:2})) {
   const selector=`form[data-qa="preparation"] input[name="${name}"]`;await page.click(selector);await page.keyboard.down('Control');await page.keyboard.press('A');await page.keyboard.up('Control');await page.type(selector,String(value));
 }
 await page.click('form[data-qa="preparation"] input[type="checkbox"]');
 for(const [name,value] of Object.entries({fillMaterial:'QA filling',fillSource:'Fill sheet',fillRate:1.5,fillBag:5,fillWaste:0})) await fill(name,value);
 await page.click('form[data-qa="preparation"] button[type="submit"]');
 await page.waitForFunction(()=>document.querySelector('[data-testid="quantities"]').textContent.includes('QA filling'));
 const read=()=>page.$eval('[data-testid="quantities"]',e=>JSON.parse(e.textContent));
 assert.equal((await read()).wallPreparation[0].quantity.fillKg,3);
 await page.reload();await page.waitForSelector('input[name="thicknessMm"]');await page.$$eval('details',els=>els.forEach(e=>e.open=true));
 assert.equal(await page.$eval('input[name="thicknessMm"]',e=>e.value),'10');
 await fill('thicknessMm',20);await page.$eval('input[name="thicknessMm"]',e=>e.form.requestSubmit());
 await page.waitForFunction(()=>JSON.parse(document.querySelector('[data-testid="quantities"]').textContent).wallPreparation[0].quantity.thicknessMm===20);
 for(const [name,value] of Object.entries({name:'QA box',count:2,holeDiameterMm:72,holeDepthMm:50,boxDiameterMm:68,boxDepthMm:45})) await fill(name,value);
 await page.$eval('input[name="holeDiameterMm"]',e=>e.form.requestSubmit());
 await page.waitForFunction(()=>document.querySelector('[data-testid="quantities"]').textContent.includes('QA box'));
 assert.equal((await read()).installationWork.rows.find(r=>r.work==='Подрозетник QA box').quantity,2);
 await page.reload();await page.waitForSelector('[data-testid="quantities"]');assert((await read()).installationWork.rows.some(r=>r.work==='Подрозетник QA box'));
 assert.deepEqual(errors,[]);console.log('PASS browser forms: separate materials, submit, reload, thickness recalculation, box list and persistence');
}finally{await browser.close();}
