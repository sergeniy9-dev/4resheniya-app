import {floorSurfaces,FLOOR_COVERINGS} from './surfaceCommands.js';
import {roomFloorRegions} from './roomFloorRegions.js';
import {showerChecks} from './showerAssembly.js';

// Read-only projection of the same objects used by the editors, scene and reports.
// A legacy rectangle is never silently assigned to a room by size or list order.
export function projectSurfaceOverview(project){
 const rooms=floorSurfaces(project),showers=project.finishes?.showerAssemblies||[];
 const surfaceIds=new Set(rooms.map(r=>r.surfaceId)),roomIds=new Set(rooms.map(r=>r.id));
 const plan={...project.geometry,surfaceFinishes:project.surfaceFinishes,floorSurfaces:rooms,routes:project.routes};
 const rows=rooms.map(room=>{
  const finish=project.surfaceFinishes?.find(f=>f.surfaceId===room.surfaceId);
  const regions=roomFloorRegions(room,showers,finish?.construction);
  return {room,finish,covering:finish?.covering?FLOOR_COVERINGS[finish.covering]?.name||finish.covering:'Не назначено',
   areaM2:regions.errors.length?null:regions.areaM2,excludedAreaM2:regions.excludedAreaM2,errors:regions.errors,
   showers:showers.filter(s=>s.surfaceId===room.surfaceId).map(shower=>({shower,checks:showerChecks(shower,plan)}))};
 });
 return {rows,unplacedShowers:showers.filter(s=>!surfaceIds.has(s.surfaceId)),
  legacyTiles:(project.finishes?.tileLayouts||[]).filter(l=>!l.surfaceId&&!l.roomId),
  legacyShowers:project.finishes?.showerZones||[],
  orphanFloorLayouts:(project.finishes?.tileLayouts||[]).filter(l=>(l.surfaceKind==='floor'||l.surfaceKind==='room'||l.roomId||l.surfaceId?.startsWith('floor:'))&&!surfaceIds.has(l.surfaceId)&&!roomIds.has(l.roomId))};
}
