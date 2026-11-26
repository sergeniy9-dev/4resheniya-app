import { useMemo, useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function CityEnvironment() {
  const scene = useThree((s) => s.scene);
  const textures = useTexture([
    '/textures/city/panorama.jpg',
    '/textures/city/facade.jpg',
  ]);
  const panorama = textures[0];
  const facade = textures[1];

  useEffect(() => {
    panorama.colorSpace = THREE.SRGBColorSpace;
    facade.colorSpace = THREE.SRGBColorSpace;
    panorama.mapping = THREE.EquirectangularReflectionMapping;
    facade.wrapS = facade.wrapT = THREE.RepeatWrapping;
    facade.repeat.set(1, 2);
    scene.background = panorama;
    scene.environment = panorama;
    scene.fog = new THREE.Fog('#d4a890', 80, 200);
    return () => { scene.fog = null; scene.background = null; scene.environment = null; };
  }, [panorama, facade, scene]);

  const buildings = useMemo(() => {
    const rnd = mulberry32(7);
    const list = [];
    for (let i = 0; i < 35; i++) {
      const angle = rnd() * Math.PI * 2;
      const radius = 70 + rnd() * 100;
      const w = 8 + rnd() * 10;
      const d = 8 + rnd() * 10;
      const h = 15 + rnd() * 25;
      list.push({
        x: Math.cos(angle) * radius,
        z: Math.sin(angle) * radius,
        w, d, h,
        rot: Math.atan2(-Math.cos(angle), -Math.sin(angle)),
      });
    }
    return list;
  }, []);

  return (
    <group>
      {buildings.map((b, i) => (
        <group key={i} position={[b.x, -20, b.z]} rotation={[0, b.rot, 0]}>
          <mesh position={[0, b.h / 2, 0]}>
            <boxGeometry args={[b.w, b.h, b.d]} />
            <meshStandardMaterial map={facade} roughness={0.85} />
          </mesh>
        </group>
      ))}
    </group>
  );
}