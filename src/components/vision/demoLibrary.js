import { floorPlans } from '../../data/floorPlans.js';
import { EXHIBITION_ID, openExhibition } from './visionExhibition.js';
import { VISION_BENCHMARK_86_ID } from './visionBenchmark86.js';
import { WALL_LAYERS_BENCHMARK_ID } from './wallLayersBenchmark.js';
import { STORAGE_KEY } from './workspaceModel.js';

export const RETIRED_DEMOS_KEY=STORAGE_KEY+'.retired-demos';
const builtInIds=new Set([
  ...floorPlans.map(plan=>plan.id),
  VISION_BENCHMARK_86_ID,
  WALL_LAYERS_BENCHMARK_ID,
  'vision-showroom',
]);
// The old demo actions used dedicated IDs. Copies and imports have normal project IDs.
const generatedDemoId=/^(?:climate-lab-\d+(?:-\d+)?|floor-pour-\d+(?:-copy)*|drain-lab-[a-f\d-]{36}|(?:vision-)?showroom-\d+(?:-\d+)?)$/;

export function consolidateDemoLibrary(workspace,originalRaw){
  const retiredIds=Object.keys(workspace.projects).filter(id=>builtInIds.has(id)||generatedDemoId.test(id));
  if(!retiredIds.length)return null;
  const archived=new Set(retiredIds);
  const projects=Object.fromEntries(Object.entries(workspace.projects).filter(([id])=>!archived.has(id)));
  const next=Object.hasOwn(projects,EXHIBITION_ID)
    ? {...workspace,projects,activePlanId:EXHIBITION_ID}
    : openExhibition({...workspace,projects});
  if(Object.hasOwn(projects,workspace.activePlanId))next.activePlanId=workspace.activePlanId;

  const original=JSON.parse(originalRaw);
  // Readers of old formats require the original complete template library.
  const archive=original.version<4?originalRaw:JSON.stringify({
    ...original,activePlanId:archived.has(original.activePlanId)?original.activePlanId:retiredIds[0],
    projects:Object.fromEntries(Object.entries(original.projects).filter(([id])=>archived.has(id))),
  });
  return {workspace:next,originalRaw,archive};
}

export function readRetiredDemos(storage){
  const value=storage.getItem(RETIRED_DEMOS_KEY);
  if(value===null)return [];
  const entries=JSON.parse(value);
  if(!Array.isArray(entries)||entries.some(item=>typeof item!=='string')){
    throw Error('Архив демонстраций не удалось прочитать.');
  }
  return entries;
}

export function saveRetiredDemos(storage,retirement){
  if(storage.getItem(STORAGE_KEY)!==retirement.originalRaw){
    throw Error('Библиотека изменилась в другой вкладке. Перезагрузите VISION для переноса старых демонстраций.');
  }
  const entries=readRetiredDemos(storage);
  if(!entries.includes(retirement.archive)){
    storage.setItem(RETIRED_DEMOS_KEY,JSON.stringify([...entries,retirement.archive]));
  }
}
