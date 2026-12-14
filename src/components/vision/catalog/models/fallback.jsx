import { useMemo } from 'react';
import { BoxGeometry, EdgesGeometry } from 'three';

// Честный габаритный объём для семейств, у которых ещё нет параметрической
// модели: видно размер и место предмета, но объём не выдаётся за модель изделия.
export function FallbackVolume({ size, color = '#b9b2a4', selected = false }) {
  const [width, height, depth] = size;
  const edges = useMemo(() => new EdgesGeometry(new BoxGeometry(width, height, depth)), [width, height, depth]);
  return (
    <group>
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial
          color={color}
          transparent
          opacity={0.5}
          roughness={0.85}
          metalness={0}
          emissive={selected ? '#6f542e' : '#000000'}
          emissiveIntensity={selected ? 0.24 : 0}
        />
      </mesh>
      <lineSegments position={[0, height / 2, 0]} geometry={edges}>
        <lineBasicMaterial color={selected ? '#d7a84b' : '#8d8577'} transparent opacity={0.75} />
      </lineSegments>
    </group>
  );
}
