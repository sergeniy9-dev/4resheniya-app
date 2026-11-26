import { ceilingContour, ceilingThickness, ceilingUsesDrywall } from './ceilingSystem.js';
import { segmentHitsCeiling } from './ceilingCollisions.js';
import { ceilingCableOpening, previewCeilingLight } from './ceilingLightRelocation.js';
import { ceilingVentOpening, previewCeilingVent } from './ceilingVentRelocation.js';
import { floorDoorways, floorJointReport } from './floorDoorways.js';
import { doorwayFloorLevels, surfaceFloorLevels } from './floorElevation.js';
import { floorLevelImpact } from './floorLevelImpact.js';
import { installationSectionIndex } from './routeInstallation.js';
import { applyShowerDrain, previewShowerDrain } from './showerDrain.js';
import { showerChecks, showerSection } from './showerAssembly.js';
import { showerDrainConnection } from './showerDrainLink.js';
import { showerFloorReference } from './showerPlacement.js';
import { serviceLength } from './servicesModel.js';
import { floorSurfaces } from './surfaceCommands.js';

const fmt = value => Number.isFinite(value) ? value.toLocaleString('ru-RU',{maximumFractionDigits:2}) : '—';
const different = (a,b) => Number.isFinite(a)&&Number.isFinite(b) ? Math.abs(a-b)>1e-6 : a!==b;
const outline = (contour,mm) => Number.isFinite(mm)&&contour.length
  ? [[...contour,contour[0]].map(({x,z})=>[x,mm/1000,z])] : [];
const pointIsFinite = point => point?.every(Number.isFinite);

function floorDoors(project, before, rooms, surfaceIds) {
  const plan = {...project.geometry,floorSurfaces:rooms,surfaceFinishes:project.surfaceFinishes};
  const joints = floorDoorways(plan);
  const saved = floorJointReport(plan,project.finishes?.floorJoints);
  return plan.openings.filter(item=>item.type==='door').flatMap(opening=>{
    const next = doorwayFloorLevels(plan,project.surfaceFinishes,opening);
    if (!next?.sides.some(side=>surfaceIds.has(side.surfaceId))) return [];
    const previous = doorwayFloorLevels(plan,before.surfaceFinishes,opening);
    if (!next.sides.some((side,i)=>different(side.finishedMm,previous.sides[i]?.finishedMm))) return [];
    const joint = joints.find(item=>item.openingId===opening.id);
    const wall=plan.walls.find(item=>item.id===opening.wallId);
    const length=Math.hypot(wall.x2-wall.x1,wall.z2-wall.z1);
    const at=(along,y)=>[wall.x1+(wall.x2-wall.x1)*along/length,y,wall.z1+(wall.z2-wall.z1)*along/length];
    const start=opening.position,end=start+opening.width,sill=opening.sillHeight||0;
    const lines = levels => joint ? joint.sides.flatMap(side=>outline(side.contour,levels.sides.find(item=>item.surfaceId===side.room.surfaceId)?.finishedMm)) :
      levels.sides.filter(side=>Number.isFinite(side.finishedMm)).map(side=>[at(start,side.finishedMm/1000),at(end,side.finishedMm/1000)]);
    const savedJoint = saved.find(item=>item.openingId===opening.id);
    const notes = next.sides.map(side=>`${side.name}: чистый пол ${fmt(side.finishedMm)} мм, проём по высоте ${fmt(side.clearHeightMm)} мм.`);
    if (savedJoint?.levelStale) notes.push('Назначенный стык требует повторной проверки.');
    else if (Math.abs(next.deltaMm)>1e-6&&!savedJoint) notes.push('Подберите стык под новый перепад.');
    return [{id:'door:'+opening.id,title:next.sides.map(side=>side.name).join(' / '),kind:'Дверной проём',
      value:next.deltaMm===null?'Отметка у двери изменится':`Перепад ${fmt(Math.abs(previous.deltaMm))} → ${fmt(Math.abs(next.deltaMm))} мм`,
      status:next.sides.some(side=>side.clearHeightMm!==null&&side.clearHeightMm<=0)?'conflict':
        Math.abs(next.deltaMm)>1e-6||savedJoint?.levelStale?'review':'info',
      notes,oldLines:lines(previous),newLines:lines(next),
      contextLines:[[at(start,sill),at(start,sill+opening.height),at(end,sill+opening.height),at(end,sill)]]}];
  });
}

