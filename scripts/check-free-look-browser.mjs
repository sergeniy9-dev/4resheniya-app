import puppeteer from 'puppeteer';
import assert from 'node:assert/strict';

const browser = await puppeteer.launch({ headless:true, args:['--enable-unsafe-swiftshader','--use-angle=swiftshader'] });
const delay = ms=>new Promise(resolve=>setTimeout(resolve,ms));
try {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', error=>errors.push(error.message));
  await page.evaluateOnNewDocument(()=>{
    HTMLCanvasElement.prototype.requestPointerLock = () => { throw Error('Pointer lock disabled in this browser'); };
  });
  await page.goto('http://127.0.0.1:5174/scripts/free-look-qa.html');
  const canvas = 'canvas[tabindex="0"]';
  await page.waitForSelector(canvas);
  await page.waitForFunction(()=>Math.abs(window.lookProbe?.()?.[1])>.99);
  const {x,y} = await page.$eval(canvas,node=>{
    const box=node.getBoundingClientRect();
    return {x:box.left+box.width/2,y:box.top+box.height/2};
  });
  const look = ()=>page.evaluate(()=>window.lookProbe());
  const initial = await look();
  await page.mouse.move(x-80,y-20);await page.mouse.move(x,y);
  assert.deepEqual(await look(),initial);
  await page.mouse.click(x,y);
  assert.equal(await page.evaluate(()=>window.lookPicked),'centre-target');
  await page.evaluate(()=>{window.lookPicked=null;});
  await page.mouse.down({button:'right'});
  await page.mouse.move(x+135,y+20,{steps:4});
  await page.waitForFunction(q=>JSON.stringify(window.lookProbe())!==JSON.stringify(q),{},initial);
  assert.ok(await page.$eval(canvas,node=>node.dataset.walkLooking==='true'&&document.activeElement===node));
  await page.mouse.up({button:'right'});
  await page.waitForFunction(()=>!document.querySelector('canvas').dataset.walkLooking);
  assert.equal(await page.evaluate(()=>window.lookPicked),null,'Looking cannot select an object');
  const turned = await look();
  await page.mouse.move(x+60,y-45);
  await page.click('[data-testid="mini-map"]');
  assert.equal(await page.$eval('[data-testid="mini-map"]',node=>node.textContent),'Мини-карта 1');
  assert.deepEqual(await look(),turned);
  await page.focus(canvas);
  const before = await page.evaluate(()=>window.walkPosition());
  await page.keyboard.down('KeyW');
  await page.waitForFunction(p=>Math.hypot(window.walkPosition()[0]-p[0],window.walkPosition()[2]-p[2])>.08,{},before);
  await page.click('[data-testid="mini-map"]');
  const stopped = await page.evaluate(()=>window.walkPosition());
  await delay(140);
  assert.deepEqual(await page.evaluate(()=>window.walkPosition()),stopped,'Focus leaving the scene stops held keys');
  await page.keyboard.up('KeyW');
  await page.mouse.move(x,y);
  await page.mouse.down({button:'right'});
  await page.keyboard.press('Escape');
  assert.ok(await page.$eval(canvas,node=>!node.dataset.walkLooking&&document.activeElement!==node&&!document.pointerLockElement));
  await page.mouse.up({button:'right'});
  assert.deepEqual(errors,[]);
  console.log('PASS walking with pointer lock disabled: right drag, left picking, immediate map access, focused WASD and Escape');
} finally { await browser.close(); }
