import assert from 'node:assert/strict';
import { reportQuantities, projectSvg, quantitiesCsv, projectReportHtml } from '../src/components/vision/projectOutputs.js';
import { SYSTEMS, createWorkspace } from '../src/components/vision/workspaceModel.js';

const project = {
  name: 'Тестовый проект',
  geometry: {
    height: 3,
    walls: [
      { id: 'a', x1: 2, z1: 1, x2: 6, z2: 1, thickness: .2 },
      { id: 'b', x1: 6, z1: 1, x2: 6, z2: 4, thickness: .2 },
      { id: 'c', x1: 6, z1: 4, x2: 2, z2: 4, thickness: .2 },
      { id: 'd', x1: 2, z1: 4, x2: 2, z2: 1, thickness: .2 },
    ],
    openings: [
      { id: 'door', wallId: 'a', type: 'door', position: 1, width: 1, height: 2, sillHeight: 0 },
      { id: 'window', wallId: 'b', type: 'window', position: 1, width: 1, height: 1.5, sillHeight: 1 },
    ],
  },
  routes: SYSTEMS.map((system, index) => ({
    id: 'line-' + index, kind: system.kinds[0], name: system.name + ' тест', material: 'Материал ' + index,
    installation: 'Открыто', protection: 'Оболочка', source: 'Начало', destination: 'Конец',
    points: [[2, 0, 1], [2, 3, 1], [6, 3, 1]],
  })),
  devices: [{ id: 'panel', type: 'panel', name: 'Щит', point: [2, 1.5, 1] }, { id: 'socket', type: 'socket', name: 'Розетка', point: [6, .3, 1] }],
  finishes: {
    floor: { material: 'Плитка', thicknessMm: 10, color: '#aabbcc' },
    wall: { material: 'Штукатурка', thicknessMm: 20, color: '#aabbcc' },
    ceiling: { material: 'Окраска', thicknessMm: 1, color: '#ffffff' },
    rates: { floor: 2, wall: 1, ceiling: 3, electric: 4 },
  },
  review: [{ id: 'check-1', title: 'Фото скрытой прокладки', status: 'done', note: 'Проверил исполнитель' }, { id: 'check-2', title: 'Размеры', status: 'todo', note: '' }],
};
const snapshot = JSON.stringify(project);
const quantities = reportQuantities(project);
assert.deepEqual(quantities.bounds, { minX: 2, maxX: 6, minZ: 1, maxZ: 4, width: 4, depth: 3 });
assert.ok(Math.abs(quantities.floorArea - 10.64) < 1e-8, '3.8 × 2.8 m internal area; tolerate floating-point arithmetic only');
assert.equal(quantities.wallLength, 14);
assert.equal(quantities.openingArea, 3.5);
assert.equal(quantities.wallArea, 77);
const floorItem=quantities.quantityItems.find(row=>row.id==='surface-floor');
const wallItem=quantities.quantityItems.find(row=>row.id==='surface-wall');
assert.ok(Math.abs(floorItem.quantity*floorItem.thicknessMm/1000-.1064)<1e-8);
assert.ok(Math.abs(wallItem.quantity*wallItem.thicknessMm/1000-1.54)<1e-8);
assert.ok(Math.abs(quantities.conditionalTotal - (10.64 * 5 + 77 + 28)) < 1e-8);
assert.equal(quantities.systems.length, SYSTEMS.length);
assert.ok(quantities.systems.every(system => system.count === 1 && system.length === 7));
assert.equal(quantities.routes.length, SYSTEMS.length);
assert.equal(quantities.devices.length, 2);
assert.equal(quantities.review.done, 1);
assert.equal(quantities.review.total, 2);
assert.equal(JSON.stringify(project), snapshot, 'Outputs must not mutate the project');

const noExtras = reportQuantities({ ...project, finishes: undefined, review: undefined });
assert.equal(noExtras.conditionalTotal, 0);
assert.equal(noExtras.review.total, 0);
assert.ok(noExtras.rows.filter(row => row.rate !== null).every(row => row.rate === 0));
const unknown = reportQuantities({ ...project, routes: [...project.routes, { id: 'other', kind: 'future-system', points: [[0, 0, 0], [1, 0, 0]] }] });
assert.equal(unknown.systems.find(system => system.id === 'other').length, 1, 'Unknown systems must not disappear from quantities');