function floorShowers(before,after,rooms,surfaceIds) {
  return (after.finishes?.showerAssemblies||[]).filter(shower=>surfaceIds.has(shower.surfaceId)).flatMap(shower=>{
    const plan = {...after.geometry,floorSurfaces:rooms,routes:after.routes};
    const current = showerChecks(shower,{...plan,routes:before.routes,surfaceFinishes:before.surfaceFinishes});
    const next = showerChecks(shower,{...plan,surfaceFinishes:after.surfaceFinishes});
    const oldOutlet=current.section.outlet, outlet=next.section.outlet;
    const moved=different(oldOutlet[1],outlet[1]);
    const transition = result => result.placement.valid
      ? result.placement.referenceMm+result.section.highMm-result.placement.roomFinishedMm : null;
    const transitionChanged=different(transition(current),transition(next));
    const issues=next.issues.filter(issue=>!current.issues.includes(issue));
    if (!moved&&!transitionChanged&&!issues.length) return [];
    const route=next.route;
    const ownsDrain=route?.sourceShowerId===shower.id;
    const drain=moved&&ownsDrain ? previewShowerDrain(after,shower) : null;
    const canAdjust=drain?.valid&&drain.changed&&current.connection.status==='linked';
    const anchorIndex=shower.drainEnvelope?.prefix?.length ? shower.drainEnvelope.prefix.length-1 : 1;
    const anchor=route?.points[anchorIndex];
    const notes=[...issues];
    if (transitionChanged) notes.push(`Высота входа в душевую относительно пола комнаты ${fmt(transition(current))} → ${fmt(transition(next))} мм.`);
    if (moved&&ownsDrain) {
      if (anchor&&pointIsFinite(outlet)) notes.push(`До сохранённой точки отвода доступно ${fmt((outlet[1]-anchor[1])*1000)} мм перепада.`);
      if (drain.valid) {
        const lowest = drain.segments.slice(0,drain.envelope?.prefix?.length ? drain.envelope.prefix.length-1 : undefined)
          .reduce((value,segment)=>segment.slopePct===null?value:Math.min(value,segment.slopePct),Infinity);
        if (Number.isFinite(lowest)) notes.push(`Минимальный уклон предложенного пути ${fmt(lowest)} %.`);
        if (!canAdjust) notes.push('Сначала обновите прежнюю привязку в редакторе душевой.');
        else {
          if (!shower.drainDesign) notes.push('Уклон проверен по направлению падения. Проектный минимум ещё не задан.');
          if (!shower.drainEnvelope) notes.push('Проверена ось трубы. Данные наружной оболочки нужны для проверки укладки в слоях.');
          if (route.installationSections?.length) notes.push('Монтажные привязки перемещённого участка потребуется проверить повторно.');
        }
      } else notes.push(...drain.errors);
    } else if (moved&&!ownsDrain) notes.push('Для проверки самотёка нужна явная привязка канализации к трапу.');
    return [{id:'shower:'+shower.id,title:shower.name||'Душевая',kind:'Трап и канализация',
      value:`Выпуск ${fmt(oldOutlet[1]*1000)} → ${fmt(outlet[1]*1000)} мм`,
      status:drain&&!drain.valid?'conflict':'review',notes:[...new Set(notes)],
      targets:[{type:'shower',id:shower.id,surfaceId:shower.surfaceId,label:'Открыть настройки трапа',
        context:`Черновик · выпуск трапа ${fmt(outlet[1]*1000)} мм`}],
      adjustment:canAdjust?{id:shower.id,type:'apply-floor-drain',label:'Обновить подводку вместе с полом'}:null,
      oldLines:moved&&route?[route.points]:outline([
        {x:shower.x,z:shower.z+shower.depthM},{x:shower.x+shower.widthM,z:shower.z+shower.depthM}
      ],current.placement.roomFinishedMm),
      newLines:drain?.valid&&drain.route?[drain.route.points]:transitionChanged?outline([
        {x:shower.x,z:shower.z+shower.depthM},{x:shower.x+shower.widthM,z:shower.z+shower.depthM}
      ],next.placement.roomFinishedMm):[],
      conflictLines:drain&&!drain.valid&&drain.route?[drain.route.points]:[],
      markers:[outlet].filter(pointIsFinite)}];
  });
}

