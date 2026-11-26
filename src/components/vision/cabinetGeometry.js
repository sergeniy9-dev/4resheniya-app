export const CABINET_DIMENSIONS = {
  panel: [.35, .5, .12],
  'data-panel': [.32, .36, .15],
};

export function cabinetEnvelope(device) {
  if (!Object.hasOwn(CABINET_DIMENSIONS, device.type)) return null;
  const size = CABINET_DIMENSIONS[device.type];
  return {
    id: device.id, type: device.type, name: device.name,
    position: [device.point[0], device.point[1] - size[1] / 2, device.point[2]],
    rotation: -device.rotation * 180 / Math.PI,
    size,
  };
}
