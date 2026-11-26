import { memo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';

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

const COLORS = {
  fabricLight: '#e8dcc8',
  fabricDark: '#4a4a4a',
  fabricVelvet: '#8b4513',
  woodLight: '#c4a574',
  woodDark: '#5c4033',
  metal: '#8a8a8a',
  gold: '#d7a84b',
  marble: '#f5f5f5',
  glass: '#e8f4f8',
  green: '#3f6b3f',
  pot: '#2a2520',
};

export const SofaLight = memo(function SofaLight() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.2, 0.5, 0.9]} />
        <meshStandardMaterial color={COLORS.fabricLight} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.65, -0.35]} castShadow>
        <boxGeometry args={[2.2, 0.8, 0.2]} />
        <meshStandardMaterial color={COLORS.fabricLight} roughness={0.9} />
      </mesh>
      <mesh position={[-1.0, 0.55, 0]} castShadow>
        <boxGeometry args={[0.2, 0.6, 0.9]} />
        <meshStandardMaterial color={COLORS.fabricLight} roughness={0.9} />
      </mesh>
      <mesh position={[1.0, 0.55, 0]} castShadow>
        <boxGeometry args={[0.2, 0.6, 0.9]} />
        <meshStandardMaterial color={COLORS.fabricLight} roughness={0.9} />
      </mesh>
    </AnimatedGroup>
  );
});

export const SofaDark = memo(function SofaDark() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.4, 0.5, 1.0]} />
        <meshStandardMaterial color={COLORS.fabricDark} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.65, -0.4]} castShadow>
        <boxGeometry args={[2.4, 0.8, 0.2]} />
        <meshStandardMaterial color={COLORS.fabricDark} roughness={0.8} />
      </mesh>
      <mesh position={[-1.1, 0.55, 0]} castShadow>
        <boxGeometry args={[0.2, 0.6, 1.0]} />
        <meshStandardMaterial color={COLORS.fabricDark} roughness={0.8} />
      </mesh>
      <mesh position={[1.1, 0.55, 0]} castShadow>
        <boxGeometry args={[0.2, 0.6, 1.0]} />
        <meshStandardMaterial color={COLORS.fabricDark} roughness={0.8} />
      </mesh>
    </AnimatedGroup>
  );
});

export const SofaVelvet = memo(function SofaVelvet() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.3, 0.6, 1.0]} />
        <meshStandardMaterial color={COLORS.fabricVelvet} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.75, -0.4]} castShadow>
        <boxGeometry args={[2.3, 0.9, 0.2]} />
        <meshStandardMaterial color={COLORS.fabricVelvet} roughness={0.7} />
      </mesh>
      <mesh position={[-1.05, 0.65, 0]} castShadow>
        <boxGeometry args={[0.2, 0.7, 1.0]} />
        <meshStandardMaterial color={COLORS.gold} roughness={0.3} metalness={0.6} />
      </mesh>
      <mesh position={[1.05, 0.65, 0]} castShadow>
        <boxGeometry args={[0.2, 0.7, 1.0]} />
        <meshStandardMaterial color={COLORS.gold} roughness={0.3} metalness={0.6} />
      </mesh>
    </AnimatedGroup>
  );
});

export const SofaModular = memo(function SofaModular() {
  return (
    <AnimatedGroup>
      <mesh position={[-0.6, 0.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.0, 0.4, 1.0]} />
        <meshStandardMaterial color="#e0e0e0" roughness={0.9} />
      </mesh>
      <mesh position={[0.6, 0.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.0, 0.4, 1.0]} />
        <meshStandardMaterial color="#e0e0e0" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.2, -0.8]} castShadow receiveShadow>
        <boxGeometry args={[2.2, 0.4, 0.6]} />
        <meshStandardMaterial color="#e0e0e0" roughness={0.9} />
      </mesh>
    </AnimatedGroup>
  );
});

