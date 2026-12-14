import {useEffect,useMemo,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {exteriorWallDirections,overviewWallCaps} from './planningOverview.js';
import WindowOpeningFrames from './WindowOpeningFrames.jsx';

export function OverviewCutawayObserver({plan,enabled,onChange,maxX,maxZ}) {
  const camera=useThree(s=>s.camera),previous=useRef('');
  const directions=useMemo(()=>exteriorWallDirections(plan,plan.floorSurfaces),[plan.walls,plan.floorSurfaces]);
  useEffect(()=>{previous.current='';onChange({});},[enabled,directions,onChange]);
  useFrame(()=>{
    if(!enabled)return;
    const caps=overviewWallCaps(directions,[camera.position.x+maxX/2,camera.position.y,camera.position.z+maxZ/2],plan.height);
    const key=JSON.stringify(caps);if(key!==previous.current){previous.current=key;onChange(caps);}
  });
  return null;
}

// Schematic frames use the existing opening dimensions, not product specifications.
export function PlanningOpeningFrames({plan,caps,onSelect}) {
  return plan.walls.map(w=><group key={w.id} position={[(w.x1+w.x2)/2,0,(w.z1+w.z2)/2]} rotation={[0,Math.atan2(w.x2-w.x1,w.z2-w.z1),0]}><WindowOpeningFrames wall={w} openings={plan.openings} height={plan.height} displayHeight={caps?.[w.id]??null} onSelect={id=>onSelect?.({type:'wall',id})}/></group>);
}
