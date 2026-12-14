import { CABINET_DIMENSIONS } from './cabinetGeometry.js';

// Project a wall device onto the nearest solid face, facing its original room.
export function mountDeviceOnWall(device, geometry) {
  if (!['socket', 'switch', 'thermostat', 'panel', 'junction', 'data', 'data-panel', 'data-socket'].includes(device.type) || device.equipmentId) return device;
  const [x, y, z] = device.point;
  const candidates = geometry.walls.flatMap(wall => {
    const dx=wall.x2-wall.x1, dz=wall.z2-wall.z1, length=Math.hypot(dx,dz);
    const along=Math.max(.2, Math.min(length-.2, ((x-wall.x1)*dx+(z-wall.z1)*dz)/length));
    if ((geometry.openings || []).some(o=>o.wallId===wall.id && along>o.position-.1 && along<o.position+o.width+.1 && y>o.sillHeight-.1 && y<o.sillHeight+o.height+.1)) return [];
    const px=wall.x1+dx*along/length, pz=wall.z1+dz*along/length;
    const sign=((x-px)*(-dz)+(z-pz)*dx)>=0?1:-1;
    const nx=-dz/length*sign, nz=dx/length*sign;
    const offset=wall.thickness/2+(CABINET_DIMENSIONS[device.type]?.[2]??.04)/2+.001;
    return [{distance:Math.hypot(x-px,z-pz),point:[px+nx*offset,y,pz+nz*offset],rotation:Math.atan2(nx,nz)}];
  }).sort((a,b)=>a.distance-b.distance);
  return candidates.length ? {...device,point:candidates[0].point,rotation:candidates[0].rotation} : device;
}
