// Реестр каталога: единственный источник товаров для визуализации, ведомостей и цен.
// Битые записи не роняют приложение: они исключаются из реестра и перечисляются
// в catalogProblems(), на которых падает модельная проверка check-object-catalog.

import { validateCatalogItem, CATALOG_CATEGORIES, catalogItemLabel, catalogItemSizeMeters, catalogItemFloor } from './schema.js';
import { lightingItems } from './items/lighting.js';
import { furnitureItems } from './items/furniture.js';
import { sanitaryItems } from './items/sanitary.js';
import { kitchenItems } from './items/kitchen.js';
import { decorItems } from './items/decor.js';
import { tablewareItems } from './items/tableware.js';
import { textileItems } from './items/textile.js';
import { mirrorItems } from './items/mirrors.js';
import { plantItems } from './items/plants.js';

const SOURCES = {
  lighting: lightingItems,
  furniture: furnitureItems,
  sanitary: sanitaryItems,
  kitchen: kitchenItems,
  decor: decorItems,
  tableware: tablewareItems,
  textile: textileItems,
  mirrors: mirrorItems,
  plants: plantItems,
};

export const CATALOG_ITEMS = [];
export const catalogProblems = [];

const seenIds = new Map();
const seenArticles = new Map();

for (const [category, entries] of Object.entries(SOURCES)) {
  if (!Array.isArray(entries)) {
    catalogProblems.push(`${category}: список товаров должен быть массивом.`);
    continue;
  }
  for (const raw of entries) {
    let item;
    try {
      item = validateCatalogItem(raw);
    } catch (error) {
      catalogProblems.push(`${category}/${raw?.id || raw?.article || 'без идентификатора'}: ${error.message}`);
      continue;
    }
    if (seenIds.has(item.id)) {
      catalogProblems.push(`${category}/${item.id}: идентификатор уже занят товаром ${seenIds.get(item.id)}.`);
      continue;
    }
    const articleKey = `${item.brand.toLowerCase()}::${item.article.toLowerCase()}`;
    if (seenArticles.has(articleKey)) {
      catalogProblems.push(`${category}/${item.id}: артикул ${item.article} уже есть у ${seenArticles.get(articleKey)}.`);
      continue;
    }
    seenIds.set(item.id, item.id);
    seenArticles.set(articleKey, item.id);
    CATALOG_ITEMS.push(Object.freeze(item));
  }
}

export const CATALOG_BY_ID = new Map(CATALOG_ITEMS.map(item => [item.id, item]));

// Поиск товара проекта: оборудование VISION хранит manufactur/er/model/article,
// поэтому связь с каталогом восстанавливается по артикулу без второго реестра.
export function findCatalogItem({ article, brand, name } = {}) {
  if (article) {
    const key = `${String(brand || '').toLowerCase()}::${String(article).toLowerCase()}`;
    const byArticle = seenArticles.get(key);
    if (byArticle) return CATALOG_BY_ID.get(byArticle);
    const loose = CATALOG_ITEMS.find(item => item.article.toLowerCase() === String(article).toLowerCase());
    if (loose) return loose;
  }
  if (name) {
    const normalized = String(name).trim().toLowerCase();
    return CATALOG_ITEMS.find(item => item.name.toLowerCase() === normalized) || null;
  }
  return null;
}

export function catalogItemOfEquipment(equipment) {
  if (!equipment) return null;
  return findCatalogItem({ article: equipment.article, brand: equipment.manufacturer, name: equipment.name });
}

export function searchCatalog({ query = '', category = '', subcategory = '', style = '', zone = '', mount = '', brand = '' } = {}) {
  const needle = query.trim().toLowerCase();
  return CATALOG_ITEMS.filter(item => {
    if (category && item.category !== category) return false;
    if (subcategory && item.subcategory !== subcategory) return false;
    if (brand && item.brand.toLowerCase() !== brand.toLowerCase()) return false;
    if (zone && item.zone !== 'any' && item.zone !== zone) return false;
    if (mount && item.mount !== mount) return false;
    if (style && !item.styles.includes(style)) return false;
    if (!needle) return true;
    return [item.name, item.brand, item.article, item.material, item.color, catalogItemLabel(item)]
      .filter(Boolean)
      .some(value => String(value).toLowerCase().includes(needle));
  });
}

export function catalogCategoriesInUse() {
  const counts = new Map();
  for (const item of CATALOG_ITEMS) counts.set(item.category, (counts.get(item.category) || 0) + 1);
  return Object.entries(CATALOG_CATEGORIES)
    .map(([id, spec]) => ({ id, label: spec.label, subcategories: Object.keys(spec.subcategories).length, count: counts.get(id) || 0 }))
    .filter(entry => entry.count > 0 || entry.subcategories > 0);
}

export function catalogStats() {
  const brands = new Set(CATALOG_ITEMS.map(item => item.brand));
  const withGltf = CATALOG_ITEMS.filter(item => item.visual.media === 'gltf').length;
  const withPrice = CATALOG_ITEMS.filter(item => item.price).length;
  const oldest = CATALOG_ITEMS.map(item => item.source.checkedAt).sort()[0] || null;
  return { total: CATALOG_ITEMS.length, brands: brands.size, withGltf, withPrice, oldestCheck: oldest, problems: catalogProblems.length };
}

export function catalogPriceRows() {
  return CATALOG_ITEMS.filter(item => item.price).map(item => ({
    id: item.id,
    label: catalogItemLabel(item),
    supplier: item.price.supplier,
    price: item.price.value,
    checkedAt: item.price.checkedAt,
  }));
}

export { catalogItemLabel, catalogItemSizeMeters, catalogItemFloor, CATALOG_CATEGORIES };
