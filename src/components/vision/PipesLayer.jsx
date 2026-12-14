import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useLayerStore } from '../../store/useLayerStore';
import { engineeringDemo } from '../../data/engineeringDemo';

const COLORS = {
  'pipe-hws': '#d05050',
  'pipe-cws': '#4a90d9',
  conduit: '#e0b040',
  cable: '#e0b040',
  vent: '#9aa0a6',
};

const FLOW = {
  'pipe-hws': { color: '#ff8080', speed: 0.05, size: 0.032 },
  'pipe-cws': { color: '#80c0ff', speed: 0.05, size: 0.032 },
  conduit: { color: '#fff8c0', speed: 0.05, size: 0.02 },
  cable: { color: '#fff8c0', speed: 0.05, size: 0.02 },
  vent: { color: '#c0ffd8', speed: 0.03, size: 0.06 },
};

const BUNDLE = [[0, 0, 0], [0, 0.05, 0.025], [0, 0.1, 0.05]];

function makeCurve(route) {
  const pts = route.points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1);
}

function Pipe({ route, radius }) {
  const geom = useMemo(() => new THREE.TubeGeometry(makeCurve(route), 64, radius, 8, false), [route, radius]);
  return (
    <mesh geometry={geom}>
      <meshStandardMaterial color={COLORS[route.kind] || '#888888'} roughness={0.4} metalness={0.3} />
    </mesh>
  );
}

function Flow({ route, count = 26 }) {
  const ref = useRef();
  const cfg = FLOW[route.kind] || FLOW.conduit;
  const curve = useMemo(() => makeCurve(route), [route]);
  const m = useMemo(() => new THREE.Matrix4(), []);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t0 = clock.getElapsedTime() * cfg.speed;
    for (let i = 0; i < count; i++) {
      const t = (t0 + i / count) % 1;
      const p = curve.getPointAt(t);
      m.makeTranslation(p.x, p.y, p.z);
      ref.current.setMatrixAt(i, m);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[null, null, count]}>
      <sphereGeometry args={[cfg.size, 8, 8]} />
      <meshBasicMaterial color={cfg.color} toneMapped={false} blending={THREE.AdditiveBlending} depthWrite={false} />
    </instancedMesh>
  );
}

function CableBundle({ route }) {
  return (
    <group>
      {BUNDLE.map((off, i) => (
        <group key={i} position={off}>
          <Pipe route={route} radius={0.014} />
          <Flow route={route} />
        </group>
      ))}
    </group>
  );
}

export function PipesLayer({ plan }) {
  const show = useLayerStore((s) => (!s.soloId || s.soloId === 'engineering') && s.layers.engineering.visible);
  const routes = engineeringDemo[plan.id] || [];
  if (!show) return null;
  return (
    <group>
      {routes.map((r) =>
        r.kind === 'cable' ? (
          <CableBundle key={r.id} route={r} />
        ) : (
          <group key={r.id}>
            <Pipe route={r} radius={(r.radius || 0.025) * 1.7} />
            <Flow route={r} />
          </group>
        )
      )}
    </group>
  );
}