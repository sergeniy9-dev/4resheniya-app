import {useMemo,useEffect} from 'react';
import {BoxGeometry} from 'three';
import {Line} from '@react-three/drei';
import {equipmentDimensions} from './equipmentModel.js';
export default function EquipmentPlacementPreview({preview,savedProject}) {
  const item=preview?.item,size=item?equipmentDimensions(item):[1,1,1];
  const geometry=useMemo(()=>new BoxGeometry(...size),[...size]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  if(!item)return null;
  const color=preview.selected?'#efb950':preview.valid?'#48db96':'#ff6961';
  const changed=preview.valid&&!preview.secondary?preview.project.routes.filter(route=>JSON.stringify(route.points)!==JSON.stringify(savedProject.routes.find(r=>r.id===route.id)?.points)):[];
  return <group userData={{equipmentPlacementPreview:true,equipmentId:item.id,valid:preview.valid}}>
    <group position={item.position} rotation={[0,-item.rotation*Math.PI/180,0]}>
      <mesh position={[0,size[1]/2,0]} renderOrder={50} raycast={()=>null}>
        <primitive object={geometry} attach="geometry"/>
        <meshBasicMaterial color={color} transparent opacity={.1} depthWrite={false}/>
      </mesh>
      <lineSegments position={[0,size[1]/2,0]} renderOrder={51} raycast={()=>null}>
        <edgesGeometry args={[geometry]}/><lineBasicMaterial color={color} toneMapped={false} depthTest={false}/>
      </lineSegments>
      <mesh position={[0,.008,0]} rotation={[-Math.PI/2,0,0]} renderOrder={50} raycast={()=>null}>
        <planeGeometry args={[size[0],size[2]]}/><meshBasicMaterial color={color} transparent opacity={.22} depthWrite={false}/>
      </mesh>
    </group>
    {preview.ids?.filter(id=>id!==item.id).map(id=><EquipmentPlacementPreview key={id} savedProject={savedProject} preview={{...preview,ids:null,secondary:true,item:preview.project.equipment.find(e=>e.id===id)}}/>)}
    {changed.map(route=><Line key={route.id} points={route.points} color={color} lineWidth={2} dashed dashSize={.08} gapSize={.05} raycast={()=>null}/>) }
  </group>;
}
