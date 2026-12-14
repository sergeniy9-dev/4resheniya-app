import { useLayerStore } from '../../store/useLayerStore';
import { fixturesDemo } from '../../data/fixturesDemo';
import { useProjectStore } from '../../store/useProjectStore';

function Socket() {
  return (
    <group>
      <mesh><boxGeometry args={[0.08, 0.08, 0.02]} /><meshStandardMaterial color="#f2f0ea" roughness={0.35} /></mesh>
      <mesh position={[0, 0, 0.015]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.022, 0.022, 0.012, 16]} /><meshStandardMaterial color="#e8e6e0" roughness={0.35} /></mesh>
    </group>
  );
}

function Switch() {
  return (
    <group>
      <mesh><boxGeometry args={[0.08, 0.08, 0.015]} /><meshStandardMaterial color="#f2f0ea" roughness={0.35} /></mesh>
      <mesh position={[0, 0, 0.012]}><boxGeometry args={[0.05, 0.05, 0.012]} /><meshStandardMaterial color="#faf8f2" roughness={0.3} /></mesh>
    </group>
  );
}

function Mixer() {
  return (
    <group>
      <mesh position={[0, 0.12, 0]}><cylinderGeometry args={[0.02, 0.025, 0.24, 16]} /><meshStandardMaterial color="#c0c4c8" metalness={0.9} roughness={0.2} /></mesh>
      <mesh position={[0, 0.22, 0.09]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.015, 0.015, 0.18, 12]} /><meshStandardMaterial color="#c0c4c8" metalness={0.9} roughness={0.2} /></mesh>
    </group>
  );
}

function Grille() {
  return (
    <group>
      <mesh><boxGeometry args={[0.2, 0.25, 0.02]} /><meshStandardMaterial color="#f2f0ea" roughness={0.4} /></mesh>
      <mesh position={[0, 0, 0.012]}><boxGeometry args={[0.16, 0.21, 0.008]} /><meshStandardMaterial color="#d8d6d0" roughness={0.5} /></mesh>
    </group>
  );
}

export function FixturesLayer({ plan }) {
  const show = useLayerStore((s) => (!s.soloId || s.soloId === 'finishComms') && s.layers.finishComms.visible);
  const objects = useProjectStore((s) => s.objects);
  const userItems = objects.filter((o) => o.layer === 'finishComms' && o.id.startsWith('user-'));
  const items = [...(fixturesDemo[plan.id] || []), ...userItems.map((o) => ({ id: o.id, kind: o.type, point: o.params.point, normal: o.params.normal }))];
  if (!show) return null;
  return (
    <group>
      {items.map((f) => (
        <group key={f.id} position={f.point} rotation={[0, f.normal ? Math.atan2(f.normal[0], f.normal[2]) : 0, 0]}>
          {f.kind === 'socket' && <Socket />}
          {f.kind === 'switch' && <Switch />}
          {f.kind === 'mixer' && <Mixer />}
          {f.kind === 'grille' && <Grille />}
        </group>
      ))}
    </group>
  );
}