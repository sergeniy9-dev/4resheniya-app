import {validateBoxWork} from './boxWork.js';
export const BOX_DEVICE_TYPES=['socket','switch','thermostat','data-socket'];
export function validateDeviceBox(box) {
  if(box==null) return null;
  if(typeof box.faceId!=='string'||!box.faceId||box.faceId.length>300) throw Error('Выберите грань стены подрозетника.');
  const item=validateBoxWork([{...box,count:1}])[0];
  return {faceId:box.faceId,name:item.name,holeDiameterMm:item.holeDiameterMm,holeDepthMm:item.holeDepthMm,boxDiameterMm:item.boxDiameterMm,boxDepthMm:item.boxDepthMm};
}
export function deviceBoxPlacement(device,plan,faces) {
  const box=validateDeviceBox(device.mountingBox),face=faces.find(f=>f.id===box?.faceId);
  if(!face) return {error:'Грань подрозетника не найдена; перепривяжите прибор.'};
  const wall=plan.walls.find(w=>w.id===face.wallId),dx=wall.x2-wall.x1,dz=wall.z2-wall.z1,length=Math.hypot(dx,dz);
  if(!(length>0&&wall.thickness>0)) return {error:'Размеры основания неизвестны.'};
  const [x,y,z]=device.point,u=((x-wall.x1)*dx+(z-wall.z1)*dz)/length;
  const n=(dx*(z-wall.z1)-dz*(x-wall.x1))/length*face.side,r=box.holeDiameterMm/2000;
  if(u-r<face.from||u+r>face.to||y-r<0||y+r>(wall.height??plan.height)||box.holeDepthMm/1000>wall.thickness) return {error:'Отверстие выходит за границы основания.'};
  if(n<wall.thickness/2-.005||n>wall.thickness/2+.1) return {error:'Прибор удалён от назначенной поверхности стены.'};
  const facing=(-dz/length*face.side)*Math.sin(device.rotation)+(dx/length*face.side)*Math.cos(device.rotation);
  if(facing<.99) return {error:'Прибор развёрнут не к назначенной грани.'};
  for(const o of plan.openings||[]) {
    if(o.wallId!==wall.id) continue;
    const sill=o.sillHeight??(o.type==='door'?0:NaN);
    if(![sill,o.position,o.width,o.height].every(Number.isFinite)) return {error:'Неизвестны размеры проёма.'};
    if(u+r>o.position&&u-r<o.position+o.width&&y+r>sill&&y-r<sill+o.height) return {error:'Отверстие пересекает проём.'};
  }
  return {face,wall,u,y,box};
}