export function floorReview(before,after,ids,impact=floorLevelImpact(before,after,ids)) {
  const chosen = new Set(ids);
  const rooms = floorSurfaces(after);
  const entries = impact.levels.map(({room,before:old,after:next})=>({
    id:room.surfaceId,title:room.name,kind:'Уровни пола',
    value:`Чистый пол ${fmt(old.finishedMm)} → ${fmt(next.finishedMm)} мм`,status:'info',
    notes:[`Верх чернового слоя ${fmt(old.roughTopMm)} → ${fmt(next.roughTopMm)} мм.`],
    oldLines:outline(room.contour,old.finishedMm),newLines:outline(room.contour,next.finishedMm),
  }));
  for (const binding of impact.bindings.filter(item=>item.hostChanged)) {
    const mount=binding.preview;
    const room=rooms.find(item=>item.surfaceId===binding.surfaceId);
    entries.push({id:binding.key,title:binding.name,kind:'Монтаж в полу',status:binding.status==='conflict'?'conflict':binding.canRefresh?'info':'review',
      value:binding.index>=0?`Участок ${binding.index+1}`:'Проверьте участок',
      notes:[binding.message,...(mount?.errors||[]),...(mount?.unknown||[])],
      targets:binding.canRefresh?[]:[{type:'route',id:binding.routeId,segmentIndex:binding.index,
        label:binding.index>=0?`Открыть участок ${binding.index+1} на плане`:'Открыть трассу на плане',
        context:`Черновик · чистый пол ${fmt(impact.levels.find(item=>item.room.surfaceId===binding.surfaceId)?.after.finishedMm)} мм`}],
      oldLines:room&&binding.previousLayer?outline(room.contour,binding.previousLayer.topMm):[],
      newLines:room&&mount?.layer?outline(room.contour,mount.layer.topMm):[],
      contextLines:mount?.start&&mount.end?[[mount.start,mount.end]]:[]});
  }
  return [...entries,...floorDoors(after,before,rooms,chosen),...floorShowers(before,after,rooms,chosen)];
}

export function resetAffectedShowerMounts(before,after,surfaceIds) {
  const moved = new Map((after.finishes?.showerAssemblies||[]).filter(shower=>surfaceIds.includes(shower.surfaceId)&&different(
    showerFloorReference(shower,before.surfaceFinishes).referenceMm,showerFloorReference(shower,after.surfaceFinishes).referenceMm
  )).map(shower=>[shower.id,shower.routeId]));
  if (!moved.size) return after;
  return {...after,routes:after.routes.map(route=>moved.get(route.sourceShowerId)===route.id&&['accepted','ready'].includes(route.hiddenWorkStatus)
    ? {...route,hiddenWorkStatus:'planned'} : route)};
}

export function applyFloorShowerDrains(before,after,surfaceIds,showerIds=[]) {
  if (!Array.isArray(showerIds)||new Set(showerIds).size!==showerIds.length) {
    throw Error('Проверьте выбор подводок к трапам.');
  }
  let next = resetAffectedShowerMounts(before,after,surfaceIds);
  for (const id of showerIds) {
    const oldShower=before.finishes?.showerAssemblies?.find(item=>item.id===id);
    const shower=next.finishes?.showerAssemblies?.find(item=>item.id===id);
    if (!oldShower||!shower||!surfaceIds.includes(shower.surfaceId)||oldShower.routeId!==shower.routeId) {
      throw Error('Выбрана подводка вне изменяемой зоны пола.');
    }
    const oldReference=showerFloorReference(oldShower,before.surfaceFinishes);
    const reference=showerFloorReference(shower,next.surfaceFinishes);
    const oldRoute=before.routes.find(item=>item.id===oldShower.routeId);
    const route=next.routes.find(item=>item.id===shower.routeId);
    const oldOutlet=showerSection(oldShower,oldReference.referenceMm).outlet;
    if (!oldReference.valid||!reference.valid||!different(oldReference.referenceMm,reference.referenceMm)||
      showerDrainConnection(oldShower,oldRoute,oldOutlet).status!=='linked'||route?.sourceShowerId!==shower.id||
      JSON.stringify(route.points)!==JSON.stringify(oldRoute.points)) {
      throw Error('Отметка либо исходная привязка трапа изменилась. Повторите проверку подводки.');
    }
    const proposal=previewShowerDrain(next,shower);
    if (!proposal.valid||!proposal.changed) {
      throw Error(`${shower.name||'Подводка к трапу'}: ${proposal.errors.join(' ')||'требуется новый предпросмотр.'}`);
    }
    next=applyShowerDrain(next,proposal);
  }
  return next;
}

