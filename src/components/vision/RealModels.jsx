import { Suspense } from 'react';
import { useGLTF, Html } from '@react-three/drei';

const BED_URL = '/models/vision/vintage_day_bed_4k.gltf';
const CHAIR_URL = '/models/vision/mid_century_lounge_chair_4k.gltf';

function ModelsLoader() {
  return (
    <Html center>
      <div style={{
        color: '#d7a84b',
        fontFamily: 'Manrope, sans-serif',
        fontSize: '14px',
        padding: '16px 28px',
        background: 'rgba(8, 8, 8, 0.85)',
        border: '1px solid rgba(215, 168, 75, 0.3)',
        borderRadius: '12px',
        backdropFilter: 'blur(10px)',
        whiteSpace: 'nowrap',
      }}>
        Загрузка 3D-моделей (4K текстуры)...
      </div>
    </Html>
  );
}

function VintageDayBed(props) {
  const { scene } = useGLTF(BED_URL);
  return <primitive object={scene} {...props} />;
}

function MidCenturyChair(props) {
  const { scene } = useGLTF(CHAIR_URL);
  return <primitive object={scene} {...props} />;
}

export function RealFurniture() {
  return (
    <Suspense fallback={<ModelsLoader />}>
      <group>
        <VintageDayBed position={[-0.6, 0, -1.9]} rotation={[0, 0, 0]} scale={1} />
        <MidCenturyChair position={[2.3, 0, 1.3]} rotation={[0, -Math.PI / 4, 0]} scale={1} />
      </group>
    </Suspense>
  );
}

useGLTF.preload(BED_URL);
useGLTF.preload(CHAIR_URL);