import assert from 'node:assert/strict';
import {
  SERVICE_KINDS, createServiceRoute, editServiceRoute, insertServicePoint, isServiceRoute,
  moveServicePoint, removeServicePoint, removeServiceRoute, serviceIssues, serviceLength,
  slopeSegments, validateServiceRoute,
} from '../src/components/vision/servicesModel.js';

const base = { geometry: { height: 2.8 }, devices: [{ id: 'untouched' }], routes: [] };
let project = base;
for (const [index, kind] of SERVICE_KINDS.entries()) {
  project = createServiceRoute(project, kind, [[.5, .2, .5], [1, .2, 1], [2, .15, 1]], 'service-' + index);
}
assert.equal(project.routes.length, 6);
assert.equal(base.routes.length, 0, 'Creating a route must leave the source project immutable.');
assert.equal(project.devices, base.devices, 'Service editing must leave electrical devices alone.');
assert.ok(project.routes.every(route => route.origin === 'service' && isServiceRoute(route)));
const first = project.routes[0];
assert.ok(Math.abs(serviceLength(first)-2.05)<1e-10,'Orthogonal supply: 0.5 X + 0.5 Z + 0.05 rise + 1 X');
assert.equal(validateServiceRoute(first, 2.8), first);
assert.throws(() => createServiceRoute(project, 'pipe-cws', [[1, 0, 1], [2, 0, 2]], first.id));
assert.throws(() => createServiceRoute(project, 'cable', [[1, 0, 1], [2, 0, 2]], 'electric'));
assert.throws(() => createServiceRoute(project, 'pipe-cws', [[1, 0, 1], [1, 0, 1]], 'zero'));
assert.throws(() => createServiceRoute(project, 'pipe-cws', [[1, 0, 1], [1001, 0, 1]], 'bounds'));
assert.throws(() => createServiceRoute(project, 'pipe-cws', [[1, 0, 1], [2, 2.81, 1]], 'height'));
assert.throws(() => createServiceRoute(project, 'pipe-cws', [[1, 0, 1], [2, NaN, 1]], 'nan'));
assert.throws(() => createServiceRoute(project, 'pipe-cws', [[1, 0, 1], [1], [2, 0, 1]], 'short-point'));
assert.throws(() => createServiceRoute(project, 'pipe-cws', [[1, 0, 1], [], [2, 0, 1]], 'empty-point'));
assert.throws(() => validateServiceRoute({ ...first, origin: 'user' }, 2.8));
assert.throws(() => validateServiceRoute({ ...first, diameterMm: 4 }, 2.8));
assert.throws(() => validateServiceRoute({ ...first, diameterMm: 501 }, 2.8));
assert.throws(() => validateServiceRoute({ ...first, material: 'x'.repeat(161) }, 2.8));
assert.throws(() => validateServiceRoute({ ...first, points: Array.from({ length: 201 }, (_, i) => [i / 20, .2, 1]) }, 2.8));
assert.throws(() => editServiceRoute(project, first.id, { origin: 'user' }));
assert.throws(() => editServiceRoute(project, first.id, { id: 'rewrite' }));
const changed = editServiceRoute(project, first.id, {
  name: 'Supply', source: 'Manifold', destination: 'Sink', material: 'Pipe',
  installation: 'Surface', protection: 'Insulation', diameterMm: 32,
});
assert.equal(changed.routes[0].diameterMm, 32);
assert.equal(first.diameterMm, 25);
assert.deepEqual(serviceIssues(changed.routes[0]), []);
const moved = moveServicePoint(changed, first.id, 1, [1.5, .6, 1.5]);
assert.ok(moved.routes[0].points.some(p=>p.every((v,i)=>v===[1.5,.6,1.5][i])));
assert.deepEqual(changed.routes[0].points[1], [1, .2, .5]);
assert.throws(() => moveServicePoint(changed, first.id, -1, [1, 0, 1]));
const insertionBase={...changed,routes:[{...first,points:[[.5,.2,.5],[1.5,.2,.5],[1.5,.2,1.5]]}]};
const inserted = insertServicePoint(insertionBase, first.id, 0);
assert.deepEqual(inserted.routes[0].points[1], [1, .2, .5]);
assert.equal(inserted.routes[0].points.length, 4);
const reduced = removeServicePoint(inserted, first.id, 1);
assert.deepEqual(reduced.routes[0].points, insertionBase.routes[0].points);
const two = removeServicePoint(reduced, first.id, 1);
assert.throws(() => removeServicePoint(two, first.id, 0));
const deleted = removeServiceRoute(project, first.id);
assert.equal(deleted.routes.length, 5);
assert.equal(project.routes.length, 6);
assert.throws(() => removeServiceRoute(project, 'missing'));

const legacy = { id: 'demo-cws', kind: 'pipe-cws', name: 'Demo', source: 'A', destination: 'B', material: '', installation: '', protection: '', points: [[1, .1, 1], [2, .1, 2]] };
const electric = { id: 'e1', kind: 'cable', points: [[0, .2, 0], [1, .2, 1]] };
const demoProject = { ...base, routes: [legacy, electric] };
const editedLegacy = editServiceRoute(demoProject, legacy.id, { diameterMm: 20, material: 'Pipe' });
assert.equal(Object.hasOwn(editedLegacy.routes[0], 'origin'), false, 'Legacy routes must retain their identity and origin.');
assert.equal(editedLegacy.routes[1], electric);
assert.deepEqual(removeServiceRoute(demoProject, legacy.id).routes, [electric]);
assert.throws(() => removeServiceRoute(demoProject, electric.id));

const sewer = { ...first, kind: 'pipe-sewer', points: [[0, .4, 0], [2, .38, 0], [4, .38, 0], [5, .4, 0], [5, .2, 0], [5, .2, 0]] };
const slopes = slopeSegments(sewer);
assert.ok(Math.abs(slopes[0].slopePct - 1) < 1e-10, 'Signed slope uses the horizontal projection.');
assert.deepEqual(slopes.map(segment => segment.status), ['downhill', 'flat', 'uphill', 'vertical', 'zero']);
assert.ok(Math.abs(slopes[2].slopePct + 2) < 1e-10);
assert.equal(slopes[3].slopePct, null, 'Vertical segments have no finite projected slope.');
const sewerIssues=serviceIssues(sewer);
for(const text of ['начало','материал','прокладки','совпадающие','без перепада','подъём','ниже'])assert.ok(sewerIssues.some(s=>s.toLowerCase().includes(text)),text);
console.log('PASS service model: six systems, immutable edits, legacy retention, bounds, point insert/remove, measurements and signed slopes');

