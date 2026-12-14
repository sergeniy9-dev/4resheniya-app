import {floorRouteBindingFixture} from './floor-route-binding-fixture.mjs';
import {setFloorConstruction} from '../src/components/vision/floorConstruction.js';
import {editServiceRoute} from '../src/components/vision/servicesModel.js';
import {previewFloorRouteBinding,applyFloorRouteBinding} from '../src/components/vision/floorRouteBinding.js';
export function floorLevelImpactFixture(){
  const fixture=floorRouteBindingFixture();let p=fixture.project;
  const construction=p.surfaceFinishes[0].construction;
  p=setFloorConstruction(p,fixture.room.surfaceId,{...construction,datum:{mode:'base-fixed',baseMm:-100,source:'QA sketch, not a slab survey'}});
  for(const [id,points] of [['qa-gravity',[[1,-.03,1],[3,-.05,1]]],['qa-data',[[1,-.04,2],[3,-.04,2]]]])p=editServiceRoute(p,id,{points});
  p=applyFloorRouteBinding(p,previewFloorRouteBinding(p,'qa-gravity',0,fixture.options));
  p=editServiceRoute(p,'qa-gravity',{hiddenWorkStatus:'accepted'});
  fixture.workspace.projects[fixture.workspace.activePlanId]=p;
  return {...fixture,project:p};
}
