import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import puppeteer from 'puppeteer';
import { createWorkspace, restoreWorkspace, STORAGE_KEY } from '../src/components/vision/workspaceModel.js';
import { addDevice, createElectricalRoute, connectionIssues } from '../src/components/vision/electricalModel.js';

// A real connected graph gives both lamps and their controller the same supply group.
const seed = createWorkspace();
const planId = seed.activePlanId;
let initial = seed.projects[planId];
for (const [id, type, point] of [
  ['switch-test-panel', 'panel', [.5, 1.5, .5]],
  ['switch-test-box', 'junction', [1, 2.4, 1]],
  ['switch-test-light-a', 'light', [2, 2.5, 2]],
  ['switch-test-light-b', 'light', [3, 2.5, 2]],
]) {
  initial = addDevice(initial, { id, type, point, name: id, rotation: 0 });
}
initial = createElectricalRoute(initial, 'switch-test-panel', 'switch-test-box', [], 2.4, 'switch-test-feed');
initial = createElectricalRoute(initial, 'switch-test-box', 'switch-test-light-a', [], 2.4, 'switch-test-branch-a');
initial = createElectricalRoute(initial, 'switch-test-box', 'switch-test-light-b', [], 2.4, 'switch-test-branch-b');
seed.projects[planId] = initial;
assert.deepEqual(restoreWorkspace(JSON.stringify(seed)), seed);

