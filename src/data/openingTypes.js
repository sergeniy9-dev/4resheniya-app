export const OPENING_TYPES = {
  door:              { name: 'Дверь стандартная',   defaultWidth: 0.9,  defaultHeight: 2.1, defaultSill: 0 },
  door_double:       { name: 'Дверь двустворчатая', defaultWidth: 1.4,  defaultHeight: 2.1, defaultSill: 0 },
  door_sliding_pocket: { name: 'Раздвижная в пенал', defaultWidth: 0.9, defaultHeight: 2.1, defaultSill: 0, needsGkl: true },
  window:            { name: 'Окно',                defaultWidth: 1.4,  defaultHeight: 1.5, defaultSill: 0.9 },
  window_balcony:    { name: 'Балконный блок',      defaultWidth: 2.2,  defaultHeight: 2.2, defaultSill: 0, hasThreshold: true },
  arch:              { name: 'Арка',                defaultWidth: 1.2,  defaultHeight: 2.2, defaultSill: 0 },
  niche_through:     { name: 'Ниша сквозная',       defaultWidth: 0.6,  defaultHeight: 0.8, defaultSill: 1.2 },
  niche_blind:       { name: 'Ниша глухая',         defaultWidth: 0.6,  defaultHeight: 0.8, defaultSill: 1.2, blind: true },
  hatch:             { name: 'Люк сантехнический',  defaultWidth: 0.4,  defaultHeight: 0.5, defaultSill: 1.0, canHide: true },
  vent:              { name: 'Вент-отверстие',      defaultWidth: 0.2,  defaultHeight: 0.25, defaultSill: 2.2 },
  transom:           { name: 'Фрамуга',             defaultWidth: 0.9,  defaultHeight: 0.4, defaultSill: 2.2 },
};

export const WALL_MATERIALS = {
  concrete: { name: 'Бетон (несущая)',   thickness: 0.2,  color: '#9a9a9a', canPocket: false },
  brick:    { name: 'Кирпич',            thickness: 0.25, color: '#a0522d', canPocket: false },
  block:    { name: 'Пеноблок',          thickness: 0.15, color: '#c0c0c0', canPocket: false },
  gkl:      { name: 'ГКЛ перегородка',   thickness: 0.12, color: '#d8c7a3', canPocket: true },
};