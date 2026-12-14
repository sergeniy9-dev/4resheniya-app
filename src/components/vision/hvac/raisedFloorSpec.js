// Раздел фальшпола: конструкция, нагрузка, потребность в материалах.
//
// Раскладка панелей, опор, вырезов и люков уже реализована в raisedFloor.js и
// проверена на реальном помещении. Этот модуль добавляет то, что превращает
// раскладку в раздел проекта:
//   • конструктивное решение (тип панели, высота, нагрузка) с источником;
//   • проверку допустимой нагрузки по заданному критерию;
//   • потребность в панелях, опорах и крепеже с учётом подрезки;
//   • ведомость.
//
// КРИТИЧНО: нормативные величины нагрузки и запасные коэффициенты — это рабочая
// настройка с обязательным источником, а не утверждённая норма. Пока источник не
// задан, раздел остаётся «не подтверждён конструктором».

export const RAISED_FLOOR_SCHEMA_VERSION = 1;

// Проектное задание по умолчанию: типовые офисные параметры.
export const RAISED_FLOOR_DEFAULTS = {
  version: RAISED_FLOOR_SCHEMA_VERSION,
  panelMm: 600,
  supportMm: 101,
  thicknessMm: 38,
  // Нормативная полезная нагрузка на пол, кПа. Это рабочая настройка, пока не
  // подтверждена источником.
  designLoadKpa: null,
  // Собственная масса панели и её несущая способность — по данным производителя.
  panelWeightKgM2: null,
  panelCapacityKpa: null,
  // Доля запаса на подрезку панелей по периметру и вокруг колонн.
  cutReservePercent: 10,
  // Расход клея/креплений на панель — рабочая настройка.
  fixationPerPanel: 4,
  source: '',
  checkedAt: null,
};

const isNum = value => Number.isFinite(value);

// Спецификация принимает как полный объект с version, так и сохранённую в
// проекте раскладку без version: это одна и та же сущность, а не два формата.
export function validateRaisedFloorSpec(input) {
  if (!input || typeof input !== 'object') {
    throw new Error('Нужна спецификация фальшпола.');
  }
  if (input.version !== undefined && input.version !== RAISED_FLOOR_SCHEMA_VERSION) {
    throw new Error('Неизвестная версия спецификации фальшпола.');
  }
  const integerIn = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
  if (!integerIn(input.panelMm, 300, 1200)) throw new Error('Сторона панели задаётся 300–1200 мм.');
  if (!integerIn(input.supportMm, 30, 1000)) throw new Error('Высота опоры задаётся 30–1000 мм.');
  if (!integerIn(input.thicknessMm, 15, 80)) throw new Error('Толщина панели задаётся 15–80 мм.');
  if (input.designLoadKpa !== null && (!isNum(input.designLoadKpa) || input.designLoadKpa < 0 || input.designLoadKpa > 50)) {
    throw new Error('Полезная нагрузка задаётся в кПа от 0 до 50 либо остаётся незаданной.');
  }
  if (input.panelWeightKgM2 !== null && (!isNum(input.panelWeightKgM2) || input.panelWeightKgM2 <= 0 || input.panelWeightKgM2 > 200)) {
    throw new Error('Масса панели задаётся в кг/м² либо остаётся незаданной.');
  }
  if (input.panelCapacityKpa !== null && (!isNum(input.panelCapacityKpa) || input.panelCapacityKpa <= 0 || input.panelCapacityKpa > 100)) {
    throw new Error('Несущая способность панели задаётся в кПа либо остаётся незаданной.');
  }
  if (!isNum(input.cutReservePercent) || input.cutReservePercent < 0 || input.cutReservePercent > 100) {
    throw new Error('Запас на подрезку задаётся 0–100 %.');
  }
  if (!isNum(input.fixationPerPanel) || input.fixationPerPanel < 0 || input.fixationPerPanel > 20) {
    throw new Error('Количество креплений на панель задаётся 0–20.');
  }
  if (typeof input.source !== 'string' || input.source.length > 500) throw new Error('Укажите источник данных конструкции и нагрузок.');
  if (input.checkedAt !== null && (typeof input.checkedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input.checkedAt))) {
    throw new Error('Дата проверки задаётся как ГГГГ-ММ-ДД.');
  }
  return {
    version: RAISED_FLOOR_SCHEMA_VERSION,
    panelMm: input.panelMm,
    supportMm: input.supportMm,
    thicknessMm: input.thicknessMm,
    designLoadKpa: input.designLoadKpa,
    panelWeightKgM2: input.panelWeightKgM2,
    panelCapacityKpa: input.panelCapacityKpa,
    cutReservePercent: input.cutReservePercent,
    fixationPerPanel: input.fixationPerPanel,
    source: input.source,
    checkedAt: input.checkedAt,
  };
}