function ceilingBounds(ceiling,height) {
  const finish = Math.max(ceilingThickness(ceiling),.002);
  const frame = ceilingUsesDrywall(ceiling) ? ceiling.profileHeightMm*ceiling.frameLevels/1000 : 0;
  return {surface:ceiling.bottom,finish:ceiling.bottom+finish,frame:ceiling.bottom+finish+frame,slab:height};
}

export function ceilingLevelReview(project,nextCeilings) {
  const entries=[];
  for (const ceiling of nextCeilings) {
    const old = project.ceilings.find(item=>item.id===ceiling.id);
    if (!old || !different(old.bottom,ceiling.bottom)) continue;
    const height=project.geometry.height, contour=ceilingContour(ceiling);
    const before=ceilingBounds(old,height), after=ceilingBounds(ceiling,height);
    const oldLines=outline(ceilingContour(old),old.bottom*1000);
    const newLines=outline(contour,ceiling.bottom*1000);
    entries.push({id:ceiling.id,title:ceiling.name,kind:'Уровень потолка',status:after.frame>=height?'conflict':'info',
      value:`Чистовая отметка ${fmt(old.bottom*1000)} → ${fmt(ceiling.bottom*1000)} мм`,
      notes:[`До перекрытия ${fmt((height-ceiling.bottom)*1000)} мм. Свободная высота над каркасом и облицовкой ${fmt((height-after.frame)*1000)} мм.`],
      oldLines,newLines,contextLines:outline(contour,height*1000)});
    for (const route of project.routes||[]) {
      const sections = new Map((route.installationSections||[]).map(item=>[installationSectionIndex(route,item),item]));
      const relevant = route.points.slice(1).flatMap((end,index)=>{
        const start=route.points[index],section=sections.get(index);
        const binding=section?.wallBinding||section?.floorBinding;
        const diameter=binding?binding.outerDiameterMm+2*binding.clearanceMm:route.diameterMm;
        const radius=Number.isFinite(diameter)&&diameter>0?diameter/2000:0;
        const hits=(from,to)=>segmentHitsCeiling(start,end,contour,from,to,radius);
        if (!hits(section?.method==='ceiling'?-Infinity:Math.min(after.surface,before.surface),height)) return [];
        const envelope={...route,diameterMm:diameter};
        if (hits(after.surface,after.finish)&&!ceilingCableOpening(ceiling,envelope,index)&&!ceilingVentOpening(ceiling,envelope,index)) {
          return [{start,end,index,status:'conflict',message:'Пересечение чистовой плоскости по доступному габариту.'}];
        }
        if (hits(height,height)) return [{start,end,index,status:'conflict',message:'Трасса касается базового перекрытия.'}];
        if (section?.method==='ceiling'&&!hits(after.finish,height)) return [{start,end,index,status:'conflict',message:'Участок, назначенный за потолком, оказался ниже потолка.'}];
        if (!hits(after.finish,height)) return [];
        if (!radius) return [{start,end,index,status:'review',message:'Нужен наружный габарит трассы для проверки зазоров.'}];
        if (after.frame>after.finish&&hits(after.finish,after.frame)) return [{start,end,index,status:'review',message:'Трасса попадает в диапазон высот каркаса. Сверьте с раскладкой профилей и подвесов.'}];
        return [{start,end,index,status:'info',message:'Габарит между потолком и перекрытием. Проверьте местные крепления и монтажные зазоры.'}];
      });
      if (relevant.length) entries.push({id:`${ceiling.id}:${route.id}`,title:route.name||route.id,kind:'Трасса над потолком',
        status:relevant.some(item=>item.status==='conflict')?'conflict':relevant.some(item=>item.status==='review')?'review':'info',
        value:ceiling.name,notes:relevant.map(item=>`Участок ${item.index+1}. ${item.message}`),
        targets:relevant.filter(item=>item.status!=='info').map(({index})=>({type:'route',id:route.id,segmentIndex:index,
          label:`Открыть участок ${index+1} на плане`,context:`Черновик · потолок ${fmt(ceiling.bottom*1000)} мм`})),
        oldLines,newLines,contextLines:relevant.filter(item=>item.status!=='conflict').map(({start,end})=>[start,end]),
        conflictLines:relevant.filter(item=>item.status==='conflict').map(({start,end})=>[start,end])});
    }
    for (const mount of ceiling.mounts) {
      if (mount.kind==='vent'&&mount.routeId) {
        let draft;
        const notes=[];
        try {
          draft=previewCeilingVent(project,nextCeilings,mount.routeId);
          notes.push(`Длина воздуховода ${fmt(serviceLength(draft.route))} → ${fmt(serviceLength(draft.candidate))} м.`);
          notes.push(...draft.conflicts);
          if (!draft.conflicts.length) {
            notes.push(draft.diameterIsInternal
              ? 'Отверстие проверено по внутреннему диаметру. Наружный габарит и запас уточните по изделию.'
              : 'Монтажное отверстие проверено по диаметру в модели.');
            if (draft.calculation==='updated') notes.push('В расчёте потерь обновится длина. Фасонные части и их коэффициенты сохраняются.');
            if (draft.calculation==='review') notes.push('После переноса потребуется перепроверить расчётные данные ветви.');
          }
        } catch (error) { notes.push(error.message); }
        const canMove=draft&&draft.conflicts.length===0;
        entries.push({id:`${ceiling.id}:mount:${mount.id}`,title:mount.name||draft?.route.name||'Решётка / диффузор',
          kind:'Решётка и воздуховод',status:draft?.conflicts.length?'conflict':'review',
          value:draft?`Решётка ${fmt(draft.oldPosition[1]*1000)} → ${fmt(draft.position[1]*1000)} мм`:'Проверьте привязку',
          notes,adjustment:canMove?{id:'vent:'+mount.routeId,type:'apply-ceiling-vent',label:'Перенести решётку вместе с потолком'}:null,
          oldLines:draft?[...oldLines,draft.route.points]:oldLines,newLines:canMove?[...newLines,draft.candidate.points]:newLines,
          conflictLines:draft?.conflicts.length?[draft.candidate.points]:[],
          markers:canMove?[draft.oldPosition,draft.position]:[[mount.x,ceiling.bottom,mount.z]]});
        continue;
      }
      const device=project.devices?.find(item=>item.id===mount.deviceId);
      const levels = [old.bottom,ceiling.bottom].map(level=>device?(device.point[1]-level)*1000:null);
      const notes=[`От монтажной плоскости до перекрытия ${fmt((height-ceiling.bottom)*1000)} мм. Сверьте высоту корпуса и крепления по изделию.`];
      let proposal;
      if (device?.type==='light'&&['frame','embedded'].includes(mount.mountBase)) {
        try {
          proposal=previewCeilingLight(project,nextCeilings,device.id);
          notes.push(`Светильник ${fmt(device.point[1]*1000)} → ${fmt(proposal.point[1]*1000)} мм от нуля проекта.`);
          if (proposal.route && proposal.conflicts.length===0) {
            notes.push('Питающая линия сохраняет исходный маршрут до последнего участка.');
            if (!proposal.route.diameterMm) notes.push('Проверена ось кабеля. Для проверки зазора нужен наружный диаметр.');
            if (proposal.route.installationSections?.length) notes.push('Привязки изменённого участка требуют повторной проверки.');
          }
          notes.push(...proposal.conflicts);
        } catch (error) { notes.push(error.message); }
      }
      const canMove=proposal&&proposal.conflicts.length===0;
      entries.push({id:`${ceiling.id}:mount:${mount.id}`,title:mount.name||device?.name||'Монтажная точка',kind:'Закладная и прибор',
        status:proposal?.conflicts.length?'conflict':'review',
        value:canMove?`Светильник ${fmt(device.point[1]*1000)} → ${fmt(proposal.point[1]*1000)} мм`:
          device?`От плоскости потолка ${fmt(levels[0])} → ${fmt(levels[1])} мм`:`Отметка монтажа ${fmt(ceiling.bottom*1000)} мм`,
        notes,adjustment:canMove?{id:'light:'+device.id,type:'apply-ceiling-light',label:'Перенести светильник вместе с потолком'}:null,
        oldLines:proposal?.route?[...oldLines,proposal.route.points]:oldLines,
        newLines:canMove&&proposal.candidate?[...newLines,proposal.candidate.points]:newLines,
        contextLines:device&&!proposal?[[[mount.x,ceiling.bottom,mount.z],device.point]]:[],
        conflictLines:proposal?.conflicts.length&&proposal.candidate?[proposal.candidate.points]:[],
        markers:canMove?[device.point,proposal.point]:[[mount.x,ceiling.bottom,mount.z]]});
    }
  }
  return entries;
}
