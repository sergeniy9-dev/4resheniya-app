import {createEmptyProject,MAX_PROJECTS} from './workspaceModel.js';
import {createEquipment,editEquipment,equipmentPort} from './equipmentModel.js';
import {createServiceRoute,editServiceRoute} from './servicesModel.js';

// Teaching geometry, not a selected pump/siphon nor a construction approval.
// Only new independent projects are populated. Existing user copies are untouched.
export function createDrainageBenchmark(){
  const w=createEmptyProject({projects:{}},{name:'VISION Drain Lab · подключения и профиль',width:7,depth:5,height:3.2});
  let p=w.projects[w.activePlanId];
  for(const [id,type,point,name] of [
    ['drain-lab-ac','air-conditioner',[1,2.4,1],'Сплит · учебный выпуск'],
    ['drain-lab-pump','condensate-pump',[2,2.05,.9],'Насос · габарит без подбора'],
    ['drain-lab-receiver','condensate-receiver',[4.2,.9,.9],'Приём конденсата · монтажное решение не выбрано'],
    ['drain-lab-riser','sewer-riser',[5.7,0,.9],'Стояк · учебный отвод'],
  ]){
    p=createEquipment(p,type,point,id);
    p=editEquipment(p,id,{name,installationNote:'Учебная компоновка. Размеры и отметки заданы для проверки механик; не обмер и не выбранное изделие.'});
  }
  const port=(id,key)=>equipmentPort(p.equipment.find(e=>e.id===id),key).point;
  const ac=port('drain-lab-ac','drain'),input=port('drain-lab-pump','in'),output=port('drain-lab-pump','out'),receiver=port('drain-lab-receiver','in'),waste=port('drain-lab-receiver','out'),riser=port('drain-lab-riser','branch');
  for(const [id,purpose,points,name,diameterMm] of [
    ['drain-lab-gravity','condensate-gravity',[ac,[input[0],ac[1]-.03,ac[2]],input],'1 · Самотёк от сплита',20],
    ['drain-lab-pressure','condensate-pumped',[output,[output[0],2.75,output[2]],[receiver[0],2.75,receiver[2]],receiver],'2 · Напорный дренаж',10],
    ['drain-lab-waste','wastewater',[waste,[riser[0],waste[1]-.03,riser[2]],riser],'3 · Отвод после приёмного узла',40],
  ]){
    p=createServiceRoute(p,'pipe-sewer',points,id,{purpose,orthogonal:false});
    p=editServiceRoute(p,id,{name,diameterMm,material:'Учебный диаметр · изделие не выбрано',installation:'Проектная геометрия без разрешения монтажа',source:'Явный порт начала',destination:'Явный порт конца'});
  }
  return p;
}
export function addDrainageBenchmark(workspace,max=MAX_PROJECTS){
  if(Object.keys(workspace.projects).length>=max)throw Error('В библиотеке нет места для отдельного дренажного бенча.');
  const id='drain-lab-'+crypto.randomUUID();
  return {...workspace,activePlanId:id,projects:{...workspace.projects,[id]:createDrainageBenchmark()}};
}
