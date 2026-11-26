import { create } from 'zustand';
import { priceBook } from '../data/priceBook';
import { fixturesDemo } from '../data/fixturesDemo';

export const useProjectStore = create((set, get) => ({
  planId: null,
  objects: [],

  loadPlan: (plan) => {
    const h = plan.height || 2.7;
    const objects = [];
    plan.walls.forEach((w) => {
      const len = Math.hypot(w.x2 - w.x1, w.z2 - w.z1);
      objects.push({
        id: 'wall-' + w.id,
        layer: w.type === 'bearing' ? 'base' : 'walls',
        type: 'wall-' + (w.material || 'concrete'),
        qty: Math.round(len * h * 10) / 10,
        unit: 'м2',
        params: w,
      });
    });
    (plan.openings || []).forEach((o) => {
      objects.push({ id: 'op-' + o.id, layer: 'walls', type: o.type, qty: 1, unit: 'шт', params: o });
    });
    (fixturesDemo[plan.id] || []).forEach((f) => {
      objects.push({ id: 'fx-' + f.id, layer: 'finishComms', type: f.kind, qty: 1, unit: 'шт', params: f });
    });
    set({ planId: plan.id, objects });
  },

  addObject: (obj) => set((s) => ({ objects: [...s.objects, obj] })),
  removeObject: (id) => set((s) => ({ objects: s.objects.filter((o) => o.id !== id) })),

  estimate: () => {
    const rows = get().objects.map((o) => {
      const p = priceBook[o.type] || { name: o.type, material: 0, work: 0, unit: o.unit };
      return { ...o, name: p.name, material: p.material * o.qty, work: p.work * o.qty };
    });
    const totalMaterial = rows.reduce((s, r) => s + r.material, 0);
    const totalWork = rows.reduce((s, r) => s + r.work, 0);
    return { rows, totalMaterial, totalWork, total: totalMaterial + totalWork };
  },
}));