export const SofaChevron = memo(function SofaChevron() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.2, 0.56, 0.95]} />
        <meshStandardMaterial color="#d4c5b0" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.7, -0.38]} castShadow>
        <boxGeometry args={[2.2, 0.84, 0.2]} />
        <meshStandardMaterial color="#d4c5b0" roughness={0.85} />
      </mesh>
      <mesh position={[-1.0, 0.6, 0]} castShadow>
        <boxGeometry args={[0.2, 0.64, 0.95]} />
        <meshStandardMaterial color={COLORS.gold} roughness={0.3} metalness={0.5} />
      </mesh>
      <mesh position={[1.0, 0.6, 0]} castShadow>
        <boxGeometry args={[0.2, 0.64, 0.95]} />
        <meshStandardMaterial color={COLORS.gold} roughness={0.3} metalness={0.5} />
      </mesh>
    </AnimatedGroup>
  );
});

export const ChairWood = memo(function ChairWood() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[0.55, 0.12, 0.55]} />
        <meshStandardMaterial color={COLORS.fabricLight} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.8, -0.24]} castShadow>
        <boxGeometry args={[0.55, 0.6, 0.08]} />
        <meshStandardMaterial color={COLORS.woodLight} roughness={0.6} />
      </mesh>
      <mesh position={[-0.24, 0.22, -0.24]} castShadow>
        <cylinderGeometry args={[0.025, 0.025, 0.45, 8]} />
        <meshStandardMaterial color={COLORS.woodLight} roughness={0.6} />
      </mesh>
      <mesh position={[0.24, 0.22, -0.24]} castShadow>
        <cylinderGeometry args={[0.025, 0.025, 0.45, 8]} />
        <meshStandardMaterial color={COLORS.woodLight} roughness={0.6} />
      </mesh>
      <mesh position={[-0.24, 0.22, 0.24]} castShadow>
        <cylinderGeometry args={[0.025, 0.025, 0.45, 8]} />
        <meshStandardMaterial color={COLORS.woodLight} roughness={0.6} />
      </mesh>
      <mesh position={[0.24, 0.22, 0.24]} castShadow>
        <cylinderGeometry args={[0.025, 0.025, 0.45, 8]} />
        <meshStandardMaterial color={COLORS.woodLight} roughness={0.6} />
      </mesh>
    </AnimatedGroup>
  );
});

export const ChairMetal = memo(function ChairMetal() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[0.5, 0.1, 0.5]} />
        <meshStandardMaterial color={COLORS.fabricDark} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.75, -0.22]} castShadow>
        <boxGeometry args={[0.5, 0.5, 0.06]} />
        <meshStandardMaterial color={COLORS.metal} roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh position={[-0.22, 0.22, -0.22]} castShadow>
        <cylinderGeometry args={[0.02, 0.02, 0.45, 8]} />
        <meshStandardMaterial color={COLORS.metal} roughness={0.3} metalness={0.7} />
      </mesh>
      <mesh position={[0.22, 0.22, -0.22]} castShadow>
        <cylinderGeometry args={[0.02, 0.02, 0.45, 8]} />
        <meshStandardMaterial color={COLORS.metal} roughness={0.3} metalness={0.7} />
      </mesh>
      <mesh position={[-0.22, 0.22, 0.22]} castShadow>
        <cylinderGeometry args={[0.02, 0.02, 0.45, 8]} />
        <meshStandardMaterial color={COLORS.metal} roughness={0.3} metalness={0.7} />
      </mesh>
      <mesh position={[0.22, 0.22, 0.22]} castShadow>
        <cylinderGeometry args={[0.02, 0.02, 0.45, 8]} />
        <meshStandardMaterial color={COLORS.metal} roughness={0.3} metalness={0.7} />
      </mesh>
    </AnimatedGroup>
  );
});

export const ChairClassic = memo(function ChairClassic() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.48, 0]} castShadow>
        <boxGeometry args={[0.6, 0.14, 0.6]} />
        <meshStandardMaterial color={COLORS.fabricVelvet} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.85, -0.26]} castShadow>
        <boxGeometry args={[0.6, 0.7, 0.1]} />
        <meshStandardMaterial color={COLORS.woodDark} roughness={0.5} />
      </mesh>
      <mesh position={[-0.26, 0.24, -0.26]} castShadow>
        <cylinderGeometry args={[0.03, 0.025, 0.48, 8]} />
        <meshStandardMaterial color={COLORS.woodDark} roughness={0.5} />
      </mesh>
      <mesh position={[0.26, 0.24, -0.26]} castShadow>
        <cylinderGeometry args={[0.03, 0.025, 0.48, 8]} />
        <meshStandardMaterial color={COLORS.woodDark} roughness={0.5} />
      </mesh>
      <mesh position={[-0.26, 0.24, 0.26]} castShadow>
        <cylinderGeometry args={[0.03, 0.025, 0.48, 8]} />
        <meshStandardMaterial color={COLORS.woodDark} roughness={0.5} />
      </mesh>
      <mesh position={[0.26, 0.24, 0.26]} castShadow>
        <cylinderGeometry args={[0.03, 0.025, 0.48, 8]} />
        <meshStandardMaterial color={COLORS.woodDark} roughness={0.5} />
      </mesh>
    </AnimatedGroup>
  );
});

