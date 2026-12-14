import {Canvas} from '@react-three/fiber';
import {OrbitControls,Edges} from '@react-three/drei';
const colors=['#7e878a','#c2ae7c','#a8b4a7','#65929b','#dbcbb2','#b28b63'];
export default function FloorLayerPreview({section}){
 if(!section?.rows.length)return null;
 return <div><div style={{height:220,background:'#17242b'}}><Canvas camera={{position:[1,.45,1],fov:40,near:.005}}><ambientLight intensity={1.6}/><directionalLight position={[2,3,1]} intensity={2}/>{section.rows.map((layer,i)=><mesh key={layer.id} position={[0,(layer.bottomMm+layer.topMm)/2000,0]}><boxGeometry args={[.8,layer.thicknessMm/1000,.6]}/><meshStandardMaterial color={colors[i%colors.length]} roughness={.9}/><Edges color="#43515a"/></mesh>)}<OrbitControls target={[0,-section.thicknessMm/2000,0]} minDistance={.15} maxDistance={3}/></Canvas></div><small>3D-образец 800 × 600 мм · реальные толщины черновика, условные цвета. Верх — чистый пол 0 мм. Не разрез фактического перекрытия.</small></div>;
}
