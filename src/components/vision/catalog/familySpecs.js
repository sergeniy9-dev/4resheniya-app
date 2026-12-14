// Данные семейств визуализации.
//
// defaultSizeMm — посадочный габарит по умолчанию для типа оборудования. Это НЕ
// характеристика изделия: настоящие габариты всегда берутся из карточки товара
// каталога и записываются в оборудование проекта при размещении.
//
// geometry: 'custom' — есть параметрическая модель; 'fallback' — честный
// габаритный объём без выдуманной формы (виден в сцене, но не выдаётся за модель изделия).

const luminairePort = [{ id: 'electric', label: 'Электропитание', system: 'electric', localPoint: [0, 0.05, 0] }];

export const CATALOG_FAMILIES = {
  // ── Светильники ──────────────────────────────────────────────────────────
  'pendant-lamp': { label: 'Светильник · подвесной', catalogCategory: 'lighting', equipmentCategory: 'lighting', mount: 'ceiling', kind: 'lamp', thresholdAt: 'top', defaultSizeMm: [300, 950, 300], ports: luminairePort, geometry: 'custom' },
  chandelier: { label: 'Люстра', catalogCategory: 'lighting', equipmentCategory: 'lighting', mount: 'ceiling', kind: 'lamp', thresholdAt: 'top', defaultSizeMm: [700, 600, 700], ports: luminairePort, geometry: 'custom' },
  'ceiling-lamp': { label: 'Светильник · потолочный', catalogCategory: 'lighting', equipmentCategory: 'lighting', mount: 'ceiling', kind: 'lamp', thresholdAt: 'top', defaultSizeMm: [400, 120, 400], ports: luminairePort, geometry: 'custom' },
  'track-spot': { label: 'Светильник · трековый', catalogCategory: 'lighting', equipmentCategory: 'lighting', mount: 'ceiling', kind: 'lamp', thresholdAt: 'top', defaultSizeMm: [1000, 150, 60], ports: luminairePort, geometry: 'custom' },
  'wall-sconce': { label: 'Бра · настенный светильник', catalogCategory: 'lighting', equipmentCategory: 'lighting', mount: 'wall', kind: 'lamp', thresholdAt: 'center', defaultSizeMm: [150, 250, 200], ports: luminairePort, geometry: 'custom' },
  'floor-lamp': { label: 'Торшер', catalogCategory: 'lighting', equipmentCategory: 'lighting', mount: 'floor', kind: 'lamp', thresholdAt: 'bottom', defaultSizeMm: [400, 1500, 400], ports: luminairePort, geometry: 'custom' },
  'table-lamp': { label: 'Светильник · настольный', catalogCategory: 'lighting', equipmentCategory: 'lighting', mount: 'table', kind: 'lamp', thresholdAt: 'bottom', defaultSizeMm: [300, 450, 300], ports: luminairePort, geometry: 'custom' },
  'led-profile': { label: 'Светодиодный профиль', catalogCategory: 'lighting', equipmentCategory: 'lighting', mount: 'ceiling', kind: 'lamp', thresholdAt: 'top', defaultSizeMm: [1000, 35, 35], ports: luminairePort, geometry: 'custom' },

  // ── Декор ────────────────────────────────────────────────────────────────
  vase: { label: 'Ваза', catalogCategory: 'decor', equipmentCategory: 'decor', mount: 'floor', kind: 'decor', thresholdAt: 'bottom', defaultSizeMm: [200, 300, 200], ports: [], geometry: 'custom' },
  planter: { label: 'Кашпо', catalogCategory: 'decor', equipmentCategory: 'decor', mount: 'floor', kind: 'decor', thresholdAt: 'bottom', defaultSizeMm: [300, 300, 300], ports: [], geometry: 'custom' },
  'candle-holder': { label: 'Подсвечник', catalogCategory: 'decor', equipmentCategory: 'decor', mount: 'table', kind: 'decor', thresholdAt: 'bottom', defaultSizeMm: [150, 250, 150], ports: [], geometry: 'custom' },
  figurine: { label: 'Статуэтка', catalogCategory: 'decor', equipmentCategory: 'decor', mount: 'table', kind: 'decor', thresholdAt: 'bottom', defaultSizeMm: [150, 250, 100], ports: [], geometry: 'custom' },
  'book-stack': { label: 'Книги', catalogCategory: 'decor', equipmentCategory: 'decor', mount: 'table', kind: 'decor', thresholdAt: 'bottom', defaultSizeMm: [220, 120, 160], ports: [], geometry: 'custom' },
  basket: { label: 'Корзина', catalogCategory: 'decor', equipmentCategory: 'decor', mount: 'floor', kind: 'decor', thresholdAt: 'bottom', defaultSizeMm: [350, 300, 350], ports: [], geometry: 'custom' },
  'storage-box': { label: 'Шкатулка · органайзер', catalogCategory: 'decor', equipmentCategory: 'decor', mount: 'table', kind: 'decor', thresholdAt: 'bottom', defaultSizeMm: [250, 150, 200], ports: [], geometry: 'custom' },
  tray: { label: 'Поднос', catalogCategory: 'decor', equipmentCategory: 'decor', mount: 'table', kind: 'decor', thresholdAt: 'bottom', defaultSizeMm: [400, 40, 300], ports: [], geometry: 'custom' },

  // ── Растения ─────────────────────────────────────────────────────────────
  'floor-plant': { label: 'Растение · напольное', catalogCategory: 'plants', equipmentCategory: 'plants', mount: 'floor', kind: 'plant', thresholdAt: 'bottom', defaultSizeMm: [500, 1500, 500], ports: [], geometry: 'custom' },
  'table-plant': { label: 'Растение · настольное', catalogCategory: 'plants', equipmentCategory: 'plants', mount: 'table', kind: 'plant', thresholdAt: 'bottom', defaultSizeMm: [250, 400, 250], ports: [], geometry: 'custom' },
  'artificial-plant': { label: 'Растение · искусственное', catalogCategory: 'plants', equipmentCategory: 'plants', mount: 'floor', kind: 'plant', thresholdAt: 'bottom', defaultSizeMm: [400, 1200, 400], ports: [], geometry: 'custom' },
  'hanging-plant': { label: 'Растение · подвесное', catalogCategory: 'plants', equipmentCategory: 'plants', mount: 'ceiling', kind: 'plant', thresholdAt: 'top', defaultSizeMm: [300, 700, 300], ports: [], geometry: 'custom' },

  // ── Текстиль ─────────────────────────────────────────────────────────────
  rug: { label: 'Ковёр', catalogCategory: 'textile', equipmentCategory: 'textile', mount: 'floor', kind: 'textile', thresholdAt: 'bottom', defaultSizeMm: [2000, 20, 1400], ports: [], geometry: 'fallback' },
  curtain: { label: 'Штора', catalogCategory: 'textile', equipmentCategory: 'textile', mount: 'ceiling', kind: 'textile', thresholdAt: 'top', defaultSizeMm: [1000, 2500, 100], ports: [], geometry: 'fallback' },
  pillow: { label: 'Подушка', catalogCategory: 'textile', equipmentCategory: 'textile', mount: 'floor', kind: 'textile', thresholdAt: 'bottom', defaultSizeMm: [450, 450, 150], ports: [], geometry: 'fallback' },
  throw: { label: 'Покрывало · плед', catalogCategory: 'textile', equipmentCategory: 'textile', mount: 'floor', kind: 'textile', thresholdAt: 'bottom', defaultSizeMm: [1300, 900, 30], ports: [], geometry: 'fallback' },
  towel: { label: 'Полотенце', catalogCategory: 'textile', equipmentCategory: 'textile', mount: 'wall', kind: 'textile', thresholdAt: 'center', defaultSizeMm: [500, 700, 20], ports: [], geometry: 'fallback' },

  // ── Зеркала, картины, часы ───────────────────────────────────────────────
  mirror: { label: 'Зеркало', catalogCategory: 'mirrors', equipmentCategory: 'mirror', mount: 'wall', kind: 'wall-decor', thresholdAt: 'center', defaultSizeMm: [600, 900, 40], ports: [], geometry: 'fallback' },
  painting: { label: 'Картина · постер', catalogCategory: 'mirrors', equipmentCategory: 'mirror', mount: 'wall', kind: 'wall-decor', thresholdAt: 'center', defaultSizeMm: [600, 800, 40], ports: [], geometry: 'fallback' },
  'wall-clock': { label: 'Часы настенные', catalogCategory: 'mirrors', equipmentCategory: 'mirror', mount: 'wall', kind: 'wall-decor', thresholdAt: 'center', defaultSizeMm: [350, 350, 60], ports: [], geometry: 'fallback' },
  'wall-panel': { label: 'Панно · рейка', catalogCategory: 'mirrors', equipmentCategory: 'mirror', mount: 'wall', kind: 'wall-decor', thresholdAt: 'center', defaultSizeMm: [900, 900, 40], ports: [], geometry: 'fallback' },

  // ── Посуда ───────────────────────────────────────────────────────────────
  'dinnerware-set': { label: 'Сервиз · тарелки', catalogCategory: 'tableware', equipmentCategory: 'tableware', mount: 'table', kind: 'tableware', thresholdAt: 'bottom', defaultSizeMm: [280, 120, 280], ports: [], geometry: 'custom' },
  'glassware-set': { label: 'Бокалы · стаканы', catalogCategory: 'tableware', equipmentCategory: 'tableware', mount: 'table', kind: 'tableware', thresholdAt: 'bottom', defaultSizeMm: [200, 250, 200], ports: [], geometry: 'custom' },
  'cutlery-set': { label: 'Столовые приборы', catalogCategory: 'tableware', equipmentCategory: 'tableware', mount: 'table', kind: 'tableware', thresholdAt: 'bottom', defaultSizeMm: [250, 40, 120], ports: [], geometry: 'custom' },
  'teaware-set': { label: 'Чайный набор', catalogCategory: 'tableware', equipmentCategory: 'tableware', mount: 'table', kind: 'tableware', thresholdAt: 'bottom', defaultSizeMm: [300, 250, 250], ports: [], geometry: 'custom' },
  'kitchenware-set': { label: 'Кухонная утварь', catalogCategory: 'tableware', equipmentCategory: 'tableware', mount: 'table', kind: 'tableware', thresholdAt: 'bottom', defaultSizeMm: [300, 250, 250], ports: [], geometry: 'custom' },

  // ── Мебель (дополнение к существующим типам) ─────────────────────────────
  armchair: { label: 'Кресло', catalogCategory: 'furniture', equipmentCategory: 'furniture', mount: 'floor', kind: 'seat', thresholdAt: 'bottom', defaultSizeMm: [800, 800, 850], ports: [], geometry: 'fallback' },
  'dining-chair': { label: 'Стул', catalogCategory: 'furniture', equipmentCategory: 'furniture', mount: 'floor', kind: 'seat', thresholdAt: 'bottom', defaultSizeMm: [480, 900, 550], ports: [], geometry: 'fallback' },
  'coffee-table': { label: 'Журнальный стол', catalogCategory: 'furniture', equipmentCategory: 'furniture', mount: 'floor', kind: 'table', thresholdAt: 'bottom', defaultSizeMm: [1100, 450, 600], ports: [], geometry: 'fallback' },
  shelving: { label: 'Стеллаж · полки', catalogCategory: 'furniture', equipmentCategory: 'furniture', mount: 'floor', kind: 'case', thresholdAt: 'bottom', defaultSizeMm: [800, 1800, 350], ports: [], geometry: 'fallback' },
  wardrobe: { label: 'Шкаф', catalogCategory: 'furniture', equipmentCategory: 'furniture', mount: 'floor', kind: 'case', thresholdAt: 'bottom', defaultSizeMm: [1200, 2200, 600], ports: [], geometry: 'fallback' },
  sideboard: { label: 'Комод · тумба', catalogCategory: 'furniture', equipmentCategory: 'furniture', mount: 'floor', kind: 'case', thresholdAt: 'bottom', defaultSizeMm: [1600, 800, 450], ports: [], geometry: 'fallback' },
  cabinet: { label: 'Тумба · шкафчик', catalogCategory: 'furniture', equipmentCategory: 'furniture', mount: 'floor', kind: 'case', thresholdAt: 'bottom', defaultSizeMm: [500, 600, 450], ports: [], geometry: 'fallback' },

  // ── Кухня и техника ──────────────────────────────────────────────────────
  hob: { label: 'Варочная панель', catalogCategory: 'kitchen', equipmentCategory: 'kitchen', mount: 'built-in', kind: 'appliance', thresholdAt: 'bottom', defaultSizeMm: [600, 60, 520], ports: [{ id: 'electric', label: 'Электропитание', system: 'electric', localPoint: [0, 0.03, -0.2] }], geometry: 'fallback' },
  oven: { label: 'Духовой шкаф', catalogCategory: 'kitchen', equipmentCategory: 'kitchen', mount: 'built-in', kind: 'appliance', thresholdAt: 'bottom', defaultSizeMm: [600, 600, 570], ports: [{ id: 'electric', label: 'Электропитание', system: 'electric', localPoint: [0.2, 0.5, -0.28] }], geometry: 'fallback' },
  fridge: { label: 'Холодильник', catalogCategory: 'kitchen', equipmentCategory: 'kitchen', mount: 'floor', kind: 'appliance', thresholdAt: 'bottom', defaultSizeMm: [600, 1900, 650], ports: [{ id: 'electric', label: 'Электропитание', system: 'electric', localPoint: [0, 0.4, -0.32] }], geometry: 'fallback' },
  hood: { label: 'Вытяжка', catalogCategory: 'kitchen', equipmentCategory: 'kitchen', mount: 'wall', kind: 'appliance', thresholdAt: 'center', defaultSizeMm: [600, 500, 500], ports: [{ id: 'electric', label: 'Электропитание', system: 'electric', localPoint: [0, 0.2, 0] }, { id: 'vent', label: 'Воздуховод', system: 'vent', localPoint: [0, 0.25, 0] }], geometry: 'fallback' },
  microwave: { label: 'СВЧ-печь', catalogCategory: 'kitchen', equipmentCategory: 'kitchen', mount: 'table', kind: 'appliance', thresholdAt: 'bottom', defaultSizeMm: [500, 300, 400], ports: [{ id: 'electric', label: 'Электропитание', system: 'electric', localPoint: [-0.2, 0.05, -0.2] }], geometry: 'fallback' },
  dishwasher: { label: 'Посудомоечная машина', catalogCategory: 'kitchen', equipmentCategory: 'kitchen', mount: 'floor', kind: 'appliance', thresholdAt: 'bottom', defaultSizeMm: [600, 850, 600], ports: [{ id: 'cws', label: 'ХВС', system: 'cws', localPoint: [0, 0.3, -0.3] }, { id: 'sewer', label: 'Канализация', system: 'sewer', localPoint: [0, 0.2, -0.3] }, { id: 'electric', label: 'Электропитание', system: 'electric', localPoint: [0.2, 0.4, -0.3] }], geometry: 'fallback' },

  // ── Сантехника (дополнение к существующим типам) ─────────────────────────
  'shower-tray': { label: 'Душевой поддон', catalogCategory: 'sanitary', equipmentCategory: 'plumbing', mount: 'floor', kind: 'sanitary', thresholdAt: 'bottom', defaultSizeMm: [900, 60, 900], ports: [{ id: 'sewer', label: 'Канализация', system: 'sewer', localPoint: [0, 0.06, 0] }], geometry: 'fallback' },
  'shower-enclosure': { label: 'Душевая кабина', catalogCategory: 'sanitary', equipmentCategory: 'plumbing', mount: 'floor', kind: 'sanitary', thresholdAt: 'bottom', defaultSizeMm: [900, 2000, 900], ports: [{ id: 'cws', label: 'ХВС', system: 'cws', localPoint: [-0.2, 1.0, -0.4] }, { id: 'hws', label: 'ГВС', system: 'hws', localPoint: [0.2, 1.0, -0.4] }, { id: 'sewer', label: 'Канализация', system: 'sewer', localPoint: [0, 0.1, 0] }], geometry: 'fallback' },
  mixer: { label: 'Смеситель', catalogCategory: 'sanitary', equipmentCategory: 'plumbing', mount: 'wall', kind: 'sanitary', thresholdAt: 'center', defaultSizeMm: [200, 300, 180], ports: [{ id: 'cws', label: 'ХВС', system: 'cws', localPoint: [-0.04, -0.05, -0.05] }, { id: 'hws', label: 'ГВС', system: 'hws', localPoint: [0.04, -0.05, -0.05] }], geometry: 'fallback' },
  'towel-warmer': { label: 'Полотенцесушитель', catalogCategory: 'sanitary', equipmentCategory: 'plumbing', mount: 'wall', kind: 'sanitary', thresholdAt: 'center', defaultSizeMm: [500, 700, 100], ports: [{ id: 'hws', label: 'ГВС · подача', system: 'hws', localPoint: [-0.2, -0.3, -0.05] }, { id: 'hws-return', label: 'ГВС · обратка', system: 'hws', localPoint: [0.2, -0.3, -0.05] }], geometry: 'fallback' },
  'kitchen-sink': { label: 'Мойка кухонная', catalogCategory: 'sanitary', equipmentCategory: 'plumbing', mount: 'built-in', kind: 'sanitary', thresholdAt: 'bottom', defaultSizeMm: [800, 200, 500], ports: [{ id: 'cws', label: 'ХВС', system: 'cws', localPoint: [-0.1, 0.15, -0.2] }, { id: 'hws', label: 'ГВС', system: 'hws', localPoint: [0.1, 0.15, -0.2] }, { id: 'sewer', label: 'Канализация', system: 'sewer', localPoint: [0, 0.05, 0] }], geometry: 'fallback' },
};

export const FAMILY_IDS = Object.keys(CATALOG_FAMILIES);

export const CUSTOM_GEOMETRY_FAMILIES = FAMILY_IDS.filter(id => CATALOG_FAMILIES[id].geometry === 'custom');
export const FALLBACK_GEOMETRY_FAMILIES = FAMILY_IDS.filter(id => CATALOG_FAMILIES[id].geometry === 'fallback');