export const ChairMinimal = memo(function ChairMinimal() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.42, 0]} castShadow>
        <boxGeometry args={[0.5, 0.08, 0.5]} />
        <meshStandardMaterial color="#f0f0f0" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.7, -0.23]} castShadow>
        <boxGeometry args={[0.5, 0.5, 0.05]} />
        <meshStandardMaterial color="#f0f0f0" roughness={0.9} />
      </mesh>
      <mesh position={[-0.23, 0.21, -0.23]} castShadow>
        <boxGeometry args={[0.04, 0.42, 0.04]} />
        <meshStandardMaterial color="#2a2a2a" roughness={0.6} />
      </mesh>
      <mesh position={[0.23, 0.21, -0.23]} castShadow>
        <boxGeometry args={[0.04, 0.42, 0.04]} />
        <meshStandardMaterial color="#2a2a2a" roughness={0.6} />
      </mesh>
      <mesh position={[-0.23, 0.21, 0.23]} castShadow>
        <boxGeometry args={[0.04, 0.42, 0.04]} />
        <meshStandardMaterial color="#2a2a2a" roughness={0.6} />
      </mesh>
      <mesh position={[0.23, 0.21, 0.23]} castShadow>
        <boxGeometry args={[0.04, 0.42, 0.04]} />
        <meshStandardMaterial color="#2a2a2a" roughness={0.6} />
      </mesh>
    </AnimatedGroup>
  );
});

export const ChairUpholstered = memo(function ChairUpholstered() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.46, 0]} castShadow>
        <boxGeometry args={[0.58, 0.12, 0.58]} />
        <meshStandardMaterial color="#c8b8a0" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.82, -0.25]} castShadow>
        <boxGeometry args={[0.58, 0.68, 0.08]} />
        <meshStandardMaterial color="#c8b8a0" roughness={0.85} />
      </mesh>
      <mesh position={[-0.25, 0.23, -0.25]} castShadow>
        <cylinderGeometry args={[0.028, 0.028, 0.46, 8]} />
        <meshStandardMaterial color={COLORS.gold} roughness={0.3} metalness={0.5} />
      </mesh>
      <mesh position={[0.25, 0.23, -0.25]} castShadow>
        <cylinderGeometry args={[0.028, 0.028, 0.46, 8]} />
        <meshStandardMaterial color={COLORS.gold} roughness={0.3} metalness={0.5} />
      </mesh>
      <mesh position={[-0.25, 0.23, 0.25]} castShadow>
        <cylinderGeometry args={[0.028, 0.028, 0.46, 8]} />
        <meshStandardMaterial color={COLORS.gold} roughness={0.3} metalness={0.5} />
      </mesh>
      <mesh position={[0.25, 0.23, 0.25]} castShadow>
        <cylinderGeometry args={[0.028, 0.028, 0.46, 8]} />
        <meshStandardMaterial color={COLORS.gold} roughness={0.3} metalness={0.5} />
      </mesh>
    </AnimatedGroup>
  );
});

export const TableOak = memo(function TableOak() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.6, 0.06, 0.9]} />
        <meshStandardMaterial color={COLORS.woodLight} roughness={0.5} />
      </mesh>
      <mesh position={[-0.7, 0.375, -0.38]} castShadow>
        <boxGeometry args={[0.06, 0.75, 0.06]} />
        <meshStandardMaterial color={COLORS.woodLight} roughness={0.6} />
      </mesh>
      <mesh position={[0.7, 0.375, -0.38]} castShadow>
        <boxGeometry args={[0.06, 0.75, 0.06]} />
        <meshStandardMaterial color={COLORS.woodLight} roughness={0.6} />
      </mesh>
      <mesh position={[-0.7, 0.375, 0.38]} castShadow>
        <boxGeometry args={[0.06, 0.75, 0.06]} />
        <meshStandardMaterial color={COLORS.woodLight} roughness={0.6} />
      </mesh>
      <mesh position={[0.7, 0.375, 0.38]} castShadow>
        <boxGeometry args={[0.06, 0.75, 0.06]} />
        <meshStandardMaterial color={COLORS.woodLight} roughness={0.6} />
      </mesh>
    </AnimatedGroup>
  );
});

