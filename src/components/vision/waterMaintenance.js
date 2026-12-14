import {isWaterFilter} from './equipmentModel.js';
import {waterNetworkReport,WATER_DEMO_SUPPLY} from './waterNetwork.js';
export const FILTER_DEMO_VOLUME_L=.4;
export function filterServiceState(project,id) {
  const item=project.equipment?.find(item=>item.id===id);
  if(!item||!isWaterFilter(item.type))throw Error('Выберите фильтр.');
  const incoming=(project.routes||[]).filter(route=>route.destinationPort?.equipmentId===id&&route.destinationPort.portId==='in');
  const report=waterNetworkReport(project);
  const isolated=incoming.length>0&&incoming.every(route=>['isolated','no-supply'].includes(report.routeStates[route.id]?.status));
  const saved=project.hydraulics?.maintenance?.[id];
  return {remainingL:FILTER_DEMO_VOLUME_L,spilledL:0,drainOpen:false,coverOpen:false,released:false,events:[],...saved,isolated};
}
export function serviceFilter(project,id,action) {
  const state=filterServiceState(project,id),next={...state};delete next.isolated;
  if(['drain','open','step'].includes(action)&&!state.isolated)throw Error('Сначала перекройте подачу. Неизвестная связь не считается изоляцией.');
  if(action==='drain'){next.drainOpen=true;}
  else if(action==='step'){
    if(!state.drainOpen||state.remainingL<=0)return project;
    const volume=Math.min(.1,state.remainingL);
    next.remainingL=Math.max(0,Math.round((state.remainingL-volume)*1e6)/1e6);
    next.spilledL=Math.round((state.spilledL+volume)*1e6)/1e6;
    next.released=next.remainingL===0;
  } else if(action==='open'){
    if(!state.released||state.remainingL>0)throw Error('Сначала завершите учебный сброс остатка через слив.');
    next.coverOpen=true;
  } else if(action==='assemble'){next.coverOpen=false;}
  else if(action==='close-drain'){next.drainOpen=false;}
  else if(action==='charge'){
    if(state.coverOpen||state.drainOpen)throw Error('Сначала соберите фильтр и закройте слив.');
    if(state.isolated)throw Error('Сначала восстановите подачу.');
    const input=(project.routes||[]).find(route=>route.destinationPort?.equipmentId===id);
    if(waterNetworkReport(project).routeStates[input?.id]?.status!=='available')throw Error('Подача не подтверждена.');
    next.remainingL=FILTER_DEMO_VOLUME_L;next.released=false;
  } else throw Error('Неизвестное действие обслуживания.');
  next.events=[...(state.events||[]),{action,time:Date.now()}].slice(-100);
  return {...project,hydraulics:{supply:WATER_DEMO_SUPPLY,valves:{},...project.hydraulics,maintenance:{...project.hydraulics?.maintenance,[id]:next}}};
}
