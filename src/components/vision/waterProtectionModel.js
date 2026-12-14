const STATES = new Set(['armed', 'alarm', 'closed', 'service']);
const safeId = value => typeof value === 'string' && value.length > 0 && value.length <= 120;

export function validateWaterProtection(value, project) {
  if (value == null) return null;
  if (!value || typeof value !== 'object' || !safeId(value.controllerId) ||
    !Array.isArray(value.valveIds) || !Array.isArray(value.sensorIds) ||
    value.valveIds.some(id => !safeId(id)) || value.sensorIds.some(id => !safeId(id)) ||
    new Set(value.valveIds).size !== value.valveIds.length || new Set(value.sensorIds).size !== value.sensorIds.length ||
    !STATES.has(value.state) || typeof value.autoClose !== 'boolean') {
    throw new Error('Некорректная система защиты от протечек.');
  }
  const equipmentIds = new Set((project.equipment || []).map(item => item.id));
  if (![value.controllerId, ...value.valveIds, ...value.sensorIds].every(id => equipmentIds.has(id))) {
    throw new Error('Система защиты ссылается на отсутствующее оборудование.');
  }
  return {
    controllerId: value.controllerId,
    valveIds: [...value.valveIds],
    sensorIds: [...value.sensorIds],
    state: value.state,
    autoClose: value.autoClose,
    lastEvent: typeof value.lastEvent === 'string' ? value.lastEvent.slice(0, 160) : '',
  };
}

export function waterProtectionStatus(system, equipmentId) {
  if (!system) return null;
  if (system.controllerId === equipmentId) return { role: 'Контроллер', connected: true };
  if (system.valveIds.includes(equipmentId)) return { role: 'Автоматический кран', connected: true };
  if (system.sensorIds.includes(equipmentId)) return { role: 'Датчик протечки', connected: true };
  return null;
}

export function triggerLeakProtection(project, sensorId) {
  const system = validateWaterProtection(project.waterProtection, project);
  if (!system || !system.sensorIds.includes(sensorId)) throw new Error('Датчик не входит в систему защиты.');
  return { ...project, waterProtection: { ...system, state: system.autoClose ? 'closed' : 'alarm', lastEvent: 'Сигнал датчика ' + sensorId + ': ' + new Date().toISOString() } };
}

export function resetLeakProtection(project) {
  const system = validateWaterProtection(project.waterProtection, project);
  if (!system) throw new Error('Система защиты не настроена.');
  return { ...project, waterProtection: { ...system, state: 'armed', lastEvent: system.lastEvent } };
}

export function assembleWaterProtection(project) {
  const controller = (project.equipment || []).find(item => item.type === 'leak-controller');
  const valves = (project.equipment || []).filter(item => ['shutoff-cws', 'shutoff-hws'].includes(item.type));
  const sensors = (project.equipment || []).filter(item => item.type === 'leak-sensor');
  if (!controller || valves.length < 1 || sensors.length < 1) throw new Error('Разместите контроллер, хотя бы один автоматический кран и датчик протечки.');
  const waterProtection = validateWaterProtection({
    controllerId: controller.id,
    valveIds: valves.map(item => item.id),
    sensorIds: sensors.map(item => item.id),
    state: 'armed', autoClose: true, lastEvent: '',
  }, project);
  return { ...project, waterProtection };
}

export function disassembleWaterProtection(project) {
  return { ...project, waterProtection: null };
}
