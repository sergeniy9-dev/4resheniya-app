import {useMemo,useEffect} from 'react';
import * as THREE from 'three';

// Inspection offsets/opening never enter saved geometry or material quantities.
function Surface({points,color,userData}){
 const geometry=useMemo(()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();return g;},[points]);
 useEffect(()=>()=>geometry.dispose(),[geometry]);
 return <mesh geometry={geometry} userData={userData}><meshStandardMaterial color={color} side={THREE.DoubleSide} roughness={.85}/></mesh>;
}
export default function ShowerWetNodeScene({s,report:r,inspection=false}){
 if(!r.configured||r.errors.length||!r.placement.valid)return null;
 const n=s.wetNode,d=r.drain,y=(x,z)=>r.hydroMm/1000+z*s.slopePercent/100;
 const surface=(minX,minZ,maxX,maxZ,color,key,offset=0)=><Surface key={key} points={[[minX,y(minX,minZ)+offset,minZ],[maxX,y(maxX,minZ)+offset,minZ],[maxX,y(maxX,maxZ)+offset,maxZ],[minX,y(minX,maxZ)+offset,maxZ]]} color={color} userData={{wetNodeSurface:key}}/>;
 const sx=d?.lengthM/2,sz=d?.widthM/2;
 return <group userData={{showerWetNodeId:s.id}}>
  {inspection&&<>
   {d?<>{surface(0,0,s.widthM,d.cz-sz,'#407f95','floor-near')}{surface(0,d.cz+sz,s.widthM,s.depthM,'#407f95','floor-far')}{surface(0,d.cz-sz,d.cx-sx,d.cz+sz,'#407f95','floor-left')}{surface(d.cx+sx,d.cz-sz,s.widthM,d.cz+sz,'#407f95','floor-right')}</>:surface(0,0,s.widthM,s.depthM,'#407f95','floor')}
   {r.upstands.map(e=>{
    if(n.heightMm===null)return null;
    const a=[e.a.x-s.x,e.a.z-s.z],b=[e.b.x-s.x,e.b.z-s.z],height=(n.heightMm+s.adhesiveMm+s.tileMm)/1000;
    const inward={near:[0,.002],far:[0,-.002],left:[.002,0],right:[-.002,0]}[e.key];
    const points=[[a[0]+inward[0],y(...a),a[1]+inward[1]],[b[0]+inward[0],y(...b),b[1]+inward[1]],[b[0]+inward[0],y(...b)+height,b[1]+inward[1]],[a[0]+inward[0],y(...a)+height,a[1]+inward[1]]];
    return <Surface key={e.key} points={points} color="#4d98b0" userData={{wetUpstand:e.key}}/>;
   })}
   {r.upstands.map(e=>{
    if(n.bandFloorMm===null||n.bandWallMm===null)return null;
    const leg=n.bandFloorMm/1000,h=n.bandWallMm/1000,a=[e.a.x-s.x,e.a.z-s.z],b=[e.b.x-s.x,e.b.z-s.z],dir={near:[0,1],far:[0,-1],left:[1,0],right:[-1,0]}[e.key],u=[a[0]+dir[0]*leg,a[1]+dir[1]*leg],v=[b[0]+dir[0]*leg,b[1]+dir[1]*leg];
    return <group key={'band-'+e.key} userData={{wetBand:e.key}}><Surface color="#87c6d3" points={[[a[0],y(...a)+.0003,a[1]],[b[0],y(...b)+.0003,b[1]],[v[0],y(...v)+.0003,v[1]],[u[0],y(...u)+.0003,u[1]]]}/><Surface color="#87c6d3" points={[[a[0]+dir[0]*.0025,y(...a),a[1]+dir[1]*.0025],[b[0]+dir[0]*.0025,y(...b),b[1]+dir[1]*.0025],[b[0]+dir[0]*.0025,y(...b)+h,b[1]+dir[1]*.0025],[a[0]+dir[0]*.0025,y(...a)+h,a[1]+dir[1]*.0025]]}/></group>;
   })}
   {d&&<>
    <mesh position={[d.cx,(d.bodyTopMm+d.bodyBottomMm)/2000,d.cz]} userData={{wetDrainBody:s.id}}><boxGeometry args={[d.lengthM,(d.bodyTopMm-d.bodyBottomMm)/1000,d.widthM]}/><meshStandardMaterial color="#657b85" roughness={.6} metalness={.7}/></mesh>
    {surface(d.bounds.minX,d.bounds.minZ,d.bounds.maxX,d.cz-sz,'#78acb4','flange-near',.0006)}{surface(d.bounds.minX,d.cz+sz,d.bounds.maxX,d.bounds.maxZ,'#78acb4','flange-far',.0006)}{surface(d.bounds.minX,d.cz-sz,d.cx-sx,d.cz+sz,'#78acb4','flange-left',.0006)}{surface(d.cx+sx,d.cz-sz,d.bounds.maxX,d.cz+sz,'#78acb4','flange-right',.0006)}
   </>}
  </>}
  {d&&!inspection&&<mesh position={[d.cx,d.bodyTopMm/1000+.002,d.cz]} userData={{wetDrainGrate:s.id}}><boxGeometry args={[d.lengthM,.004,d.widthM]}/><meshStandardMaterial color="#6b7e84" metalness={.8} roughness={.3}/></mesh>}
 </group>;
}
