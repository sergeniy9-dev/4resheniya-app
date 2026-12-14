// Internal test inputs, not product specifications or installation requirements.
// Kept outside the saved user project so fixture updates never replace user work.
export const constructionScenarios = [
  { id: 'living', name: 'Кухня-гостиная', anchor: [3.2, 2.2], floor: 'screed-board', equipment: 'wall-radiator', routing: 'wall', ceiling: 'drywall' },
  { id: 'bedroom', name: 'Спальня', anchor: [1.6, 6.2], floor: 'dry-board', equipment: 'floor-radiator', routing: 'floor', ceiling: 'stretch' },
  { id: 'office', name: 'Кабинет', anchor: [4.8, 7.1], floor: 'raised', equipment: 'floor-outlet', routing: 'accessible-void', ceiling: 'hybrid' },
  { id: 'bath', name: 'Санузел', anchor: [7.4, 1.5], floor: 'wet-tile', equipment: 'linear-drain', routing: 'floor', ceiling: 'hybrid' },
  { id: 'laundry', name: 'Постирочная', anchor: [9.6, 1.5], floor: 'wet-tile', equipment: 'manifold-access-panel', routing: 'wall', ceiling: 'drywall' },
  { id: 'hall', name: 'Переходная зона', anchor: [4.8, 5.3], floor: 'screed-tile', equipment: 'threshold', routing: 'floor', ceiling: 'stretch' },
  { id: 'panorama', name: 'Комната с панорамным окном', anchor: [8.5, 5.3], floor: 'screed-board', equipment: 'trench-convector', routing: 'floor', ceiling: 'stretch' },
];

const stacks = {
  'screed-board': [['insulation', 30], ['screed', 60], ['adhesive', 3], ['board', 15]],
  'dry-board': [['fill', 70], ['dry-panels', 20], ['underlay', 3], ['board', 15]],
  raised: [['accessible-void', 80], ['panel', 25], ['finish', 3]],
  'wet-tile': [['insulation', 30], ['screed', 60], ['waterproofing', 2], ['adhesive', 6], ['tile', 10]],
  'screed-tile': [['insulation', 30], ['screed', 62], ['adhesive', 6], ['tile', 10]],
};

export function scenarioFloor(scenario, slabTopMm = 0) {
  if (!Number.isFinite(slabTopMm) || !stacks[scenario.floor]) throw Error('Invalid floor scenario');
  let elevation = slabTopMm;
  const layers = stacks[scenario.floor].map(([material, thicknessMm]) => {
    const bottomMm = elevation;
    elevation += thicknessMm;
    return { material, thicknessMm, bottomMm, topMm: elevation };
  });
  return { slabTopMm, finishedTopMm: elevation, layers };
}

// Checks the full external envelope, including insulation, against a nominated layer.
export function checkFloorEnvelope(floor, layerMaterial, bottomMm, outerHeightMm) {
  if (!Number.isFinite(bottomMm) || !Number.isFinite(outerHeightMm) || outerHeightMm <= 0) throw Error('Invalid equipment envelope');
  const layer = floor.layers.find(item => item.material === layerMaterial);
  if (!layer) return { fits: false, reason: 'Нет выбранного слоя прокладки' };
  const fits = bottomMm >= layer.bottomMm && bottomMm + outerHeightMm <= layer.topMm;
  return { fits, reason: fits ? '' : 'Габарит оборудования выходит за границы слоя' };
}
