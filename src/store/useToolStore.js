import { create } from 'zustand';

export const TOOLS = [
  { id: 'select', name: 'Осмотр', icon: '🖱' },
  { id: 'socket', name: 'Розетка', icon: '🔌' },
  { id: 'switch', name: 'Выключатель', icon: '💡' },
  { id: 'mixer', name: 'Смеситель', icon: '🚰' },
  { id: 'grille', name: 'Вентрешётка', icon: '🌀' },
];

export const useToolStore = create((set) => ({
  tool: 'select',
  setTool: (tool) => set({ tool }),
}));