export const TableIndustrial = memo(function TableIndustrial() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.8, 0.08, 0.9]} />
        <meshStandardMaterial color={COLORS.woodDark} roughness={0.6} />
      </mesh>
      <mesh position={[-0.8, 0.375, -0.4]} castShadow>
        <boxGeometry args={[0.08, 0.75, 0.08]} />
        <meshStandardMaterial color={COLORS.metal} roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh position={[0.8, 0.375, -0.4]} castShadow>
        <boxGeometry args={[0.08, 0.75, 0.08]} />
        <meshStandardMaterial color={COLORS.metal} roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh position={[-0.8, 0.375, 0.4]} castShadow>
        <boxGeometry args={[0.08, 0.75, 0.08]} />
        <meshStandardMaterial color={COLORS.metal} roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh position={[0.8, 0.375, 0.4]} castShadow>
        <boxGeometry args={[0.08, 0.75, 0.08]} />
        <meshStandardMaterial color={COLORS.metal} roughness={0.4} metalness={0.6} />
      </mesh>
    </AnimatedGroup>
  );
});

export const TableMarble = memo(function TableMarble() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.7, 0.07, 0.95]} />
        <meshStandardMaterial color={COLORS.marble} roughness={0.2} metalness={0.1} />
      </mesh>
      <mesh position={[0, 0.375, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.2, 0.75, 16]} />
        <meshStandardMaterial color={COLORS.gold} roughness={0.3} metalness={0.7} />
      </mesh>
    </AnimatedGroup>
  );
});

export const TableGlass = memo(function TableGlass() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.75, 0]} castShadow>
        <boxGeometry args={[1.6, 0.04, 0.9]} />
        <meshStandardMaterial color={COLORS.glass} transparent opacity={0.4} roughness={0.1} metalness={0.2} />
      </mesh>
      <mesh position={[-0.7, 0.375, -0.38]} castShadow>
        <boxGeometry args={[0.05, 0.75, 0.05]} />
        <meshStandardMaterial color="#2a2a2a" roughness={0.6} />
      </mesh>
      <mesh position={[0.7, 0.375, -0.38]} castShadow>
        <boxGeometry args={[0.05, 0.75, 0.05]} />
        <meshStandardMaterial color="#2a2a2a" roughness={0.6} />
      </mesh>
      <mesh position={[-0.7, 0.375, 0.38]} castShadow>
        <boxGeometry args={[0.05, 0.75, 0.05]} />
        <meshStandardMaterial color="#2a2a2a" roughness={0.6} />
      </mesh>
      <mesh position={[0.7, 0.375, 0.38]} castShadow>
        <boxGeometry args={[0.05, 0.75, 0.05]} />
        <meshStandardMaterial color="#2a2a2a" roughness={0.6} />
      </mesh>
    </AnimatedGroup>
  );
});

export const TableWoodGold = memo(function TableWoodGold() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.65, 0.06, 0.92]} />
        <meshStandardMaterial color={COLORS.woodLight} roughness={0.5} />
      </mesh>
      <mesh position={[-0.72, 0.375, -0.4]} castShadow>
        <boxGeometry args={[0.06, 0.75, 0.06]} />
        <meshStandardMaterial color={COLORS.gold} roughness={0.3} metalness={0.6} />
      </mesh>
      <mesh position={[0.72, 0.375, -0.4]} castShadow>
        <boxGeometry args={[0.06, 0.75, 0.06]} />
        <meshStandardMaterial color={COLORS.gold} roughness={0.3} metalness={0.6} />
      </mesh>
      <mesh position={[-0.72, 0.375, 0.4]} castShadow>
        <boxGeometry args={[0.06, 0.75, 0.06]} />
        <meshStandardMaterial color={COLORS.gold} roughness={0.3} metalness={0.6} />
      </mesh>
      <mesh position={[0.72, 0.375, 0.4]} castShadow>
        <boxGeometry args={[0.06, 0.75, 0.06]} />
        <meshStandardMaterial color={COLORS.gold} roughness={0.3} metalness={0.6} />
      </mesh>
    </AnimatedGroup>
  );
});

