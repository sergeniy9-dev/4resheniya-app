import {useMemo,useEffect} from 'react';
import * as THREE from 'three';
import {showerSection} from './showerAssembly.js';
import {showerFloorReference,showerWithinRoom} from './showerPlacement.js';
import {showerWetNodeReport} from './showerWetNode.js';
import ShowerWetNodeScene from './ShowerWetNodeScene.jsx';
import {drainEnvelopeReport} from './showerDrainEnvelope.js';
import ShowerDrainEnvelopeScene from './ShowerDrainEnvelopeScene.jsx';
import {createFloorMaterialMaps} from './floorMaterialMaps.js';
const colors=['#969286','#b5aa92','#4c8e88','#c8c0ab','#dfd5bf'];
function Layer({s,layer,index,tile}){
 const tileEnabled=!!tile;
 const maps=useMemo(()=>tileEnabled ? createFloorMaterialMaps('tile',tile) : null,
   [tileEnabled,tile?.widthMm,tile?.heightMm,tile?.jointMm,tile?.pattern,tile?.rotationDeg]);
 useEffect(()=>()=>maps?.dispose(),[maps]);
 const tiled=!!maps;
 const geometry=useMemo(()=>{
  const low=layer.bottomMm/1000,high=layer.topMm/1000,rise=layer.riseMm/1000,bottomRise=index>1?rise:0;
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute([0,low,0,s.widthM,low,0,s.widthM,low+bottomRise,s.depthM,0,low+bottomRise,s.depthM,0,high,0,s.widthM,high,0,s.widthM,high+rise,s.depthM,0,high+rise,s.depthM],3));
  g.setIndex([0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7]);
  if(tiled){
   // Match the surrounding floor UVs so joints continue across the threshold.
   const uvs=[s.x,-s.z,s.x+s.widthM,-s.z,s.x+s.widthM,-s.z-s.depthM,s.x,-s.z-s.depthM];
   g.setAttribute('uv',new THREE.Float32BufferAttribute([...uvs,...uvs],2));
   g.addGroup(0,6,0);
   g.addGroup(6,6,1);
   g.addGroup(12,24,0);
  }
  g.computeVertexNormals();
  return g;
 },[s.x,s.z,s.widthM,s.depthM,layer.bottomMm,layer.topMm,layer.riseMm,index,tiled]);
 useEffect(()=>()=>geometry.dispose(),[geometry]);
 return <mesh geometry={geometry} receiveShadow castShadow>
  {tiled
   ? <><meshStandardMaterial attach="material-0" color={colors[index]} roughness={.9} side={THREE.DoubleSide}/>
     <meshStandardMaterial attach="material-1" map={maps.map} bumpMap={maps.bumpMap} bumpScale={.0003} roughnessMap={maps.roughnessMap} roughness={.95} side={THREE.DoubleSide}/></>
   : <meshStandardMaterial color={colors[index]} roughness={index===4?.55:.9} side={THREE.DoubleSide}/>}
 </mesh>;
}
function Transition({s,section,placement}) {
 const geometry=useMemo(()=>{
  const g=new THREE.BufferGeometry(),vertices=[],flat=(placement.roomFinishedMm-placement.referenceMm)/1000;
  const corners=[[0,0],[s.widthM,0],[s.widthM,s.depthM],[0,s.depthM]];
  for(let i=0;i<4;i++){
   const a=corners[i],b=corners[(i+1)%4],ha=section.lowMm/1000+a[1]*s.slopePercent/100,hb=section.lowMm/1000+b[1]*s.slopePercent/100;
   if(Math.max(Math.abs(ha-flat),Math.abs(hb-flat))<1e-7)continue;
   const points=[[a,ha],[b,hb]];
   if((ha-flat)*(hb-flat)<0){const t=(flat-ha)/(hb-ha);points.splice(1,0,[[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],flat]);}
   for(let j=1;j<points.length;j++){
    const [p,hp]=points[j-1],[q,hq]=points[j];
    vertices.push(p[0],flat,p[1],q[0],flat,q[1],q[0],hq,q[1],p[0],flat,p[1],q[0],hq,q[1],p[0],hp,p[1]);
   }
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.computeVertexNormals();return g;
 },[s.widthM,s.depthM,s.slopePercent,section.lowMm,placement.roomFinishedMm,placement.referenceMm]);
 useEffect(()=>()=>geometry.dispose(),[geometry]);
 // Exposed face of the existing constructions, not an invented threshold/product.
 return <mesh geometry={geometry} userData={{showerFloorTransition:s.id}}><meshStandardMaterial color="#b5aa92" roughness={.95} side={THREE.DoubleSide}/></mesh>;
}
export default function ShowerAssemblyScene({items,onSelect,surfaceFinishes=[],rooms,height,walls,openings,routes=[],inspectionId='',explodedSurfaceId=''}) {
 return (items||[]).map(s=>{
  const placement=showerFloorReference(s,surfaceFinishes);
  if(!placement.valid||(placement.replacement&&rooms&&!showerWithinRoom(s,rooms.find(r=>r.surfaceId===s.surfaceId))))return null;
  const section=showerSection(s,placement.referenceMm);
  const finish=surfaceFinishes.find(item=>item.surfaceId===s.surfaceId);
  const tile=placement.replacement&&finish?.covering==='tile' ? finish.tile || {} : null;
  const node=showerWetNodeReport(s,{surfaceFinishes,floorSurfaces:rooms,height,walls,openings}),inspection=inspectionId===s.id&&(node.configured||!!s.drainEnvelope)&&node.errors.length===0;
  const exploded = explodedSurfaceId === s.surfaceId && !inspection;
  const envelope=s.drainEnvelope?drainEnvelopeReport(s,{surfaceFinishes,floorSurfaces:rooms,height,walls,openings,routes},section.outlet):null;
  return <group key={s.id} position={[s.x,placement.originY+placement.referenceMm/1000,s.z]} userData={{selectionTarget:{type:'floor',id:s.surfaceId},showerAssemblyId:s.id}} onClick={e=>{e.stopPropagation();onSelect?.({type:'floor',id:s.surfaceId});}}>
   {(!inspection||!node.configured)&&section.layers.filter(l=>l.topMm>l.bottomMm||l.riseMm>0).map((l,visibleIndex)=>
     <group key={l.key} position={[0,exploded?visibleIndex*.12:0,0]} userData={{showerExplodedLayer:exploded?l.key:undefined}}>
       <Layer s={s} layer={l} index={section.layers.indexOf(l)} tile={l.key==='tileMm'?tile:null}/>
     </group>)}
   {placement.replacement&&!exploded&&<Transition s={s} section={section} placement={placement}/>}
   {!exploded&&<ShowerWetNodeScene s={s} report={node} inspection={inspection}/>}
   {inspection&&<ShowerDrainEnvelopeScene report={envelope} origin={[s.x,placement.originY+placement.referenceMm/1000,s.z]}/>}
   {(!node.configured||node.errors.length||!node.drain)&&(!inspection||!node.configured)&&<mesh position={[s.widthM/2,section.lowMm/1000+.002,.035]}><boxGeometry args={[s.widthM,.004,.07]}/><meshStandardMaterial color="#59666a" metalness={.8} roughness={.3}/></mesh>}
   {!exploded&&<mesh position={[s.widthM,section.lowMm/1000+.9,s.depthM/2]}><boxGeometry args={[.008,1.8,s.depthM]}/><meshStandardMaterial color="#b6d5de" transparent opacity={.22} roughness={.1} depthWrite={false}/></mesh>}
  </group>;
 });
}
