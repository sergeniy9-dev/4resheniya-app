import { create } from 'zustand';

export const useLayerStore = create((set) => ({
  layers: {
    base:        { id: 'base',        name: 'Конструкции',           visible: true,  color: '#8a8a8a' },
    walls:       { id: 'walls',       name: 'Перегородки и проёмы',  visible: true,  color: '#d8c7a3' },
    engineering: { id: 'engineering', name: 'Черновая инженерия',    visible: false, color: '#4a90d9' },
    finishComms: { id: 'finishComms', name: 'Чистовые приборы',      visible: false, color: '#e0b040' },
    finish:      { id: 'finish',      name: 'Отделка',               visible: false, color: '#cdbb96' },
    furniture:   { id: 'furniture',   name: 'Мебель и декор',        visible: true,  color: '#8b6b4a' },
  },
  soloId: null,
  toggleLayer: (id) => set((s) => ({
    layers: { ...s.layers, [id]: { ...s.layers[id], visible: !s.layers[id].visible } },
  })),
  showAll: () => set((s) => ({
    layers: Object.fromEntries(Object.entries(s.layers).map(([k, v]) => [k, { ...v, visible: true }])),
    soloId: null,
  })),
  hideAll: () => set((s) => ({
    layers: Object.fromEntries(Object.entries(s.layers).map(([k, v]) => [k, { ...v, visible: false }])),
    soloId: null,
  })),
  solo: (id) => set((s) => ({ soloId: s.soloId === id ? null : id })),
}));