export const LampFloor = memo(function LampFloor() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.02, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.18, 0.04, 24]} />
        <meshStandardMaterial color={COLORS.pot} roughness={0.4} metalness={0.4} />
      </mesh>
      <mesh position={[0, 0.7, 0]} castShadow>
        <cylinderGeometry args={[0.02, 0.02, 1.4, 12]} />
        <meshStandardMaterial color={COLORS.woodLight} roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.45, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.22, 0.3, 24]} />
        <meshStandardMaterial color={COLORS.fabricLight} emissive={COLORS.fabricLight} emissiveIntensity={0.3} roughness={0.8} />
      </mesh>
      <pointLight position={[0, 1.4, 0]} intensity={0.6} distance={3} color="#ffaa44" />
    </AnimatedGroup>
  );
});

export const LampEdison = memo(function LampEdison() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 1.5, 0]} castShadow>
        <sphereGeometry args={[0.12, 16, 16]} />
        <meshStandardMaterial color="#ffaa44" emissive="#ffaa44" emissiveIntensity={0.8} transparent opacity={0.9} />
      </mesh>
      <mesh position={[0, 1.2, 0]} castShadow>
        <cylinderGeometry args={[0.01, 0.01, 0.6, 8]} />
        <meshStandardMaterial color={COLORS.metal} roughness={0.4} metalness={0.6} />
      </mesh>
      <pointLight position={[0, 1.5, 0]} intensity={0.8} distance={4} color="#ff8844" />
    </AnimatedGroup>
  );
});

export const LampCrystal = memo(function LampCrystal() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.02, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.2, 0.05, 24]} />
        <meshStandardMaterial color={COLORS.gold} roughness={0.2} metalness={0.8} />
      </mesh>
      <mesh position={[0, 0.75, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.03, 1.5, 12]} />
        <meshStandardMaterial color={COLORS.gold} roughness={0.2} metalness={0.8} />
      </mesh>
      <mesh position={[0, 1.55, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.25, 0.35, 24]} />
        <meshStandardMaterial color={COLORS.fabricLight} emissive={COLORS.fabricLight} emissiveIntensity={0.4} roughness={0.7} />
      </mesh>
      <pointLight position={[0, 1.5, 0]} intensity={0.7} distance={3.5} color="#ffeecc" />
    </AnimatedGroup>
  );
});

export const LampHidden = memo(function LampHidden() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 2.65, 0]}>
        <boxGeometry args={[0.8, 0.05, 0.8]} />
        <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.5} />
      </mesh>
      <pointLight position={[0, 2.6, 0]} intensity={0.5} distance={5} color="#ffffff" />
    </AnimatedGroup>
  );
});

export const LampModernClassic = memo(function LampModernClassic() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.02, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.19, 0.04, 24]} />
        <meshStandardMaterial color={COLORS.gold} roughness={0.3} metalness={0.6} />
      </mesh>
      <mesh position={[0, 0.7, 0]} castShadow>
        <cylinderGeometry args={[0.025, 0.025, 1.4, 12]} />
        <meshStandardMaterial color={COLORS.gold} roughness={0.3} metalness={0.6} />
      </mesh>
      <mesh position={[0, 1.45, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.24, 0.32, 24]} />
        <meshStandardMaterial color="#f0ebe3" emissive="#f0ebe3" emissiveIntensity={0.35} roughness={0.75} />
      </mesh>
      <pointLight position={[0, 1.4, 0]} intensity={0.65} distance={3.2} color="#ffddaa" />
    </AnimatedGroup>
  );
});

