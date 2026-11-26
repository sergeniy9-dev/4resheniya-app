import { connectionIssues, isElectricalRoute } from './electricalModel.js';
import { routeWallCrossings } from './routeGeometryReview.js';
import { equipmentPorts } from './equipmentModel.js';
import {validateInstallationSections,installationSectionIndex} from './routeInstallation.js';
import {wallRouteBindingReports} from './wallRouteBinding.js';

export function reviewRoute(project, route) {
  const errors = [];
  const review = [];
  const missing = [];
  const points = route?.points;
  if (!Array.isArray(points) || points.length < 2 || !points.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite))) {
    return { errors: ['Некорректные точки трассы.'], review, missing, status: 'error' };
  }
  if (isElectricalRoute(route) && route.origin === 'user') errors.push(...connectionIssues(route, project.devices || []));
  else {
    const system = { 'pipe-cws':'cws', 'pipe-hws':'hws', 'pipe-heating':'heating', 'pipe-sewer':'sewer', vent:'vent', 'cable-data':'data', cable:'electric' }[route.kind];
    const ports=(project.equipment || []).flatMap(equipmentPorts);
    for (const [name,point] of [['Начало',points[0]],['Конец',points.at(-1)]]) {
      const reference = name==='Начало' ? route.sourcePort : route.destinationPort;
      if(reference) {
        const port=ports.find(p=>p.equipmentId===reference.equipmentId && p.id===reference.portId);
        if(!port) errors.push(`${name}: связанный порт больше не существует.`);
        else if(port.system!==system) errors.push(`${name}: связанный порт другой системы.`);
        else if(!port.point.every((v,i)=>Math.abs(v-point[i])<.001)) errors.push(`${name}: трасса оторвана от связанного порта.`);
        continue;
      }
      const matches=ports.filter(port=>port.point.every((v,i)=>Math.abs(v-point[i])<.001));
      if(matches.length && !matches.some(port=>port.system===system)) errors.push(`${name}: совпадает с портом другой системы.`);
      else if(!matches.length) missing.push(`${name}: не найден совпадающий порт; это может быть ввод или промежуточный узел, его нужно задать.`);
      else review.push(`${name}: координаты совпадают с портом системы ${system}; постоянная привязка по идентификатору не подтверждена.`);
    }
  }
  for (let i=1;i<points.length;i++) {
    if (Math.hypot(...points[i].map((v,a)=>v-points[i-1][a]))<1e-7) errors.push(`Участок ${i}: совпадающие точки.`);
    for (const crossing of routeWallCrossings(project.geometry,points[i-1],points[i])) {
      review.push(`Участок ${i}: пересечение стены ${crossing.wall.id}, отметка ${crossing.point[1].toFixed(3)} м. Нужна проверка проходки.`);
    }
  }
  let sections=[];
  try {sections=validateInstallationSections(route.installationSections);} catch(cause) {errors.push(cause.message);}
  const stale=sections.filter(s=>installationSectionIndex(route,s)<0);
  if(stale.length) review.push(`Монтаж: ${stale.length} описаний потеряли привязку после изменения геометрии.`);
  for(const r of wallRouteBindingReports(project,route.id))if(r.status!=='geometry-fit')review.push(`Стена · участок ${r.index>=0?r.index+1:'с изменёнными точками'}: ${r.message}`);
  const active=sections.filter(s=>installationSectionIndex(route,s)>=0);
  const complete=active.length===points.length-1;
  if (!route.installation?.trim()&&!complete) missing.push('Не задан способ прокладки для всей трассы или каждого участка.');
  if (!route.material?.trim()) missing.push('Не задан материал / изделие.');
  if (!Number.isFinite(route.mountingDepthMm)&&!(complete&&active.every(s=>Number.isFinite(s.depthMm)))) missing.push('Не задана глубина прокладки.');
  for(const s of active) {
    if(['chase','penetration'].includes(s.method)&&!(s.widthMm>0)) missing.push(`Участок ${installationSectionIndex(route,s)+1}: не задан положительный размер штробы / проходки.`);
  }
  missing.push('Не проверены разрешение штробления, габариты проходок и зазоры между системами.');
  return { errors, review, missing, status: errors.length ? 'error' : review.length ? 'review-required' : 'incomplete' };
}
