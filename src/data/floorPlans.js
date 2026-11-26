export const floorPlans = [
  {
    id: 'jk-demo-studio-18',
    name: 'Студия 18.4 м2',
    jk: 'ЖК Демонстрационный',
    area: 18.4,
    rooms: 1,
    height: 2.7,
    walls: [
      { id: 'w1', x1: 0, z1: 0, x2: 4.1, z2: 0, thickness: 0.2, type: 'bearing', material: 'concrete' },
      { id: 'w2', x1: 4.1, z1: 0, x2: 4.1, z2: 4.5, thickness: 0.2, type: 'bearing', material: 'concrete' },
      { id: 'w3', x1: 4.1, z1: 4.5, x2: 0, z2: 4.5, thickness: 0.2, type: 'bearing', material: 'concrete' },
      { id: 'w4', x1: 0, z1: 4.5, x2: 0, z2: 0, thickness: 0.2, type: 'bearing', material: 'concrete' },
      { id: 'w5', x1: 1.5, z1: 0, x2: 1.5, z2: 2.2, thickness: 0.12, type: 'partition', material: 'gkl' },
    ],
    openings: [
      { id: 'd1', wallId: 'w1', position: 2.5, width: 0.9, height: 2.1, type: 'door' },
      { id: 'win1', wallId: 'w2', position: 1.5, width: 1.4, height: 1.5, sillHeight: 0.9, type: 'window' },
    ],
  },
  {
    id: 'jk-demo-1br-34',
    name: '1-комн 34.2 м2',
    jk: 'ЖК Демонстрационный',
    area: 34.2,
    rooms: 2,
    height: 2.7,
    walls: [
      { id: 'w1', x1: 0, z1: 0, x2: 6.2, z2: 0, thickness: 0.2, type: 'bearing', material: 'concrete' },
      { id: 'w2', x1: 6.2, z1: 0, x2: 6.2, z2: 5.5, thickness: 0.2, type: 'bearing', material: 'concrete' },
      { id: 'w3', x1: 6.2, z1: 5.5, x2: 0, z2: 5.5, thickness: 0.2, type: 'bearing', material: 'concrete' },
      { id: 'w4', x1: 0, z1: 5.5, x2: 0, z2: 0, thickness: 0.2, type: 'bearing', material: 'concrete' },
      { id: 'w5', x1: 3.5, z1: 0, x2: 3.5, z2: 5.5, thickness: 0.12, type: 'partition', material: 'gkl' },
      { id: 'w6', x1: 0, z1: 2.8, x2: 3.5, z2: 2.8, thickness: 0.12, type: 'partition', material: 'gkl' },
    ],
    openings: [
      { id: 'd1', wallId: 'w1', position: 1.2, width: 0.9, height: 2.1, type: 'door' },
      { id: 'd2', wallId: 'w5', position: 2.8, width: 0.8, height: 2.1, type: 'door' },
      { id: 'd3', wallId: 'w6', position: 1.8, width: 0.7, height: 2.1, type: 'door' },
      { id: 'win1', wallId: 'w3', position: 1.5, width: 1.8, height: 1.5, sillHeight: 0.9, type: 'window' },
      { id: 'win2', wallId: 'w2', position: 3.8, width: 1.6, height: 1.5, sillHeight: 0.9, type: 'window' },
    ],
  },
];