export const PlantMonstera = memo(function PlantMonstera() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.15, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.2, 0.3, 20]} />
        <meshStandardMaterial color={COLORS.pot} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.55, 0]} castShadow>
        <sphereGeometry args={[0.25, 16, 16]} />
        <meshStandardMaterial color={COLORS.green} roughness={1} />
      </mesh>
      <mesh position={[0.12, 0.8, 0.05]} castShadow>
        <sphereGeometry args={[0.18, 16, 16]} />
        <meshStandardMaterial color={COLORS.green} roughness={1} />
      </mesh>
      <mesh position={[-0.12, 0.75, -0.05]} castShadow>
        <sphereGeometry args={[0.16, 16, 16]} />
        <meshStandardMaterial color={COLORS.green} roughness={1} />
      </mesh>
    </AnimatedGroup>
  );
});

export const PlantCactus = memo(function PlantCactus() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.12, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.16, 0.24, 16]} />
        <meshStandardMaterial color="#8b7355" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.1, 0.5, 12]} />
        <meshStandardMaterial color="#4a7c4a" roughness={0.9} />
      </mesh>
      <mesh position={[0.12, 0.55, 0]} rotation={[0, 0, -0.5]} castShadow>
        <cylinderGeometry args={[0.05, 0.06, 0.25, 10]} />
        <meshStandardMaterial color="#4a7c4a" roughness={0.9} />
      </mesh>
    </AnimatedGroup>
  );
});

export const PlantPalm = memo(function PlantPalm() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.25, 0.4, 20]} />
        <meshStandardMaterial color={COLORS.pot} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.7, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.05, 0.8, 8]} />
        <meshStandardMaterial color="#5c4033" roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.2, 0]} castShadow>
        <sphereGeometry args={[0.35, 16, 16]} />
        <meshStandardMaterial color={COLORS.green} roughness={1} />
      </mesh>
      <mesh position={[0.2, 1.1, 0.1]} castShadow>
        <sphereGeometry args={[0.25, 16, 16]} />
        <meshStandardMaterial color={COLORS.green} roughness={1} />
      </mesh>
      <mesh position={[-0.2, 1.05, -0.1]} castShadow>
        <sphereGeometry args={[0.22, 16, 16]} />
        <meshStandardMaterial color={COLORS.green} roughness={1} />
      </mesh>
    </AnimatedGroup>
  );
});

export const PlantBamboo = memo(function PlantBamboo() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.15, 0]} castShadow>
        <boxGeometry args={[0.3, 0.3, 0.3]} />
        <meshStandardMaterial color="#2a2a2a" roughness={0.8} />
      </mesh>
      <mesh position={[-0.08, 0.6, 0]} castShadow>
        <cylinderGeometry args={[0.02, 0.025, 0.9, 8]} />
        <meshStandardMaterial color="#4a7c4a" roughness={0.7} />
      </mesh>
      <mesh position={[0.08, 0.7, 0]} castShadow>
        <cylinderGeometry args={[0.02, 0.025, 1.1, 8]} />
        <meshStandardMaterial color="#4a7c4a" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.55, 0.08]} castShadow>
        <cylinderGeometry args={[0.02, 0.025, 0.8, 8]} />
        <meshStandardMaterial color="#4a7c4a" roughness={0.7} />
      </mesh>
    </AnimatedGroup>
  );
});

export const PlantOlive = memo(function PlantOlive() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 0.18, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.22, 0.36, 20]} />
        <meshStandardMaterial color="#8b7355" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.65, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.04, 0.7, 8]} />
        <meshStandardMaterial color="#5c4033" roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.15, 0]} castShadow>
        <sphereGeometry args={[0.3, 16, 16]} />
        <meshStandardMaterial color="#6b8e6b" roughness={1} />
      </mesh>
      <mesh position={[0.15, 1.05, 0.1]} castShadow>
        <sphereGeometry args={[0.2, 16, 16]} />
        <meshStandardMaterial color="#6b8e6b" roughness={1} />
      </mesh>
    </AnimatedGroup>
  );
});

export const RugBeige = memo(function RugBeige() {
  return (
    <AnimatedGroup>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <planeGeometry args={[3, 2]} />
        <meshStandardMaterial color="#d4c5b0" roughness={1} />
      </mesh>
    </AnimatedGroup>
  );
});

