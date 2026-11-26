import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import { createWorkspace, STORAGE_KEY } from '../src/components/vision/workspaceModel.js';
import { wallLength } from '../src/components/vision/planGeometry.js';

const workspace = createWorkspace();
const project = workspace.projects[workspace.activePlanId];
const source = project.geometry.openings.find(item => item.type === 'window');
assert.ok(source, 'Benchmark needs a source window');

let target = null;
for (const wall of project.geometry.walls) {
  const length = wallLength(wall);
  const occupied = project.geometry.openings.filter(item => item.wallId === wall.id).map(item => [item.position, item.position + item.width]).sort((a, b) => a[0] - b[0]);
  let cursor = .15;
  for (const [start, end] of [...occupied, [length, length]]) {
    if (start - cursor >= source.width + .3) { target = { wall, position: cursor + source.width / 2 }; break; }
    cursor = Math.max(cursor, end + .15);
  }
  if (target) break;
}
assert.ok(target, 'Benchmark needs free wall space for pasted window');

const browser = await puppeteer.launch({ headless: true });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 1000 });
  await page.goto('http://127.0.0.1:5174/vision', { waitUntil: 'domcontentloaded' });
  await page.evaluate((key, raw) => localStorage.setItem(key, raw), STORAGE_KEY, JSON.stringify(workspace));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.vw-plan-launch');
  await page.click('.vw-plan-launch');
  await page.waitForSelector(`[data-opening-id="${source.id}"]`);
  await page.click(`[data-opening-id="${source.id}"]`);
  const before = await page.$$eval('[data-opening-id]', nodes => nodes.length);

  const shortcut = (key, code) => page.evaluate(({ key, code }) => window.dispatchEvent(new KeyboardEvent('keydown', { key, code, ctrlKey: true, bubbles: true, cancelable: true })), { key, code });
  await shortcut('с', 'KeyC');
  await shortcut('м', 'KeyV');

  const point = await page.$eval('.pe-svg', (svg, data) => {
    const p = svg.createSVGPoint();
    const length = Math.hypot(data.wall.x2 - data.wall.x1, data.wall.z2 - data.wall.z1);
    p.x = data.wall.x1 + (data.wall.x2 - data.wall.x1) * data.position / length;
    p.y = data.wall.z1 + (data.wall.z2 - data.wall.z1) * data.position / length;
    const screen = p.matrixTransform(svg.getScreenCTM());
    return { x: screen.x, y: screen.y };
  }, target);
  await page.mouse.move(point.x, point.y);
  await page.waitForFunction(() => document.querySelector('.pe-svg')?.textContent.includes('ПРОЁМ'));
  const guide = await page.$eval('.pe-svg', node => node.textContent);
  assert.match(guide, /СЛЕВА \d+ · ПРОЁМ \d+ · СПРАВА \d+ мм/);
  await page.mouse.click(point.x, point.y);
  assert.equal(await page.$$eval('[data-opening-id]', nodes => nodes.length), before + 1);

  await shortcut('я', 'KeyZ');
  assert.equal(await page.$$eval('[data-opening-id]', nodes => nodes.length), before, 'Russian-layout Ctrl+Z removes pasted opening');

  await page.click(`[data-opening-id="${source.id}"]`);
  await shortcut('c', 'KeyC');
  await shortcut('v', 'KeyV');
  await page.mouse.move(point.x, point.y);
  await page.mouse.click(point.x, point.y);
  assert.equal(await page.$$eval('[data-opening-id]', nodes => nodes.length), before + 1, 'English-layout Ctrl+C/V pastes opening');

  // Native text copying must remain untouched while an input is focused.
  const width = await page.waitForSelector('.pe-form input[name="width"]');
  await width.focus();
  await shortcut('с', 'KeyC');
  await shortcut('м', 'KeyV');
  assert.equal(await page.$$eval('[data-opening-id]', nodes => nodes.length), before + 1);
  console.log('PASS plan clipboard: RU/EN Ctrl+C/V/Z, copied dimensions, live offsets, input isolation');
} finally {
  await browser.close();
}
