import {equipmentPorts,isWaterInline,isWaterManifold} from './equipmentModel.js';

export const WATER_DEMO_SUPPLY=Object.freeze({'pipe-cws':3,'pipe-hws':3});
const inletTypes={'water-inlet-cws':'cws','water-inlet-hws':'hws'};
const valveTypes={'shutoff-cws':'cws','shutoff-hws':'hws'};
const key=(equipmentId,portId)=>JSON.stringify([equipmentId,portId]);
const safeId=id=>typeof id==='string'&&id.length>0&&id.length<=120&&!['__proto__','constructor','prototype'].includes(id);
export function validateWaterNetworkFields(input){
  const result={};
  for(const field of ['inlets','shutoffs']){
    if(input[field]===undefined)continue;
    const value=input[field];
    if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length>1000)throw Error('Некорректные настройки вводов/кранов.');
    result[field]=Object.fromEntries(Object.entries(value).map(([id,v])=>{
      let validId=safeId(id);
      if(field==='shutoffs'&&id.startsWith('[')){try{const ref=JSON.parse(id);validId=Array.isArray(ref)&&ref.length===2&&ref.every(safeId);}catch{validId=false;}}
      if(!validId)throw Error('Некорректный идентификатор ввода/крана.');
      if(field==='inlets'){
        if(!v||typeof v!=='object'||Array.isArray(v)||v.pressureBar!==null&&(!Number.isFinite(v.pressureBar)||v.pressureBar<0||v.pressureBar>100)||typeof v.source!=='string'||v.source.length>500)throw Error('Давление ввода: число 0–100 бар либо неизвестно; нужен текст источника. Диапазон — предел модели, не норма.');
        return [id,{pressureBar:v.pressureBar,source:v.source}];
      }
      if(typeof v!=='boolean')throw Error('Состояние крана должно быть логическим.');
      return [id,v];
    }));
  }
  if(input.maintenance!==undefined){
    if(!input.maintenance||typeof input.maintenance!=='object'||Array.isArray(input.maintenance)||Object.keys(input.maintenance).length>1000)throw Error('Некорректное обслуживание фильтров.');
    result.maintenance=Object.fromEntries(Object.entries(input.maintenance).map(([id,v])=>{
      if(!safeId(id)||!v||!['drainOpen','coverOpen','released'].every(k=>typeof v[k]==='boolean')||!['remainingL','spilledL'].every(k=>Number.isFinite(v[k])&&v[k]>=0&&v[k]<=1000)||v.remainingL>.4||!Array.isArray(v.events)||v.events.length>100||v.events.some(e=>!e||!['drain','step','open','assemble','close-drain','charge'].includes(e.action)||!Number.isFinite(e.time)))throw Error('Некорректное состояние фильтра.');
      if(v.released&&v.remainingL!==0||v.coverOpen&&(!v.released||v.remainingL!==0))throw Error('Несогласованное состояние остатка фильтра.');
      return [id,{remainingL:v.remainingL,spilledL:v.spilledL,drainOpen:v.drainOpen,coverOpen:v.coverOpen,released:v.released,events:v.events.map(e=>({action:e.action,time:e.time}))}];
    }));
  }
  if(input.meters!==undefined){
    if(!input.meters||typeof input.meters!=='object'||Array.isArray(input.meters)||Object.keys(input.meters).length>1000)throw Error('Некорректные данные счётчиков.');
    result.meters=Object.fromEntries(Object.entries(input.meters).map(([id,v])=>{
      if(!safeId(id)||!v||!Number.isFinite(v.readingM3)||v.readingM3<0||v.readingM3>1e9||!['none','pulse','mbus','radio'].includes(v.channel)||typeof v.deviceId!=='string'||v.deviceId.length>120||v.preparedM3!==null&&(!Number.isFinite(v.preparedM3)||v.preparedM3<0||v.preparedM3>v.readingM3))throw Error('Некорректные показания счётчика.');
      return [id,{readingM3:v.readingM3,channel:v.channel,deviceId:v.deviceId,preparedM3:v.preparedM3}];
    }));
  }
  return result;
}
export function equipmentValveClosed(project,item,portId=''){
  const manual=project.hydraulics?.shutoffs?.[portId?key(item.id,portId):item.id]===true;
  return manual||!!(valveTypes[item.type]&&project.waterProtection?.state==='closed'&&project.waterProtection.valveIds.includes(item.id));
}
export function waterValveSceneStates(project) {
  return Object.fromEntries((project.equipment||[]).flatMap(item=>{
    if(valveTypes[item.type])return [[item.id,equipmentValveClosed(project,item)]];
    if(isWaterInline(item.type))return [[item.id,{maintenance:project.hydraulics?.maintenance?.[item.id]}]];
    if(!isWaterManifold(item.type))return [];
    const exits=equipmentPorts(item).filter(port=>/^(cws|hws)-\d+$/.test(port.id));
    return [[item.id,Object.fromEntries(exits.map(port=>[port.id,equipmentValveClosed(project,item,port.id)]))]];
  }));
}
function settingsPatch(project,field,value){
  const checked=validateWaterNetworkFields({[field]:value});
  return {...project,hydraulics:{supply:WATER_DEMO_SUPPLY,valves:{},...project.hydraulics,...checked}};
}
export function setWaterInlet(project,id,value){
  if(!inletTypes[project.equipment?.find(e=>e.id===id)?.type])throw Error('Выберите квартирный ввод воды.');
  return guardServiceSupply(settingsPatch(project,'inlets',{...project.hydraulics?.inlets,[id]:value}));
}
export function setWaterShutoff(project,id,closed,portId=''){
  const item=project.equipment?.find(e=>e.id===id);
  if(!item||!(valveTypes[item.type]&&!portId||isWaterManifold(item.type)&&/^(cws|hws)-\d+$/.test(portId)&&equipmentPorts(item).some(p=>p.id===portId)))throw Error('Выберите кран или выход коллектора.');
  const next=settingsPatch(project,'shutoffs',{...project.hydraulics?.shutoffs,[portId?key(id,portId):id]:closed});
  return closed?next:guardServiceSupply(next);
}

