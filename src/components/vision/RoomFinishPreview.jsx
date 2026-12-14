import { useMemo,useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import BaseboardScene from './BaseboardScene.jsx';
import RoomFloorSurfaces from './RoomFloorSurfaces.jsx';
import { WallWithOpenings } from './WallWithOpenings.jsx';
import {floorSceneHeight} from './floorElevation.js';
import RaisedFloorScene from './RaisedFloorScene.jsx';
import {polygonBounds} from './polygonGeometry.js';

function wallsForRoom(project, room) {
  return project.geometry.walls.filter(wall => room.contour.some((a, index) => {
    const b = room.contour[(index + 1) % room.contour.length];
    const ex = b.x - a.x, ez = b.z - a.z;
    const wx = wall.x2 - wall.x1, wz = wall.z2 - wall.z1;
    const edgeLength = Math.hypot(ex, ez), wallLength = Math.hypot(wx, wz);
    if (!edgeLength || !wallLength) return false;
    const parallelError = Math.abs(ex * wz - ez * wx) / (edgeLength * wallLength);
    const middle = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    const distance = Math.abs((middle.x - wall.x1) * wz - (middle.z - wall.z1) * wx) / wallLength;
    const alongA=((a.x-wall.x1)*wx+(a.z-wall.z1)*wz)/wallLength;
    const alongB=((b.x-wall.x1)*wx+(b.z-wall.z1)*wz)/wallLength;
    const sharedLength=Math.min(wallLength,Math.max(alongA,alongB))-Math.max(0,Math.min(alongA,alongB));
    return parallelError < .025 && distance <= wall.thickness / 2 + .04 && sharedLength > .03;
  }));
}

export default function RoomFinishPreview({ project, room }) {
  const finish = project.surfaceFinishes?.find(item => item.surfaceId === room.surfaceId);
  const [raisedView,setRaisedView]=useState(false);
  const baseboard = project.baseboards?.find(item => item.roomId === room.id);
  const {minX,minZ,width,depth}=useMemo(()=>polygonBounds(room.contour),[room.contour]);
  const center=[minX+width/2,minZ+depth/2];
  const span=Math.max(3.4,Math.hypot(width,depth)*.85);
  const floorY=floorSceneHeight(finish?.construction);
  const mounting=raisedView&&!!finish?.raisedFloor;
  const cameraPosition=mounting?[center[0]+span*.34,floorY+span*.92,center[1]+span*.35]:
    [center[0],Math.max(floorY+span,project.geometry.height+.35),center[1]+depth*.24];
  const previewTarget=[center[0],floorY,center[1]];
  const wallColor = project.finishes?.wall?.color || '#d8d2c4';
  const roomWalls = useMemo(() => wallsForRoom(project, room), [project, room]);

  return <div className="fe-preview"><Canvas key={room.id+':'+mounting} shadows camera={{ position: cameraPosition, fov: 66, near: .02, far: Math.max(100,span*3) }}>
    <color attach="background" args={['#17242b']}/><ambientLight intensity={1.1}/><directionalLight position={[center[0] + 3, 6, center[1] + 4]} intensity={2.2} castShadow/>
    {mounting?<RaisedFloorScene room={room} finish={finish}/>:<>
      <RoomFloorSurfaces rooms={[room]} finishes={finish ? [finish] : []} selection={null} onSelect={() => {}}/>
      {roomWalls.map(wall => <WallWithOpenings key={wall.id} wall={wall} openings={project.geometry.openings || []} height={project.geometry.height} finishColor={wallColor}/>)}
      {baseboard && <BaseboardScene project={project} baseboards={[baseboard]} preview/>}
    </>}
    <OrbitControls target={previewTarget} enablePan minDistance={.16}
      maxDistance={Math.max(span*2,project.geometry.height+1)}
      minPolarAngle={.05} maxPolarAngle={Math.PI*.52}/>
  </Canvas><span>{mounting?'Панели, опоры и открытые люки':'Предпросмотр отделки'} · мышь — вращение · колесо — приблизить</span>
    {finish?.raisedFloor&&<button type="button" className="vw-button fe-preview__mode" aria-pressed={mounting}
      onClick={()=>setRaisedView(value=>!value)}>{mounting?'Показать отделку':'Фальшпол в 3D · открыть люки'}</button>}
  </div>;
}
