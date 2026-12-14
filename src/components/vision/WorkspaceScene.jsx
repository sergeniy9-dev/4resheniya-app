import RouteCursor from './RouteCursor.jsx';
import PlacementMarquee from './PlacementMarquee.jsx';
import PlacementTools from './PlacementTools.jsx';
import {waterRouteFlowVisible} from './hydraulicProject.js';
import {AssemblyCursor,AssemblyGhost} from './AssemblyCursor.jsx';
import { Component, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, Line, OrbitControls } from '@react-three/drei';
import {createPortal} from 'react-dom';
import * as THREE from 'three';
import { WallWithOpenings } from './WallWithOpenings';
import OperationalDoors from './OperationalDoors.jsx';
import RenovationPlanOverlay from './RenovationPlanOverlay.jsx';
import ClimateAirView from './ClimateAirView.jsx';
import {airTerminals,selectedAirTerminal,terminalCeilingInspection} from './airExperienceModel.js';
import {partitionFrameLayout} from './partitionFrame.js';
import Neighborhood from './Neighborhood';
import { atmosphere } from './worldAtmosphere';
import ElectricalDevices from './ElectricalDevices';
import { cabinetBranches, connectionIssues, electricalLineState, lightingState } from './electricalModel';
import { systemFor } from './workspaceModel';
import { ceilingContour } from './ceilingSystem.js';
import { wallFinishFaceAtScenePoint, wallFinishFaces } from './wallFinishFaces.js';
import {wallFinishIntervals} from './wallFinishElevation.js';
import RoomFloorSurfaces from './RoomFloorSurfaces.jsx';
import ShowerAssemblyScene from './ShowerAssemblyScene.jsx';
import ShowerDrainScenePreview from './ShowerDrainScenePreview.jsx';
import {surfaceFloorLevels} from './floorElevation.js';
import EquipmentScene from './EquipmentScene.jsx';
import BaseboardScene from './BaseboardScene.jsx';
import { CameraKeys } from './CameraKeys.jsx';
import { FirstPerson } from './FirstPerson.jsx';
import FirstPersonInteraction from './FirstPersonInteraction.jsx';
import { InspectionHands, MeterOnTable, WalkInspectionPanel, useWalkInspection } from './WalkInspection.jsx';
import { INSPECTION_FRIDGE_ID, INSPECTION_TABLE_ID, meterOnTable } from './walkInspection.js';
import {useSceneTouch} from './sceneInput.js';
import { equipmentDimensions } from './equipmentModel.js';
import EquipmentMove3D from './EquipmentMove3D.jsx';
import EquipmentPlacementPreview from './EquipmentPlacementPreview.jsx';
import { routeVisibleInInstallationView } from './routeVisibility.js';
import RouteEmbeddingOverlay, {EmbeddingControls} from './RouteEmbeddingOverlay.jsx';
import FloorRouteBindingScene from './FloorRouteBindingScene.jsx';
import FloorMountSectionScene from './FloorMountSectionScene.jsx';
import {floorMountInspection} from './floorMountInspection.js';
import {inspectionCut} from './wallInspectionCut.js';
import AssemblyNodePreview from './AssemblyNodePreview.jsx';
import {roomConstructionSection} from './RoomConstructionLayers.jsx';
import {showerWetNodeReport} from './showerWetNode.js';
import {fitPlanningCamera} from './planningOverview.js';
import {OverviewCutawayObserver} from './PlanningOverview.jsx';

function finishFacesForScene(plan, wall, finishes) {
  return wallFinishFaces(plan, wall).flatMap(face => {
    const assignment = (finishes?.wallAssignments || []).find(item => item.faceId === face.id && !item.inheritFinish);
    if (!assignment?.color) return [];
    return wallFinishIntervals({geometry:plan,surfaceFinishes:plan.surfaceFinishes},face,assignment)
      .map(zone=>({...face,...zone,heightM:zone.topM}));
  });
}

class SceneBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed
      ? <div className="vw-scene-error"><strong>Не удалось открыть 3D-сцену</strong><p>Проверьте поддержку WebGL в браузере. Свойства трасс и сохранение проекта доступны в боковых панелях.</p></div>
      : this.props.children;
  }
}

function useRouteCurve(points) {
  return useMemo(() => {
    const path = new THREE.CurvePath();
    points.slice(1).forEach((point, index) => {
      const from = new THREE.Vector3(...points[index]);
      const to = new THREE.Vector3(...point);
      if (from.distanceTo(to) > 0.0001) path.add(new THREE.LineCurve3(from, to));
    });
    return path.curves.length ? path : null;
  }, [points]);
}

