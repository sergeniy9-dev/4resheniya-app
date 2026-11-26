import { useMemo } from 'react';
import * as THREE from 'three';
import { useLayerStore } from '../../store/useLayerStore';
import { WallWithOpenings } from './WallWithOpenings';
import { PipesLayer } from './PipesLayer';
import { FixturesLayer } from './FixturesLayer';
import { useToolStore } from '../../store/useToolStore';
import { useProjectStore } from '../../store/useProjectStore';

export function PlanScene({ plan }) {
  const showBase = useLayerStore((s) => (!s.soloId || s.soloId === 'base') && s.layers.base.visible);
  const showWalls = useLayerStore((s) => (!s.soloId || s.soloId === 'walls') && s.layers.walls.visible);
  const soloId = useLayerStore((s) => s.soloId);
  const showEng = useLayerStore((s) => (!s.soloId || s.soloId === 'engineering') && s.layers.engineering.visible);
  const tool = useToolStore((s) => s.tool);
  const addObject = useProjectStore((s) => s.addObject);

  const handleClick = (e) => {
    if (tool === 'select') return;
    e.stopPropagation();
    const p = new THREE.Vector3(e.point.x + bounds.maxX / 2, e.point.y, e.point.z + bounds.maxZ / 2);
    const n = e.face ? e.face.normal.clone().transformDirection(e.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
    if (n.y > 0.5) {
      n.set(0, 1, 0);
    } else {
      n.y = 0;
      n.normalize();
      const toCenter = new THREE.Vector3(bounds.maxX / 2 - p.x, 0, bounds.maxZ / 2 - p.z).normalize();
      if (n.dot(toCenter) < 0) n.negate();
    }
    p.addScaledVector(n, 0.015);
    p.y = Math.min(Math.max(p.y, 0.05), 2.5);
    addObject({
      id: 'user-' + Date.now(),
      layer: 'finishComms',
      type: tool,
      qty: 1,
      unit: 'шт',
      params: { point: [p.x, p.y, p.z], normal: [n.x, n.y, n.z] },
    });
  };

  const bounds = useMemo(() => {
    const maxX = Math.max(...plan.walls.map((w) => Math.max(w.x1, w.x2)));
    const maxZ = Math.max(...plan.walls.map((w) => Math.max(w.z1, w.z2)));
    return { maxX, maxZ };
  }, [plan]);

  const h = plan.height || 2.7;

  return (
    <group position={[-bounds.maxX / 2, 0, -bounds.maxZ / 2]} onClick={handleClick}>
      {showBase && (
        <group>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[bounds.maxX / 2, -0.01, bounds.maxZ / 2]} receiveShadow>
            <planeGeometry args={[bounds.maxX, bounds.maxZ]} />
            <meshStandardMaterial color="#7a7a7a" roughness={0.7} />
          </mesh>
          <mesh position={[bounds.maxX / 2, -0.3, bounds.maxZ / 2]} receiveShadow>
            <boxGeometry args={[bounds.maxX + 0.6, 0.6, bounds.maxZ + 0.6]} />
            <meshStandardMaterial color="#4a4a52" roughness={0.9} />
          </mesh>
        </group>
      )}
      {plan.walls.map((w) => {
        const visible = w.type === 'bearing' ? showBase : showWalls;
        const ghost = !visible && showEng;
        return visible || ghost ? (
          <WallWithOpenings key={w.id} wall={w} openings={plan.openings} height={h} ghost={ghost} />
        ) : null;
      })}
      <PipesLayer plan={plan} />
      <FixturesLayer plan={plan} />
    </group>
  );
}