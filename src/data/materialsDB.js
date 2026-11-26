import materialsData from './materials.json';

export const materialsDB = materialsData;

export const categories = [
  { id: 'walls_rough', name: 'Стены (Черновая)', stage: 'rough' },
  { id: 'floors_rough', name: 'Пол (Черновая)', stage: 'rough' },
  { id: 'electric_rough', name: 'Электрика', stage: 'rough' },
  { id: 'plumbing_rough', name: 'Сантехника', stage: 'rough' },
  { id: 'walls_finish', name: 'Стены (Чистовая)', stage: 'finish' },
  { id: 'floors_finish', name: 'Пол (Чистовая)', stage: 'finish' },
  { id: 'ceiling_finish', name: 'Потолок', stage: 'finish' },
  { id: 'doors_windows', name: 'Двери и Окна', stage: 'finish' }
];

export const getMaterialsByCategory = (categoryId) => materialsDB[categoryId] || [];

export const getMaterialById = (id) => {
  for (const cat in materialsDB) {
    const item = materialsDB[cat].find(m => m.id === id);
    if (item) return item;
  }
  return null;
};

export const getShowcaseMaterials = (stage = null) => {
  let allItems = [];
  Object.values(materialsDB).forEach(cat => allItems = [...allItems, ...cat]);
  
  return allItems.filter(item => {
    const stageMatch = stage ? item.stage === stage : true;
    return stageMatch && item.isTop; 
  });
};
