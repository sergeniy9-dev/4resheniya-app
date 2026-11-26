import {validateRoomFloorElevations} from './floorElevation.js';
import {equipmentDimensions} from './equipmentModel.js';

// Read-only preflight. A height edit must not first save an unloadable project.
export function validateProjectHeight(project,height) {
  if(!Number.isFinite(height)||height<=0)throw Error('Проверьте высоту помещения.');
  validateRoomFloorElevations(project.surfaceFinishes,height);
  if((project.devices||[]).some(item=>item.point[1]>height))throw Error('Есть приборы выше новой высоты. Сначала уточните их отметки.');
  if((project.routes||[]).some(item=>item.points.some(point=>point[1]>height)))throw Error('В проекте есть трассы выше новой высоты. Сначала уточните их отметки.');
  const item=(project.equipment||[]).find(item=>item.position[1]+equipmentDimensions(item)[1]>height+.001);
  if(item)throw Error(`Верх оборудования «${item.name}» выше новой высоты. Сначала измените его отметку или габариты.`);
}
