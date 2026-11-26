import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { WallWithOpenings } from './WallWithOpenings.jsx';

export default function WallLayersPreview({wall, height, openings}) {
  const length = Math.hypot(wall.x2-wall.x1, wall.z2-wall.z1);
  const centered = {...wall,x1:0,z1:-length/2,x2:0,z2:length/2};
  const gap = .3;
  const span = Math.max(length,height,(wall.construction?.layers.length || 3)*gap);
  return <figure className="wmc-layer-preview" data-testid="wall-layers-preview">
    <div><Canvas frameloop="demand" dpr={[1,1.5]} camera={{position:[span*1.35,height*.85+span*.55,span*1.05],fov:39}}>
      <color attach="background" args={['#252d30']}/>
      <ambientLight intensity={1.65}/>
      <directionalLight position={[4,8,3]} intensity={2.1}/>
      <WallWithOpenings wall={centered} height={height} openings={openings} explodeGap={gap}/>
      <OrbitControls target={[0,height/2,0]} makeDefault enablePan={false} minDistance={.4} maxDistance={span*5}/>
    </Canvas></div>
    <figcaption>Зазоры между слоями увеличены для осмотра.</figcaption>
  </figure>;
}
