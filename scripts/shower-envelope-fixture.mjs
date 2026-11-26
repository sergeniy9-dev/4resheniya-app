import {floorElevationFixture} from './floor-elevation-fixture.mjs';
import {setFloorConstruction} from '../src/components/vision/floorConstruction.js';
import {showerSection} from '../src/components/vision/showerAssembly.js';
export function showerEnvelopeFixture(){
 const seed=floorElevationFixture(),room=seed.rooms[0],construction=seed.project.surfaceFinishes.find(f=>f.surfaceId===room.surfaceId).construction;
 const project=setFloorConstruction(seed.project,room.surfaceId,{...construction,datum:{mode:'base-fixed',baseMm:0,source:'Only QA'},layers:construction.layers.map((l,i)=>i===0?{...l,thicknessMm:200}:l)});
 const shower={...seed.shower,floorPlacement:'replace-room-floor',baseMm:0,screedMm:160,drainDepthMm:80};
 const outlet=showerSection(shower).outlet;
 project.finishes={...project.finishes,showerAssemblies:[shower]};
 project.routes=project.routes.map(r=>r.id===shower.routeId?{...r,points:[outlet,[2.4,outlet[1]-.04,outlet[2]+.2],[2.6,outlet[1]-.05,outlet[2]+.2]]}:r);
 const workspace={...seed.workspace,projects:{...seed.workspace.projects,[seed.workspace.activePlanId]:project}};
 return {...seed,room,project,shower,workspace};
}
