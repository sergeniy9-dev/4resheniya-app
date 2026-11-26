// Семейства визуализации каталога.
//
// Товар каталога описывает конкретное изделие (артикул, габариты, цвет),
// семейство описывает, как это изделие выглядит в 3D. Одно семейство обслуживает
// много товаров: разные вазы — одно семейство с разными пропорциями и цветом.
//
// Тип оборудования в проекте VISION: `cat-<family>`. Это позволяет каталогу
// использовать существующую механику размещения, коллизий, отмены и ведомостей
// без второго параллельного реестра.

import { CATALOG_FAMILIES } from './familySpecs.js';

export const CATALOG_TYPE_PREFIX = 'cat-';

export function catalogTypeOfFamily(family) {
  return `${CATALOG_TYPE_PREFIX}${family}`;
}

export function familyOfType(type) {
  if (typeof type !== 'string' || !type.startsWith(CATALOG_TYPE_PREFIX)) return null;
  const family = type.slice(CATALOG_TYPE_PREFIX.length);
  return Object.hasOwn(CATALOG_FAMILIES, family) ? family : null;
}

export function familySpec(family) {
  return CATALOG_FAMILIES[family] || null;
}

// Спецификация типа оборудования для семейства: имя типа, категория для
// инженерных редакторов, посадочные габариты и порты подключения.
export function catalogEquipmentSpec(family) {
  const spec = CATALOG_FAMILIES[family];
  if (!spec) throw new Error(`Неизвестное семейство каталога: ${family}`);
  const [width, height, depth] = spec.defaultSizeMm;
  return {
    label: spec.label,
    category: spec.equipmentCategory,
    size: [width / 1000, height / 1000, depth / 1000],
    ports: (spec.ports || []).map(port => ({ ...port, localPoint: [...port.localPoint] })),
    catalog: true,
    mount: spec.mount,
  };
}

export function catalogEquipmentTypes() {
  const types = {};
  for (const family of Object.keys(CATALOG_FAMILIES)) {
    types[catalogTypeOfFamily(family)] = catalogEquipmentSpec(family);
  }
  return types;
}

export function familiesOfCategory(category) {
  return Object.entries(CATALOG_FAMILIES)
    .filter(([, spec]) => spec.catalogCategory === category)
    .map(([id]) => id);
}

export function allFamilies() {
  return Object.keys(CATALOG_FAMILIES);
}
