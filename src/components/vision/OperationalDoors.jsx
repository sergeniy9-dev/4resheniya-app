import {doorLeaves} from './doorOperation.js';
import {Edges} from '@react-three/drei';

export default function OperationalDoors({plan,onSelect,selection,displayHeights={}}) {
 return doorLeaves(plan).map(leaf=>{
 const wallId=plan.openings.find(o=>o.id===leaf.openingId)?.wallId,cap=displayHeights[wallId];
 const h=cap===undefined?leaf.height:Math.min(leaf.height,cap-leaf.bottom);
 if(h<=.001)return null;
 const centre=[leaf.centre[0],leaf.bottom+h/2,leaf.centre[2]];
 return <group key={leaf.openingId} position={centre} rotation={[0,leaf.rotation,0]} userData={{selectionTarget:{type:'door',id:leaf.openingId,label:'Дверь · открыть / закрыть'},doorLeaf:leaf}}>
  <mesh castShadow receiveShadow onClick={e=>{e.stopPropagation();onSelect?.({type:'door',id:leaf.openingId});}}>
   <boxGeometry args={[leaf.width,h,leaf.thickness]}/><meshStandardMaterial color="#ad9271" roughness={.72}/>
   {selection?.type==='door'&&selection.id===leaf.openingId&&<Edges color="#dab36c"/>}
  </mesh>
  {h>.35&&<mesh position={[leaf.width/2-.12,Math.min(1.02,h-.10)-h/2,leaf.thickness/2+.018]}><boxGeometry args={[.10,.025,.03]}/><meshStandardMaterial color="#4d5351" metalness={.8} roughness={.3}/></mesh>}
 </group>;
 });
}
