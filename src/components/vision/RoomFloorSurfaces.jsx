import { useMemo, useEffect } from 'react';
import {createFloorMaterialMaps} from './floorMaterialMaps.js';
import {floorDoorways,jointSignature} from './floorDoorways.js';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import RoomConstructionLayers, {roomConstructionSection} from './RoomConstructionLayers.jsx';
import {floorSceneHeight,surfaceFloorLevels,floorJointLevelSignature,FLOOR_SCENE_ORIGIN_Y} from './floorElevation.js';
import {roomFloorRegions} from './roomFloorRegions.js';
import {polygonStrictlyContains} from './polygonGeometry.js';
const NO_SHOWERS=[];
const NO_HOLES=[];

import {
  floorHeatingPath,
} from './floorHeating.js';

import {
  FLOOR_COVERINGS,
  roomFloorHoles,
} from './surfaceCommands.js';

function Floor({
  room,
  holes=NO_HOLES,
  covering,
  overview,
  finish,
  heating,
  selected,
  onSelect,
  showHeating,
  inspection,
  inspectionLayerId,
  selectionTarget,
  showers=NO_SHOWERS,
}) {
  const regions=useMemo(()=>roomFloorRegions(room,showers,finish?.construction),[room,showers,finish?.construction]);
  const section = useMemo(() => inspection ? roomConstructionSection(room,finish?.construction,showers) : null,[inspection,room,finish?.construction,showers]);
  const floorY=floorSceneHeight(finish?.construction);
  const heatingPath =
    useMemo(
      () =>
        floorHeatingPath(
          room,
          heating
        ),
      [
        room,
        heating,
      ]
    );

  const geometry =
    useMemo(
      () => regions.contours.map(contour=>{
        const shape =
          new THREE.Shape();

        contour.forEach(
          (p, i) =>
            i
              ? shape.lineTo(
                  p.x,
                  -p.z
                )
              : shape.moveTo(
                  p.x,
                  -p.z
                )
        );

        shape.closePath();
        for(const hole of holes){
          if(polygonStrictlyContains(contour,hole))shape.holes.push(new THREE.Path(hole.map(p=>new THREE.Vector2(p.x,-p.z))));
        }

        return shape;
      }),
      [regions,holes]
    );

  const materialMaps = useMemo(() => createFloorMaterialMaps(covering,finish?.tile),[covering,finish?.tile?.widthMm,finish?.tile?.heightMm,finish?.tile?.jointMm,finish?.tile?.pattern,finish?.tile?.rotationDeg]);
  useEffect(()=>()=>materialMaps?.dispose(),[materialMaps]);

  return (
    <group>
      {section ? <RoomConstructionLayers room={room} section={section} offsetY={floorY} mode={inspection} exploded={inspection === 'exploded'} layerId={inspectionLayerId} covering={covering} tile={finish?.tile} onSelect={onSelect}/> : <mesh receiveShadow
        userData={{ floorSurfaceId:room.surfaceId,selectionTarget: selectionTarget || { type: 'floor', id: room.surfaceId, label: room.name } }}
        rotation={[
          -Math.PI / 2,
          0,
          0,
        ]}
        position={[
          0,
          floorY,
          0,
        ]}
        onClick={
          event => {
            event.stopPropagation();

            onSelect({
              type:
                'floor',
              id:
                room.surfaceId,
            });
          }
        }
      >
        <shapeGeometry
          args={[
            geometry,
          ]}
        />

        <meshStandardMaterial
          map={materialMaps?.map}
          bumpMap={materialMaps?.bumpMap}
          bumpScale={covering==='board'?.0005:.0003}
          roughnessMap={materialMaps?.roughnessMap}
          roughness={.95}
          color={
            materialMaps ? '#ffffff' : FLOOR_COVERINGS[
              covering
            ]?.color ||
            (overview?'#ccc2b3':'#9fa6a1')
          }
          side={
            THREE.DoubleSide
          }
        />
      </mesh>}
      {selected&&(inspection||selectionTarget?.type==='floor-joint')&&<Line points={[...room.contour,room.contour[0]].map(p=>[p.x,floorY+.003,p.z])} color="#dfba76" lineWidth={1} raycast={()=>null}/>}

      {showHeating &&
        heating &&
        heatingPath.points
          .length > 1 && (
          <Line
            points={heatingPath.points.map(p=>[p[0],p[1]+floorY-FLOOR_SCENE_ORIGIN_Y,p[2]])}
            color={
              heating.type ===
              'water'
                ? '#4bb3e0'
                : '#f07835'
            }
            lineWidth={
              selected
                ? 4
                : 2
            }
            depthTest={
              false
            }
            renderOrder={
              20
            }
          />
        )}
    </group>
  );
}

