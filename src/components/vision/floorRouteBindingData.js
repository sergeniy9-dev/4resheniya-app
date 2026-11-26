// Optional segment data. A snapshot records what was checked, not a permit.
export function validateFloorRouteBinding(value) {
  const id=v=>typeof v==='string'&&v.length>0&&v.length<=200&&!['__proto__','constructor','prototype'].includes(v);
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!['surfaceId','layerId','outerDiameterMm','clearanceMm','source','hostSignature'].includes(k))||!id(value.surfaceId)||!id(value.layerId))throw Error('Проверьте привязку к помещению и слою пола.');
  if(!Number.isFinite(value.outerDiameterMm)||value.outerDiameterMm<=0||value.outerDiameterMm>2000||!Number.isFinite(value.clearanceMm)||value.clearanceMm<0||value.clearanceMm>1000)throw Error('Нужны наружный габарит с защитой и явно заданный резерв.');
  if(typeof value.source!=='string'||!value.source.trim()||value.source.length>500||typeof value.hostSignature!=='string'||!value.hostSignature||value.hostSignature.length>60000)throw Error('Нужны источник решения и снимок проверенной конструкции.');
  return {surfaceId:value.surfaceId,layerId:value.layerId,outerDiameterMm:value.outerDiameterMm,clearanceMm:value.clearanceMm,source:value.source.trim(),hostSignature:value.hostSignature};
}