function guardServiceSupply(next){
  const report=waterNetworkReport(next);
  for(const [filterId,state] of Object.entries(next.hydraulics?.maintenance||{})){
    if((state.coverOpen||state.drainOpen)&&(next.routes||[]).some(route=>route.destinationPort?.equipmentId===filterId&&!['isolated','no-supply'].includes(report.routeStates[route.id]?.status)))throw Error('В учебном сценарии сначала соберите фильтр и закройте слив.');
  }
  return next;
}

export function waterInletValves(project, inletId) {
  const equipment = project.equipment || [];
  const inlet = equipment.find(item => item.id === inletId);
  const system = inletTypes[inlet?.type];
  if (!system) return [];
  const output = equipmentPorts(inlet).find(port => port.id === 'out');
  return equipment.filter(item => {
    if (valveTypes[item.type] !== system) return false;
    const input = equipmentPorts(item).find(port => port.id === 'in');
    return (project.routes || []).some(route => route.kind === `pipe-${system}` &&
      route.sourcePort?.equipmentId === inletId && route.sourcePort.portId === output.id &&
      route.destinationPort?.equipmentId === item.id && route.destinationPort.portId === input.id &&
      [output.point, input.point].every((point, index) => {
        const end = index ? route.points.at(-1) : route.points[0];
        return end && Math.hypot(...point.map((value, axis) => value - end[axis])) < 1e-6;
      }));
  });
}
// Directed topological availability only. No pressure/flow balance, trapped
// pressure, partial valve Kv, fittings or physical operation are simulated.
export function waterNetworkReport(project,{includeValves=false}={}){
  const equipment=project.equipment||[],ports=new Map(),hops=[],edges=[],invalid=new Set();
  for(const e of equipment)for(const p of equipmentPorts(e))ports.set(key(e.id,p.id),{...p,item:e});
  for(const e of equipment){
    if(valveTypes[e.type])hops.push({a:key(e.id,'in'),b:key(e.id,'out'),closed:equipmentValveClosed(project,e),valveId:e.id});
    if(isWaterInline(e.type))hops.push({a:key(e.id,'in'),b:key(e.id,'out'),closed:!!(project.hydraulics?.maintenance?.[e.id]?.coverOpen||project.hydraulics?.maintenance?.[e.id]?.drainOpen)});
    if(isWaterManifold(e.type))for(const p of equipmentPorts(e).filter(p=>/^(cws|hws)-\d+$/.test(p.id)))hops.push({a:key(e.id,p.system+'-in'),b:key(e.id,p.id),closed:equipmentValveClosed(project,e,p.id)});
  }
  const routes=(project.routes||[]).filter(r=>['pipe-cws','pipe-hws'].includes(r.kind));
  for(const r of routes){
    const system=r.kind==='pipe-cws'?'cws':'hws',refs=[r.sourcePort,r.destinationPort],matched=refs.map((ref,i)=>{
      const p=ref&&ports.get(key(ref.equipmentId,ref.portId)),point=i?r.points.at(-1):r.points[0];
      return p&&p.system===system&&point&&Math.hypot(...p.point.map((v,k)=>v-point[k]))<1e-6?p:null;
    });
    if(!matched.every(Boolean)){invalid.add(r.id);continue;}
    // An inlet/outlet reversed by the user must not invent a source.
    const [a,b]=matched;
    const inline=p=>valveTypes[p.item.type]||isWaterInline(p.item.type);
    const output=p=>inletTypes[p.item.type]||inline(p)&&p.id==='out'||isWaterManifold(p.item.type)&&/^(cws|hws)-\d+$/.test(p.id);
    const input=p=>inline(p)?p.id==='in':isWaterManifold(p.item.type)?p.id.endsWith('-in'):!inletTypes[p.item.type];
    if(!output(a)||!input(b)){invalid.add(r.id);continue;}
    edges.push({a:key(a.equipmentId,a.id),b:key(b.equipmentId,b.id),routeId:r.id});
  }
  const allEdges=[...hops,...edges],adj=new Map();
  for(const e of allEdges){const list=adj.get(e.a)||[];list.push(e);adj.set(e.a,list);}
  const roots=equipment.filter(e=>inletTypes[e.type]).map(e=>({id:e.id,port:key(e.id,'out'),data:project.hydraulics?.inlets?.[e.id]}));
  const reach=(root,ignoreClosed)=>{const seen=new Set([root.port]),pending=[root.port];for(let i=0;i<pending.length;i++)for(const edge of adj.get(pending[i])||[]){if(edge.closed&&!ignoreClosed)continue;if(!seen.has(edge.b)){seen.add(edge.b);pending.push(edge.b);}}return seen;};
  const reachable=roots.map(root=>({...root,all:reach(root,true),open:reach(root,false)}));
  const routeStates=Object.fromEntries(routes.map(r=>{
    const edge=edges.find(e=>e.routeId===r.id),from=edge?.a;
    const ancestors=reachable.filter(root=>root.all.has(from)),open=ancestors.filter(root=>root.open.has(from));
    let status='unverified',message='Нет полной направленной связи с явным вводом. Координаты и подпись начала не создают источник.';
    if(edge&&ancestors.length&&!open.length){status='isolated';message='Все описанные пути от вводов перекрыты. Остаточное давление в отсечённой части не рассчитывается.';}
    else if(open.some(root=>Number.isFinite(root.data?.pressureBar)&&root.data.pressureBar>0&&root.data.source.trim())){status='available';message='Есть открытый путь к вводу с заданным положительным давлением. Расход и давление в ветви не рассчитаны.';}
    else if(open.length&&open.every(root=>root.data?.pressureBar===0&&root.data.source.trim())){status='no-supply';message='На всех доступных вводах задано нулевое давление. Остаточное давление не рассчитывается.';}
    else if(open.length)message='Путь к вводу задан, но давление или его источник неизвестны. Значение из демонстратора не подставляется.';
    if(invalid.has(r.id))message='Связь воды неполная, смещённая либо направлена не от выхода к входу. Проверьте явные порты.';
    return [r.id,{status,message,sourceIds:open.map(root=>root.id),upstreamSourceIds:ancestors.map(root=>root.id),mode:'network-topology',flowLMin:status==='isolated'||status==='no-supply'?0:null,velocityMS:status==='isolated'||status==='no-supply'?0:null,pressureAtPoints:null}];
  }));
  const valveRoutes = includeValves ? Object.fromEntries(hops.filter(hop=>hop.valveId).map(hop=>{
    if (!reachable.some(root=>root.all.has(hop.a))) return [hop.valveId,[]];
    const downstream = reach({port:hop.b},true);
    return [hop.valveId,edges.filter(edge=>downstream.has(edge.a)).map(edge=>edge.routeId)];
  })) : undefined;
  return {routeStates,roots:roots.map(r=>r.id),...(includeValves?{valveRoutes}:{}),warnings:['Топология модели, не гидравлический расчёт и не управление реальными кранами. Частичное открытие, Kv, редукторы, насосы, одновременные расходы, потери и остаточное давление не рассчитаны.']};
}