export const ShelfMetal = memo(function ShelfMetal() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 1.2, 0]} castShadow>
        <boxGeometry args={[1.2, 0.04, 0.3]} />
        <meshStandardMaterial color={COLORS.metal} roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh position={[0, 0.8, 0]} castShadow>
        <boxGeometry args={[1.2, 0.04, 0.3]} />
        <meshStandardMaterial color={COLORS.metal} roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh position={[-0.58, 1.0, 0]} castShadow>
        <boxGeometry args={[0.04, 0.8, 0.3]} />
        <meshStandardMaterial color={COLORS.metal} roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh position={[0.58, 1.0, 0]} castShadow>
        <boxGeometry args={[0.04, 0.8, 0.3]} />
        <meshStandardMaterial color={COLORS.metal} roughness={0.4} metalness={0.6} />
      </mesh>
    </AnimatedGroup>
  );
});

export const CurtainHeavy = memo(function CurtainHeavy() {
  return (
    <AnimatedGroup>
      <mesh position={[-1.5, 1.35, 0]} castShadow>
        <boxGeometry args={[0.1, 2.7, 1.5]} />
        <meshStandardMaterial color="#8b4513" roughness={0.9} />
      </mesh>
      <mesh position={[1.5, 1.35, 0]} castShadow>
        <boxGeometry args={[0.1, 2.7, 1.5]} />
        <meshStandardMaterial color="#8b4513" roughness={0.9} />
      </mesh>
    </AnimatedGroup>
  );
});

export const StorageBuiltIn = memo(function StorageBuiltIn() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 1.0, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.0, 2.0, 0.4]} />
        <meshStandardMaterial color="#f0f0f0" roughness={0.8} />
      </mesh>
      <mesh position={[-0.5, 1.0, 0.21]} castShadow>
        <boxGeometry args={[0.9, 1.9, 0.02]} />
        <meshStandardMaterial color="#e0e0e0" roughness={0.8} />
      </mesh>
      <mesh position={[0.5, 1.0, 0.21]} castShadow>
        <boxGeometry args={[0.9, 1.9, 0.02]} />
        <meshStandardMaterial color="#e0e0e0" roughness={0.8} />
      </mesh>
    </AnimatedGroup>
  );
});

export const MirrorOrnate = memo(function MirrorOrnate() {
  return (
    <AnimatedGroup>
      <mesh position={[0, 1.2, 0]} castShadow>
        <boxGeometry args={[1.0, 1.4, 0.05]} />
        <meshStandardMaterial color={COLORS.gold} roughness={0.3} metalness={0.7} />
      </mesh>
      <mesh position={[0, 1.2, 0.03]}>
        <planeGeometry args={[0.85, 1.25]} />
        <meshStandardMaterial color="#e8f4f8" roughness={0.1} metalness={0.3} />
      </mesh>
    </AnimatedGroup>
  );
});

export function FurnitureByType({ type }) {
  switch (type) {
    case 'sofa-light': return <SofaLight />;
    case 'sofa-dark': return <SofaDark />;
    case 'sofa-velvet': return <SofaVelvet />;
    case 'sofa-modular': return <SofaModular />;
    case 'sofa-chevron': return <SofaChevron />;
    case 'chair-wood': return <ChairWood />;
    case 'chair-metal': return <ChairMetal />;
    case 'chair-classic': return <ChairClassic />;
    case 'chair-minimal': return <ChairMinimal />;
    case 'chair-upholstered': return <ChairUpholstered />;
    case 'table-oak': return <TableOak />;
    case 'table-industrial': return <TableIndustrial />;
    case 'table-marble': return <TableMarble />;
    case 'table-glass': return <TableGlass />;
    case 'table-wood-gold': return <TableWoodGold />;
    case 'lamp-floor': return <LampFloor />;
    case 'lamp-edison': return <LampEdison />;
    case 'lamp-crystal': return <LampCrystal />;
    case 'lamp-hidden': return <LampHidden />;
    case 'lamp-modern-classic': return <LampModernClassic />;
    case 'plant-monstera': return <PlantMonstera />;
    case 'plant-cactus': return <PlantCactus />;
    case 'plant-palm': return <PlantPalm />;
    case 'plant-bamboo': return <PlantBamboo />;
    case 'plant-olive': return <PlantOlive />;
    case 'rug-beige': return <RugBeige />;
    case 'shelf-metal': return <ShelfMetal />;
    case 'curtain-heavy': return <CurtainHeavy />;
    case 'storage-built-in': return <StorageBuiltIn />;
    case 'mirror-ornate': return <MirrorOrnate />;
    default: return null;
  }
}