const svg = projectSvg(project);
assert.match(svg, /xmlns="http:\/\/www.w3.org\/2000\/svg"/);
assert.match(svg, /4 м по осям/);
assert.match(svg, /3 м<\/text>/);
assert.match(svg, /Розетка: 1 шт./);
for (const system of SYSTEMS) assert.ok(svg.includes(system.name), 'Every system must have a legend entry');
const dimensions = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
assert.ok(Number(dimensions[1]) >= 740 && Number(dimensions[2]) > 300);

const report = projectReportHtml(project);
assert.match(report, /по внутренним граням стен/);
assert.match(report, /Помещение 1/);
assert.ok(quantitiesCsv(project).includes("Периметр, м"));
assert.match(report, /минус проёмы с обеих сторон/);
assert.match(report, /без монтажного запаса/);
assert.match(report, /Контроль работ: 1 из 2/);
assert.match(report, /Ctrl\+P/);
assert.match(report, /default-src 'none'/);
assert.ok(!/<script|<link|<iframe|\sonload=/i.test(report));
assert.ok(!report.includes('₽'));

const nasty = structuredClone(project);
nasty.name = '  =HYPERLINK("https://bad.test","run")<script>alert(1)</script>';
nasty.routes[0].name = '\t@SUM(1+1)<img src=x onerror=alert(1)>';
nasty.routes[0].material = '"+SUM(A1:A2)"\r\nNew line </td><script>bad()</script>';
nasty.routes[0].source = '+1+2';
nasty.routes[0].destination = '-1+2';
nasty.finishes.floor.material = '=IMPORTXML("https://bad.test")';
nasty.finishes.floor.color = 'red" onload="alert(1)';
nasty.review[0].title = '☑ </strong><svg onload=alert(1)>';
nasty.review[0].note = '@cmd\n</p><script>alert(2)</script>';
nasty.devices[0].name = '</title><script>bad()</script>';
nasty.geometry.walls[0].id = '"><script>bad()</script>';
nasty.geometry.openings[0].wallId = nasty.geometry.walls[0].id;
const evilSvg = projectSvg(nasty);
const evilHtml = projectReportHtml(nasty);
for (const output of [evilSvg, evilHtml]) {
  assert.ok(!output.includes('<script>'), 'User content must never become markup');
  assert.ok(!output.includes('<img src=x'));
  assert.ok(!output.includes('<svg onload'));
  assert.ok(output.includes('&lt;script&gt;'));
  assert.ok(!output.includes('red" onload="'));
}
const csv = quantitiesCsv(nasty);
assert.ok(csv.startsWith('\uFEFF'));
assert.ok(csv.includes("\"'  =HYPERLINK("), 'Whitespace-prefixed formulas must be escaped');
assert.ok(csv.includes("\"'\t@SUM"), 'Tab-prefixed formulas must be escaped');
assert.ok(csv.includes("\"'=IMPORTXML"));
assert.ok(csv.includes("\"'+1+2\""));
assert.ok(csv.includes("\"'-1+2\""));
assert.ok(csv.includes('""https://bad.test""'), 'Quotes must be doubled in CSV');
assert.ok(csv.includes('New line </td><script>bad()</script>'), 'CSV text is quoted data, not HTML');
assert.ok(csv.includes('Итог по категории'));
assert.ok(csv.includes('№ трассы'));

// Non-finite or injected coordinates must not enter SVG attributes.
const broken = structuredClone(project);
broken.routes[0].points = [['1" onload="bad()', 0, 0], [Infinity, 0, 0]];
broken.devices[0].point[0] = '1" onload="bad()';
const brokenSvg = projectSvg(broken);
assert.ok(!brokenSvg.includes('onload'));
assert.ok(!brokenSvg.includes('NaN'));
assert.ok(!brokenSvg.includes('Infinity'));

for (const item of Object.values(createWorkspace().projects)) {
  assert.ok(Number.isFinite(reportQuantities(item).conditionalTotal));
  assert.ok(projectSvg(item).startsWith('<svg'));
  assert.ok(quantitiesCsv(item).startsWith('\uFEFF'));
  assert.ok(projectReportHtml(item).startsWith('<!doctype html>'));
}
console.log('Vision outputs: quantities, complete system totals, estimates, CSV formula safety, SVG/HTML escaping and legacy defaults passed.');
