import { create } from 'zustand';

let nextId = 1;

export const useSceneStore = create((set) => ({
  placedObjects: [],
  selectedId: null,

  addObject: (item) => {
    const id = 'obj-' + nextId++;
    set((s) => ({
      placedObjects: [
        ...s.placedObjects,
        { id, type: item.type, name: item.name, price: item.price, position: [0, 0, 0], rotation: 0 },
      ],
      selectedId: id,
    }));
  },

  removeObject: (id) =>
    set((s) => ({
      placedObjects: s.placedObjects.filter((o) => o.id !== id),
      selectedId: s.selectedId === id ? null : s.selectedId,
    })),

  selectObject: (id) => set({ selectedId: id }),

  moveObject: (id, dx, dz) =>
    set((s) => ({
      placedObjects: s.placedObjects.map((o) =>
        o.id === id ? { ...o, position: [o.position[0] + dx, 0, o.position[2] + dz] } : o
      ),
    })),

  rotateObject: (id, deg) =>
    set((s) => ({
      placedObjects: s.placedObjects.map((o) =>
        o.id === id ? { ...o, rotation: o.rotation + deg } : o
      ),
    })),

  clearAll: () => set({ placedObjects: [], selectedId: null }),
}));