export default function RoomFloorSurfaces({
  rooms,
  openCourtyards=NO_HOLES,
  overview=false,
  finishes,
  heatingZones = [],
  selection,
  onSelect,
  showHeating = false,
  inspectionSurfaceId = '',
  inspectionMode = 'assembled',
  inspectionLayerId = '',
  floorStudy = null,
  walls = [],
  openings = [],
  joints = [],
  showers=NO_SHOWERS,
}) {
  const holesByRoom=useMemo(()=>roomFloorHoles(rooms,openCourtyards),[rooms,openCourtyards]);
  return <>{rooms.filter(room=>!floorStudy?.isolateSurfaceId||room.surfaceId===floorStudy.isolateSurfaceId).map(
    room => {
      const finish =
        finishes.find(
          item =>
            item.surfaceId ===
            room.surfaceId
        );

      const heating =
        heatingZones.find(
          zone =>
            zone.surfaceId ===
            room.surfaceId
        );

      return (
        <Floor
          key={
            room.surfaceId
          }
          room={room}
          holes={holesByRoom.get(room.id)}
          showers={showers}
          inspection={floorStudy?.surfaceIds.includes(room.surfaceId)?floorStudy.mode==='finish'?null:floorStudy.mode==='rough'?'stages':floorStudy.mode:inspectionSurfaceId === room.surfaceId ? inspectionMode : null}
          inspectionLayerId={floorStudy?.surfaceIds.includes(room.surfaceId)&&floorStudy.mode==='rough'?finish?.construction?.layers.find(l=>l.role==='screed')?.id||'':inspectionSurfaceId === room.surfaceId ? inspectionLayerId : ''}
          showHeating={
            showHeating
          }
          heating={
            heating
          }
          covering={
            finish
              ?.covering
          }
          finish={finish}
          overview={overview}
          selected={
            selection?.type ===
              'floor' &&
            selection.id ===
              room.surfaceId
          }
          onSelect={
            onSelect
          }
        />
      );
    }
  )}{floorDoorways({walls,openings,floorSurfaces:rooms}).map(joint=><group key={joint.id} userData={{selectionTarget:{type:'floor-joint',id:joint.id,label:'Стык покрытий в проёме'}}}>
    {(()=>{if(floorStudy?.isolateSurfaceId)return null;const levels=joint.sides.map(side=>surfaceFloorLevels(side.room.surfaceId,finishes));const low=Math.min(...levels.map(l=>l.finishedMm))/1000+FLOOR_SCENE_ORIGIN_Y,high=Math.max(...levels.map(l=>l.finishedMm))/1000+FLOOR_SCENE_ORIGIN_Y;const config=joints.find(j=>j.openingId===joint.openingId);const target={type:'floor-joint',id:joint.id};
      const step=high-low>.000001?<mesh userData={{selectionTarget:target,floorLevelStep:joint.id}} position={[(joint.start.x+joint.end.x)/2,(high+low)/2,(joint.start.z+joint.end.z)/2]} rotation={[0,-Math.atan2(joint.end.z-joint.start.z,joint.end.x-joint.start.x),0]} onClick={e=>{e.stopPropagation();onSelect(target);}}><boxGeometry args={[joint.widthM,high-low,.001]}/><meshStandardMaterial color="#8a867b" roughness={.95}/></mesh>:null;
      if(!config||config.solution==='continuous'||config.signature!==jointSignature(joint)||config.widthMm>joint.depthM*1000||
        (levels.some(l=>l.explicit)||config.levelSignature!==undefined)&&config.levelSignature!==floorJointLevelSignature(joint,finishes))return step;
      const height=Math.max(.001,config.heightMm/1000);
      return <>{step}<mesh position={[(joint.start.x+joint.end.x)/2,high+.001+height/2,(joint.start.z+joint.end.z)/2]} rotation={[0,-Math.atan2(joint.end.z-joint.start.z,joint.end.x-joint.start.x),0]} userData={{selectionTarget:{type:'floor-joint',id:joint.id}}} onClick={e=>{e.stopPropagation();onSelect({type:'floor-joint',id:joint.id});}}><boxGeometry args={[joint.widthM,height,config.widthMm/1000]}/><meshStandardMaterial color={config.color} metalness={['profile','threshold'].includes(config.solution)?.65:0} roughness={.55}/></mesh></>;
    })()}
    {joint.sides.filter(side=>!floorStudy?.isolateSurfaceId||side.room.surfaceId===floorStudy.isolateSurfaceId).map((side,index)=>{
      const finish=finishes.find(f=>f.surfaceId===side.room.surfaceId);
      const study=floorStudy?.surfaceIds.includes(side.room.surfaceId)?floorStudy:null;
      return <Floor key={index} room={{...side.room,area:joint.areaM2/2,contour:side.contour}} inspection={study&&study.mode!=='finish'?study.mode==='rough'?'stages':study.mode:null} inspectionLayerId={study?.mode==='rough'?finish?.construction?.layers.find(l=>l.role==='screed')?.id||'':''} selectionTarget={{type:'floor-joint',id:joint.id,label:'Стык покрытий в проёме'}} finish={finish} covering={finish?.covering} selected={selection?.type==='floor-joint'&&selection.id===joint.id} onSelect={()=>onSelect(study?{type:'floor',id:side.room.surfaceId}:{type:'floor-joint',id:joint.id})} showHeating={false}/>;
    })}
  </group>)}</>;
}
