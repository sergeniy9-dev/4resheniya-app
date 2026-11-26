import { create } from 'zustand';

export const useRevisionStore = create((set) => ({
  active: false,
  wallId: null,
  toggle: () => set((s) => ({ active: !s.active, wallId: null })),
  selectWall: (id) => set((s) => ({ wallId: s.wallId === id ? null : id })),
}));