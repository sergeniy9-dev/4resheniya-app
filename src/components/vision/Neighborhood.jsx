import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

import { GROUND, atmosphere } from './worldAtmosphere';

function Block({ position, size, color, ...props }) {
  return <mesh position={position} castShadow receiveShadow {...props}><boxGeometry args={size} /><meshStandardMaterial color={color} roughness={0.85} /></mesh>;
}
function Windows({ positions, night }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const transform = new THREE.Object3D();
    positions.forEach((point, index) => {
      transform.position.set(point[0], point[1], point[2]);
      transform.rotation.set(0, point[3] || 0, 0);
      transform.updateMatrix();
      ref.current.setMatrixAt(index, transform.matrix);
      ref.current.setColorAt(index, new THREE.Color(index % 4 === 0 ? '#b8d3dd' : '#e4bc7b'));
    });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.instanceColor.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [positions]);
  return <instancedMesh ref={ref} args={[null, null, positions.length]}>
    <boxGeometry args={[1.25, 1.7, 0.08]} />
    <meshStandardMaterial color={night ? '#eac38a' : '#42616c'} emissive={night ? '#ffb35e' : '#000000'} emissiveIntensity={night ? 0.65 : 0} roughness={0.3} metalness={0.25} />
  </instancedMesh>;
}
function Building({ x, z, width, depth, floors, night, color = '#b7b1a1' }) {
  const height = floors * 3;
  const windows = useMemo(() => {
    const result = [];
    for (let floor = 0; floor < floors; floor++) {
      for (let col = 0; col < Math.floor(width / 2.4); col++) {
        const px = x - width / 2 + 1.3 + col * 2.4;
        result.push([px, GROUND + 1.7 + floor * 3, z + depth / 2 + 0.05, 0]);
        result.push([px, GROUND + 1.7 + floor * 3, z - depth / 2 - 0.05, 0]);
      }
      for (let col = 0; col < Math.floor(depth / 2.4); col++) {
        const pz = z - depth / 2 + 1.3 + col * 2.4;
        result.push([x + width / 2 + 0.05, GROUND + 1.7 + floor * 3, pz, Math.PI / 2]);
        result.push([x - width / 2 - 0.05, GROUND + 1.7 + floor * 3, pz, Math.PI / 2]);
      }
    }
    return result;
  }, [x, z, width, depth, floors]);
  return <group>
    <Block position={[x, GROUND + height / 2, z]} size={[width, height, depth]} color={color} />
    <Block position={[x, GROUND + height + 0.15, z]} size={[width + 0.4, 0.3, depth + 0.4]} color="#5c6565" />
    <Windows positions={windows} night={night} />
    {Array.from({ length: floors }, (_, i) => <Block key={i} position={[x, GROUND + i * 3, z]} size={[width + 0.12, 0.13, depth + 0.12]} color="#ddd5c4" />)}
  </group>;
}
function Tree({ x, z, scale = 1 }) {
  return <group position={[x, GROUND, z]} scale={scale}>
    <mesh position={[0, 1.1, 0]} castShadow><cylinderGeometry args={[0.12, 0.18, 2.2, 7]} /><meshStandardMaterial color="#746451" /></mesh>
    <mesh position={[0, 3, 0]} castShadow><icosahedronGeometry args={[1.45, 1]} /><meshStandardMaterial color="#66805b" roughness={1} /></mesh>
    <mesh position={[0.6, 2.5, 0.2]} castShadow><icosahedronGeometry args={[0.9, 1]} /><meshStandardMaterial color="#819462" roughness={1} /></mesh>
  </group>;
}
function Pedestrian({ index, running, clock }) {
  const ref = useRef();
  const legs = useRef();
  useFrame(() => {
    const t = clock.current * (0.55 + index * 0.025) + index * 5;
    const progress = (t % 40) / 40;
    const forward = progress < 0.5;
    ref.current.position.set(-16 + (forward ? progress * 2 : (1 - progress) * 2) * 32, GROUND + 0.03, 8 + index % 3 * 1.2);
    ref.current.rotation.y = forward ? Math.PI / 2 : -Math.PI / 2;
    if (running) legs.current.rotation.x = Math.sin(t * 7) * 0.22;
  });
  return <group ref={ref} name={'resident-' + index}>
    <mesh position={[0, 1.47, 0]} castShadow><sphereGeometry args={[0.13, 8, 8]} /><meshStandardMaterial color="#c29a7d" /></mesh>
    <Block position={[0, 1.05, 0]} size={[0.35, 0.55, 0.23]} color={['#b18c63', '#526d7b', '#81737e', '#d0c3ad'][index % 4]} />
    <group ref={legs} position={[0, 0.75, 0]}><Block position={[-0.1, -0.35, 0]} size={[0.13, 0.7, 0.15]} color="#37434a" /><Block position={[0.1, -0.35, 0]} size={[0.13, 0.7, 0.15]} color="#37434a" /></group>
  </group>;
}
function Car({ index, clock, night }) {
  const ref = useRef();
  useFrame(() => {
    const direction = index % 2 === 0 ? 1 : -1;
    const x = ((clock.current * 2 + index * 18) % 100) - 50;
    ref.current.position.set(x * direction, GROUND + 0.15, 19 + index % 2 * 3);
    ref.current.rotation.y = direction > 0 ? Math.PI / 2 : -Math.PI / 2;
  });
  return <group ref={ref} name={'car-' + index}>
    <Block position={[0, 0.48, 0]} size={[1.65, 0.65, 3.6]} color={['#d1c9b9', '#536777', '#986f57'][index % 3]} />
    <Block position={[0, 0.98, -0.15]} size={[1.4, 0.6, 1.9]} color="#435963" />
    {[-0.85, 0.85].flatMap(x => [-1.1, 1.1].map(z => <mesh key={x + ':' + z} position={[x, 0.28, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.32, 0.32, 0.15, 10]} /><meshStandardMaterial color="#272d30" /></mesh>))}
    {[-0.55, 0.55].map(x => <mesh key={x} position={[x, 0.55, 1.81]}><boxGeometry args={[0.3, 0.16, 0.03]} /><meshStandardMaterial color="#fff0c5" emissive="#ffe2a1" emissiveIntensity={night ? 2 : 0.1} /></mesh>)}
  </group>;
}
function Lamp({ x, z, night }) {
  return <group position={[x, GROUND, z]}>
    <Block position={[0, 1.8, 0]} size={[0.08, 3.6, 0.08]} color="#39484c" />
    <mesh position={[0, 3.6, 0]}><boxGeometry args={[0.65, 0.12, 0.4]} /><meshStandardMaterial color="#e9d8b1" emissive="#ffcc7f" emissiveIntensity={night ? 2 : 0} /></mesh>
    {night && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}><circleGeometry args={[2.1, 24]} /><meshBasicMaterial color="#e6b567" transparent opacity={0.12} depthWrite={false} /></mesh>}
  </group>;
}
export default function Neighborhood({ hour, life, planWidth = 10, planDepth = 8 }) {
  const clock = useRef(0);
  const dx = Math.max(0, planWidth / 2 - 5), dz = Math.max(0, planDepth / 2 - 4);
  const { night } = atmosphere(hour);
  useFrame((_, delta) => { if (life) clock.current += Math.min(delta, 0.1); });
  const shops = useMemo(() => Array.from({ length: 7 }, (_, i) => [-12 + i * 2.3, GROUND + 1.7, 4.06 + dz, 0]), [dz]);
  return <group name="virtual-neighborhood">
    <Block position={[0, GROUND - 0.3, 0]} size={[180, 0.5, 180]} color="#9da68a" />
    <Block position={[-3, GROUND - 0.02, 5]} size={[39 + 2 * dx, 0.14, 23 + 2 * dz]} color="#c5c1af" />
    <Block position={[0, GROUND, 20.5 + dz]} size={[160, 0.08, 8]} color="#596363" />
    {Array.from({ length: 22 }, (_, i) => <Block key={i} position={[-62 + i * 6, GROUND + 0.05, 20.5 + dz]} size={[2.7, 0.02, 0.12]} color="#e9e3cc" />)}
    <Block position={[-5, -3.5, -2]} size={[18 + 2 * dx, 7, 12 + 2 * dz]} color="#b4b0a2" />
    <Block position={[-5, -3.1, 4.13 + dz]} size={[18.2 + 2 * dx, 0.24, 0.45]} color="#444f51" />
    <Windows positions={shops} night={night} />
    <Block position={[-5, -6.7, 4.65 + dz]} size={[19 + 2 * dx, 0.3, 1.3]} color="#777d76" />
    <Building x={-9.5 - dx} z={-2} width={9} depth={12 + 2 * dz} floors={6} night={night} />
    <Building x={0} z={-6.5 - dz} width={10 + 2 * dx} depth={3} floors={6} night={night} />
    <Building x={28 + dx} z={-8 - dz} width={13} depth={12} floors={8} night={night} color="#b9ae99" />
    <Building x={-30 - dx} z={-24 - dz} width={14} depth={14} floors={10} night={night} color="#a5afa9" />
    <Building x={18 + dx} z={38 + dz} width={18} depth={10} floors={6} night={night} color="#c0b19c" />
    <Building x={-30 - dx} z={37 + dz} width={15} depth={12} floors={7} night={night} />
    {[-16, -9, -2, 5, 12].map((x, i) => <Tree key={x} x={x} z={13 + dz} scale={0.9 + i % 2 * 0.2} />)}
    {[-23, 12, 18, 28, 36].map(x => <Tree key={x} x={x < 0 ? x - dx : x + dx} z={2} />)}
    {[-12, 0, 12].map(x => <Lamp key={x} x={x} z={10.5 + dz} night={night} />)}
    {[-10, 2].map(x => <group key={x} position={[0, 0, dz]}><Block position={[x, GROUND + 0.5, 11]} size={[2.4, 0.15, 0.65]} color="#927557" /><Block position={[x, GROUND + 0.85, 11.3]} size={[2.4, 0.65, 0.1]} color="#927557" />{[-0.9, 0.9].map(offset => <Block key={offset} position={[x + offset, GROUND + 0.2, 11]} size={[0.12, 0.5, 0.6]} color="#46504d" />)}</group>)}
    <group position={[0, 0, dz]}>{Array.from({ length: 7 }, (_, index) => <Pedestrian key={index} index={index} running={life} clock={clock} />)}
    {Array.from({ length: 3 }, (_, index) => <Car key={index} index={index} clock={clock} night={night} />)}</group>
  </group>;
}
