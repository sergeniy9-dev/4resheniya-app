import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { Line, OrbitControls } from '@react-three/drei';
import { ceilingContour, ceilingLayout, ceilingThickness, CEILING_TYPES } from './ceilingSystem.js';

const colors = { drywall: '#d7d2c6', stretch: '#b7d5e2', hybrid: '#d7bf87' };

function Surface({ ceiling, thickness=0 }) {
  const geometry = useMemo(() => {
    const contour = ceilingContour(ceiling);
    if (contour.length < 3) return null;
    const shape = new THREE.Shape();
    contour.forEach((point, index) => index ? shape.lineTo(point.x, -point.z) : shape.moveTo(point.x, -point.z));
    shape.closePath();
    return thickness>0 ? new THREE.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false}) : new THREE.ShapeGeometry(shape);
  }, [ceiling,thickness]);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  if (!geometry) return null;
  return <mesh geometry={geometry} position={[0, ceiling.bottom+thickness, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
    <meshStandardMaterial color={colors[ceiling.type] || '#d7d2c6'} roughness={.62} metalness={.03} side={THREE.DoubleSide}/>
  </mesh>;
}

export function CeilingLayersPreview({ceiling,height}) {
  const layout = useMemo(()=>ceilingLayout(ceiling),[ceiling]);
  const [cx,cz]=[ceiling.x+ceiling.width/2,ceiling.z+ceiling.depth/2];
  const span=Math.max(ceiling.width,ceiling.depth,1);
  const thickness=ceilingThickness(ceiling);
  const profileY=thickness+.24, mountingY=profileY+.23;
  const hangingLength=Math.max(0,height-ceiling.bottom-thickness-ceiling.profileHeightMm/1000);
  return <figure className="wmc-layer-preview" data-testid="ceiling-layers-preview">
    <div><Canvas frameloop="demand" camera={{position:[cx+span*.9,span*1.15,cz+span*.9],fov:45}}>
      <color attach="background" args={['#252d30']}/><ambientLight intensity={1.9}/>
      <directionalLight position={[cx+4,7,cz+3]} intensity={1.6}/>
      <Surface ceiling={{...ceiling,bottom:0}} thickness={thickness}/>
      {[...layout.main,...layout.cross].map(([a,b],index)=><Line key={index}
        points={[[a[0],profileY,a[1]],[b[0],profileY,b[1]]]} color="#a8c0c9" lineWidth={2}/>)}
      {layout.hangers.map(([x,z],index)=><Line key={index}
        points={[[x,mountingY,z],[x,mountingY+hangingLength,z]]} color="#d7b47a" lineWidth={2}/>)}
      {ceiling.mounts.map(item=><mesh key={item.id} position={[item.x,-.018,item.z]} rotation={[-Math.PI/2,0,0]}>
        <ringGeometry args={[Math.max(.012,item.openingMm/2000-.008),Math.max(.022,item.openingMm/2000),28]}/>
        <meshStandardMaterial color="#ebbb72" side={THREE.DoubleSide}/>
      </mesh>)}
      <OrbitControls target={[cx,.18,cz]} enablePan={false}/>
    </Canvas></div>
    <figcaption>Обшивка {Math.round(thickness*1000*10)/10} мм · оси профилей · подвесы. Кольцо отмечает место светильника. Зазоры увеличены для осмотра.</figcaption>
  </figure>;
}

function PreviewWalls({ contour, height }) {
  return contour.map((point, index) => {
    const next = contour[(index + 1) % contour.length];
    const dx = next.x - point.x;
    const dz = next.z - point.z;
    const length = Math.hypot(dx, dz);
    return <mesh key={index} position={[(point.x + next.x) / 2, height / 2, (point.z + next.z) / 2]} rotation={[0, -Math.atan2(dz, dx), 0]}>
      <boxGeometry args={[length, height, .045]}/><meshStandardMaterial color="#b8b4aa" roughness={.9} side={THREE.DoubleSide}/>
    </mesh>;
  });
}

export default function CeilingZonePreview({ ceiling }) {
  const contour = ceilingContour(ceiling);
  const xs = contour.map(point => point.x);
  const zs = contour.map(point => point.z);
  const center = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
  const depth = Math.max(...zs) - Math.min(...zs);
  const cameraY = Math.max(.45, ceiling.bottom - 1.15);
  return <div className="ce-preview">
    <Canvas key={ceiling.id} shadows camera={{ position: [center[0], cameraY, center[1] + Math.max(.55, depth * .28)], fov: 67, near: .02, far: 100 }}>
      <color attach="background" args={['#17242b']}/><ambientLight intensity={1.15}/><directionalLight position={[center[0] + 2, ceiling.bottom - .3, center[1] + 1]} intensity={1.8}/>
      <PreviewWalls contour={contour} height={ceiling.bottom}/><Surface ceiling={ceiling}/>
      {ceiling.mounts.map(mount => <group key={mount.id} position={[mount.x, ceiling.bottom - .035, mount.z]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[.065, .065, .025, 20]}/><meshStandardMaterial color="#f4d18a" emissive="#e9a93e" emissiveIntensity={1.8}/></mesh>
        <pointLight color="#ffd99b" intensity={.35} distance={1.2}/>
      </group>)}
      <OrbitControls target={[center[0], ceiling.bottom - .08, center[1]]} enablePan minDistance={.18} maxDistance={Math.max(1.2, depth * 1.2)} minPolarAngle={Math.PI * .18} maxPolarAngle={Math.PI * .75}/>
    </Canvas>
    <span>{CEILING_TYPES[ceiling.type]} · отметка {Math.round(ceiling.bottom * 1000)} мм · мышь — осмотр</span>
  </div>;
}
