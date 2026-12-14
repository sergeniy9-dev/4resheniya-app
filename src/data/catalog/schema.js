// Каталог реальных предметов для VISION.
//
// Правило достоверности: у каждого товара настоящий артикул, ссылка на карточку
// производителя и дата проверки. Габариты берутся из карточки, не выдумываются.
// Если характеристика в источнике не опубликована — поле остаётся незаданным,
// а не заполняется правдоподобным числом.

export const CATALOG_SCHEMA_VERSION = 1;

export const CATALOG_CATEGORIES = {
  lighting: {
    label: 'Светильники',
    subcategories: {
      'pendant': 'Подвесные',
      'ceiling': 'Потолочные',
      'chandelier': 'Люстры',
      'track': 'Трековые',
      'spot': 'Споты и накладные',
      'wall': 'Бра и настенные',
      'floor': 'Торшеры',
      'table': 'Настольные',
      'led-strip': 'Ленты и профили',
    },
  },
  furniture: {
    label: 'Мебель',
    subcategories: {
      sofa: 'Диваны',
      armchair: 'Кресла',
      chair: 'Стулья',
      table: 'Столы',
      'coffee-table': 'Журнальные столы',
      shelving: 'Стеллажи и полки',
      wardrobe: 'Шкафы',
      sideboard: 'Комоды',
      bed: 'Кровати',
      cabinet: 'Тумбы',
    },
  },
  sanitary: {
    label: 'Санфаянс и сантехника',
    subcategories: {
      basin: 'Раковины',
      toilet: 'Унитазы',
      bathtub: 'Ванны',
      'shower-tray': 'Душевые поддоны',
      'shower-enclosure': 'Душевые кабины',
      mixer: 'Смесители',
      'shower-set': 'Душевые наборы',
      'towel-warmer': 'Полотенцесушители',
    },
  },
  kitchen: {
    label: 'Кухня и техника',
    subcategories: {
      'kitchen-run': 'Кухонные гарнитуры',
      'hob': 'Варочные панели',
      'oven': 'Духовые шкафы',
      'cooker': 'Плиты',
      'fridge': 'Холодильники',
      'hood': 'Вытяжки',
      'microwave': 'СВЧ-печи',
      'dishwasher': 'Посудомоечные машины',
      'sink': 'Мойки',
    },
  },
  decor: {
    label: 'Декор',
    subcategories: {
      vase: 'Вазы',
      planter: 'Кашпо',
      candle: 'Свечи и подсвечники',
      figurine: 'Статуэтки',
      books: 'Книги',
      basket: 'Корзины',
      box: 'Шкатулки и органайзеры',
      tray: 'Подносы',
    },
  },
  tableware: {
    label: 'Посуда',
    subcategories: {
      dinnerware: 'Сервизы и тарелки',
      glassware: 'Бокалы и стаканы',
      cutlery: 'Столовые приборы',
      teaware: 'Чайники и чайные наборы',
      'kitchenware': 'Кухонная утварь',
    },
  },
  textile: {
    label: 'Текстиль',
    subcategories: {
      rug: 'Ковры',
      curtain: 'Шторы',
      pillow: 'Подушки',
      throw: 'Покрывала и пледы',
      towel: 'Полотенца',
      upholstery: 'Обивка',
    },
  },
  mirrors: {
    label: 'Зеркала, картины, часы',
    subcategories: {
      mirror: 'Зеркала',
      painting: 'Картины и постеры',
      frame: 'Рамки и фото',
      clock: 'Часы',
      panel: 'Панно',
    },
  },
  plants: {
    label: 'Растения',
    subcategories: {
      'floor-plant': 'Напольные',
      'table-plant': 'Настольные',
      'artificial-plant': 'Искусственные',
      pot: 'Горшки',
    },
  },
};

export const ALLOWED_MOUNTS = ['floor', 'wall', 'ceiling', 'table', 'built-in', 'free'];
export const ALLOWED_ZONES = ['dry', 'wet', 'any'];
export const ALLOWED_SOURCE_KINDS = ['manufacturer', 'official-retail', 'official-datasheet'];
export const ALLOWED_MEDIA = ['procedural', 'gltf'];

