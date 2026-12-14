import { useState, useEffect, useRef, Suspense } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import { OrbitControls, Environment, ContactShadows, Float } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette, ToneMapping, SSAO } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { interiorStyles } from '../../data/styles/interiorStyles';
import { FurnitureByType } from './VisionFurniture';
import { RealFurniture } from './RealModels';
import { useLayerStore } from '../../store/useLayerStore';
import { LayersPanel } from './LayersPanel';
import { PlanScene } from './PlanScene';
import { PlanSelector } from './PlanSelector';
import { floorPlans } from '../../data/floorPlans';
import { CameraKeys } from './CameraKeys';
import { FirstPerson } from './FirstPerson';
import { CityEnvironment } from './CityEnvironment';
import { useProjectStore } from '../../store/useProjectStore';
import { useRevisionStore } from '../../store/useRevisionStore';
import { EstimatePanel } from './EstimatePanel';
import { EngineeringLegend } from './EngineeringLegend';
import { ToolsPanel } from './ToolsPanel';

const glassPanel = {
  position: 'absolute',
  zIndex: 10,
  background: 'rgba(8, 8, 8, 0.65)',
  backdropFilter: 'blur(20px) saturate(180%)',
  WebkitBackdropFilter: 'blur(20px) saturate(180%)',
  border: '1px solid rgba(215, 168, 75, 0.18)',
  padding: '20px',
  borderRadius: '16px',
  color: '#d8c7a3',
  fontFamily: 'Manrope, sans-serif',
  transition: 'all 0.4s cubic-bezier(0.19, 1, 0.22, 1)',
  boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
};

const styleCard = {
  background: 'rgba(215, 168, 75, 0.05)',
  border: '1px solid rgba(215, 168, 75, 0.12)',
  borderRadius: '12px',
  padding: '14px',
  cursor: 'pointer',
  transition: 'all 0.3s cubic-bezier(0.19, 1, 0.22, 1)',
  marginBottom: '10px',
};

const styleCardActive = {
  background: 'linear-gradient(135deg, rgba(215, 168, 75, 0.15) 0%, rgba(215, 168, 75, 0.05) 100%)',
  border: '1px solid rgba(215, 168, 75, 0.5)',
  transform: 'scale(1.02) translateX(-4px)',
  boxShadow: '0 0 30px rgba(215, 168, 75, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.1)',
};

