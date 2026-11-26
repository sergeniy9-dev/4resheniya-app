import { memo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';

const FABRIC = '#cdbb96';
const FABRIC_DARK = '#b3a17e';
const WOOD = '#6b4a2f';
const GOLD = '#d7a84b';
const GREEN = '#3f6b3f';
const POT = '#2a2520';
const WHITE = '#e8e2d5';

function AnimatedGroup({ children, position = [0, 0, 0], rotation = [0, 0, 0] }) {
  const group = useRef();
  const scale = useRef(0);

  useFrame((_, delta) => {
    if (scale.current < 1) {
      scale.current = Math.min(1, scale.current + delta * 3);
      if (group.current) {
        group.current.scale.set(scale.current, scale.current, scale.current);
      }
    }
  });

  return (
    <group ref={group} position={position} rotation={rotation} scale={[0, 0, 0]}>
      {children}
    </group>
  );
}

export const Sofa = memo(function Sofa() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.2, 0.5, 0.9]} />
        <meshStandardMaterial color={FABRIC} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.65, -0.35]} castShadow>
        <boxGeometry args={[2.2, 0.8, 0.2]} />
        <meshStandardMaterial color={FABRIC_DARK} roughness={0.9} />
      </mesh>
      <mesh position={[-1.0, 0.55, 0]} castShadow>
        <boxGeometry args={[0.2, 0.6, 0.9]} />
        <meshStandardMaterial color={FABRIC_DARK} roughness={0.9} />
      </mesh>
      <mesh position={[1.0, 0.55, 0]} castShadow>
        <boxGeometry args={[0.2, 0.6, 0.9]} />
        <meshStandardMaterial color={FABRIC_DARK} roughness={0.9} />
      </mesh>
      <mesh position={[-0.55, 0.55, 0.05]} castShadow>
        <boxGeometry args={[0.8, 0.18, 0.7]} />
        <meshStandardMaterial color={FABRIC} roughness={1} />
      </mesh>
      <mesh position={[0.55, 0.55, 0.05]} castShadow>
        <boxGeometry args={[0.8, 0.18, 0.7]} />
        <meshStandardMaterial color={FABRIC} roughness={1} />
      </mesh>
    </AnimatedGroup>
  );
});

export const Chair = memo(function Chair() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[0.55, 0.12, 0.55]} />
        <meshStandardMaterial color={FABRIC} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.8, -0.24]} castShadow>
        <boxGeometry args={[0.55, 0.6, 0.08]} />
        <meshStandardMaterial color={FABRIC_DARK} roughness={0.9} />
      </mesh>
      <mesh position={[-0.24, 0.22, -0.24]} castShadow>
        <cylinderGeometry args={[0.02, 0.02, 0.45, 8]} />
        <meshStandardMaterial color={WOOD} roughness={0.6} />
      </mesh>
      <mesh position={[0.24, 0.22, -0.24]} castShadow>
        <cylinderGeometry args={[0.02, 0.02, 0.45, 8]} />
        <meshStandardMaterial color={WOOD} roughness={0.6} />
      </mesh>
      <mesh position={[-0.24, 0.22, 0.24]} castShadow>
        <cylinderGeometry args={[0.02, 0.02, 0.45, 8]} />
        <meshStandardMaterial color={WOOD} roughness={0.6} />
      </mesh>
      <mesh position={[0.24, 0.22, 0.24]} castShadow>
        <cylinderGeometry args={[0.02, 0.02, 0.45, 8]} />
        <meshStandardMaterial color={WOOD} roughness={0.6} />
      </mesh>
    </AnimatedGroup>
  );
});

