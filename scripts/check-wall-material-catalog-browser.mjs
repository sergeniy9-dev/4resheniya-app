import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import { wallFinishQuantities } from '../src/components/vision/wallFinishQuantities.js';

const browser = await puppeteer.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.evaluateOnNewDocument(() => { window.__VISION_ISOLATED_QA__ = true; });
  await page.setViewport({width:1600,height:1000});
  await page.goto((process.env.VISION_TEST_URL || 'http://127.0.0.1:5174') + '/scripts/planning-overview-qa.html');
  const click = async selector => {
    await page.waitForSelector(selector, {visible:true});
    await page.$eval(selector, element => element.scrollIntoView({block:'center'}));
    await page.click(selector);
  };
  const project = () => page.evaluate(() => {
    const workspace = window.planningSaved();
    return workspace.projects[workspace.activePlanId];
  });
  const open = async () => {
    await click('.welcome-primary');
    await page.waitForFunction(() => window.planningProbe?.().wallClicks.length);
  };
  const pick = async () => {
    const points = await page.evaluate(() => window.planningProbe().wallClicks.filter(point =>
      Math.abs(point.ndc[0]) < .8 && Math.abs(point.ndc[1]) < .7
    ));
    for (const {x,y} of points) {
      await page.mouse.click(x,y);
      if (await page.$('[data-testid="open-wall-materials"]')) return;
      if (await page.$('.vw-inspector.is-open')) await click('[aria-label="Закрыть инспектор"]');
    }
    assert.fail('Could not select a room-side wall in the live scene');
  };
  const launch = '[data-testid="open-wall-materials"]';
  const paint = '[data-sample="paint-matte"]';
  const chooseSage = () => click('.wmc-shades [aria-label="Шалфей"]');
  const green = () => window.planningProbe().finishSamples.some(({rgb:[r,g,b]}) => g > r + 5 && g > b + 10);
  await open();
  await pick();
  const before = await project();
  assert.equal(await page.$('.wmc-wall .vw-finish-palette'), null);
  await click('.wmc-wall-tabs button:nth-child(2)');
  assert.ok(await page.$('.wmc-wall-section'));
  await click('.wmc-wall-tabs button:nth-child(3)');
  assert.ok(await page.$eval('.wf-installation', section => section.open));
  await click('.wmc-wall-tabs button:first-child');
  await click(launch);
  await page.type('[aria-label="Поиск материала"]', 'матовая');
  assert.equal(await page.$$eval('.wmc-grid button', buttons => buttons.length), 1);
  await click(paint);
  await chooseSage();
  await page.waitForFunction(green);
  assert.deepEqual(await project(), before);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('.wmc'));
  assert.equal(await page.evaluate(green), false);
  await click(launch);
  await click(paint);
  await chooseSage();
  await page.$eval('.wmc footer button', button => button.scrollIntoView({block:'center'}));
  await click('.wmc footer button');
  const saved = await project();
  const row = wallFinishQuantities(saved).rows.find(item => item.assignment.texture?.sampleId === 'paint-matte');
  assert.ok(row?.area > 0);
  assert.equal(row.assignment.color, '#9da994');
  for (const key of ['geometry', 'routes', 'equipment', 'devices']) assert.deepEqual(saved[key], before[key]);
  await page.reload();
  await open();
  await page.waitForFunction(green);
  assert.deepEqual(await project(), saved);
  await pick();
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  // Puppeteer may reload when changing the mobile emulation flag.
  if (await page.$('.welcome-primary')) { await open(); await pick(); }
  await click(launch);
  await click(paint);
  await chooseSage();
  assert.equal(await page.$eval('.wmc', element => element.scrollWidth <= element.clientWidth), true);
  await click('.wmc footer button');
  assert.deepEqual(errors, []);
  console.log('PASS 3D material catalog: selection, search, draft/cancel, persistence, quantities, mobile');
} finally {
  await browser.close();
}