function RoomScene({ style, roomParams }) {
  const showBase = useLayerStore((s) => (!s.soloId || s.soloId === 'base') && s.layers.base.visible);
  const showWalls = useLayerStore((s) => (!s.soloId || s.soloId === 'walls') && s.layers.walls.visible);
  const wallColor = style.colors.wall;
  const floorColor = style.colors.floor;
  const wallThickness = 0.1;

  return (
    <group>
      {showBase && (
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[roomParams.length, roomParams.width]} />
        <meshStandardMaterial color={floorColor} roughness={0.6} metalness={0.05} />
      </mesh>
      )}
      {showWalls && (
        <>
      <mesh position={[0, roomParams.height / 2, -roomParams.width / 2]} receiveShadow castShadow>
        <boxGeometry args={[roomParams.length, roomParams.height, wallThickness]} />
        <meshStandardMaterial color={wallColor} roughness={0.8} />
      </mesh>
      <mesh position={[-roomParams.length / 2, roomParams.height / 2, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow castShadow>
        <boxGeometry args={[roomParams.width, roomParams.height, wallThickness]} />
        <meshStandardMaterial color={wallColor} roughness={0.8} />
      </mesh>
      <mesh position={[roomParams.length / 2, roomParams.height / 2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[roomParams.width, roomParams.height, wallThickness]} />
        <meshStandardMaterial color={wallColor} transparent opacity={0.2} roughness={0.8} />
      </mesh>
      <mesh position={[0, roomParams.height / 2, roomParams.width / 2]}>
        <boxGeometry args={[roomParams.length, roomParams.height, wallThickness]} />
        <meshStandardMaterial color={wallColor} transparent opacity={0.2} roughness={0.8} />
      </mesh>
        </>
      )}
    </group>
  );
}

function StyleFurniture({ style }) {
  const positions = [
    [-1.5, 0, 0.5],
    [1.5, 0, 0.5],
    [0, 0, -1.2],
    [-2.2, 0, -1.5],
    [2.2, 0, -1.5],
    [0, 0, 1.8],
  ];

  return (
    <group>
      {style.furniture.map((item, index) => (
        <Float key={item + '-' + index} speed={1.5} rotationIntensity={0} floatIntensity={0.05} floatingRange={[-0.02, 0.02]}>
          <group position={positions[index % positions.length]}>
            <FurnitureByType type={item} />
          </group>
        </Float>
      ))}
    </group>
  );
}

function AutoRotateCamera({ isAutoRotating }) {
  const { camera } = useThree();
  const angle = useRef(0);

  useFrame((_, delta) => {
    if (isAutoRotating) {
      angle.current += delta * 0.25;
      const radius = 7;
      const height = 3.5;
      camera.position.x = Math.sin(angle.current) * radius;
      camera.position.z = Math.cos(angle.current) * radius;
      camera.position.y = height + Math.sin(angle.current * 0.5) * 0.5;
      camera.lookAt(0, 0.8, 0);
    }
  });

  return null;
}

function Scene3D({ currentStyle, roomParams, isAutoRotating, plan, viewMode }) {
  const showFurniture = useLayerStore((s) => (!s.soloId || s.soloId === 'furniture') && s.layers.furniture.visible);
  return (
    <Canvas
      shadows
      camera={{ position: [7, 3.5, 7], fov: 40 }}
      style={{ background: 'radial-gradient(ellipse at center, #1a1510 0%, #050505 100%)' }}
      gl={{ 
        preserveDrawingBuffer: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.2,
      }}
      dpr={[1, 2]}
    >
      <Suspense fallback={null}>
        <ambientLight intensity={0.3} />
        <directionalLight 
          position={[5, 8, 5]} 
          intensity={2.5} 
          castShadow 
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0001}
        />
        <pointLight position={[-3, 3, -3]} intensity={0.6} color="#ffaa44" distance={10} />
        <pointLight position={[3, 2, 3]} intensity={0.3} color="#ffffff" distance={8} />
        
        <Environment preset="apartment" background={false} environmentIntensity={0.8} />
        
        <CityEnvironment />
        <PlanScene plan={plan} />
        {showFurniture && <StyleFurniture style={currentStyle} />}
        {showFurniture && <RealFurniture />}
        
        <ContactShadows 
          position={[0, 0, 0]} 
          opacity={0.6} 
          scale={30} 
          blur={3} 
          far={6} 
          resolution={1024}
          color="#000000"
        />
        
        <EffectComposer disableNormalPass>
          <Bloom 
            intensity={0.4} 
            luminanceThreshold={0.85} 
            luminanceSmoothing={0.9} 
            mipmapBlur 
          />
          <SSAO 
            radius={0.4} 
            intensity={30} 
            bias={0.02} 
            samples={32}
          />
          <Vignette eskil={false} offset={0.2} darkness={0.6} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
        
        {viewMode === 'orbit' && <AutoRotateCamera isAutoRotating={isAutoRotating} />}
        {viewMode === 'orbit' && !isAutoRotating && (
          <OrbitControls 
            makeDefault 
            maxPolarAngle={Math.PI / 2.1} 
            minDistance={3} 
            maxDistance={15} 
            enableDamping 
            dampingFactor={0.05}
            rotateSpeed={0.5}
            zoomSpeed={0.8}
          />
        )}
        {viewMode === 'orbit' && <CameraKeys />}
        {viewMode === 'walk' && <FirstPerson plan={plan} />}
      </Suspense>
    </Canvas>
  );
}

export default function VisionShowroom() {
  const [currentStyleId, setCurrentStyleId] = useState(interiorStyles[0].id);
  const [isAutoRotating, setIsAutoRotating] = useState(false);
  const [hoveredStyle, setHoveredStyle] = useState(null);
  const [roomParams] = useState({ length: 6, width: 5, height: 2.8 });
  const [planId, setPlanId] = useState(floorPlans[0].id);
  const [viewMode, setViewMode] = useState('orbit');
  const plan = floorPlans.find((pl) => pl.id === planId) || floorPlans[0];
  const loadPlan = useProjectStore((s) => s.loadPlan);
  const revisionToggle = useRevisionStore((s) => s.toggle);
  const revisionActive = useRevisionStore((s) => s.active);
  useEffect(() => { loadPlan(plan); }, [plan, loadPlan]);
  useEffect(() => { loadPlan(plan); }, [plan, loadPlan]);

  const currentStyle = interiorStyles.find(s => s.id === currentStyleId) || interiorStyles[0];



  const handleStyleChange = (styleId) => {
    setCurrentStyleId(styleId);
  };

  const takeScreenshot = () => {
    const canvas = document.querySelector('canvas');
    if (canvas) {
      const link = document.createElement('a');
      link.download = 'vision-' + currentStyle.id + '-' + Date.now() + '.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    }
  };

  return (
    <div style={{ width: '100%', height: 'calc(100vh - 140px)', position: 'relative', borderRadius: '16px', overflow: 'hidden', border: '1px solid rgba(215, 168, 75, 0.12)', boxShadow: '0 0 60px rgba(0, 0, 0, 0.5)' }}>
      <div style={{ ...glassPanel, top: '28px', left: '28px', maxWidth: '340px' }}>
        <h2 style={{ margin: '0 0 10px', color: '#d7a84b', fontSize: '26px', fontWeight: '700', letterSpacing: '-0.5px' }}>4Solutions Vision</h2>
        <p style={{ margin: '0 0 18px', fontSize: '13px', opacity: 0.75, lineHeight: '1.6' }}>
          Выберите стиль интерьера и увидите свою будущую квартиру в кинематографичном 3D
        </p>
        
        <div style={{ marginBottom: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <span style={{ fontSize: '11px', opacity: 0.5, textTransform: 'uppercase', letterSpacing: '1px' }}>Текущий стиль</span>
            <span style={{ fontSize: '15px', color: '#d7a84b', fontWeight: '600' }}>{currentStyle.name}</span>
          </div>
          <p style={{ margin: '0 0 10px', fontSize: '12px', opacity: 0.65, fontStyle: 'italic', lineHeight: '1.5' }}>"{currentStyle.mood}"</p>
          <div style={{ background: 'linear-gradient(135deg, rgba(215, 168, 75, 0.12) 0%, rgba(215, 168, 75, 0.04) 100%)', borderRadius: '8px', padding: '10px 14px', fontSize: '12px', border: '1px solid rgba(215, 168, 75, 0.15)' }}>
            💰 Ориентировочный бюджет: <strong style={{ color: '#d7a84b', fontSize: '14px' }}>{currentStyle.budget}</strong>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px', marginTop: '14px' }}>
          <button 
            onClick={() => setIsAutoRotating(!isAutoRotating)}
            style={{ 
              flex: 1,
              background: isAutoRotating ? 'linear-gradient(135deg, rgba(215, 168, 75, 0.25) 0%, rgba(215, 168, 75, 0.1) 100%)' : 'rgba(215, 168, 75, 0.08)',
              border: '1px solid rgba(215, 168, 75, 0.35)',
              color: '#d7a84b',
              borderRadius: '8px',
              padding: '10px',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: '500',
              transition: 'all 0.3s cubic-bezier(0.19, 1, 0.22, 1)',
              boxShadow: isAutoRotating ? '0 0 20px rgba(215, 168, 75, 0.2)' : 'none',
            }}
            onMouseEnter={(e) => e.target.style.transform = 'translateY(-2px)'}
            onMouseLeave={(e) => e.target.style.transform = 'translateY(0)'}
          >
            {isAutoRotating ? '⏸ Стоп обзор' : '▶ Авто-обзор'}
          </button>
          <button 
            onClick={takeScreenshot}
            style={{ 
              flex: 1,
              background: 'rgba(215, 168, 75, 0.08)',
              border: '1px solid rgba(215, 168, 75, 0.35)',
              color: '#d7a84b',
              borderRadius: '8px',
              padding: '10px',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: '500',
              transition: 'all 0.3s cubic-bezier(0.19, 1, 0.22, 1)',
            }}
            onMouseEnter={(e) => e.target.style.transform = 'translateY(-2px)'}
            onMouseLeave={(e) => e.target.style.transform = 'translateY(0)'}
          >
            📸 Скриншот
          </button>
        </div>

        <button
          onClick={() => setViewMode(viewMode === 'orbit' ? 'walk' : 'orbit')}
          style={{
            width: '100%', marginTop: '10px',
            background: viewMode === 'walk' ? 'linear-gradient(135deg, rgba(215, 168, 75, 0.35) 0%, rgba(215, 168, 75, 0.15) 100%)' : 'rgba(215, 168, 75, 0.08)',
            border: '1px solid rgba(215, 168, 75, 0.35)',
            color: '#d7a84b', borderRadius: '8px', padding: '10px', cursor: 'pointer',
            fontSize: '12px', fontWeight: '600', transition: 'all 0.3s',
          }}
        >
          {viewMode === 'walk' ? '🛰 Выйти в обзор' : '🚶 Режим обозревателя'}
        </button>

        <button
          onClick={() => { revisionToggle(); if (!revisionActive) { const ls = useLayerStore.getState(); if (!ls.layers.engineering.visible) ls.toggleLayer('engineering'); } }}
          style={{
            width: '100%', marginTop: '10px',
            background: revisionActive ? 'linear-gradient(135deg, rgba(74, 144, 217, 0.35) 0%, rgba(74, 144, 217, 0.15) 100%)' : 'rgba(74, 144, 217, 0.08)',
            border: '1px solid rgba(74, 144, 217, 0.4)',
            color: '#7ab4e8', borderRadius: '8px', padding: '10px', cursor: 'pointer',
            fontSize: '12px', fontWeight: '600', transition: 'all 0.3s',
          }}
        >
          {revisionActive ? '🔍 Ревизия ВКЛ: кликните по стене' : '🔍 Режим ревизии'}
        </button>
      </div>

      <div style={{ ...glassPanel, top: '28px', right: '28px', width: '300px', maxHeight: 'calc(100% - 56px)', overflowY: 'auto' }}>
        <h3 style={{ margin: '0 0 14px', color: '#d7a84b', fontSize: '17px', fontWeight: '600' }}>Выберите стиль</h3>
        {interiorStyles.map(style => (
          <div
            key={style.id}
            onClick={() => handleStyleChange(style.id)}
            onMouseEnter={() => setHoveredStyle(style.id)}
            onMouseLeave={() => setHoveredStyle(null)}
            style={{
              ...styleCard,
              ...(currentStyleId === style.id ? styleCardActive : {}),
              ...(hoveredStyle === style.id && currentStyleId !== style.id ? { background: 'rgba(215, 168, 75, 0.1)', transform: 'translateX(-2px)' } : {}),
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <strong style={{ color: currentStyleId === style.id ? '#d7a84b' : '#d8c7a3', fontSize: '14px', fontWeight: '600' }}>{style.name}</strong>
              <div style={{ display: 'flex', gap: '5px' }}>
                <div style={{ width: '14px', height: '14px', borderRadius: '50%', background: style.colors.wall, border: '2px solid rgba(255,255,255,0.15)', boxShadow: '0 2px 8px rgba(0,0,0,0.3)' }} />
                <div style={{ width: '14px', height: '14px', borderRadius: '50%', background: style.colors.floor, border: '2px solid rgba(255,255,255,0.15)', boxShadow: '0 2px 8px rgba(0,0,0,0.3)' }} />
                <div style={{ width: '14px', height: '14px', borderRadius: '50%', background: style.colors.accent, border: '2px solid rgba(255,255,255,0.15)', boxShadow: '0 2px 8px rgba(0,0,0,0.3)' }} />
              </div>
            </div>
            <p style={{ margin: 0, fontSize: '11px', opacity: 0.55, lineHeight: '1.4' }}>{style.description}</p>
          </div>
        ))}

        <div style={{ marginTop: '18px', paddingTop: '14px', borderTop: '1px solid rgba(215, 168, 75, 0.15)' }}>
          <p style={{ margin: 0, fontSize: '11px', opacity: 0.45, lineHeight: '1.6' }}>
            💡 Орбита: мышь - вращать, колесо - зум. Обозреватель: тяните мышью - смотреть, WASD - ходить.
          </p>
        </div>
      </div>

      <div style={{ ...glassPanel, bottom: '28px', left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: '20px', alignItems: 'center', padding: '16px 24px' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '22px', fontWeight: '700', color: '#d7a84b', letterSpacing: '-0.5px' }}>{currentStyle.name}</div>
          <div style={{ fontSize: '11px', opacity: 0.55, marginTop: '2px' }}>{currentStyle.description}</div>
        </div>
        <div style={{ width: '1px', height: '36px', background: 'linear-gradient(180deg, transparent 0%, rgba(215, 168, 75, 0.4) 50%, transparent 100%)' }} />
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '11px', opacity: 0.5, textTransform: 'uppercase', letterSpacing: '1px' }}>Бюджет</div>
          <div style={{ fontSize: '17px', fontWeight: '600', color: '#d7a84b', marginTop: '2px' }}>{currentStyle.budget}</div>
        </div>
        <div style={{ width: '1px', height: '36px', background: 'linear-gradient(180deg, transparent 0%, rgba(215, 168, 75, 0.4) 50%, transparent 100%)' }} />
        <button
          style={{
            background: 'linear-gradient(135deg, #d7a84b 0%, #c8963e 50%, #b8862e 100%)',
            border: 'none',
            color: '#080808',
            borderRadius: '10px',
            padding: '12px 24px',
            cursor: 'pointer',
            fontSize: '13px',
            fontWeight: '700',
            transition: 'all 0.3s cubic-bezier(0.19, 1, 0.22, 1)',
            boxShadow: '0 4px 20px rgba(215, 168, 75, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.3)',
            letterSpacing: '0.3px',
          }}
          onMouseEnter={(e) => { e.target.style.transform = 'translateY(-3px) scale(1.02)'; e.target.style.boxShadow = '0 8px 30px rgba(215, 168, 75, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.4)'; }}
          onMouseLeave={(e) => { e.target.style.transform = 'translateY(0) scale(1)'; e.target.style.boxShadow = '0 4px 20px rgba(215, 168, 75, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.3)'; }}
        >
          ✨ Хочу так же → Заявка менеджеру
        </button>
      </div>

      <LayersPanel />

      <EstimatePanel />

      <EngineeringLegend />

      <ToolsPanel />

      <EstimatePanel />

      <EngineeringLegend />

      <ToolsPanel />

      <PlanSelector currentId={planId} onSelect={setPlanId} />

      <Scene3D currentStyle={currentStyle} roomParams={roomParams} isAutoRotating={isAutoRotating} plan={plan} viewMode={viewMode} />
    </div>
  );
}