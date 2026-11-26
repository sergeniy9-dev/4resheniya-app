import { ceilingContour, ceilingSummary, ceilingAssemblyMetrics, CEILING_TYPES, CEILING_STAGES, CEILING_STATUS } from './ceilingSystem.js';
import { projectHydraulicStates } from './hydraulicProject.js';

const e = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const n = value => Number.isFinite(value) ? Number(value.toFixed(3)).toLocaleString('ru-RU') : '—';
const table = (head, rows) => '<table><thead><tr>' + head.map(h => '<th>' + e(h) + '</th>').join('') + '</tr></thead><tbody>' + rows.map(row => '<tr>' + row.map(cell => '<td>' + e(cell) + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
const svgStart = (height, title) => '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="' + height + '" viewBox="0 0 900 ' + height + '" role="img" aria-label="' + e(title) + '" style="font-family:Arial,sans-serif"><rect width="100%" height="100%" fill="white"/><g fill="#253e4b"><text x="35" y="30" font-size="18">' + e(title) + '</text>';

export function ceilingSheetSvg(c, project) {
  const q = ceilingSummary(c, project), split = ceilingAssemblyMetrics(c);
  const scale = Math.min(720 / c.width, 410 / c.depth);
  const x = v => 65 + (v - c.x) * scale, z = v => 85 + (v - c.z) * scale;
  const contour = points => points.map(p => x(p.x) + ',' + z(p.z)).join(' ');
  const line = (points, color) => '<line x1="' + x(points[0][0]) + '" y1="' + z(points[0][1]) + '" x2="' + x(points[1][0]) + '" y2="' + z(points[1][1]) + '" stroke="' + color + '" stroke-width="1.5"/>';
  return svgStart(600, c.name + ' · ' + CEILING_TYPES[c.type]) +
    '<text x="35" y="53" font-size="12">Низ +' + n(c.bottom) + ' м · опускание ' + n(q.drop * 1000) + ' мм · площадь ' + n(q.area) + ' м²</text>' +
    '<polygon points="' + contour(ceilingContour(c)) + '" fill="#e7ecee" stroke="#526b76"/>' +
    (split ? '<polygon points="' + contour(split.innerContour) + '" fill="#dceefa" stroke="#4285a1"/>' : '') +
    q.layout.main.map(p => line(p, '#286980')).join('') + q.layout.cross.map(p => line(p, '#9d6c85')).join('') +
    q.layout.hangers.map(([px, pz], i) => '<circle cx="' + x(px) + '" cy="' + z(pz) + '" r="2.8" fill="#b47928"><title>П' + (i + 1) + ' X=' + n(px) + '; Z=' + n(pz) + ' м</title></circle>' + (q.layout.hangers.length < 70 ? '<text x="' + (x(px) + 4) + '" y="' + (z(pz) - 4) + '" font-size="8">' + (i + 1) + '</text>' : '')).join('') +
    c.mounts.map((m, i) => '<rect x="' + (x(m.x) - 4) + '" y="' + (z(m.z) - 4) + '" width="8" height="8" fill="#384b60"/><text x="' + (x(m.x) + 6) + '" y="' + (z(m.z) + 6) + '" font-size="10">М' + (i + 1) + '</text>').join('') +
    '<text x="35" y="525" font-size="12">X=' + n(c.x) + ' · Z=' + n(c.z) + ' · габарит ' + n(c.width) + ' × ' + n(c.depth) + ' м</text>' +
    '<text x="35" y="548" font-size="11">Синий — основные профили · розовый — несущие · точки — подвесы · М — монтажные точки.</text>' +
    '<text x="35" y="570" font-size="11">Схема по модели. Профили показаны осями; крепёж, стыки и несущая способность требуют проверки.</text></g></svg>';
}

export function ceilingSheetRows(c, project) {
  const q = ceilingSummary(c, project), split = ceilingAssemblyMetrics(c);
  return [
    ['Потолок', c.name, CEILING_TYPES[c.type]],
    ['Документ системы', c.source], ['Основание', c.base], ['Узлы и монтаж', c.nodes],
    ['Отметка низа / опускание, м', c.bottom, q.drop], ['Площадь / периметр', q.area, q.perimeter],
    ...(split ? [['Площадь ГКЛ / натяжной части, м²', split.drywallArea, split.stretchArea], ['Стык частей, м', split.jointLength]] : []),
    ['Каркас: уровни / высота профиля, мм', c.frameLevels, c.profileHeightMm],
    ['Профиль / подвес / анкер / соединитель', c.profile, c.hanger, c.anchor, c.connector],
    ['Шаги основных / несущих / подвесов / отступ, мм', c.mainStepMm, c.crossStepMm, c.hangerStepMm, c.edgeMm],
    ['Предельные шаги / отступ из документа, мм', c.maxMainStepMm, c.maxCrossStepMm, c.maxHangerStepMm, c.maxEdgeMm],
    ['Предел слоёв / нагрузки; доп. нагрузка, кг/м²', c.maxLayers, c.maxMass, c.extraLoad],
    ['Профили основные / несущие, м; подвесы / пересечения, шт.', q.mainLength, q.crossLength, q.layout.hangers.length, q.layout.connectors],
    ...c.layers.map((l, i) => ['Слой от каркаса ' + (i + 1), l.material, 'мм', l.thicknessMm, 'кг/м²', l.mass, 'шаг крепежа, мм', l.screwStepMm]),
    ...Object.entries(c.stretch || {}).map(([key, value]) => ['Натяжная система · ' + key, value]),
    ...ceilingContour(c).map((p, i) => ['Вершина ' + (i + 1), 'X, м', p.x, 'Z, м', p.z]),
    ...q.layout.hangers.map(([x, z], i) => ['Подвес П' + (i + 1), 'X, м', x, 'Z, м', z]),
    ...c.mounts.map((m, i) => ['Монтажная точка М' + (i + 1), m.name, m.kind, 'X/Z, м', m.x, m.z, m.product, m.support, m.anchor, m.source, m.note]),
    ...q.issues.map(issue => ['Замечание', issue]),
    ...q.stages.map(s => [CEILING_STAGES.find(([id]) => id === s.id)?.[1] || s.id, CEILING_STATUS[s.status], s.stale ? 'Требуется повторная проверка' : '', s.person, s.date, s.evidence]),
  ];
}

export function ceilingSheetsHtml(project) {
  return (project.ceilings || []).map(c => '<section><h2>Потолочная система · ' + e(c.name) + '</h2><div class="plan">' + ceilingSheetSvg(c, project) + '</div><p>Координаты от начала плана. Отметки пользователя не заменяют акт скрытых работ. Схема каркаса ГКЛ ограничена ГКЛ-частью; усиления у внутреннего контура и подвесы каждого обрезанного участка требуют проектного решения.</p>' +
    table(['Параметр / этап', 'Значения'], ceilingSheetRows(c, project).map(([label, ...values]) => [label, values.map(v => typeof v === 'number' ? n(v) : v ?? '').join(' · ')])) + '</section>').join('');
}

// Orthographic slice around the wall axis, including both sides.
export function wallElevation(project, wallId, band = .5) {
  const wall = project.geometry.walls.find(w => w.id === wallId);
  if (!wall) throw Error('Стена не найдена.');
  if (!Number.isFinite(band) || band < .05 || band > 2) throw Error('Глубина развёртки: 0,05–2 м.');
  const length = Math.hypot(wall.x2 - wall.x1, wall.z2 - wall.z1), height = project.geometry.height;
  const dx = (wall.x2 - wall.x1) / length, dz = (wall.z2 - wall.z1) / length;
  const local = p => [(p[0] - wall.x1) * dx + (p[2] - wall.z1) * dz, p[1], -(p[0] - wall.x1) * dz + (p[2] - wall.z1) * dx];
  const inside = p => p[0] >= 0 && p[0] <= length && p[1] >= 0 && p[1] <= height && Math.abs(p[2]) <= band;
  const routes = (project.routes || []).flatMap(route => {
    const segments = [];
    for (let i = 1; i < route.points.length; i++) {
      const a = local(route.points[i - 1]), b = local(route.points[i]);
      let lo = 0, hi = 1;
      for (const [axis, min, max] of [[0, 0, length], [1, 0, height], [2, -band, band]]) {
        const delta = b[axis] - a[axis];
        if (Math.abs(delta) < 1e-12) { if (a[axis] < min || a[axis] > max) { hi = -1; break; } }
        else { const t = (min - a[axis]) / delta, u = (max - a[axis]) / delta; lo = Math.max(lo, Math.min(t, u)); hi = Math.min(hi, Math.max(t, u)); }
      }
      if (lo <= hi) segments.push([lo, hi].map(t => a.map((v, axis) => v + (b[axis] - v) * t)));
    }
    return segments.length ? [{ route, segments }] : [];
  });
  const devices = (project.devices || []).map(device => ({ device, point: local(device.point) })).filter(d => inside(d.point));
  return { wall, length, height, routes, devices, band };
}

export function elevationSvg(project, wallId, band = .5) {
  const q = wallElevation(project, wallId, band), states = projectHydraulicStates(project);
  const scale = Math.min(720 / q.length, 400 / q.height), x = u => 65 + u * scale, y = h => 85 + (q.height - h) * scale;
  const footer = 130 + q.height * scale;
  const color = kind => kind === 'pipe-cws' ? '#2482b8' : kind === 'pipe-hws' ? '#c24b45' : kind === 'cable' ? '#a77a16' : '#725c8d';
  const lines = q.routes.map(({ route, segments }, i) => segments.map(([a, b]) => '<line x1="' + x(a[0]) + '" y1="' + y(a[1]) + '" x2="' + x(b[0]) + '" y2="' + y(b[1]) + '" stroke="' + color(route.kind) + '" stroke-width="3"><title>' + e(route.name) + '</title></line>').join('') + '<text x="' + (x(segments[0][0][0]) + 5) + '" y="' + (y(segments[0][0][1]) - 5) + '" font-size="11">Т' + (i + 1) + '</text>').join('');
  const openings = (project.geometry.openings || []).filter(o => o.wallId === wallId).map(o => '<rect x="' + x(o.position) + '" y="' + y(o.sillHeight + o.height) + '" width="' + o.width * scale + '" height="' + o.height * scale + '" fill="#edf5f8" stroke="#85a7b7"/>').join('');
  const legend = q.routes.map(({ route }, i) => {
    const s = states[route.id];
    const topologyLabel={available:'открытый путь к вводу',isolated:'отсечено краном','no-supply':'нет давления на вводе',unverified:'подача не определена'};
    const stateText=s?.mode==='network-topology'?' · '+topologyLabel[s.status]+' · расход/напор не рассчитаны':s?' · стенд отдельной ветви: '+n(s.flowLMin)+' л/мин · подача '+n(s.supplyPressureBar)+' бар · перед потребителем '+n(s.pressureBeforeTerminalBar)+' бар':'';
    return '<text x="35" y="' + (footer + 45 + i * 20) + '" font-size="11">Т' + (i + 1) + ' · ' + e(route.name) + ' · Ø ' + n(route.diameterMm) + ' мм' + e(stateText) + '</text>';
  }).join('');
  return svgStart(footer + 100 + q.routes.length * 20 + q.devices.length * 20, 'Развёртка стены ' + wallId) +
    '<text x="35" y="53" font-size="12">От начала стены (' + n(q.wall.x1) + '; ' + n(q.wall.z1) + ') к концу · полоса ±' + n(band) + ' м, обе стороны</text>' +
    '<rect x="65" y="85" width="' + q.length * scale + '" height="' + q.height * scale + '" fill="#f6f8f9" stroke="#637c88"/>' + openings + lines +
    q.devices.map(({ point }, i) => '<circle cx="' + x(point[0]) + '" cy="' + y(point[1]) + '" r="5" fill="#c39235"/><text x="' + (x(point[0]) + 8) + '" y="' + y(point[1]) + '" font-size="11">П' + (i + 1) + '</text>').join('') +
    '<text x="35" y="' + footer + '" font-size="12">Длина ' + n(q.length * 1000) + ' мм · высота ' + n(q.height * 1000) + ' мм · отметки от нуля модели</text>' + legend +
    q.devices.map(({ device, point }, i) => '<text x="35" y="' + (footer + 45 + (q.routes.length + i) * 20) + '" font-size="11">П' + (i + 1) + ' · ' + e(device.name) + ' · от начала ' + n(point[0] * 1000) + ' мм · высота ' + n(point[1] * 1000) + ' мм</text>').join('') +
    '<text x="35" y="' + (footer + 80 + (q.routes.length + q.devices.length) * 20) + '" font-size="10">Проекция модели, не монтажная схема шкафа. Давление — стендовый расчёт отдельных веток с тестовыми характеристиками.</text></g></svg>';
}