export const Table = memo(function Table() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.6, 0.06, 0.9]} />
        <meshStandardMaterial color={WOOD} roughness={0.5} />
      </mesh>
      <mesh position={[-0.7, 0.375, -0.38]} castShadow>
        <boxGeometry args={[0.06, 0.75, 0.06]} />
        <meshStandardMaterial color={WOOD} roughness={0.6} />
      </mesh>
      <mesh position={[0.7, 0.375, -0.38]} castShadow>
        <boxGeometry args={[0.06, 0.75, 0.06]} />
        <meshStandardMaterial color={WOOD} roughness={0.6} />
      </mesh>
      <mesh position={[-0.7, 0.375, 0.38]} castShadow>
        <boxGeometry args={[0.06, 0.75, 0.06]} />
        <meshStandardMaterial color={WOOD} roughness={0.6} />
      </mesh>
      <mesh position={[0.7, 0.375, 0.38]} castShadow>
        <boxGeometry args={[0.06, 0.75, 0.06]} />
        <meshStandardMaterial color={WOOD} roughness={0.6} />
      </mesh>
    </AnimatedGroup>
  );
});

export const Bed = memo(function Bed() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.15, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.6, 0.3, 2.0]} />
        <meshStandardMaterial color={WOOD} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.4, 0]} castShadow>
        <boxGeometry args={[1.5, 0.2, 1.9]} />
        <meshStandardMaterial color={WHITE} roughness={1} />
      </mesh>
      <mesh position={[0, 0.5, -0.95]} castShadow>
        <boxGeometry args={[1.6, 0.6, 0.1]} />
        <meshStandardMaterial color={WOOD} roughness={0.6} />
      </mesh>
      <mesh position={[-0.35, 0.55, -0.7]} castShadow>
        <boxGeometry args={[0.6, 0.12, 0.4]} />
        <meshStandardMaterial color={WHITE} roughness={1} />
      </mesh>
      <mesh position={[0.35, 0.55, -0.7]} castShadow>
        <boxGeometry args={[0.6, 0.12, 0.4]} />
        <meshStandardMaterial color={WHITE} roughness={1} />
      </mesh>
    </AnimatedGroup>
  );
});

export const Lamp = memo(function Lamp() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.02, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.18, 0.04, 24]} />
        <meshStandardMaterial color={POT} roughness={0.4} metalness={0.4} />
      </mesh>
      <mesh position={[0, 0.7, 0]} castShadow>
        <cylinderGeometry args={[0.02, 0.02, 1.4, 12]} />
        <meshStandardMaterial color={GOLD} roughness={0.3} metalness={0.7} />
      </mesh>
      <mesh position={[0, 1.45, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.22, 0.3, 24]} />
        <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={0.5} roughness={0.6} />
      </mesh>
      <pointLight position={[0, 1.4, 0]} intensity={0.8} distance={3} color="#ffaa44" castShadow />
    </AnimatedGroup>
  );
});

export const Plant = memo(function Plant() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.15, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.2, 0.3, 20]} />
        <meshStandardMaterial color={POT} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.55, 0]} castShadow>
        <sphereGeometry args={[0.25, 16, 16]} />
        <meshStandardMaterial color={GREEN} roughness={1} />
      </mesh>
      <mesh position={[0.12, 0.8, 0.05]} castShadow>
        <sphereGeometry args={[0.18, 16, 16]} />
        <meshStandardMaterial color={GREEN} roughness={1} />
      </mesh>
      <mesh position={[-0.12, 0.75, -0.05]} castShadow>
        <sphereGeometry args={[0.16, 16, 16]} />
        <meshStandardMaterial color={GREEN} roughness={1} />
      </mesh>
    </AnimatedGroup>
  );
});

export function FurnitureByType({ type }) {
  switch (type) {
    case 'sofa': return <Sofa />;
    case 'chair': return <Chair />;
    case 'table': return <Table />;
    case 'bed': return <Bed />;
    case 'lamp': return <Lamp />;
    case 'plant': return <Plant />;
    default: return null;
  }
}

export function SelectionRing({ radius }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
      <ringGeometry args={[radius, radius + 0.06, 32]} />
      <meshBasicMaterial color="#d7a84b" transparent opacity={0.8} side={2} />
    </mesh>
  );
}