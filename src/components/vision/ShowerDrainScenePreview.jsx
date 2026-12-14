import {Line} from '@react-three/drei';
import ShowerDrainEnvelopeScene from './ShowerDrainEnvelopeScene.jsx';

export default function ShowerDrainScenePreview({proposal}) {
 const points=proposal?.route?.points;
 if(!points || points.length<2 || !points.every(p=>p.every(Number.isFinite)))return null;
 const color=proposal.valid?'#83c99e':'#ef9c91';
 return <group userData={{showerDrainPreview:true}}>
  {proposal.draft?.drainEnvelope&&<ShowerDrainEnvelopeScene report={proposal.envelope}/>}
  <Line points={points} color={color} lineWidth={3} transparent opacity={1} depthTest={false} depthWrite={false} renderOrder={1000} raycast={()=>null}/>
  {[points[0],points.at(-1)].map((point,i)=><mesh key={i} position={point} renderOrder={1001} raycast={()=>null}><sphereGeometry args={[.025,12,8]}/><meshBasicMaterial color={i? '#e6d7ba':color} transparent opacity={1} depthTest={false} depthWrite={false}/></mesh>)}
 </group>;
}
