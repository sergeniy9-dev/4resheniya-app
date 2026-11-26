import puppeteer from 'puppeteer';import assert from 'node:assert/strict';
const browser=await puppeteer.launch({headless:true});try{const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:5174/scripts/floor-ribbon-qa.html');await page.waitForSelector('.vw-floor-ribbon button');
const click=async text=>page.evaluate(t=>[...document.querySelectorAll('button')].find(e=>e.textContent.includes(t)).click(),text);
await click('Разрез');await click('Гидроизоляция');assert.deepEqual(await page.evaluate(()=>window.ribbonProbe()),{mode:'assembled',layerId:'b'});
assert.ok(await page.$eval('.vw-floor-ribbon__details',e=>e.textContent.includes('Отметки')&&e.textContent.includes('Нет плотности')));
await click('Раскрыть');assert.deepEqual(await page.evaluate(()=>window.ribbonProbe()),{mode:'exploded',layerId:''});
await click('Сборка');assert.deepEqual(await page.evaluate(()=>window.ribbonProbe()),{mode:'stages',layerId:'a'});
await page.click('[aria-label="Следующий слой"]');assert.equal((await page.evaluate(()=>window.ribbonProbe())).layerId,'b');
await page.click('[aria-label="Предыдущий слой"]');assert.equal((await page.evaluate(()=>window.ribbonProbe())).layerId,'a');
await page.setViewport({width:390,height:844});assert.ok(await page.$eval('.vw-floor-ribbon',e=>e.getBoundingClientRect().right<=390));
await click('Готовый пол');assert.equal(await page.$('.vw-floor-ribbon__layers'),null);assert.deepEqual(errors,[]);console.log('PASS floor ribbon: details, actual sequence, previous/next, layer choice, mode reset, finished view and narrow viewport');}finally{await browser.close();}
