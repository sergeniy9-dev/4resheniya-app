import {useMemo} from 'react';
import * as THREE from 'three';
import {CONSTRUCTION_COLORS} from './constructionMaterialMaps.js';
export default function FloorMountSectionScene({section,solid=false}){
  const shapes=useMemo(()=>section.contours.map(poly=>{
    const shape=new THREE.Shape();poly.forEach((p,i)=>i?shape.lineTo(p.x,-p.z):shape.moveTo(p.x,-p.z));shape.closePath();return shape;
  }),[section.contours]);
  return <group position={[0,section.sceneOffsetY,0]} userData={{floorMountSection:true,surfaceId:section.surfaceId}}>
    {section.rows.map(layer=><mesh key={layer.id} position={[0,layer.bottomMm/1000,0]} rotation={[-Math.PI/2,0,0]} raycast={()=>null}
      userData={{constructionLayerId:layer.id,floorLayerSurfaceId:section.surfaceId,layerRole:layer.role,thicknessMm:layer.thicknessMm,mountInspectionLayer:true}}>
      <extrudeGeometry args={[shapes,{depth:layer.thicknessMm/1000,bevelEnabled:false,steps:1}]}/>
      <meshStandardMaterial color={CONSTRUCTION_COLORS[layer.role]||'#ab9c88'} transparent={!solid} opacity={solid?1:layer.id===section.layerId? .35:.7} depthWrite={solid} roughness={.85}/>
    </mesh>)}
  </group>;
}
