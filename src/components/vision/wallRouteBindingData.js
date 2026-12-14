// Optional envelope snapshot for an existing, explicitly described wall chase.
export function validateWallRouteBinding(value) {
  const keys=['outerDiameterMm','clearanceMm','source','hostSignature'];
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!keys.includes(k)))throw Error('Некорректная привязка габарита к стене.');
  if(!Number.isFinite(value.outerDiameterMm)||value.outerDiameterMm<=0||value.outerDiameterMm>2000||!Number.isFinite(value.clearanceMm)||value.clearanceMm<0||value.clearanceMm>1000)throw Error('Нужны наружный габарит и явный резерв участка стены.');
  if(typeof value.source!=='string'||!value.source.trim()||value.source.length>500||typeof value.hostSignature!=='string'||!value.hostSignature||value.hostSignature.length>60000)throw Error('Нужны источник и снимок проверенного основания стены.');
  return {...value,source:value.source.trim()};
}