// Проверка конструкции: несущая способность панели против проектной нагрузки с
// учётом собственной массы. Если данных нет — статус «не проверено», а не «ок».
export function loadCheck(spec) {
  if (spec.designLoadKpa === null || spec.panelCapacityKpa === null || spec.panelWeightKgM2 === null) {
    return {
      status: 'unchecked',
      reason: 'Не заданы полезная нагрузка, несущая способность панели или её масса: конструкция не подтверждена.',
    };
  }
  const ownLoadKpa = spec.panelWeightKgM2 * 9.81 / 1000;
  const totalKpa = Number((spec.designLoadKpa + ownLoadKpa).toFixed(2));
  const marginPercent = Number(((spec.panelCapacityKpa / totalKpa - 1) * 100).toFixed(1));
  return {
    status: totalKpa <= spec.panelCapacityKpa ? 'fits' : 'overloaded',
    ownLoadKpa: Number(ownLoadKpa.toFixed(2)),
    totalKpa,
    capacityKpa: spec.panelCapacityKpa,
    marginPercent,
    reason: totalKpa <= spec.panelCapacityKpa
      ? `Нагрузка ${totalKpa} кПа при несущей способности ${spec.panelCapacityKpa} кПа.`
      : `Перегрузка: ${totalKpa} кПа при несущей способности ${spec.panelCapacityKpa} кПа.`,
  };
}

// Потребность в материалах по раскладке помещения.
export function raisedFloorQuantities(layout, spec) {
  const panelAreaM2 = (spec.panelMm / 1000) ** 2;
  const fullAreaM2 = Number(layout.areaM2.toFixed(2));
  const panelsEffective = layout.panels.length;
  const panelsWithReserve = Math.ceil(panelsEffective * (1 + spec.cutReservePercent / 100));
  const supports = layout.supports.length;
  return {
    fullAreaM2,
    panelAreaM2: Number(panelAreaM2.toFixed(3)),
    panelsEffective,
    panelsWithReserve,
    reservePanels: panelsWithReserve - panelsEffective,
    cutPanels: layout.cutCount,
    hatchPanels: layout.hatchCount,
    supports,
    fixations: panelsWithReserve * spec.fixationPerPanel,
    heightMm: layout.heightMm,
    // Собственная масса панелей — только при заданной массе изделия.
    panelMassKg: spec.panelWeightKgM2 === null ? null : Number((panelsWithReserve * panelAreaM2 * spec.panelWeightKgM2).toFixed(1)),
  };
}

// Сводка по этажу из спецификации и площадей помещений. Площадь берётся из
// экспликации ДП: раскладка по 96 помещениям строится в 3D, а здесь — потребность.
export function floorRaisedFloorSummary(rooms, spec, roomsWithout = []) {
  const totalAreaM2 = Number(rooms.reduce((sum, room) => sum + room.areaM2, 0).toFixed(2));
  const panelAreaM2 = (spec.panelMm / 1000) ** 2;
  const panelsEffective = Math.ceil(totalAreaM2 / panelAreaM2);
  const panelsWithReserve = Math.ceil(panelsEffective * (1 + spec.cutReservePercent / 100));
  const supportStep = spec.panelMm / 1000;
  const supports = Math.ceil(totalAreaM2 / (supportStep * supportStep)) + Math.ceil(totalAreaM2 * 0.2);
  return {
    rooms: rooms.length,
    roomsWithout: roomsWithout.map(room => (typeof room === 'string' ? room : room?.id ?? '(без id)')),
    totalAreaM2,
    panelAreaM2: Number(panelAreaM2.toFixed(3)),
    panelsEffective,
    panelsWithReserve,
    reservePanels: panelsWithReserve - panelsEffective,
    supports,
    fixations: panelsWithReserve * spec.fixationPerPanel,
    heightMm: spec.supportMm + spec.thicknessMm,
    panelMassKg: spec.panelWeightKgM2 === null ? null : Number((panelsWithReserve * panelAreaM2 * spec.panelWeightKgM2).toFixed(1)),
  };
}

// Помещения, где фальшпол нужен: рабочие и общественные. Мокрые точки и
// санузлы обычно решаются керамикой по стяжке — это проектное допущение с
// возможностью исключить помещение вручную.
export const RAISED_FLOOR_EXCLUDED_KINDS = ['kitchen', 'kitchen-wet', 'wc', 'utility'];

export function raisedFloorRooms(rooms) {
  return {
    included: rooms.filter(room => !RAISED_FLOOR_EXCLUDED_KINDS.includes(room.kind)),
    excluded: rooms.filter(room => RAISED_FLOOR_EXCLUDED_KINDS.includes(room.kind)),
  };
}

export function raisedFloorIssues(spec, check, summary) {
  const issues = [];
  if (!spec.source.trim()) issues.push('Не указан источник данных конструкции фальшпола и нагрузок.');
  if (spec.checkedAt === null) issues.push('Не указана дата проверки данных конструкции.');
  if (check.status === 'unchecked') issues.push(check.reason);
  if (check.status === 'overloaded') issues.push(check.reason);
  if (summary.roomsWithout.length) {
    issues.push(`Фальшпол не назначен в ${summary.roomsWithout.length} помещениях: ${summary.roomsWithout.join(', ')}.`);
  }
  return issues;
}

export function raisedFloorRows(summary) {
  return [
    ['Площадь под фальшпол', `${summary.totalAreaM2} м²`],
    ['Сторона панели', `${summary.panelAreaM2} м²/шт`],
    ['Панелей по раскладке', summary.panelsEffective, 'шт'],
    ['Запас на подрезку', summary.reservePanels, 'шт'],
    ['Панелей к заказу', summary.panelsWithReserve, 'шт'],
    ['Опор', summary.supports, 'шт'],
    ['Креплений', summary.fixations, 'шт'],
    ['Высота над перекрытием', summary.heightMm, 'мм'],
    ['Масса панелей', summary.panelMassKg === null ? 'не задана' : `${summary.panelMassKg} кг`],
  ];
}
