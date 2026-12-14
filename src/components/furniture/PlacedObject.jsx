import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { FurnitureByType, SelectionRing } from './ProceduralFurniture';
import { useSceneStore } from '../../store/useSceneStore';

const RING_RADIUS = {
  sofa: 1.3,
  bed: 1.3,
  table: 1.0,
  chair: 0.6,
  lamp: 0.4,
  plant: 0.4,
};

export function PlacedObject({ object }) {
  const group = useRef();
  const selected = useSceneStore((s) => s.selectedId === object.id);
  const selectObject = useSceneStore((s) => s.selectObject);
  const ringScale = useRef(0);

  useFrame((_, delta) => {
    if (selected && ringScale.current < 1) {
      ringScale.current = Math.min(1, ringScale.current + delta * 5);
    } else if (!selected && ringScale.current > 0) {
      ringScale.current = Math.max(0, ringScale.current - delta * 5);
    }
  });

  return (
    <group
      ref={group}
      position={object.position}
      rotation={[0, (object.rotation * Math.PI) / 180, 0]}
      onClick={(e) => {
        e.stopPropagation();
        selectObject(object.id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'default';
      }}
    >
      <FurnitureByType type={object.type} />
      {ringScale.current > 0 && (
        <group scale={[ringScale.current, ringScale.current, ringScale.current]}>
          <SelectionRing radius={RING_RADIUS[object.type] || 0.8} />
        </group>
      )}
    </group>
  );
}