await mkdir('artifacts', { recursive: true });
const browser = await puppeteer.launch({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setRequestInterception(true);
  page.on('request', request => /^(http:\/\/127\.0\.0\.1:5174\/|data:|blob:)/.test(request.url()) ? request.continue() : request.abort());
  await page.setViewport({ width: 1440, height: 1000 });
  await page.goto('http://127.0.0.1:5174/vision', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.vw-electric-launch');
  await page.evaluate((key, workspace) => localStorage.setItem(key, JSON.stringify(workspace)), STORAGE_KEY, seed);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.vw-electric-launch');
  if (page.viewport().width < 680) await page.click('.vw-mobile-nav button:first-child');
  await page.click('.vw-electric-launch');
  await page.waitForSelector('.ee-svg');

  const stored = () => page.evaluate(key => {
    const workspace = JSON.parse(localStorage.getItem(key));
    return workspace.projects[workspace.activePlanId];
  }, STORAGE_KEY);
  const clickPoint = async (x, z) => {
    const position = await page.$eval('.ee-svg', (svg, [x, z]) => {
      const p = svg.createSVGPoint(); p.x = x; p.y = z;
      const screen = p.matrixTransform(svg.getScreenCTM());
      return { x: screen.x, y: screen.y };
    }, [x, z]);
    await page.mouse.click(position.x, position.y);
  };
  const clickDevice = async id => {
    await page.click('[data-electric-device="' + id + '"] > :is(rect,circle)');
  };
  const lights = ['switch-test-light-a', 'switch-test-light-b'];
  const expectLights = async isOn => {
    for (const id of lights) {
      await page.waitForFunction((id, expected) => document.querySelector('[data-electric-device="' + id + '"]')?.getAttribute('data-light-on') === expected, {}, id, String(isOn));
    }
  };
  const enter = async (selector, value) => {
    const input = await page.waitForSelector(selector);
    await input.click();
    await page.keyboard.down('Control'); await page.keyboard.press('KeyA'); await page.keyboard.up('Control');
    await page.keyboard.type(String(value));
  };
  const historyKey = async redo => {
    await page.focus('.ee-switch-toggle');
    await page.keyboard.down('Control');
    if (redo) await page.keyboard.down('Shift');
    await page.keyboard.press('KeyZ');
    if (redo) await page.keyboard.up('Shift');
    await page.keyboard.up('Control');
  };

  await expectLights(false);
  await page.click('[data-electric-tool="switch"]');
  await clickPoint(2.5, 3);
  let saved = await stored();
  const controller = saved.devices.find(device => device.type === 'switch');
  assert.ok(controller, 'The switch placement tool creates a saved device.');
  assert.equal(controller.point[1], .9);
  assert.deepEqual(controller.targetIds, []);
  assert.equal(controller.isOn, false);

  await page.click('[data-electric-tool="route"]');
  await clickDevice('switch-test-box');
  await clickDevice(controller.id);
  await page.waitForSelector('.ee-route-summary');
  saved = await stored();
  const switchRoute = saved.routes.find(route => route.destinationId === controller.id);
  assert.equal(switchRoute?.sourceId, 'switch-test-box');

  await clickDevice(controller.id);
  await page.waitForSelector('.ee-switch-assignment');
  for (const id of lights) {
    await page.click('.ee-switch-assignment input[name="targetIds"][value="' + id + '"]');
  }
  await page.click('.ee-switch-assignment button[type="submit"]');
  saved = await stored();
  assert.deepEqual([...saved.devices.find(device => device.id === controller.id).targetIds].sort(), [...lights].sort());
  await expectLights(false);

  await page.click('.ee-switch-toggle');
  await page.waitForSelector('.ee-switch-toggle[aria-checked="true"]');
  await expectLights(true);
  assert.equal((await stored()).devices.find(device => device.id === controller.id).isOn, true);
  // Switching must preserve keyboard focus and an unapplied assignment draft.
  await page.click('.ee-switch-assignment input[value="switch-test-light-a"]');
  await page.click('.ee-switch-toggle');
  await expectLights(false);
  assert.equal(await page.$eval('.ee-switch-toggle', node => document.activeElement === node), true);
  assert.equal(await page.$eval('.ee-switch-assignment input[value="switch-test-light-a"]', node => node.checked), false);
  await page.keyboard.press('Space');
  await expectLights(true);
  await page.click('.ee-switch-assignment input[value="switch-test-light-a"]');
  await historyKey(false);
  await page.waitForSelector('.ee-switch-toggle[aria-checked="false"]');
  await expectLights(false);
  await historyKey(true);
  await page.waitForSelector('.ee-switch-toggle[aria-checked="true"]');
  await expectLights(true);
  await page.click('.ee-preview-night');
  await page.waitForSelector('.ee-preview-night[aria-pressed="true"]');
  await page.screenshot({ path: 'artifacts/vision-switches-desktop.png' });

  saved = await stored();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.vw-electric-launch');
  assert.deepEqual(await stored(), saved, 'Reload retains the whole graph, assignment and switch state.');
  if (page.viewport().width < 680) await page.click('.vw-mobile-nav button:first-child');
  await page.click('.vw-electric-launch');
  await page.waitForSelector('.ee-svg');
  await expectLights(true);
  await clickDevice(controller.id);
  await page.waitForSelector('.ee-switch-toggle[aria-checked="true"]');
  for (const id of lights) {
    assert.equal(await page.$eval('.ee-switch-assignment input[value="' + id + '"]', element => element.checked), true);
  }

  // A disconnected upstream cable must turn off both lamps even while the switch stays on.
  await clickDevice('switch-test-panel');
  await enter('.pe-form input[name="x"]', .8);
  await page.click('.pe-form button[type="submit"]');
  saved = await stored();
  assert.ok(connectionIssues(saved.routes.find(route => route.id === 'switch-test-feed'), saved.devices).length);
  assert.equal(saved.devices.find(device => device.id === controller.id).isOn, true);
  await expectLights(false);
  await clickDevice('switch-test-light-a');
  await page.waitForSelector('.ee-light-status');
  assert.ok((await page.$eval('.ee-light-status', element => element.textContent)).trim().length > 0, 'The light exposes a reason for its current state.');

  await page.setViewport({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Mobile layout must fit the viewport.');
  await page.screenshot({ path: 'artifacts/vision-switches-mobile.png' });
  saved = await stored();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.vw-electric-launch');
  assert.deepEqual(await stored(), saved, 'Reload must retain the stale cable and its visible state.');
  if (page.viewport().width < 680) await page.click('.vw-mobile-nav button:first-child');
  await page.click('.vw-electric-launch');
  await page.waitForSelector('.ee-svg');
  await expectLights(false);
  assert.deepEqual(errors, []);
  console.log('PASS switches browser: placement, branch connection, group assignment, on/off, undo/redo, reload, stale feed and mobile');
} finally {
  await browser.close();
}
