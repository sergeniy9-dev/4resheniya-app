import {createEquipment, editEquipment, equipmentPorts} from './equipmentModel.js';
import {createServiceRoute, editServiceRoute} from './servicesModel.js';
import {setWaterInlet} from './waterNetwork.js';

export const EXHIBITION_WATER_BACK = 'exhibit-water-board';
export const EXHIBITION_WATER_MANIFOLD = 'exhibit-manifold';
const positionZ = 16.54;
const systems = [
  {id:'cws', label:'ХВС', inletX:8.87, valveX:8.78, filterX:8.40, rotation:180},
  {id:'hws', label:'ГВС', inletX:7.23, valveX:7.32, filterX:7.70, rotation:0},
];
const ref = port => ({equipmentId:port.equipmentId, portId:port.id});

export function installExhibitionWaterStand(project) {
  let next = project;
  const add = (id,type,position,name,rotation=0) => {
    next = createEquipment(next,type,position,id);
    next = editEquipment(next,id,{name,rotation});
  };
  add(EXHIBITION_WATER_BACK,'water-cabinet-back',[8.05,.17,16.825],'Щит водоснабжения · монтажная панель',180);
  add(EXHIBITION_WATER_MANIFOLD,'water-manifold-compact',[8.05,1.46,positionZ],'Щит водоснабжения · ХВС и ГВС',180);
  add('exhibit-water-washer','washing-machine',[9.17,0,16.12],'Стенд ВК · стиральная машина',180);
  const port = (id,portId) => equipmentPorts(next.equipment.find(item=>item.id===id)).find(pin=>pin.id===portId);
  const line = (id,kind,label,from,to,turns,diameterMm=20) => {
    const points = [from.point,...turns,to.point].filter((point,index,all)=>
      index===0||point.some((value,axis)=>Math.abs(value-all[index-1][axis])>1e-7));
    next = createServiceRoute(next,kind,points,id,{orthogonal:false});
    next = editServiceRoute(next,id,{
      name:label,diameterMm,sourcePort:ref(from),destinationPort:ref(to),
      installation:'Открыто на выставочном стенде',material:'Трубопровод · образец',
    });
  };
  for (const {id,label,inletX,valveX,filterX,rotation} of systems) {
    const inletId = 'exhibit-'+id+'-in', valveId = 'exhibit-'+id+'-valve', filterId = 'exhibit-'+id+'-filter';
    const kind = 'pipe-'+id;
    add(inletId,'water-inlet-'+id,[inletX,.19,positionZ],`Ввод ${label} · инженерный зал`,rotation);
    add(valveId,'shutoff-'+id,[valveX,.90,positionZ],`Общий кран ${label} · щит воды`,rotation);
    add(filterId,'water-filter-'+id,[filterX,1.18,positionZ],`Сетчатый фильтр ${label} · щит воды`,rotation);
    if(!next.hydraulics?.inlets?.[inletId]) next = setWaterInlet(next,inletId,{
      pressureBar:3,source:'Условное давление на вводе выставочного стенда',
    });
    const inlet = port(inletId,'out'), valve = port(valveId,'in');
    line(`exhibit-${id}-inlet`,kind,`${label} · ввод → общий кран`,inlet,valve,
      [[valve.point[0],inlet.point[1],positionZ]]);
    const valveOut = port(valveId,'out'), filterIn = port(filterId,'in');
    line(`exhibit-${id}-valve-line`,kind,`${label} · общий кран → фильтр`,valveOut,filterIn,
      [[valveOut.point[0],filterIn.point[1],positionZ]]);
    const filterOut = port(filterId,'out'), manifoldIn = port(EXHIBITION_WATER_MANIFOLD,id+'-in');
    line(`exhibit-${id}-filter-line`,kind,`${label} · фильтр → коллектор`,filterOut,manifoldIn,
      [[filterOut.point[0],1.42,positionZ],[manifoldIn.point[0],1.42,positionZ]]);
    const from = port(EXHIBITION_WATER_MANIFOLD,id+'-2'), basin = port('exhibit-basin',id);
    const lane = id==='cws'?.35:.53, routeZ = id==='cws'?16.66:16.34;
    line(`exhibit-${id}-fixture`,kind,`${label} · коллектор → умывальник`,from,basin,[
      [from.point[0],lane,from.point[2]], [from.point[0],lane,routeZ],
      [basin.point[0],lane,routeZ], [basin.point[0],lane,basin.point[2]],
    ],16);
  }
  const cold = port(EXHIBITION_WATER_MANIFOLD,'cws-1'), washer = port('exhibit-water-washer','cws');
  line('exhibit-cws-washer','pipe-cws','ХВС · коллектор → стиральная машина',cold,washer,[
    [cold.point[0],washer.point[1],cold.point[2]],[cold.point[0],washer.point[1],washer.point[2]],
  ],16);
  return next;
}
