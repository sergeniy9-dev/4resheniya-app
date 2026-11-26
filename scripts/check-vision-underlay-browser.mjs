import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import {STORAGE_KEY} from '../src/components/vision/workspaceModel.js';
if(!process.argv[2])throw new Error('Pass a PDF path as the first argument.');
const browser=await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
 const page=await browser.newPage(),errors=[];page.setDefaultTimeout(60000);page.on('console',m=>{if(m.type()==='error')console.error(m.text());});page.on('requestfailed',r=>{if(r.url().startsWith('http://127.0.0.1'))console.error(r.url(),r.failure());});page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
 const client=await page.createCDPSession();await client.send('Network.enable');await client.send('Network.setBlockedURLs',{urls:['https://*']});
 await page.setViewport({width:1440,height:1000});await page.goto((process.env.VISION_TEST_URL || 'http://127.0.0.1:5174')+'/vision',{waitUntil:'domcontentloaded'});await page.waitForSelector('.vw-plan-launch').catch(async e=>{console.error('PAGE',await page.$eval('body',b=>b.innerText.slice(0,1500)));throw e;});await page.click('.vw-plan-launch');
 await (await page.waitForSelector('[data-testid="drawing-file"]')).uploadFile(process.argv[2]);await page.waitForFunction(()=>document.querySelector('[data-testid="drawing-preview"]') || (document.querySelector('.drawing-import [role="status"]') && !document.querySelector('.drawing-import input[type="file"]').disabled),{timeout:60000}).catch(async error=>{console.error(await page.$eval('.drawing-import',e=>e.textContent));throw error;});
 assert.ok(await page.$('[data-testid="drawing-preview"]'));
 const clickText=async text=>page.$$eval('.drawing-import button',(buttons,text)=>{const b=buttons.find(b=>b.textContent===text);if(!b)throw Error('Missing '+text);b.click();},text);
 const point=async(x,y)=>{const p=await page.$eval('[data-testid="drawing-preview"]',(svg,[x,y])=>{const box=svg.viewBox.baseVal,p=svg.createSVGPoint();p.x=x*box.width;p.y=y*box.height;const c=p.matrixTransform(svg.getScreenCTM());return {x:c.x,y:c.y};},[x,y]);await page.mouse.click(p.x,p.y);};
 await clickText('Обрезать');await clickText('Увеличить чертёж');await point(.035,.08);await point(.31,.83);await clickText('Вернуться к настройкам');await clickText('Оставить фрагмент');
 await clickText('Увеличить чертёж');await point(.2,.5);await point(.8,.5);await clickText('Вернуться к настройкам');
 await page.type('.drawing-import input[name="distance"]','20');await clickText('Добавить подложку');await page.waitForSelector('[data-testid="drawing-underlay"]');
 const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),STORAGE_KEY);const project=saved.projects[saved.activePlanId];assert.ok(project.underlay.width>32&&project.underlay.width<35);assert.ok(project.underlay.data.startsWith('data:image/jpeg;base64,'));assert.equal(project.underlay.page,1);
 await page.click('[aria-label="Показать весь план"]');assert.ok(Number((await page.$eval('.pe-svg',el=>el.getAttribute('viewBox'))).split(' ')[2])>project.underlay.width);
 await page.screenshot({path:'artifacts/vision-pdf-underlay.png'});
 await page.click('.pe-header button');await page.waitForSelector('.pe-dialog',{hidden:true});
 for(const kind of ['electric','services']){await page.$eval('.vw-'+kind+'-launch',el=>el.click());await page.waitForSelector('[data-testid="drawing-underlay"]');await page.keyboard.press('Escape');await page.waitForSelector('[data-testid="drawing-underlay"]',{hidden:true});}
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForSelector('.vw-plan-launch');await page.click('.vw-plan-launch');await page.waitForSelector('[data-testid="drawing-underlay"]');
 assert.equal(await page.$eval('[data-testid="drawing-underlay"]',el=>Number(el.getAttribute('width'))),project.underlay.width);
 await page.evaluate(async()=>{const c=document.createElement('canvas');c.width=800;c.height=400;const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,800,400);ctx.strokeRect(50,50,600,250);const blob=await new Promise(r=>c.toBlob(r));const dt=new DataTransfer();dt.items.add(new File([blob],'test.png',{type:'image/png'}));const input=document.querySelector('[data-testid="drawing-file"]');input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));});
 await page.waitForSelector('[data-testid="drawing-preview"]');await clickText('Отменить импорт');
 assert.equal(await page.$eval('[data-testid="drawing-underlay"]',el=>Number(el.getAttribute('width'))),project.underlay.width);
 await page.setViewport({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 assert.deepEqual(errors,[]);console.log('PASS actual PDF: load, crop, calibration, fit, three editors, saved reload and mobile. Test scale is synthetic, not an inferred building measurement.');
}finally{await browser.close();}