function RouteMesh({ route, selected, onSelect, flow, stale, flowVisible = true, hydraulicState = null, lineState=null, metallic=false }) {
  const particles = useRef();
  const elapsed = useRef(0);
  const networkStatus=hydraulicState?.mode==='network-topology'?hydraulicState.status:null;
  const color = stale ? '#e58960' : networkStatus==='isolated'||networkStatus==='no-supply'||lineState==='off'?'#77858b':networkStatus==='unverified'||lineState==='unverified'?'#e4ba70':systemFor(route).color;
  const curve = useRouteCurve(route.points);
  const matrix = useMemo(() => new THREE.Matrix4(), []);
  useFrame((_, delta) => {
    if (!curve || !particles.current) return;

    const curveLength =
      curve.getLength();

    const physicalProgress =
      hydraulicState &&
      Number.isFinite(
        hydraulicState.velocityMS
      ) &&
      curveLength >
        1e-9
        ? hydraulicState.velocityMS /
          curveLength
        : null;

    const progressPerSecond =
      physicalProgress ===
        null
        ? .055
        : Math.max(
            0,
            physicalProgress
          );

    if (flow) {
      elapsed.current +=
        Math.min(
          delta,
          .1
        ) *
        progressPerSecond;
    }

    for (
      let i = 0;
      i < 18;
      i++
    ) {
      const point =
        curve.getPoint(
          (
            elapsed.current +
            i / 18
          ) %
          1
        );

      matrix.makeTranslation(
        point.x,
        point.y,
        point.z
      );

      particles.current.setMatrixAt(
        i,
        matrix
      );
    }

    particles.current
      .instanceMatrix
      .needsUpdate =
        true;
  });
  if (!curve) return null;
  const radius = route.diameterMm ? Math.max(.006, route.diameterMm / 2000) : route.kind === 'vent' ? 0.05 : 0.018;
  const choose = (event) => { event.stopPropagation(); onSelect(route.id); };
  return (
    <group userData={{ waterState:networkStatus,selectionTarget: { type: 'route', id: route.id, label: route.name || 'Трасса' } }}>
      <mesh onClick={choose}>
        <tubeGeometry args={[curve, Math.max(64, route.points.length * 16), radius, 8, false]} />
        <meshStandardMaterial color={metallic?'#b5c5c1':color} emissive={color} emissiveIntensity={metallic?.06:selected ? 0.55 : 0.15} roughness={metallic?.34:.55} metalness={metallic?.65:0} />
      </mesh>
      <mesh onClick={choose}>
        <tubeGeometry args={[curve, 64, Math.max(radius, ['pipe-cws','pipe-hws'].includes(route.kind) ? .018 : .06), 6, false]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {networkStatus==='available'&&flowVisible&&<FixtureFlowMarkers route={route} playing={flow}/>}
      <instancedMesh visible={!networkStatus&&flowVisible} ref={particles} args={[null, null, 18]} raycast={() => null}>
        <sphereGeometry args={[selected ? 0.035 : 0.025, 8, 8]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </instancedMesh>
      {selected && route.points.map((point, index) => (
        <mesh key={index} position={point} onClick={choose}>
          <sphereGeometry args={[0.012, 12, 12]} />
          <meshBasicMaterial color="#fff1d4" />
        </mesh>
      ))}
    </group>
  );
}

const arrowAxis = new THREE.Vector3(0,1,0);
const fixtureMarkerColors = {'pipe-cws':'#abedff','pipe-hws':'#ffd5b2','pipe-sewer':'#f0dcff'};

function FixtureFlowMarkers({route,playing}) {
  const curve=useRouteCurve(route.points);
  const markers=useRef(null), phase=useRef(0);
  const invalidate=useThree(state=>state.invalidate);
  const marker=useMemo(()=>new THREE.Object3D(),[]);
  const tangent=useMemo(()=>new THREE.Vector3(),[]);
  const length=curve?.getLength()??0;
  const count=Math.max(1,Math.min(10,Math.ceil(length/1.35)));
  useEffect(()=>{invalidate();},[curve,playing,invalidate]);
  useFrame((_,delta)=>{
    if(!markers.current||!curve)return;
    if(playing)phase.current=(phase.current+Math.min(delta,.08)*Math.min(.38,.95/length))%1;
    for(let index=0;index<count;index++){
      const t=(phase.current+(index+.5)/count)%1;
      curve.getPoint(t,marker.position);
      curve.getTangent(t,tangent);
      marker.quaternion.setFromUnitVectors(arrowAxis,tangent);
      marker.updateMatrix();
      markers.current.setMatrixAt(index,marker.matrix);
    }
    markers.current.instanceMatrix.needsUpdate=true;
  });
  return curve&&<instancedMesh ref={markers} args={[null,null,count]} frustumCulled={false} renderOrder={13}
    userData={{fixtureFlowMarkers:route.id,playing}} raycast={()=>null}>
    <coneGeometry args={[.039,.13,7]}/>
    <meshBasicMaterial color={fixtureMarkerColors[route.kind]} toneMapped={false} depthTest={false} depthWrite={false} transparent opacity={.96}/>
  </instancedMesh>;
}

function RevealedFixtureRoutes({ routes, ids, hydraulicStates, flowIds, flowPlaying }) {
  const invalidate=useThree(state=>state.invalidate);
  const animated=flowPlaying&&!!flowIds?.size;
  useEffect(()=>{
    if(!animated)return;
    const timer=window.setInterval(()=>{if(!document.hidden)invalidate();},1000/20);
    return ()=>window.clearInterval(timer);
  },[animated,invalidate]);
  return routes.filter(route=>ids.has(route.id)).map(route=>{
    const status=hydraulicStates[route.id]?.status;
    const color=status==='isolated'||status==='no-supply'?'#85969f':status==='unverified'?'#e4ba70':systemFor(route).color;
    return <group key={route.id} userData={{fixtureRoutePreview:route.id,waterState:status}}>
      <Line points={route.points} color={color} lineWidth={3.5} renderOrder={12}
        transparent opacity={.9} depthTest={false} depthWrite={false} raycast={()=>null}/>
      {flowIds?.has(route.id)&&<FixtureFlowMarkers route={route} playing={flowPlaying}/>}
    </group>;
  });
}

// CEILING_3D_TYPE_VISUAL_V1
//
// Visual semantics only.
// These styles distinguish ceiling systems in 3D,
// but do not invent construction geometry.
const CEILING_3D_TYPE_STYLE = {
  drywall: {
    color:
      '#d8cfc0',

    roughness:
      0.94,

    metalness:
      0,

    opacity:
      0.88,
  },

  stretch: {
    color:
      '#dbe7ea',

    roughness:
      0.24,

    metalness:
      0,

    opacity:
      0.76,
  },

  hybrid: {
    color:
      '#c8b184',

    roughness:
      0.58,

    metalness:
      0.02,

    opacity:
      0.82,
  },
};


function ceiling3DTypeStyle(
  ceiling
) {
  return (
    CEILING_3D_TYPE_STYLE[
      ceiling?.type
    ] ||
    CEILING_3D_TYPE_STYLE
      .drywall
  );
}

// CEILING_3D_PRESENCE_V1
//
// Exact finished underside of a ceiling zone.
// Geometry comes from the canonical ceiling contour.
// No rectangular approximation is used here.
// CEILING_HYBRID_3D_SPLIT_V1
//
// Creates a horizontal polygonal surface in model X/Z space.
//
// `holes` are real polygon holes. This allows hybrid GKL
// to be represented as an actual ring instead of a full
// surface hidden under another material.
function ceilingSurfaceGeometry({
  contour,
  holes = [],
  y,
}) {
  if (
    !Array.isArray(contour) ||
    contour.length < 3 ||
    !Number.isFinite(y)
  ) {
    return null;
  }


  const outer =
    contour.map(
      point =>
        new THREE.Vector2(
          point.x,
          point.z
        )
    );


  if (
    outer.some(
      point =>
        !Number.isFinite(
          point.x
        ) ||
        !Number.isFinite(
          point.y
        )
    )
  ) {
    return null;
  }


  const holeVectors =
    holes
      .filter(
        hole =>
          Array.isArray(hole) &&
          hole.length >= 3
      )
      .map(
        hole =>
          hole.map(
            point =>
              new THREE.Vector2(
                point.x,
                point.z
              )
          )
      );


  if (
    holeVectors.some(
      hole =>
        hole.some(
          point =>
            !Number.isFinite(
              point.x
            ) ||
            !Number.isFinite(
              point.y
            )
        )
    )
  ) {
    return null;
  }


  const triangles =
    THREE.ShapeUtils
      .triangulateShape(
        outer,
        holeVectors
      );


  if (!triangles.length) {
    return null;
  }


  /*
   * ShapeUtils triangle indices address one flattened
   * vertex array: outer contour first, then holes.
   */
  const vertices = [
    ...outer,
    ...holeVectors.flat(),
  ];


  const positions = [];


  for (
    const triangle of
    triangles
  ) {
    for (
      const index of
      triangle
    ) {
      const point =
        vertices[index];

      positions.push(
        point.x,
        y,
        point.y
      );
    }
  }


  const geometry =
    new THREE
      .BufferGeometry();


  geometry.setAttribute(
    'position',
    new THREE
      .Float32BufferAttribute(
        positions,
        3
      )
  );


  geometry.computeVertexNormals();


  return geometry;
}


function CeilingMaterial({
  visual,
  xray,
}) {
  return (
    <meshStandardMaterial
      color={
        visual.color
      }
      roughness={
        visual.roughness
      }
      metalness={
        visual.metalness
      }
      side={
        THREE.DoubleSide
      }
      // CEILING_3D_VISIBILITY_V1
      transparent={xray}
      opacity={
        xray
          ? 0.14
          : 1
      }
      depthWrite={
        !xray
      }
    />
  );
}


// Exact finished underside of a ceiling zone.
//
// Ordinary systems:
//   one polygon = one physical surface.
//
// Resolved hybrid system:
//   outer minus inner = actual GKL ring
//   inner             = actual stretch surface
//
// No construction thickness or vertical transition is
// invented at this stage.
function CeilingSurface({
  ceiling,
  xray,
  inspection=null,
}) {
  const outerContour =
    ceilingContour(
      ceiling
    );


  const innerContour =
    ceiling.type ===
      'hybrid' &&
    ceiling.assembly
      ?.geometry
      ?.mode ===
      'inner-contour' &&
    Array.isArray(
      ceiling.assembly
        .geometry
        .innerContour
    ) &&
    ceiling.assembly
      .geometry
      .innerContour
      .length >= 3
      ? ceiling.assembly
          .geometry
          .innerContour
      : null;


  const splitHybrid =
    Boolean(
      innerContour
    );


  const outerGeometry =
    useMemo(
      () =>
        ceilingSurfaceGeometry({
          contour:
            outerContour,

          holes:[...(splitHybrid?[innerContour]:[]),...(inspection?.zone==='outer'?[inspection.contour]:[])],

          y:
            ceiling.bottom,
        }),
      [
        ceiling,
        splitHybrid,
        inspection,
      ]
    );


  const innerGeometry =
    useMemo(
      () =>
        splitHybrid
          ? ceilingSurfaceGeometry({
              contour:
                innerContour,
              holes:inspection?.zone==='inner'?[inspection.contour]:[],

              y:
                ceiling.bottom,
            })
          : null,
      [
        ceiling,
        splitHybrid,
        inspection,
      ]
    );


  useEffect(
    () =>
      () => {
        outerGeometry
          ?.dispose();

        innerGeometry
          ?.dispose();
      },
    [
      outerGeometry,
      innerGeometry,
    ]
  );


  if (!outerGeometry) {
    return null;
  }


  /*
   * For unresolved hybrid ceilings keep the existing
   * hybrid visual language.
   *
   * Once inner geometry exists, materials describe the
   * actual two physical parts.
   */
  const outerVisual =
    splitHybrid
      ? CEILING_3D_TYPE_STYLE
          .drywall
      : ceiling3DTypeStyle(
          ceiling
        );


  const innerVisual =
    CEILING_3D_TYPE_STYLE
      .stretch;


  if (
    !splitHybrid ||
    !innerGeometry
  ) {
    return (
      <mesh
        geometry={
          outerGeometry
        }
        receiveShadow
        renderOrder={5}
      >
        <CeilingMaterial
          visual={
            outerVisual
          }
          xray={xray}
        />
      </mesh>
    );
  }


  return (
    <group>
      <mesh
        geometry={
          outerGeometry
        }
        receiveShadow
        renderOrder={5}
      >
        <CeilingMaterial
          visual={
            outerVisual
          }
          xray={xray}
        />
      </mesh>

      <mesh
        geometry={
          innerGeometry
        }
        receiveShadow
        renderOrder={6}
      >
        <CeilingMaterial
          visual={
            innerVisual
          }
          xray={xray}
        />
      </mesh>
    </group>
  );
}
function CameraView({ preserveView=false, wallFocus, mode, reset, span, location, maxX, maxZ, minX=0, minZ=0, height=3, fitApartment=false, inspectionBounds=null, inspectionBaseY=0, windowZ, rooms = [], focusRoomId = '' }) {
  const camera = useThree((state) => state.camera);
  const controls = useThree((state) => state.controls);
  const aspect = useThree((state) => state.size.width / Math.max(1, state.size.height));
  const previousMode=useRef(mode),previousPreserve=useRef(false),walkPose=useRef(null),pendingWalkPose=useRef(null);
  useFrame(()=>{if(mode==='walk')walkPose.current={position:camera.position.clone(),direction:camera.getWorldDirection(new THREE.Vector3())};});
  useEffect(() => {
    const wasWalk=previousMode.current==='walk',wasPreserved=previousPreserve.current;
    previousMode.current=mode;previousPreserve.current=preserveView;
    if(wasWalk&&mode!=='walk'&&preserveView)pendingWalkPose.current=walkPose.current;
    if (mode === 'walk') return;
    if(preserveView||wasPreserved&&mode!=='top'){
      if(pendingWalkPose.current&&controls){
        camera.position.copy(pendingWalkPose.current.position);
        controls.target.copy(pendingWalkPose.current.position).addScaledVector(pendingWalkPose.current.direction,2.5);
        controls.update();
        pendingWalkPose.current=null;
      }
      return;
    }
    camera.up.set(0, 1, 0);
    if (wallFocus) {
      const offset = ([x,y,z]) => [x-maxX/2,y,z-maxZ/2];
      const target = offset(wallFocus.target);
      camera.position.set(...offset(wallFocus.position));
      camera.lookAt(...target);
      if (controls) {
        controls.target.set(...target);
        controls.update();
      }
      return;
    }

    const focusRoom =
      focusRoomId
        ? rooms.find(room => room.id === focusRoomId)
        : null;

    let focusTarget = null;
    let focusSpan = span;

    if (focusRoom?.contour?.length) {
      const xs = focusRoom.contour.map(point => point.x);
      const zs = focusRoom.contour.map(point => point.z);
      const minX = Math.min(...xs);
      const maxRoomX = Math.max(...xs);
      const minZ = Math.min(...zs);
      const maxRoomZ = Math.max(...zs);

      focusTarget = [
        (minX + maxRoomX) / 2 - maxX / 2,
        .55,
        (minZ + maxRoomZ) / 2 - maxZ / 2,
      ];

      focusSpan = Math.max(
        1.8,
        maxRoomX - minX,
        maxRoomZ - minZ
      ) * 1.15;
    }

    const distance = focusSpan * Math.max(1, 1 / aspect);
    const roomXs=focusRoom?.contour?.map(p=>p.x),roomZs=focusRoom?.contour?.map(p=>p.z);
    // Local inspection bounds do not change the whole scene's project-origin offset.
    const fitted=fitApartment?fitPlanningCamera({bounds:inspectionBounds||(roomXs?.length?{minX:Math.min(...roomXs),maxX:Math.max(...roomXs),minZ:Math.min(...roomZs),maxZ:Math.max(...roomZs)}:{minX,maxX,minZ,maxZ}),height,aspect,fov:camera.fov,top:mode==='top',offset:[maxX/2,maxZ/2],padding:aspect<.8?1.3:1.2}):null;
    if(fitted&&inspectionBounds){fitted.target[1]+=inspectionBaseY;fitted.position[1]+=inspectionBaseY;}
    const target =
      location === 'site'
        ? [-3, -1, 4]
        : location === 'window'
          ? [maxX / 2 + 22, -2, windowZ + 4.4]
          : fitted?.target || focusTarget || [0, .4, 0];

    const siteScale = Math.max(1, .8 / aspect);

    const apartmentPosition =
      fitted?fitted.position:mode === 'top'
        ? [target[0], distance * 2.1, target[2] + .001]
        : [
            target[0] + distance * 1.05,
            Math.max(2.2, distance * 1.05),
            target[2] + distance * 1.20,
          ];

    camera.position.set(
      ...(location === 'site'
        ? [38 * siteScale, 28 * siteScale, 44 * siteScale]
        : location === 'window'
          ? [maxX / 2 - 2.5, 1.5, windowZ - .5]
          : apartmentPosition)
    );

    camera.lookAt(...target);

    if (controls) {
      controls.target.set(...target);
      controls.update();
    }
  }, [preserveView,wallFocus, mode, reset, span, aspect, camera, controls, location, maxX, maxZ, minX, minZ, height, fitApartment, inspectionBounds, inspectionBaseY, windowZ, focusRoomId]);
  return null;
}

function TileLayoutSurface({ layout, color = '#c9ae73' }) {
  const x = layout.originX || 0;
  const z = layout.originZ || 0;
  const width = layout.areaWidthM || 1;
  const depth = layout.areaHeightM || 1;
  return <group position={[x, 0.012, z]}>
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[width, depth]} /><meshStandardMaterial color={color} roughness={0.62} /></mesh>
    {layout.mode === 'jointed' && <gridHelper args={[Math.max(width, depth), Math.max(1, Math.ceil(Math.max(width, depth) / ((layout.tileWidthMm || 600) / 1000))), '#76664b', '#b7a47b']} rotation={[0, 0, 0]} scale={[width / Math.max(width, depth), depth / Math.max(width, depth), 1]} />}
  </group>;
}

// Render with the exact camera that projects the interactive pipe endpoints.
function RouteView({lens}){
  useFrame(({gl,scene,camera})=>gl.render(scene,lens.current||camera),1);
  return null;
}

export default function WorkspaceScene({ routePlacement,assemblyPlacement,frameSelection,onFrameSelection,onCopyPlacement,onStagePlacement,compactPlacement=false,placementIds=[],onToggleMember,onInspectionFocus, cabinetRouteIds, revealedRouteIds, fixtureFlowIds, fixtureFlowPlaying=false, onFocusWall, wallFocus, wallFocusId, wallAssemblyOpen, plan, routes:savedRoutes, devices:savedDevices = [], ceilings = [], equipment = [], baseboards = [], equipmentVisible = true, baseboardsVisible = true, equipmentPortsVisible = false, environmentVisible = true, focusRoomId = '', visibleSystems, wallsVisible, xray, flow, hydraulicStates = {},waterValveStates={}, selection, onSelect, view, reset, location = 'apartment', hour = 16, life = true, onLocation, isolated = false, finishes, finishPreview = false, finishLayersVisible = { tile: true, waterproofing: true }, ceilingVisible = true, installationView = 'all', installationDepthMm = 2000,equipmentEdit=false,equipmentMovePlane="auto",editProject,onEquipmentMove,equipmentPreview,onEquipmentPreview,onEquipmentDragBegin,onEquipmentDragCancel,onEquipmentConfirm,onEquipmentCancel,onEditFloor,showerDrainPreview,onSceneReady,embeddingControlsTarget,floorBindingPreview,climateVisible=false,climateMode='combined',airInspection=false,walkFocus=null,onWalkPosition,openOverview=false,floorStudy=null,assemblyInspectionEnabled=true,navigationPaused=false, onWalkOverview, onInventoryChange }) {
  const touchInput=useSceneTouch();
  const [wallCaps,setWallCaps]=useState({});
  const [routeCut,setRouteCut]=useState(true);
  useEffect(()=>{if(!routePlacement)setRouteCut(true);},[!!routePlacement]);
  const [ghost,setGhost]=useState(null);
  const sceneState=useRef(null),routeLens=useRef(null);
  const [movingEquipment,setMovingEquipment]=useState(false);
  const moveStart=useRef(null);
  const lastWallClick = useRef(null);
  const scenePress = useRef(null);
  const routes=equipmentPreview?.project?.routes || savedRoutes;
  const mountSection=useMemo(()=>floorStudy?.mountPreview?floorMountInspection(floorStudy.mountPreview):null,[floorStudy?.mountPreview]);
  const mountBaseY=mountSection?Math.min(mountSection.rows[0].bottomMm,floorStudy.mountPreview.bottomMm)/1000+mountSection.sceneOffsetY:0;
  const mountHeight=mountSection?Math.max(.2,(Math.max(mountSection.rows.at(-1).topMm,floorStudy.mountPreview.topMm)/1000+mountSection.sceneOffsetY)-mountBaseY):0;
  const devices=equipmentPreview?.project?.devices || savedDevices;
  const [hoverSelection, setHoverSelection] = useState(null);
  useEffect(()=>setHoverSelection(null),[view,focusRoomId,plan.id,climateMode]);
  const [embeddingEnabled,setEmbeddingEnabled]=useState(false);
  const [embeddingIndex,setEmbeddingIndex]=useState(0);
  const [embeddingCutaway,setEmbeddingCutaway]=useState(false);
  const [assemblyOpen,setAssemblyOpen]=useState(false);
  const [floorInspection,setFloorInspection]=useState(false);
  const [floorExploded,setFloorExploded]=useState(false);
  const [floorLayerId,setFloorLayerId]=useState('');
  const [floorStages,setFloorStages]=useState(false);
  const [wetNodeInspection,setWetNodeInspection]=useState(false);
  useEffect(()=>setWetNodeInspection(false),[selection?.type,selection?.id,plan.id]);
  const autoExplodeFloor = selection?.type==='floor' && Boolean(selection.inspectLayers);
  useEffect(()=>{setFloorLayerId('');setFloorInspection(autoExplodeFloor);setFloorExploded(autoExplodeFloor);setFloorStages(false);},[selection?.type,selection?.id,selection?.layersRequest,plan.id,autoExplodeFloor]);
  const selectedFloor=selection?.type==='floor'?plan.floorSurfaces?.find(room=>room.surfaceId===selection.id):null;
  const selectedShower=finishes?.showerAssemblies?.find(s=>s.surfaceId===selectedFloor?.surfaceId&&(s.wetNode||s.drainEnvelope));
  const selectedWetNode=useMemo(()=>selectedShower?showerWetNodeReport(selectedShower,plan):null,[selectedShower,plan]);
  useEffect(()=>{if(selectedWetNode?.configured&&(selectedWetNode.errors.length||!selectedWetNode.placement.valid))setWetNodeInspection(false);},[selectedWetNode]);
  const selectedFloorSection=useMemo(()=>selectedFloor?roomConstructionSection(selectedFloor,plan.surfaceFinishes?.find(f=>f.surfaceId===selectedFloor.surfaceId)?.construction,finishes?.showerAssemblies):null,[selectedFloor,plan.surfaceFinishes,finishes?.showerAssemblies]);
  const hasFloorReplacement=finishes?.showerAssemblies?.some(s=>s.floorPlacement==='replace-room-floor');
  useEffect(()=>{if(floorLayerId&&!selectedFloorSection?.rows.some(row=>row.id===floorLayerId))setFloorLayerId('');},[selectedFloorSection,floorLayerId]);
  const selectedFrame=assemblyInspectionEnabled&&selection?.type==='wall'?plan.walls.find(w=>w.id===selection.id&&w.frameAssembly):null;
  useEffect(()=>setAssemblyOpen(false),[selection?.type,selection?.id]);
  const inspectedRoute=selection?.type==='route'?routes.find(r=>r.id===selection.id):null;
  useEffect(()=>{setEmbeddingIndex(selection?.segmentIndex??0);setEmbeddingEnabled(!!selection?.inspect);setEmbeddingCutaway(false);},[selection?.type,selection?.id,selection?.inspect,selection?.segmentIndex]);
  const frameCutOpen = wallAssemblyOpen ?? assemblyOpen;
  const wallCut=useMemo(()=>{if(frameCutOpen&&selectedFrame){const length=Math.hypot(selectedFrame.x2-selectedFrame.x1,selectedFrame.z2-selectedFrame.z1);return {wallId:selectedFrame.id,from:Math.max(0,length/2-.6),to:Math.min(length,length/2+.6),bottom:.1,top:Math.min(plan.height-.1,2.1)};}return embeddingEnabled&&embeddingCutaway&&inspectedRoute?inspectionCut(plan,inspectedRoute,embeddingIndex):null;},[frameCutOpen,selectedFrame,embeddingEnabled,embeddingCutaway,inspectedRoute,plan,embeddingIndex]);
  const [interactionTarget, setInteractionTarget] = useState(null);
  const visualSelection = hoverSelection && (view==='walk'||climateVisible) && (!climateVisible||hoverSelection.type!=='wall'&&hoverSelection.type!=='floor') ? hoverSelection : selection;
  const hoveredFrame=useMemo(()=>{
    if(interactionTarget?.type!=='wall')return null;
    const wall=plan.walls.find(w=>w.id===interactionTarget.id);
    return wall?.frameAssembly?partitionFrameLayout(wall,plan.height,plan.openings):null;
  },[interactionTarget?.type,interactionTarget?.id,plan]);
  const sceneEquipment = equipmentPreview?.project?.equipment || (equipment.length ? equipment : (plan.equipment || []));
  const toolItem=!routePlacement&&equipmentEdit&&selection?.type==="equipment"&&sceneEquipment.find(item=>item.id===selection.id);
  const inspectionTable=sceneEquipment.find(item=>item.id===INSPECTION_TABLE_ID);
  const inspectionFridge=sceneEquipment.find(item=>item.id===INSPECTION_FRIDGE_ID);
  const inspectionActive=!!(view==='walk'&&location==='apartment'&&inspectionTable);
  const inspectionMeterPoint=meterOnTable(inspectionTable);
  const inspection=useWalkInspection({active:inspectionActive,fridge:inspectionFridge,table:inspectionTable,project:editProject,plan,meterPoint:inspectionMeterPoint,onInventoryChange});
  const airTerminal=useMemo(()=>editProject?selectedAirTerminal(airTerminals(editProject),selection):null,[editProject,selection]);
  const airCut=useMemo(()=>climateVisible&&airInspection?terminalCeilingInspection(editProject,airTerminal).hole:null,[editProject,airTerminal,climateVisible,airInspection]);
  const airRoute=climateVisible&&airTerminal?.branch&&(airInspection||selection?.type==='route')?routes.find(r=>r.id===airTerminal.branch.routeId):null;
  const sceneBaseboards = baseboards.length ? baseboards : (plan.baseboards || []);
  const maxX = Math.max(...plan.walls.flatMap((wall) => [wall.x1, wall.x2]));
  const maxZ = Math.max(...plan.walls.flatMap((wall) => [wall.z1, wall.z2]));
  const span = Math.max(maxX, maxZ);
  const previewDark = hour < 6 || hour >= 20;
  const studioBackground = !isolated && !environmentVisible && location === 'apartment';
  const overviewActive=openOverview&&studioBackground&&finishPreview&&!climateVisible&&view!=='walk';
  const showRectangularFloor=!plan.openCourtyards?.length&&!hasFloorReplacement&&!floorInspection&&!floorStudy&&
    !plan.surfaceFinishes?.some(f=>f.construction?.datum)&&!(overviewActive&&plan.floorSurfaces?.length);
  const architecture=studioBackground&&finishPreview;
  const staticOverview=overviewActive&&!flow&&!floorInspection&&!wetNodeInspection&&!selectedFrame&&!showerDrainPreview;
  const idleWalk=view==='walk'&&location==='apartment'&&!flow&&!environmentVisible;
  const activeWallFocus = view === 'orbit' && location === 'apartment' && !equipmentEdit && !climateVisible ? wallFocus : null;
  const canFocusWall = onFocusWall && !touchInput && view !== 'walk' && !equipmentEdit && !climateVisible;
  const floorOverview=overviewActive&&span>=45&&plan.floorSurfaces?.length>0;
  const routingCut=routePlacement&&routeCut;
  const displayedCaps=routingCut?Object.fromEntries(plan.walls.map(w=>[w.id,.035])):overviewActive?floorOverview
    ?Object.fromEntries(plan.walls.map(w=>[w.id,Math.min(wallCaps[w.id]??1.12,plan.height)]))
    :wallCaps:{};
  const backgroundColor = studioBackground ? '#f1ebe1' : null;
  const { sky, daylight, night } = isolated ? { sky: previewDark ? '#0c1720' : '#1c272d', daylight: previewDark ? 0 : 1, night: previewDark } : atmosphere(hour);
  const electricalCircuits=editProject?.electricalCircuits;
  const electricalProject=useMemo(()=>({devices,routes,electricalCircuits}),[devices,routes,electricalCircuits]);
  const lightingStates = useMemo(() => Object.fromEntries(devices.filter(device => device.type === 'light').map(device => [device.id, lightingState(electricalProject, device.id)])), [devices,electricalProject]);
  const boards=useMemo(()=>Object.fromEntries(devices.filter(device=>['panel','data-panel'].includes(device.type))
    .map(device=>[device.id,cabinetBranches(electricalProject,device)])),[devices,electricalProject]);
  const lineStates=useMemo(()=>Object.fromEntries(routes.map(route=>[route.id,electricalLineState(electricalProject,route)])),[routes,electricalProject]);
  const windowOpening = plan.openings.find(opening => opening.wallId === 'w2' && opening.type === 'window');
  const windowZ = windowOpening ? windowOpening.position + windowOpening.width / 2 - maxZ / 2 : 0;
  const sunAngle = (hour - 6) / 12 * Math.PI;
  const wetNodeControl=selectedShower?<button className="vw-wet-node-toggle" data-testid="wet-inspection-toggle" aria-pressed={wetNodeInspection} disabled={selectedWetNode.configured&&(!!selectedWetNode.errors.length||!selectedWetNode.placement.valid)} title={selectedWetNode.errors.join(' ')||'Монтажное представление не подтверждает применимость системы.'} onClick={()=>{setWetNodeInspection(v=>!v);setFloorInspection(false);setFloorStages(false);setFloorExploded(false);setFloorLayerId('');}}>{wetNodeInspection?'Закрыть монтажное представление':'Показать узел душевой'}{wetNodeInspection&&<small> · {selectedWetNode.configured?'слои скрыты для осмотра':'подсветка заложения'}; объёмы брутто</small>}</button>:null;
  return (
    <SceneBoundary>
      <div className="vw-scene-canvas" data-testid="workspace-scene" data-wall-focus={activeWallFocus ? wallFocusId : undefined} data-open-overview={overviewActive}
        onPointerDownCapture={event=>{
          if(event.target.tagName!=='CANVAS')return;
          scenePress.current={id:event.pointerId,x:event.clientX,y:event.clientY,dragged:event.button!==0};
        }}
        onPointerMoveCapture={event=>{
          const press=scenePress.current;
          if(press?.id===event.pointerId&&event.buttons&&Math.hypot(event.clientX-press.x,event.clientY-press.y)>3){
            press.dragged=true;
            lastWallClick.current=null;
          }
        }}
        onPointerUpCapture={event=>{
          const press=scenePress.current;
          if(press?.id===event.pointerId&&(event.button!==0||Math.hypot(event.clientX-press.x,event.clientY-press.y)>3)){
            press.dragged=true;
            lastWallClick.current=null;
          }
        }}
        onPointerCancelCapture={()=>{if(scenePress.current)scenePress.current.dragged=true;lastWallClick.current=null;}}
        onClickCapture={event=>{
          if(event.target.tagName==='CANVAS'&&scenePress.current?.dragged)event.stopPropagation();
        }}
        onDoubleClick={event=>{
          const last = lastWallClick.current;
          lastWallClick.current = null;
          if (canFocusWall && last && !scenePress.current?.dragged && event.target.tagName === 'CANVAS' &&
            event.timeStamp - last.time < 900 && Math.hypot(event.clientX-last.x,event.clientY-last.y) < 8) {
            onFocusWall(last.target);
          }
        }}>
      {routePlacement&&<RouteCursor lens={routeLens} cut={routeCut} setCut={setRouteCut} {...routePlacement} scene={sceneState} maxX={maxX} maxZ={maxZ}/>}
      {assemblyPlacement&&<AssemblyCursor {...assemblyPlacement} scene={sceneState} maxX={maxX} maxZ={maxZ} onGhost={setGhost}/>}
      <Canvas frameloop={staticOverview||idleWalk?'demand':'always'} shadows dpr={touchInput?1:[1, 1.5]} camera={{ position: [8, 9, 10], fov: 42, near: 0.05, far: 500 }}
        gl={{ antialias: true }} onCreated={state=>{sceneState.current=state;onSceneReady?.(state);}} onPointerMissed={() => {if(!equipmentEdit&&view!=='walk')onSelect(null);}}>
        {routePlacement&&<RouteView lens={routeLens}/>}
        <color attach="background" args={[backgroundColor || sky]} />
        {!isolated && !studioBackground && <fog attach="fog" args={[sky, 70, 190]} />}
        <ambientLight intensity={floorOverview ? .62 : studioBackground ? .45 : night ? 0.35 : 0.6} />
        <hemisphereLight args={[studioBackground?'#fffaf0':sky, studioBackground?'#a19d92':'#777968',studioBackground?1.25:night ? 0.45 : 1.4]} />
        <directionalLight position={[Math.cos(sunAngle) * 50, Math.max(5, Math.sin(sunAngle) * 65), 25]} color={hour > 16 ? '#ffd1a0' : '#fff6df'} intensity={0.15 + daylight * 2.5} castShadow shadow-mapSize={touchInput?[1024,1024]:[2048,2048]} shadow-camera-left={-45} shadow-camera-right={45} shadow-camera-top={45} shadow-camera-bottom={-45} shadow-camera-far={160} shadow-bias={-0.0005} shadow-normalBias={.025} />
        {!isolated && (environmentVisible || location === 'site') && <Neighborhood hour={hour} life={life} planWidth={maxX} planDepth={maxZ} />}
        {isolated && <gridHelper args={[Math.max(40, span + 10), 80, '#647d85', '#35464f']} position={[0, -0.15, 0]} />}
        {location === 'site' && <group>
          <Html position={[0, 3.4, 1]} center><button className="vw-world-tag" onClick={() => onLocation('apartment')}>Наша квартира <span>3 этаж →</span></button></Html>
          <Html position={[-8, -3.5, 4.2]} center><div className="vw-world-sign">4SOLUTIONS <span>КОММЕРЧЕСКИЕ ПОМЕЩЕНИЯ</span></div></Html>
        </group>}
        <group position={[-maxX / 2, 0, -maxZ / 2]}>
          {assemblyPlacement&&ghost&&<AssemblyGhost ghost={ghost}/>}
          <OverviewCutawayObserver plan={plan} enabled={overviewActive} onChange={setWallCaps} maxX={maxX} maxZ={maxZ}/>
          <EquipmentMove3D enabled={equipmentEdit && view!=='walk' && location==='apartment' && !!editProject} startRef={moveStart} offset={{x:maxX/2,z:maxZ/2}} onActive={setMovingEquipment}
            movePlane={equipmentMovePlane} draftItem={equipmentPreview?.item} onBegin={onEquipmentDragBegin} onCancel={onEquipmentDragCancel}
            onPreview={onEquipmentPreview}
            onCommit={onEquipmentMove}/>
          {equipmentEdit&&frameSelection&&<PlacementMarquee equipment={sceneEquipment} onDone={onFrameSelection}/>}
          {!frameSelection&&toolItem&&!movingEquipment&&view!=='walk'&&location==='apartment'&&onStagePlacement&&
            <PlacementTools onBegin={onEquipmentDragBegin} onFinish={onEquipmentMove} geometry={editProject.geometry} onCopy={onCopyPlacement} key={toolItem.id} item={toolItem} count={placementIds.length} preview={equipmentPreview}
              onStage={onStagePlacement} onCancel={onEquipmentCancel} onConfirm={onEquipmentConfirm}/>}
          {equipmentEdit&&!equipmentPreview&&sceneEquipment.filter(item=>placementIds.includes(item.id)).map(item=>
            <EquipmentPlacementPreview key={item.id} preview={{item,selected:true}} savedProject={editProject}/>)}
          {equipmentPreview&&editProject&&<EquipmentPlacementPreview preview={equipmentPreview} savedProject={editProject}/>}
          {!mountSection&&<ShowerAssemblyScene explodedSurfaceId={floorInspection&&floorExploded ? selectedFloor?.surfaceId : ''} items={floorStudy?.isolateSurfaceId?finishes?.showerAssemblies?.filter(s=>s.surfaceId===floorStudy.isolateSurfaceId):finishes?.showerAssemblies} surfaceFinishes={plan.surfaceFinishes} rooms={plan.floorSurfaces} height={plan.height} walls={plan.walls} openings={plan.openings} routes={routes} inspectionId={wetNodeInspection?selectedShower?.id:''} onSelect={onSelect}/>}
          <ShowerDrainScenePreview proposal={showerDrainPreview}/>
          <FloorRouteBindingScene preview={floorBindingPreview}/>
          {embeddingEnabled&&inspectedRoute&&<RouteEmbeddingOverlay route={inspectedRoute} index={embeddingIndex}/>}
          {mountSection&&<FloorMountSectionScene section={mountSection}/>}
          {plan.floorSurfaces && !mountSection && (
            <RoomFloorSurfaces
              rooms={plan.floorSurfaces}
              openCourtyards={plan.openCourtyards}
              overview={floorOverview}
              showers={finishes?.showerAssemblies}
              walls={plan.walls}
              openings={plan.openings}
              inspectionSurfaceId={floorInspection ? selectedFloor?.surfaceId : ''}
              inspectionMode={floorStages?'stages':floorExploded ? 'exploded' : 'assembled'}
              inspectionLayerId={floorLayerId} floorStudy={floorStudy}
              finishes={plan.surfaceFinishes || []}
              joints={finishes?.floorJoints || []}
              heatingZones={plan.floorHeatingZones || []}
              selection={visualSelection}
              onSelect={onSelect}
              showHeating={plan.showFloorHeating}
            />
          )}
          {baseboardsVisible && (
            <BaseboardScene
              project={{
                geometry: plan,
                surfaceFinishes:plan.surfaceFinishes,
                roomRegistry:
                  plan.roomRegistry || [],
              }}
              baseboards={sceneBaseboards}
              onSelect={onSelect}
            />
          )}
          {(equipmentVisible || (!finishPreview && equipmentPortsVisible)) && (
            <EquipmentScene
              valveStates={waterValveStates}
              inspection={inspectionActive?inspection:null}
              onMoveStart={equipmentEdit ? (event,item)=>{if(event.button!==0)return;if(event.nativeEvent.shiftKey){event.stopPropagation();return;}onSelect({type:'equipment',id:item.id});moveStart.current?.(event,item);} : undefined}
              equipment={sceneEquipment}
              selection={visualSelection}
              onSelect={equipmentEdit?(target,event)=>{
                if(event?.nativeEvent.shiftKey&&!equipmentPreview)onToggleMember?.(target.id);
              }:onSelect}
              onHover={climateVisible ? setHoverSelection : undefined}
              showBodies={equipmentVisible}
              showPorts={!finishPreview && equipmentPortsVisible}
              routes={routes}
            />
          )}
          {showRectangularFloor&&<mesh position={[maxX / 2, -0.08, maxZ / 2]} receiveShadow>
            <boxGeometry args={[maxX + 0.25, 0.12, maxZ + 0.25]} />
            <meshStandardMaterial color="#67716f" roughness={0.95} />
          </mesh>}
          {finishPreview && finishes && <group>
            {showRectangularFloor&&!plan.floorSurfaces?.length&&
            <mesh position={[maxX/2, finishes.floor.thicknessMm/2000, maxZ/2]} receiveShadow>
              <boxGeometry args={[maxX, Math.max(.001,finishes.floor.thicknessMm/1000), maxZ]}/><meshStandardMaterial color={finishes.floor.color} roughness={.75}/>
            </mesh>}
            {location === 'window' && <mesh position={[maxX/2,plan.height-finishes.ceiling.thicknessMm/2000,maxZ/2]} receiveShadow>
              <boxGeometry args={[maxX,Math.max(.001,finishes.ceiling.thicknessMm/1000),maxZ]}/><meshStandardMaterial color={finishes.ceiling.color} roughness={.9}/>
            </mesh>}
          </group>}
          {finishLayersVisible.tile && finishes?.tileLayouts
            ?.filter(layout => layout.surfaceKind && !['floor', 'room'].includes(layout.surfaceKind))
            .map(layout => <TileLayoutSurface key={layout.id} layout={layout} />)}
          {ceilingVisible && !overviewActive && view !== 'top' &&
            ceilings.map(
              ceiling => (
                <group key={ceiling.id} userData={{airCeilingSurface:ceiling.id}}>
                <CeilingSurface
                  ceiling={
                    ceiling
                  }
                  xray={view === 'walk' ? false : xray}
                  inspection={airCut?.ceilingId===ceiling.id?airCut:null}
                />
                </group>
              )
            )}
          {wallsVisible && plan.walls.map(wall => {
            const finishFaces = finishPreview && !routingCut ? finishFacesForScene(plan, wall, finishes) : [];
            const resolveSelection = point => {
              const face = wallFinishFaceAtScenePoint(plan, wall, point, maxX, maxZ);
              const zone = finishFaces.find(item => item.id === face?.id && point.y >= item.bottomM && point.y < item.heightM)?.zone;
              return {type:'wall', id:wall.id, faceId:face?.id || '', roomId:face?.roomId || '', zone};
            };
            return <group key={wall.id} userData={{ selectionTarget: { type: 'wall', id: wall.id, label: `Стена ${wall.id}` }, resolveSelection }}><WallWithOpenings wall={wall} openings={plan.openings} height={plan.height}
              architectural={architecture&&!routingCut} displayHeight={!routingCut&&activeWallFocus && wall.id === wallFocusId ? null : displayedCaps[wall.id]??null}
              inspectionWindow={wallCut?.wallId===wall.id?wallCut:null}
              finishColor={finishPreview ? finishes?.wall.color : undefined} finishFaces={finishFaces} ghost={!routePlacement && !wallCut && xray && location !== 'window'} selected={visualSelection?.type === 'wall' && visualSelection.id === wall.id}
              onSelect={(_, hit) => {
                const target = resolveSelection(hit.point);
                if (canFocusWall && hit.pointer) {
                  const {clientX:x,clientY:y,timeStamp:time,detail} = hit.pointer;
                  const last = lastWallClick.current;
                  const repeated = last?.target.id === target.id && time-last.time < 650 &&
                    Math.hypot(x-last.x,y-last.y) < 7;
                  if (detail === 2 || repeated) {
                    lastWallClick.current = null;
                    onFocusWall(repeated ? last.target : target);
                    return;
                  }
                  lastWallClick.current = {target,x,y,time};
                }
                onSelect(target);
              }} />
            </group>;
          })}
          {inspectionTable&&inspection.meterLocation==='table'&&<MeterOnTable point={inspectionMeterPoint}/>}
          {(visibleSystems.electric||visibleSystems.data)&&<ElectricalDevices devices={devices.filter(device=>
            ['data-panel','data-socket'].includes(device.type)?visibleSystems.data:visibleSystems.electric)}
            lightingStates={lightingStates} boards={boards} selection={visualSelection} onSelect={onSelect}
            showInstallation={!finishPreview&&xray&&['wall','all-hidden','all'].includes(installationView)}/>}
          {wallsVisible&&!routingCut&&<OperationalDoors plan={plan} displayHeights={displayedCaps} onSelect={onSelect} selection={visualSelection}/>}
          {plan.renovationOverlay && view !== 'walk' && !equipmentEdit && location === 'apartment' && <RenovationPlanOverlay plan={plan}/>}
          {airCut&&ceilingVisible&&view!=='top'&&<group userData={{airCeilingInspection:airCut.ceilingId,contour:airCut.contour,zone:airCut.zone}}><Line points={[...airCut.contour,airCut.contour[0]].map(p=>[p.x,airCut.bottom-.001,p.z])} color="#c8b58e" lineWidth={1.5} raycast={()=>null}/></group>}
          {airRoute&&finishPreview&&<RouteMesh route={airRoute} selected metallic flow={false} flowVisible={false} stale={airTerminal.branch.bindingStatus!=='bound'} onSelect={id=>onSelect({type:'route',id})}/>}
          {climateVisible&&editProject&&<ClimateAirView project={editProject} plan={plan} selection={visualSelection} mode={climateMode} onSelect={onSelect}/>}
          {revealedRouteIds?.size>0&&<RevealedFixtureRoutes routes={routes} ids={revealedRouteIds} hydraulicStates={hydraulicStates}
            flowIds={fixtureFlowIds} flowPlaying={fixtureFlowPlaying}/>}
          {cabinetRouteIds?.size>0&&routes.filter(route=>cabinetRouteIds.has(route.id)).map(route=>{
            const state=lineStates[route.id];
            return <Line key={route.id} points={route.points} color={state==='off'?'#85969f':state==='unverified'?'#e4ba70':systemFor(route).color}
              userData={{cabinetRoutePreview:route.id,lineState:state}} lineWidth={3.5} renderOrder={12}
              transparent opacity={.9} depthTest={false} depthWrite={false} raycast={()=>null}/>;
          })}
          {routes.filter((route) => {
            if (revealedRouteIds?.has(route.id)||cabinetRouteIds?.has(route.id)) return false;
            if (routePlacement&&['pipe-hws','pipe-cws'].includes(route.kind))return true;
            if (!visibleSystems[systemFor(route).id]) return false;
            if (finishPreview) return routeVisibleInInstallationView(route, 'finish', installationDepthMm);
            if (!routeVisibleInInstallationView(route, installationView, installationDepthMm)) return false;
            if (installationView !== 'finish') return xray || isolated;
            return true;
          }).map((route) => {
            const hydraulicState =
              hydraulicStates[
                route.id
              ] ||
              null;

            const hydraulicFlow = waterRouteFlowVisible(hydraulicState);

            const electricalFlowVisible =
              !lightingStates[
                route.destinationId
              ] ||
              lightingStates[
                route.destinationId
              ].on;

            const stale =
              connectionIssues(
                route,
                devices
              ).length >
              0;

            return (
              <RouteMesh
                key={route.id}
                route={route}
                hydraulicState={
                  hydraulicState
                }
                lineState={lineStates[route.id]}
                flowVisible={
                  hydraulicFlow ===
                    null
                    ? electricalFlowVisible&&!['off','unverified'].includes(lineStates[route.id])&&route.kind!=='cable-data'
                    : hydraulicFlow
                }
                flow={
                  hydraulicFlow ===
                    null
                    ? flow && !stale && !['off','unverified'].includes(lineStates[route.id]) && route.kind!=='cable-data'
                    : hydraulicFlow
                }
                stale={stale}
                selected={
                  visualSelection?.type ===
                    'route' &&
                  visualSelection.id ===
                    route.id
                }
                onSelect={
                  id =>
                    onSelect({
                      type:
                        'route',

                      id,
                    })
                }
              />
            );
          })}
        </group>
        {view !== 'walk' && <OrbitControls makeDefault enabled={!routePlacement&&!navigationPaused&&!movingEquipment} enableDamping minDistance={0.3} maxDistance={230}
          touches={{ONE:view==='top'?THREE.TOUCH.PAN:THREE.TOUCH.ROTATE,TWO:THREE.TOUCH.DOLLY_PAN}}
          mouseButtons={{LEFT:equipmentEdit?null:THREE.MOUSE.ROTATE,MIDDLE:THREE.MOUSE.DOLLY,RIGHT:equipmentEdit?THREE.MOUSE.ROTATE:THREE.MOUSE.PAN}}
          enablePan maxPolarAngle={equipmentEdit?Math.PI-.05:Math.PI / 2.02} enableRotate={location !== 'apartment' || view !== 'top'} />}
        {!routePlacement&&view !== 'walk' && <CameraKeys mode={view} speed={Math.max(2.5, span * .35)} />}
        {view === 'walk' && location === 'apartment' && <FirstPerson onOverview={onWalkOverview} targetLabel={interactionTarget?.label || (interactionTarget ? `Осмотреть ${sceneEquipment.find(item=>item.id===interactionTarget.id)?.name || (interactionTarget.type==='wall'?'стену':'объект')}` : '')} navigationPaused={navigationPaused} onPosition={onWalkPosition} plan={plan} roomId={focusRoomId} walkFocus={walkFocus} showers={finishes?.showerAssemblies || []} equipment={sceneEquipment.map(item => ({ ...item, size: equipmentDimensions(item) }))} getObstacles={inspectionActive?inspection.getObstacles:undefined} />}
        {view === 'walk' && location === 'apartment' && <FirstPersonInteraction navigationPaused={navigationPaused} onTarget={target => { setInteractionTarget(target); setHoverSelection(target ? { type: target.type, id: target.id } : null); }} onSelect={onSelect} onInteract={inspectionActive?inspection.interact:undefined}/>}
        {inspectionActive&&<InspectionHands session={inspection} source={inspectionFridge?[inspectionFridge.position[0],inspectionFridge.position[1]+.31,inspectionFridge.position[2]]:inspectionMeterPoint} offset={{x:maxX/2,z:maxZ/2}}/>}
        <CameraView preserveView={!!routePlacement||(equipmentEdit||selection?.type==="equipment")&&view!=="top"} wallFocus={mountSection?null:activeWallFocus} fitApartment={openOverview} height={mountSection?mountHeight:floorStudy?.isolateSurfaceId ? .6 : plan.height} inspectionBounds={mountSection?.bounds} inspectionBaseY={mountBaseY} minX={Math.min(...plan.walls.flatMap(w=>[w.x1,w.x2]))} minZ={Math.min(...plan.walls.flatMap(w=>[w.z1,w.z2]))} mode={view} reset={reset} span={span} location={location} maxX={maxX} maxZ={maxZ} windowZ={windowZ} rooms={mountSection?[]:plan.floorSurfaces || []} focusRoomId={mountSection?'':focusRoomId} />
      </Canvas>
      {inspectionTable&&<WalkInspectionPanel active={inspectionActive} session={inspection} target={interactionTarget}
        onFocus={onInspectionFocus} onClose={()=>onInspectionFocus(null)}/>}
      {equipmentEdit&&<div className="vw-placement-status" data-testid="equipment-placement-status" data-selected-count={placementIds.length} data-valid={equipmentPreview?String(equipmentPreview.valid):'none'}>
        <strong>{frameSelection?'Обведите центры предметов · Shift — добавить · Esc — отмена':movingEquipment&&equipmentPreview?.valid?'Отпустите для размещения · Esc — отмена':equipmentPreview?(equipmentPreview.valid?'Можно разместить · предпросмотр':'Нельзя разместить · предпросмотр'):movingEquipment?'Перемещение предмета':placementIds.length>1?'Выбрано предметов — '+placementIds.length:placementIds.length?'Потяните предмет для перемещения':'Выберите предмет в 3D'}</strong>
        <p>{equipmentPreview?.message||(compactPlacement?(placementIds.length?'Для нескольких предметов откройте «Переместить вместе»':'Коснитесь предмета, затем потяните его') : placementIds.length?'Shift + клик — выбор · Alt — без привязки · Esc — сброс':'ЛКМ — выбор · ПКМ — обзор · колесо — масштаб')}</p>
        {equipmentPreview&&<div><button className="vw-button" data-testid="equipment-placement-confirm" disabled={!equipmentPreview.valid||movingEquipment} onClick={onEquipmentConfirm}>✓ Разместить</button><button className="vw-button" data-testid="equipment-placement-cancel" disabled={movingEquipment} onClick={onEquipmentCancel}>Отмена · Escape</button></div>}
      </div>}
      {selectedFloor&&!equipmentEdit&&!floorStudy&&<FloorLayerRibbon roomName={selectedFloor.name} section={selectedFloorSection} levels={surfaceFloorLevels(selectedFloor.surfaceId,plan.surfaceFinishes)} mode={!floorInspection?'finish':floorStages?'stages':floorExploded?'exploded':'assembled'} layerId={floorLayerId} onLayer={setFloorLayerId} onClose={()=>onSelect(null)} nodeControl={wetNodeControl} nodeActive={wetNodeInspection} onEdit={onEditFloor?layerId=>onEditFloor(selectedFloor.surfaceId,layerId):null} onMode={mode=>{setWetNodeInspection(false);setFloorInspection(mode!=='finish');setFloorExploded(mode==='exploded');setFloorStages(mode==='stages');setFloorLayerId(mode==='stages'?selectedFloorSection?.rows[0]?.id||'':'');}}/>}
      {wallAssemblyOpen===undefined&&assemblyOpen&&selectedFrame&&<div style={{position:'absolute',top:60,right:12,zIndex:21,width:'min(440px,calc(100% - 24px))',maxHeight:'65%',overflow:'auto'}}><AssemblyNodePreview key={selectedFrame.id} plan={plan} wall={selectedFrame} devices={devices} routes={routes} roomId={selection?.roomId}/></div>}
      {wallAssemblyOpen===undefined&&selectedFrame&&<div style={{position:'absolute',bottom:100,left:16,zIndex:20,background:'#17242bee',padding:10,borderRadius:8}}><button className="vw-button" onClick={()=>setAssemblyOpen(v=>!v)}>{assemblyOpen?'Собрать перегородку':'Раскрыть участок перегородки'}</button><small style={{display:'block',color:'#cbd5db',maxWidth:260}}>Локальный разрез центрального участка. Состав из проекта; это не проверка прочности.</small></div>}
      {inspectedRoute&&!climateVisible&&(embeddingControlsTarget===undefined?<EmbeddingControls route={inspectedRoute} plan={plan} finishes={finishes} enabled={embeddingEnabled} onToggle={()=>setEmbeddingEnabled(v=>!v)} index={embeddingIndex} onIndex={setEmbeddingIndex} cutaway={embeddingCutaway} onCutaway={setEmbeddingCutaway}/>:embeddingControlsTarget?createPortal(<EmbeddingControls inline route={inspectedRoute} plan={plan} finishes={finishes} enabled={embeddingEnabled} onToggle={()=>setEmbeddingEnabled(v=>!v)} index={embeddingIndex} onIndex={setEmbeddingIndex} cutaway={embeddingCutaway} onCutaway={setEmbeddingCutaway}/>,embeddingControlsTarget):null)}
      {view==='walk'&&location==='apartment'&&hoveredFrame&&<div style={{position:'absolute',bottom:60,left:'50%',transform:'translateX(-50%)',padding:'10px 14px',background:'#16252eee',color:'#e0e8e5',border:'1px solid #52685e',borderRadius:6,pointerEvents:'none',maxWidth:'90%',fontSize:12}}>
        {hoveredFrame.quantities?`Каркас · ПС ${hoveredFrame.quantities.studCount} шт. · TN25 ${hoveredFrame.quantities.screwCount} шт. · геометрическая раскладка`:'Каркас · неполный расчёт узлов'}
      </div>}
      </div>
    </SceneBoundary>
  );
}
import FloorLayerRibbon from './FloorLayerRibbon.jsx';
