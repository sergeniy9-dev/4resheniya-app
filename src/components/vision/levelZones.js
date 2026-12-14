// Сдвиг группы объекта: зоны, крыла или всего проекта целиком.
//
// Зачем это нужно. Когда уровень собирается из нескольких частей (зоны A и B
// рабочего чертежа), их взаимное положение подбирается на глаз: сдвинуть вторую
// зону на пару метров — обычное действие проектировщика. Без него каждое
// перемещение превращается в пересборку JSON и повторный импорт.
//
// Сдвиг — это только перенос: стены, проёмы, оборудование, трассы и якоря
// помещений получают одинаковое смещение, углы и длины не меняются. Поэтому
// операция безопасна: прямые углы остаются прямыми, а геометрия каждой зоны —
// ровно той, что была в исходных файлах.

const round = value => Number(value.toFixed(6));

// Границы набора объектов по их привязке к координатам.
export function groupBounds(group, project) {
  const xs = [];
  const zs = [];
  for (const wall of project.geometry.walls) {
    if (!group(wall)) continue;
    xs.push(wall.x1, wall.x2);
    zs.push(wall.z1, wall.z2);
  }
  if (!xs.length) return null;
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minZ: Math.min(...zs),
    maxZ: Math.max(...zs),
    widthM: round(Math.max(...xs) - Math.min(...xs)),
    depthM: round(Math.max(...zs) - Math.min(...zs)),
  };
}

// Группы, которые встречаются в собранном уровне: по префиксу идентификатора
// стены. Это проверяемое правило, а не догадка: имена стен в частях РД
// начинаются с префикса зоны (`rd-a-…`, `rd-b-…`).
export function detectGroups(project) {
  const prefixes = new Map();
  for (const wall of project.geometry.walls) {
    const match = /^(.*?)-\d+$/.exec(wall.id);
    const prefix = match ? match[1] : wall.id;
    prefixes.set(prefix, (prefixes.get(prefix) || 0) + 1);
  }
  return [...prefixes.entries()]
    .filter(([, count]) => count >= 3)
    .sort((a, b) => b[1] - a[1])
    .map(([prefix, count]) => ({
      id: prefix,
      label: `${prefix.toUpperCase()} · ${count} стен`,
      count,
      bounds: groupBounds(wall => wall.id.startsWith(`${prefix}-`), project),
    }));
}

// Сдвиг группы. Возвращает новую геометрию и коллекции; исходный проект не
// изменяется. Смещение по Y не поддерживается: уровень плоский, а высота — часть
// конструкции, а не положения.
export function shiftGroup(project, { prefix, dx = 0, dz = 0 }) {
  if (!prefix) throw new Error('Выберите группу для сдвига.');
  if (!Number.isFinite(dx) || !Number.isFinite(dz)) throw new Error('Смещение задаётся числами в метрах.');
  if (Math.abs(dx) > 500 || Math.abs(dz) > 500) throw new Error('Смещение больше 500 м: проверьте значение.');

  const inGroup = id => typeof id === 'string' && id.startsWith(`${prefix}-`);
  // Помещения связываются с зоной через якорь внутри её габарита: у помещений
  // идентификаторы другие, но стоят они на территории своей зоны.
  const bounds = groupBounds(wall => inGroup(wall.id), project);
  if (!bounds) throw new Error(`В уровне нет стен группы ${prefix}.`);

  const insideGroup = (x, z) => x >= bounds.minX - 1e-6 && x <= bounds.maxX + 1e-6 && z >= bounds.minZ - 1e-6 && z <= bounds.maxZ + 1e-6;
  const move = (x, z) => [round(x + dx), round(z + dz)];

  const walls = project.geometry.walls.map(wall => {
    if (!inGroup(wall.id)) return wall;
    const [x1, z1] = move(wall.x1, wall.z1);
    const [x2, z2] = move(wall.x2, wall.z2);
    return { ...wall, x1, z1, x2, z2 };
  });

  const shiftPlaced = item => {
    if (!item || !Array.isArray(item.position)) return item;
    const [x, y, z] = item.position;
    if (!insideGroup(x, z)) return item;
    const [nx, nz] = move(x, z);
    return { ...item, position: [nx, y, nz] };
  };
  const shiftRouted = item => {
    if (!item || !Array.isArray(item.points) || !item.points.length) return item;
    const [x, , z] = item.points[0];
    if (!insideGroup(x, z)) return item;
    return { ...item, points: item.points.map(([px, py, pz]) => { const [nx, nz] = move(px, pz); return [nx, py, nz]; }) };
  };
  const shiftRegistry = room => {
    if (!room || !Array.isArray(room.anchor)) return room;
    const [x, z] = room.anchor;
    if (!insideGroup(x, z)) return room;
    const [nx, nz] = move(x, z);
    return { ...room, anchor: [nx, nz] };
  };

  return {
    ...project,
    geometry: {
      ...project.geometry,
      walls,
      // Проёмы привязаны к стене через wallId и лежат на ней, поэтому отдельного
      // сдвига не требуют: они едут вместе со своей стеной.
    },
    equipment: (project.equipment || []).map(shiftPlaced),
    devices: (project.devices || []).map(shiftPlaced),
    routes: (project.routes || []).map(shiftRouted),
    baseboards: (project.baseboards || []).map(shiftPlaced),
    roomRegistry: (project.roomRegistry || []).map(shiftRegistry),
  };
}

// Проверка результата сдвига: число объектов сохранено, углы не появились.
export function shiftSummary(before, after) {
  const orthogonal = walls => {
    let straight = 0;
    let skewed = 0;
    for (const wall of walls) {
      const dx = Math.abs(wall.x2 - wall.x1);
      const dz = Math.abs(wall.z2 - wall.z1);
      if (dx < 1e-3 || dz < 1e-3) straight += 1;
      else skewed += 1;
    }
    return { straight, skewed };
  };
  return {
    walls: [before.geometry.walls.length, after.geometry.walls.length],
    equipment: [(before.equipment || []).length, (after.equipment || []).length],
    orthogonalBefore: orthogonal(before.geometry.walls),
    orthogonalAfter: orthogonal(after.geometry.walls),
  };
}
