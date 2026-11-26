import { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import BaseboardScene from './BaseboardScene.jsx';
import RoomFloorSurfaces from './RoomFloorSurfaces.jsx';
import { WallWithOpenings } from './WallWithOpenings.jsx';
import {floorSceneHeight} from './floorElevation.js';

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
    return parallelError < .025 && distance <= wall.thickness / 2 + .04;
  }));
}

export default function RoomFinishPreview({ project, room }) {
  const finish = project.surfaceFinishes?.find(item => item.surfaceId === room.surfaceId);
  const baseboard = project.baseboards?.find(item => item.roomId === room.id);
  const center = useMemo(() => {
    const xs = room.contour.map(point => point.x);
    const zs = room.contour.map(point => point.z);
    return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
  }, [room.contour]);
  const limits = useMemo(() => ({
    minX: Math.min(...room.contour.map(point => point.x)),
    maxX: Math.max(...room.contour.map(point => point.x)),
    minZ: Math.min(...room.contour.map(point => point.z)),
    maxZ: Math.max(...room.contour.map(point => point.z)),
  }), [room.contour]);
  const width = limits.maxX - limits.minX;
  const depth = limits.maxZ - limits.minZ;
  const span = Math.max(2, ...room.contour.map(point => Math.hypot(point.x - center[0], point.z - center[1]))) * 1.7;
  const floorY=floorSceneHeight(finish?.construction);
  const cameraPosition = [center[0], floorY+.38, center[1] + Math.min(Math.max(depth * .22, .35), .85)];
  const previewTarget = [limits.minX + Math.min(Math.max(width * .035, .08), .2), floorY+.11, center[1]];
  const wallColor = project.finishes?.wall?.color || '#d8d2c4';
  const roomWalls = useMemo(() => wallsForRoom(project, room), [project, room]);

  return <div className="fe-preview"><Canvas key={room.id} shadows camera={{ position: cameraPosition, fov: 66, near: .02, far: 100 }}>
    <color attach="background" args={['#17242b']}/><ambientLight intensity={1.1}/><directionalLight position={[center[0] + 3, 6, center[1] + 4]} intensity={2.2} castShadow/>
    <RoomFloorSurfaces rooms={[room]} finishes={finish ? [finish] : []} selection={null} onSelect={() => {}}/>
    {roomWalls.map(wall => <WallWithOpenings key={wall.id} wall={wall} openings={project.geometry.openings || []} height={project.geometry.height} finishColor={wallColor}/>)}
    {baseboard && <BaseboardScene project={project} baseboards={[baseboard]} preview/>} 
    <OrbitControls target={previewTarget} enablePan minDistance={.16} maxDistance={Math.max(.8, span * .72)} minPolarAngle={Math.PI * .25} maxPolarAngle={Math.PI * .52}/>
  </Canvas><span>Предпросмотр отделки · мышь — вращение · колесо — приблизить</span></div>;
}
