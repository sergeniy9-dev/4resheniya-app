import {waterNetworkReport,validateWaterNetworkFields,WATER_DEMO_SUPPLY} from './waterNetwork.js';
export const isWaterMeter=type=>/^water-water-meter-(cws|hws)$/.test(type);
export function meterState(project,id){
 if(!isWaterMeter(project.equipment?.find(item=>item.id===id)?.type))throw Error('Выберите счётчик воды.');
 return {readingM3:0,channel:'none',deviceId:'',preparedM3:null,...project.hydraulics?.meters?.[id]};
}
export function editMeter(project,id,patch){
 const state=meterState(project,id),next={...state,...patch};
 if(next.readingM3<state.readingM3)throw Error('Показания накопительного счётчика не уменьшаются. Для другого прибора создайте новую запись.');
 const checked=validateWaterNetworkFields({meters:{[id]:next}});
 return {...project,hydraulics:{supply:WATER_DEMO_SUPPLY,valves:{},...project.hydraulics,meters:{...project.hydraulics?.meters,...checked.meters}}};
}
export function demoMeterVolume(project,id){
 const routes=project.routes.filter(r=>r.destinationPort?.equipmentId===id&&r.destinationPort.portId==='in');
 const report=waterNetworkReport(project);
 if(routes.length!==1||report.routeStates[routes[0].id]?.status!=='available')throw Error('Для тестового прохода воды нужна одна подключённая подача с подтверждённым источником.');
 return editMeter(project,id,{readingM3:Math.round((meterState(project,id).readingM3+.01)*1e6)/1e6});
}
