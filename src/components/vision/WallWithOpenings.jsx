import { useMemo } from 'react';
import {cutWallParts} from './wallInspectionCut.js';
import {wallSolidParts} from './planGeometry.js';
import { Edges } from '@react-three/drei';
import WallFinishMaterial from './WallFinishMaterial.jsx';
import { WALL_MATERIALS } from '../../data/openingTypes';
import { useRevisionStore } from '../../store/useRevisionStore';
import {wallConstructionSection} from './wallConstruction.js';
import PartitionFrameView from './PartitionFrameView.jsx';
import {planningWallMaps,metricWallUV} from './planningWallMaps.js';
import WindowOpeningFrames from './WindowOpeningFrames.jsx';

export function WallWithOpenings({ wall, openings, height = 2.7, ghost = false, selected = false, onSelect, finishColor, finishFaces = [], inspectionWindow = null, removeInsulation=false, displayHeight=null, architectural=false, explodeGap=0, frameOnly=false, fastenerFilter='all', frameDetails }) {
  const mat = WALL_MATERIALS[wall.material || 'concrete'];
  const revActive = useRevisionStore((s) => s.active);
  const revWall = useRevisionStore((s) => s.wallId);
  const selectWall = useRevisionStore((s) => s.selectWall);
  const isRev = revActive && revWall === wall.id;

  const segments = useMemo(() => {
    const dx = wall.x2 - wall.x1;
    const dz = wall.z2 - wall.z1;
    const length = Math.sqrt(dx * dx + dz * dz);
    const angle = Math.atan2(dx, dz);
    const cx = (wall.x1 + wall.x2) / 2;
    const cz = (wall.z1 + wall.z2) / 2;

    const parts = wallSolidParts(wall, openings || [], height);
    return { parts:cutWallParts(parts,inspectionWindow), length, angle, cx, cz, thickness: wall.thickness || mat.thickness };
  }, [wall, openings, height, mat, inspectionWindow]);
  const displayParts=useMemo(()=>displayHeight===null?segments.parts:segments.parts.map(p=>({...p,h:Math.min(p.h,displayHeight-p.y)})).filter(p=>p.h>.001),[segments,displayHeight]);
  const textures=architectural?planningWallMaps(finishColor?'gkl':wall.material):{};

  return (
    <group position={[segments.cx, 0, segments.cz]} rotation={[0, segments.angle, 0]}>
      {!explodeGap&&<WindowOpeningFrames wall={wall} openings={openings} height={height} displayHeight={architectural&&displayHeight!==null?Math.min(height,displayHeight+.65):displayHeight} ghost={ghost||isRev} onSelect={onSelect}/>}
      {!frameOnly&&!explodeGap&&displayParts.map((p, i) => (
        <mesh key={i} userData={{wallGeometryId:wall.id,planningWall:architectural?wall.id:undefined,modelHeight:height,displayHeight:displayHeight??height}} position={[0, p.y + p.h / 2, (p.from + p.to) / 2 - segments.length / 2]} castShadow receiveShadow onClick={(e) => { if (onSelect || revActive) { e.stopPropagation(); if (onSelect) onSelect(wall.id, { point:e.point, pointer:e.nativeEvent }); else selectWall(wall.id); } }}>
          <boxGeometry args={[segments.thickness, p.h, p.to - p.from]} onUpdate={g=>{if(architectural)metricWallUV(g,(p.from+p.to)/2);}} />
          <meshStandardMaterial map={textures.map} bumpMap={textures.bumpMap} bumpScale={finishColor?.0002:.001} color={finishColor || mat.color} roughness={0.92} transparent={isRev || ghost} opacity={isRev ? 0.22 : ghost ? (wall.frameAssembly?.025:.16) : 1} depthWrite={!ghost && !isRev} />
          {selected && <Edges scale={1.004} threshold={15} color="#e3b65f"/>}
        </mesh>
      ))}
      {(frameOnly || ghost || inspectionWindow || explodeGap > 0) && wall.frameAssembly && <PartitionFrameView wall={wall} height={height} openings={openings} selected={selected&&!inspectionWindow}
        xray={frameOnly||ghost} inspectionWindow={inspectionWindow} removeInsulation={removeInsulation} explodeGap={explodeGap} fastenerFilter={fastenerFilter} frameDetails={frameDetails}/>}
      {(ghost || explodeGap > 0) && wall.construction && wallConstructionSection(wall,height,openings).rows.flatMap((layer,index,rows)=>segments.parts.map((p,i)=><mesh key={`layer-${layer.id}-${i}`} position={[(layer.bottomMm+layer.topMm)/2000+(index-(rows.length-1)/2)*explodeGap,p.y+p.h/2,(p.from+p.to)/2-segments.length/2]} onClick={e=>{if(onSelect){e.stopPropagation();onSelect(wall.id,{point:e.point, pointer:e.nativeEvent});}}}>
        <boxGeometry args={[layer.thicknessMm/1000,p.h,p.to-p.from]}/>
        <meshStandardMaterial color={['#8da9ba','#d6c7a9','#a6b8a2','#b4a6c3'][index%4]} transparent={!explodeGap} opacity={explodeGap?1:.25} depthWrite={Boolean(explodeGap)}/>
        <Edges color={explodeGap?'#435158':'#8da9ba'}/>
      </mesh>))}
      {finishFaces.flatMap(face => displayParts.map((part, index) => {
        const from = Math.max(face.from, part.from), to = Math.min(face.to, part.to);
        const y0 = Math.max(part.y, face.bottomM || 0), y1 = Math.min(part.y + part.h, face.heightM ?? height);
        if (to - from <= .001 || y1 - y0 <= .001) return null;
        return <mesh key={`${face.id}-${face.zone||'all'}-${index}`} userData={{wallFinishFaceId:face.id,wallFinishZone:face.zone,bottomM:y0,topM:y1}} position={[-face.side * (segments.thickness / 2 + .002), (y0 + y1) / 2, (from + to) / 2 - segments.length / 2]} rotation={[0, face.side > 0 ? -Math.PI / 2 : Math.PI / 2, 0]} onClick={e => { if (onSelect) { e.stopPropagation(); onSelect(wall.id, {point:e.point, pointer:e.nativeEvent}); } }}>
          <planeGeometry args={[to - from, y1 - y0]}/><WallFinishMaterial face={face} width={to-from} height={y1-y0} from={from} bottom={y0}/>
        </mesh>;
      }))}
    </group>
  );
}
