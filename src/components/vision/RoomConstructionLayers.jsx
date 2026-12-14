import {useMemo,useEffect,useRef,useState} from 'react';
import {useFrame} from '@react-three/fiber';
import {Edges} from '@react-three/drei';
import * as THREE from 'three';
import {constructionSection, LAYER_ROLES} from './constructionLayers.js';
import {floorPresentation} from './floorPresentation.js';
import {CONSTRUCTION_COLORS,createConstructionMaterialMaps} from './constructionMaterialMaps.js';
import {createFloorMaterialMaps} from './floorMaterialMaps.js';
import {roomFloorRegions} from './roomFloorRegions.js';
export function roomConstructionSection(room, construction,showers=[]) {
  if (!construction?.layers?.length || construction.reference !== 'finished-floor' || room.contour?.length < 3) return null;
  const regions=roomFloorRegions(room,showers,construction);
  if(regions.errors.length)return null;
  return {...constructionSection(construction.layers,regions.areaM2),regions};
}
function ConstructionLayer({room,layer,index,shape,exploded,onSelect,selected,reducedMotion,covering,tile}) {
 const ref=useRef(null),initial=useRef(layer.bottomMm/1000);
 const target=layer.bottomMm/1000+(exploded?index*.12:0);
 const maps=useMemo(()=>layer.role==='finish'&&['board','tile'].includes(covering)?createFloorMaterialMaps(covering,tile):createConstructionMaterialMaps(layer.role),[layer.role,covering,tile?.widthMm,tile?.heightMm,tile?.jointMm,tile?.pattern,tile?.rotationDeg]);
 useEffect(()=>()=>maps?.dispose(),[maps]);
 useFrame(({invalidate},delta)=>{if(!ref.current)return;const current=ref.current.position.y,next=reducedMotion?target:THREE.MathUtils.damp(current,target,12,Math.min(delta,.1));ref.current.position.y=Math.abs(next-target)<.00001?target:next;if(ref.current.position.y!==target)invalidate();});
 return <mesh ref={ref} rotation={[-Math.PI/2,0,0]} position={[0,initial.current,0]} receiveShadow castShadow
   userData={{constructionLayerId:layer.id,floorLayerSurfaceId:room.surfaceId,layerRole:layer.role,thicknessMm:layer.thicknessMm,selectionTarget:{type:'floor',id:room.surfaceId,label:`${room.name} · ${LAYER_ROLES[layer.role]} · ${layer.material}`}}}
   onClick={event=>{event.stopPropagation();onSelect?.({type:'floor',id:room.surfaceId});}}>
   <extrudeGeometry args={[shape,{depth:layer.thicknessMm/1000,bevelEnabled:false,steps:1}]}/>
   <meshStandardMaterial color={maps?.map?'#ffffff':CONSTRUCTION_COLORS[layer.role]} map={maps?.map} bumpMap={maps?.bumpMap} bumpScale={maps?.bumpScale||.0003} roughnessMap={maps?.roughnessMap} roughness={maps?.roughness||.9}/>
   {selected&&<Edges color="#e3c38c" threshold={25} raycast={()=>null}/>}
 </mesh>;
}
// Presentation offsets never enter the project, quantities, or installation checks.
export default function RoomConstructionLayers({room, section, exploded=false, onSelect,layerId='',mode='assembled',covering,tile,offsetY=0}) {
  const [reducedMotion,setReducedMotion]=useState(()=>typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{const query=window.matchMedia('(prefers-reduced-motion: reduce)'),update=()=>setReducedMotion(query.matches);query.addEventListener('change',update);return()=>query.removeEventListener('change',update);},[]);
  const {visibleIds,selected}=floorPresentation(section,{mode,layerId});
  const shape = useMemo(() => (section.regions?.contours||[room.contour]).map(contour=>{
    const result=new THREE.Shape();contour.forEach((p,i)=>i?result.lineTo(p.x,-p.z):result.moveTo(p.x,-p.z));result.closePath();return result;
  }),[room.contour,section.regions]);
  return <group position={[0,offsetY,0]}>{section.rows.map((layer,index)=>visibleIds.includes(layer.id)&&<ConstructionLayer key={layer.id} room={room} layer={layer} index={index} shape={shape} exploded={exploded} selected={selected?.id===layer.id} reducedMotion={reducedMotion} covering={covering} tile={tile} onSelect={onSelect}/>)}</group>;
}
