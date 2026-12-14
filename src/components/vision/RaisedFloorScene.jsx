import {useMemo} from 'react';
import {Shape,Vector2} from 'three';
import {raisedFloorLayout} from './raisedFloor.js';
import {floorSceneHeight} from './floorElevation.js';

function panelShape(polygon) {
  return new Shape(polygon.map(p=>new Vector2(p.x,-p.z)));
}

export default function RaisedFloorScene({room,finish}) {
  const config=finish?.raisedFloor;
  const preview=useMemo(()=>{
    if(!config)return null;
    try {
      const layout=raisedFloorLayout(room,config);
      const panels=layout.panels.filter(panel=>!panel.hatch);
      const shapes=panels.flatMap(panel=>panel.polygons.map(panelShape));
      const edges=panels.filter(panel=>!panel.cut).flatMap(panel=>panel.polygons[0].flatMap((p,i,poly)=>{
        const next=poly[(i+1)%poly.length];
        return [p.x,.001,p.z,next.x,.001,next.z];
      }));
      return {layout,shapes,edges:new Float32Array(edges)};
    } catch {return null;}
  },[room,config]);
  if(!preview)return null;
  const coveringMm=finish.construction?.layers.filter(layer=>layer.role==='finish').reduce((sum,layer)=>sum+layer.thicknessMm,0)??0;
  const top=floorSceneHeight(finish.construction)-coveringMm/1000;
  const thickness=config.thicknessMm/1000;
  const support=config.supportMm/1000;
  return <group position={[0,top,0]} name="raised-floor-preview">
    {!!preview.shapes.length&&<mesh rotation={[-Math.PI/2,0,0]} position={[0,-thickness,0]} receiveShadow>
      <extrudeGeometry args={[preview.shapes,{depth:thickness,bevelEnabled:false}]}/>
      <meshStandardMaterial color="#a7b6b3" roughness={.85}/>
    </mesh>}
    <lineSegments>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[preview.edges,3]}/></bufferGeometry>
      <lineBasicMaterial color="#475c61"/>
    </lineSegments>
    {preview.layout.supports.map(point=><mesh key={point.x+':'+point.z} position={[point.x,-thickness-support/2,point.z]}>
      <cylinderGeometry args={[.016,.023,support,8]}/><meshStandardMaterial color="#747e81" metalness={.55} roughness={.62}/>
    </mesh>)}
  </group>;
}