const ID_RE = /^[a-z0-9][a-z0-9-]{2,79}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HEX_RE = /^#[0-9a-f]{6}$/i;

const text = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;

function validUrl(value) {
  if (typeof value !== 'string' || value.length > 500) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

// Габариты хранятся в миллиметрах, как их публикует производитель.
// Круглые предметы задаются диаметром: width = depth = диаметр, shape = 'round'.
function validateDimensions(input) {
  if (!input || typeof input !== 'object') throw new Error('Нужны габариты изделия в миллиметрах.');
  const result = {
    width: input.width,
    height: input.height,
    depth: input.depth,
    shape: input.shape === 'round' ? 'round' : 'box',
    note: typeof input.note === 'string' && input.note.length <= 300 ? input.note.trim() : '',
  };
  for (const key of ['width', 'height', 'depth']) {
    const value = result[key];
    if (!Number.isFinite(value) || value < 5 || value > 20000) {
      throw new Error(`Габарит ${key} должен быть задан в миллиметрах в пределах 5–20000.`);
    }
  }
  if (result.shape === 'round' && Math.abs(result.width - result.depth) > 1) {
    throw new Error('Круглое изделие: ширина и глубина должны совпадать с диаметром.');
  }
  return result;
}

function validateSource(input) {
  if (!input || typeof input !== 'object') throw new Error('Нужен источник характеристик.');
  if (!validUrl(input.url)) throw new Error('Ссылка на источник должна быть корректным http(s) адресом.');
  if (!text(input.checkedAt, 40) || !DATE_RE.test(input.checkedAt)) throw new Error('Укажите дату проверки источника в виде ГГГГ-ММ-ДД.');
  if (!ALLOWED_SOURCE_KINDS.includes(input.kind)) throw new Error('Источник должен быть карточкой производителя, официального продавца или паспортом изделия.');
  if (!text(input.title, 200)) throw new Error('Укажите, что именно проверено в источнике.');
  return { url: input.url.trim(), checkedAt: input.checkedAt, kind: input.kind, title: input.title.trim() };
}

function validatePrice(input) {
  if (input == null) return null;
  if (!input || typeof input !== 'object') throw new Error('Цена должна быть объектом с источником и датой.');
  if (!Number.isFinite(input.value) || input.value < 0 || input.value > 100000000) throw new Error('Проверьте цену изделия.');
  if (input.currency !== 'RUB') throw new Error('Поддерживается цена в рублях.');
  if (!text(input.supplier, 120)) throw new Error('Укажите поставщика цены.');
  if (!validUrl(input.url)) throw new Error('У цены должна быть ссылка на источник.');
  if (!text(input.checkedAt, 40) || !DATE_RE.test(input.checkedAt)) throw new Error('У цены должна быть своя дата проверки ГГГГ-ММ-ДД.');
  return { value: input.value, currency: 'RUB', supplier: input.supplier.trim(), url: input.url.trim(), checkedAt: input.checkedAt };
}

function validateVisual(input) {
  if (!input || typeof input !== 'object') throw new Error('Нужно визуальное представление предмета.');
  if (!text(input.family, 80) || !ID_RE.test(input.family)) throw new Error('Укажите семейство визуализации.');
  const media = input.media || 'procedural';
  if (!ALLOWED_MEDIA.includes(media)) throw new Error('Визуализация бывает процедурной или glTF.');
  const result = { family: input.family, media, params: {}, gltf: null };
  if (input.params != null) {
    if (typeof input.params !== 'object' || Array.isArray(input.params)) throw new Error('Параметры визуализации должны быть объектом.');
    for (const [key, value] of Object.entries(input.params)) {
      if (!ID_RE.test(key)) throw new Error('Недопустимое имя параметра визуализации.');
      if (!Number.isFinite(value) && typeof value !== 'string' && typeof value !== 'boolean') throw new Error('Параметр визуализации должен быть числом, строкой или флагом.');
      result.params[key] = value;
    }
  }
  if (input.color != null) {
    if (!HEX_RE.test(input.color)) throw new Error('Цвет визуализации задаётся как #rrggbb.');
    result.color = input.color;
  }
  if (media === 'gltf') {
    if (!text(input.gltf, 300) || !input.gltf.startsWith('/models/')) throw new Error('glTF-модель должна лежать в /models/.');
    result.gltf = input.gltf;
    // Заводская модель — отдельная сущность: у неё свой источник и дата, потому
    // что модель и карточка изделия могут обновляться независимо.
    if (!input.source) throw new Error('У заводской модели должен быть источник: где она опубликована и когда проверена.');
    result.source = validateSource(input.source);
    if (input.bodyHeightMm != null) {
      if (!Number.isFinite(input.bodyHeightMm) || input.bodyHeightMm < 5 || input.bodyHeightMm > 20000) {
        throw new Error('Измеренная высота корпуса модели задаётся в миллиметрах.');
      }
      result.bodyHeightMm = input.bodyHeightMm;
    }
  }
  return result;
}

export function validateCatalogItem(input) {
  if (!input || typeof input !== 'object') throw new Error('Товар каталога должен быть объектом.');
  if (!text(input.id, 80) || !ID_RE.test(input.id)) throw new Error('Идентификатор товара: строчные латинские буквы, цифры и дефис.');
  const category = CATALOG_CATEGORIES[input.category];
  if (!category) throw new Error('Неизвестная категория каталога.');
  if (!Object.hasOwn(category.subcategories, input.subcategory)) throw new Error('Неизвестная подкатегория каталога.');
  if (!text(input.name, 200)) throw new Error('Укажите название предмета.');
  if (!text(input.brand, 120)) throw new Error('Укажите производителя или бренд.');
  if (!text(input.article, 120)) throw new Error('Укажите настоящий артикул изделия.');
  if (!ALLOWED_MOUNTS.includes(input.mount)) throw new Error('Укажите способ установки: пол, стена, потолок, стол, встроенный.');
  if (!ALLOWED_ZONES.includes(input.zone)) throw new Error('Укажите зону: сухая, влажная или любая.');
  if (input.styles != null && (!Array.isArray(input.styles) || input.styles.some(style => !text(style, 40)))) {
    throw new Error('Стили задаются списком коротких идентификаторов.');
  }
  if (input.color != null && !text(input.color, 80)) throw new Error('Проверьте цвет изделия по источнику.');
  if (input.material != null && !text(input.material, 160)) throw new Error('Проверьте материал изделия по источнику.');
  if (input.weightKg != null && (!Number.isFinite(input.weightKg) || input.weightKg <= 0 || input.weightKg > 2000)) {
    throw new Error('Проверьте массу изделия в килограммах.');
  }
  if (input.note != null && !text(input.note, 1000)) throw new Error('Примечание не длиннее 1000 символов.');

  return {
    id: input.id,
    version: CATALOG_SCHEMA_VERSION,
    category: input.category,
    subcategory: input.subcategory,
    name: input.name.trim(),
    brand: input.brand.trim(),
    article: input.article.trim(),
    source: validateSource(input.source),
    dimensionsMm: validateDimensions(input.dimensionsMm),
    weightKg: input.weightKg ?? null,
    color: input.color ? input.color.trim() : '',
    material: input.material ? input.material.trim() : '',
    mount: input.mount,
    zone: input.zone,
    styles: input.styles ? [...input.styles] : [],
    visual: validateVisual(input.visual),
    price: validatePrice(input.price),
    note: input.note ? input.note.trim() : '',
  };
}

export function catalogItemLabel(item) {
  return [item.brand, item.name, item.article].filter(Boolean).join(' · ');
}

export function catalogItemSizeMeters(item) {
  const { width, height, depth } = item.dimensionsMm;
  return [width / 1000, height / 1000, depth / 1000];
}

export function catalogItemFloor(item) {
  // Способ установки определяет, от какой отметки предмет отсчитывается в сцене.
  if (item.mount === 'ceiling') return 'ceiling';
  if (item.mount === 'wall') return 'wall';
  if (item.mount === 'table') return 'surface';
  return 'floor';
}
