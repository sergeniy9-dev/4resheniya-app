// References and geometry are checked separately from installation/compliance.
export function validateShowerSource(route) {
 if(route.sourceShowerId !== undefined && route.sourceShowerId !== null &&
  (route.kind !== 'pipe-sewer' || typeof route.sourceShowerId !== 'string' || !route.sourceShowerId || route.sourceShowerId.length > 120))
  throw Error('Некорректная ссылка трассы на трап душевой.');
 if(route.sourceShowerId && route.sourcePort)throw Error('У начала трассы не может быть одновременно порт оборудования и трап.');
}

export function showerDrainConnection(shower,route,outlet) {
 if(!route)return {status:shower.routeId?'error':'none',message:shower.routeId?'Выбранная трасса отсутствует.':'Трап не подключён.'};
 if(route.kind !== 'pipe-sewer' || (route.purpose && route.purpose !== 'wastewater'))return {status:'error',message:'Для трапа нужна бытовая канализация, не дренаж конденсата.'};
 if(route.sourcePort || (route.sourceShowerId && route.sourceShowerId !== shower.id))return {status:'error',message:'Начало трубы принадлежит другому источнику.'};
 if(!route.sourceShowerId)return {status:'unverified',message:'Трасса выбрана, но явная связь с трапом не сохранена. Близость не означает подключение.'};
 if(!outlet?.every(Number.isFinite) || !route.points?.[0] || Math.hypot(...outlet.map((v,i)=>v-route.points[0][i]))>1e-6)return {status:'error',message:'Выпуск трапа сместился относительно начала связанной трубы. Нужен новый предпросмотр подводки.'};
 if(route.purpose !== 'wastewater')return {status:'unverified',message:'Ссылка сохранена, но назначение бытовой канализации не задано.'};
 return {status:'linked',message:'Явная связь задана · начало трубы совпадает с выпуском. Монтаж и пропускная способность не подтверждены.'};
}
