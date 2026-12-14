import AssemblyLibrary from './AssemblyLibrary.jsx';
import {expandSelection,setPlacementGroup,copyPlacementGroup,snapPlacement} from './placementGroups.js';
import {copyNearby} from './placementGeometry.js';
import PlacementSelection from './PlacementSelection.jsx';
import {previewPlacement} from './placementSelection.js';
import { routeCollisions } from './routeCollisions.js';
import ClimatePanel,{DoorControls} from './ClimatePanel.jsx';
import AirExperience from './AirExperience.jsx';
import {airTerminals,selectedAirTerminal} from './airExperienceModel.js';
import {addInspectionFridge, createExhibitionWorkspace, exhibitionStops, EXHIBITION_ID, openExhibition} from './visionExhibition.js';
import {EXHIBITION_WATER_BACK, EXHIBITION_WATER_MANIFOLD} from './visionWaterStand.js';
import {INSPECTION_FRIDGE_ID, INSPECTION_TABLE_ID, inspectionFocus} from './walkInspection.js';
import {setDoorAngle} from './doorCommands.js';
import {validateProjectHeight} from './projectHeight.js';
import {engineeringReadiness} from './engineeringReadiness.js';
import FloorInspector from './FloorInspector.jsx';
import FloorRouteBindingPanel from './FloorRouteBindingPanel.jsx';
import {floorDoorways} from './floorDoorways.js';
import FloorJointInspector from './FloorJointInspector.jsx';
import TourNavigator from './TourNavigator.jsx';
import './WorkspaceShell.css';
import {useSceneTouch,useSceneMedia} from './sceneInput.js';
import './MobileWorkspace.css';
import BaseboardPanel from './BaseboardPanel.jsx';
import {
  migrateLegacyFloorHeating,
  stripLegacyFloorHeatingFromSurfaceFinishes,
} from './floorHeating.js';
import { floorSurfaces, roomFloorPlan, applySurfaceCommand, FLOOR_COVERINGS } from './surfaceCommands.js';
import { projectHydraulicStates } from './hydraulicProject.js';
import WaterNetworkControls from './WaterNetworkControls.jsx';
import CabinetControls from './CabinetControls.jsx';
import {waterValveSceneStates} from './waterNetwork.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, FolderOpen, FileText, Droplets, Palette, Box, ChevronRight, Download, Eye, EyeOff, Focus, Layers3, Pause, Play, Save, Search, ShieldCheck, SlidersHorizontal, Workflow, X, Zap, Compass, Grid3x3 } from 'lucide-react';
import LevelZonesPanel from './LevelZonesPanel.jsx';
import { fetchStoredProject, putStoredProject, serializeWorkspace, workspaceFromStored, storeHealth } from './projectSync.js';
import AssemblyNodePreview from './AssemblyNodePreview.jsx';
import WorkspaceScene from './WorkspaceScene';
import { hasRenovationUnderlay } from './RenovationPlanOverlay.jsx';
import PlanEditor from './PlanEditor';
import ProjectLibrary from './ProjectLibrary';
import VisionWelcome from './VisionWelcome.jsx';
import ProjectGuide,{useProjectGuide} from './ProjectGuide.jsx';
import ProjectWorkflow from './ProjectWorkflow.jsx';
import ProjectOutputs from './ProjectOutputs.jsx';
import ServicesEditor from './ServicesEditor';
import CeilingEditor from './CeilingEditor.jsx';
import LevelIssueEditor from './LevelIssueEditor.jsx';
import FloorEditor from './FloorEditor.jsx';
import WallFinishQuickEditor from './WallFinishQuickEditor.jsx';
import {invalidateWallRouteBindings} from './wallRouteBinding.js';
import WallRouteBindingPanel from './WallRouteBindingPanel.jsx';
import WallRouteRelocationPanel from './WallRouteRelocationPanel.jsx';
import {installationSectionIndex} from './routeInstallation.js';
import WallSystemsPanel from './WallSystemsPanel.jsx';
import { wallFinishFaces } from './wallFinishFaces.js';
import { defaultFinishes } from './projectWorkflow';
import { createWorkspacePersistence, workspaceSaveErrorMessage } from './projectStorage';
import ElectricalEditor from './ElectricalEditor';
import SwitchControls, { LightStatus } from './SwitchControls';
import { cabinetBranches, DEVICE_TYPES } from './electricalModel';
import { checkedGeometry, openingWallObstructions, planBounds } from './planGeometry';
import { createRoomRegistry } from './roomIdentity.js';
import { matchesPlanHistory, planHistoryState, prepareGeometryChange } from './geometryChange.js';
import { wallSceneView } from './wallSceneView.js';
import { CEILING_EXAMPLE_ID, WALL_LAYERS_BENCHMARK_ID, WALL_LAYERS_EXAMPLES, layerBenchmarkRoom, wallLayersExampleSelection } from './wallLayersBenchmark.js';
import { CeilingLayersPreview } from './CeilingZonePreview.jsx';
import { EQUIPMENT_TYPES, equipmentDimensions, equipmentPorts,equipmentArrangementIssues,isWaterManifold } from './equipmentModel.js';
import EquipmentArrangementPanel from './EquipmentArrangementPanel.jsx';
import EquipmentPortSummary from './EquipmentPortSummary.jsx';
import FixtureConnectionsPanel from './FixtureConnectionsPanel.jsx';
import { fixtureConnections, fixtureFlowRoutes, isKitchenSink } from './fixtureConnections.js';
import ProjectContextPanel from './ProjectContextPanel.jsx';
import { INSTALLATION_VIEW_MODES } from './routeVisibility.js';
import { resetLeakProtection, triggerLeakProtection, waterProtectionStatus } from './waterProtectionModel.js';
import { STORAGE_KEY, WORKSPACE_VERSION, SYSTEMS, restoreWorkspace, routeIssues, routeLength, systemFor } from './workspaceModel';
import { consolidateDemoLibrary, saveRetiredDemos } from './demoLibrary.js';

const format = (number) => number.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
function readInitial(consolidateDemos) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if(raw===null)return {workspace:createExhibitionWorkspace(),status:'Новый черновик',warning:''};
    const saved=restoreWorkspace(raw);
    const retirement=consolidateDemos?consolidateDemoLibrary(saved,raw):null;
    return {workspace:saved,retirement,status:retirement?'Не сохранено':'Сохранено в браузере',warning:''};
  } catch {
    return { workspace: createExhibitionWorkspace(), status: 'Черновик не сохранён', warning: 'Не удалось прочитать сохранение. Открыт демонстрационный проект; прежние данные пока не изменены.' };
  }
}
function downloadWorkspace(workspace) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(workspace, null, 2)], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = '4solutions-vision.json';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function PropertyInput({ label, value, onChange, placeholder }) {
  return <label className="vw-field"><span>{label}</span><input value={value} maxLength={160} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} /></label>;
}

function CoordinateInput({ value, max, label, onCommit }) {
  const [draft, setDraft] = useState(String(value));
  const number = Number(draft);
  const invalid = draft === '' || !Number.isFinite(number) || number < 0 || number > max;
  return <input aria-label={label} aria-invalid={invalid} type="number" step="0.01" min="0" max={max} value={draft}
    onChange={(event) => setDraft(event.target.value)}
    onBlur={() => { if (invalid) setDraft(String(value)); else onCommit(number); }}
    onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} />;
}

export default function VisionWorkspace({onSceneReady,consolidateDemos=false}={}) {
  const [initial] = useState(()=>readInitial(consolidateDemos));
  const [welcomeOpen,setWelcomeOpen]=useState(true);
  const [editorOpen, setEditorOpen] = useState(false);
  const planNavigation = useRef(new Map());
  const [planReturnId, setPlanReturnId] = useState(null);
  const [wallFocus, setWallFocus] = useState(null);
  const [electricalOpen, setElectricalOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [ceilingOpen, setCeilingOpen] = useState(false);
  const [floorOpen, setFloorOpen] = useState(false);
  const [levelZonesOpen, setLevelZonesOpen] = useState(false);
  const [levelIssue,setLevelIssue]=useState(null);
  const [revealedFixtureId,setRevealedFixtureId]=useState(null);
  const [revealedCabinetId,setRevealedCabinetId]=useState(null);
  const [fixtureMotion,setFixtureMotion]=useState(null);
  const reducedMotion=useSceneMedia('(prefers-reduced-motion: reduce)');
  const [floorEntry,setFloorEntry]=useState({});
  const [guideStart,setGuideStart]=useState(0);
  const [workflowTab,setWorkflowTab]=useState('finishes');
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [workflowOpen, setWorkflowOpen] = useState(false);
  const [routing,setRouting]=useState(false);
  const [placing,setPlacing]=useState(null);
  const [assemblyOpen,setAssemblyOpen]=useState(false);
  const [outputsOpen, setOutputsOpen] = useState(false);
  const [outputRouteId, setOutputRouteId] = useState('');
  const [climateOpen,setClimateOpen]=useState(false);
  const [climateVisible,setClimateVisible]=useState(false);
  const [climateMode,setClimateMode]=useState('air');
  const [airInspection,setAirInspection]=useState(false);
  const [walkFocus,setWalkFocus]=useState(null);
  const walkPosition=useRef(null);
  const [finishPreview, setFinishPreview] = useState(true);
  const [wallMaterialDraft, setWallMaterialDraft] = useState(null);
  const [openOverview,setOpenOverview]=useState(true);
  const [renovationOverlay, setRenovationOverlay] = useState(true);
  const [geometryHistory, setGeometryHistory] = useState({});
  const [workspace, setWorkspace] = useState(initial.workspace);
  const [persistence] = useState(() => createWorkspacePersistence());
  const [storageReady,setStorageReady] = useState(false);
  const [savedDraft,setSavedDraft] = useState(null);
  const revision = useRef(0);
  const [serverWritable, setServerWritable] = useState(false);

  const needsRecovery = useRef(Boolean(initial.warning));
  const [saveStatus, setSaveStatus] = useState(initial.status);
  // Состояние серверного хранилища: показывается в шапке, чтобы было видно,
  // слушается ли сервер и сохранён ли проект на нём.
  const [serverStatus, setServerStatus] = useState({ online: null, stored: null, reason: '' });

  useEffect(() => {
    let cancelled = false;
    const local = persistence.load().then(async record => {
      if (cancelled || revision.current) return record;
      if (record) {
        setWorkspace(record.workspace);
        needsRecovery.current = false;
        setWarning('');
        setSaveStatus('Сохранено в браузере');
      } else if (initial.retirement) {
        try {
          saveRetiredDemos(localStorage,initial.retirement);
          await persistence.save(initial.retirement.workspace);
          if (!cancelled) {
            setWorkspace(initial.retirement.workspace);
            setSaveStatus('Сохранено в браузере');
          }
        } catch {
          // Keep the full library if its archive could not be written.
          if (!cancelled) setSaveStatus('Сохранено в браузере');
        }
      }
      return record;
    }).catch(() => {
      if (!cancelled) setWarning('Не удалось проверить хранилище больших проектов. Проверьте версию перед изменением.');
      return null;
    }).finally(() => { if (!cancelled) setStorageReady(true); });
    storeHealth().then(health => {
      if (cancelled) return;
      setServerStatus({ online: health.online, stored: health.hasProject, updatedAt: health.updatedAt, reason: health.reason || '' });
      if (health.online && !health.hasProject) setServerWritable(true);
    });
    Promise.all([fetchStoredProject(),local]).then(([stored,record]) => {
      if (cancelled || !stored) return;
      try {
        const fromServer = workspaceFromStored(stored.raw);
        if (!fromServer.projects || !Object.keys(fromServer.projects).length) return;
        setServerWritable(true);
        if (revision.current || (record && !(Date.parse(stored.updatedAt) > record.savedAt))) return;
        setWorkspace(fromServer);
        setSaveStatus('Проект загружен с сервера');
        setServerStatus({ online: true, stored: true, updatedAt: stored.updatedAt });
      } catch (error) {
        setServerStatus({ online: true, stored: false, reason: error.message });
      }
    });
    return () => { cancelled = true; };
  }, []);
  const [warning, setWarning] = useState(initial.warning);
  const [selection, setSelection] = useState({ type: 'route', id: 'e3' });
  const [visibleSystems, setVisibleSystems] = useState(Object.fromEntries(SYSTEMS.map((system) => [system.id, true])));
  const [finishLayersVisible, setFinishLayersVisible] = useState({ tile: true, waterproofing: true });
  const [ceilingVisible, setCeilingVisible] = useState(true);
  const [equipmentVisible, setEquipmentVisible] = useState(true);
  const [baseboardsVisible, setBaseboardsVisible] = useState(true);
  const [equipmentPortsVisible, setEquipmentPortsVisible] = useState(false);
  const [environmentVisible, setEnvironmentVisible] = useState(false);
  const [focusRoomId, setFocusRoomId] = useState('');
  const [showFloorHeating, setShowFloorHeating] = useState(false);
  const [wallsVisible, setWallsVisible] = useState(true);
  const [xray, setXray] = useState(false);
  const [flow, setFlow] = useState(false);
  const [installationView, setInstallationView] = useState('finish');
  const [installationDepthMm, setInstallationDepthMm] = useState(2000);
  const [view, setView] = useState('orbit');
  const [equipmentEdit,setEquipmentEdit]=useState(false);
  const [equipmentMovePlane,setEquipmentMovePlane]=useState('auto');
  const ceilingBeforeEquipmentEdit=useRef(null);
  const [equipmentHistory,setEquipmentHistory]=useState(null);
  const [equipmentDraft,setEquipmentDraft]=useState(null);
  const [showerDrainPreview,setShowerDrainPreview]=useState(null);
  const [floorBindingPreview,setFloorBindingPreview]=useState(null);
  const [routeEmbeddingTarget,setRouteEmbeddingTarget]=useState(null);
  useEffect(()=>{if(equipmentEdit)setMobilePanel('inspector');},[equipmentEdit]);
  useEffect(()=>{setEquipmentEdit(false);setEquipmentHistory(null);if(ceilingBeforeEquipmentEdit.current!==null)setCeilingVisible(ceilingBeforeEquipmentEdit.current);ceilingBeforeEquipmentEdit.current=null;},[workspace.activePlanId]);
  useEffect(()=>{if(view==='walk'&&equipmentEdit){setEquipmentEdit(false);if(ceilingBeforeEquipmentEdit.current!==null)setCeilingVisible(ceilingBeforeEquipmentEdit.current);ceilingBeforeEquipmentEdit.current=null;}},[view,equipmentEdit]);
  const [reset, setReset] = useState(0);
  const [location, setLocation] = useState('apartment');
  const [workspaceMode,setWorkspaceMode]=useState('project');
  const [worldControlsOpen,setWorldControlsOpen]=useState(false);
  const [visibilityTab,setVisibilityTab]=useState('layers');
  const [hour, setHour] = useState(16);
  const [life, setLife] = useState(true);
  const [timeRunning, setTimeRunning] = useState(false);
  useEffect(() => {
    if (!timeRunning) return;
    const timer = setInterval(() => setHour(current => (current + 0.05) % 24), 1000);
    return () => clearInterval(timer);
  }, [timeRunning]);
  const timeLabel = String(Math.floor(hour)).padStart(2, '0') + ':' + String(Math.floor(hour % 1 * 60)).padStart(2, '0');
  const [tab, setTab] = useState('properties');
  const [contextView, setContextView] = useState(null);
  const [contextFindRequest,setContextFindRequest]=useState(0);
  useEffect(()=>setContextView(null),[workspace.activePlanId]);
  const [checkFilter,setCheckFilter]=useState('all');
  const [query, setQuery] = useState('');
  const [mobilePanel, setMobilePanel] = useState(null);
  const smallScreen=useSceneMedia('(max-width: 700px)'),touchNavigation=useSceneTouch();
  const closeScenePanels=()=>{setMobilePanel(null);setWorldControlsOpen(false);};
  const toggleScenePanel=id=>{setWorldControlsOpen(false);setMobilePanel(mobilePanel===id?null:id);};
  const savedProject = workspace.projects[workspace.activePlanId];
  const guideProgress=useProjectGuide(workspace.activePlanId,guideStart);
  useEffect(()=>{
    if(smallScreen&&mobilePanel&&guideProgress.state.active&&!guideProgress.state.folded)guideProgress.setState(s=>({...s,folded:true}));
  },[smallScreen,mobilePanel,guideProgress.state.active,guideProgress.state.folded]);

  const runtimeFloorHeatingZones =
    savedProject.floorHeatingZones ||
    migrateLegacyFloorHeating(
      savedProject.surfaceFinishes ||
        []
    );

  const runtimeSurfaceFinishes =
    stripLegacyFloorHeatingFromSurfaceFinishes(
      savedProject.surfaceFinishes ||
        []
    );

  const hydraulicStates = useMemo(() => projectHydraulicStates(workspace.projects[workspace.activePlanId]), [workspace]);

  const project = {
    ...savedProject,
    surfaceFinishes:
      runtimeSurfaceFinishes,
    floorHeatingZones:
      runtimeFloorHeatingZones,
    electricalCircuits:
      savedProject.electricalCircuits || [],
    devices: savedProject.devices || [],
    ceilings: savedProject.ceilings || [],
    equipment: savedProject.equipment || [],
    baseboards: savedProject.baseboards || [],
    roomRegistry:
      savedProject.roomRegistry ||
      createRoomRegistry(
        savedProject.geometry
      ),
  };
  const waterValveStates=useMemo(()=>waterValveSceneStates(project),[project.equipment,project.hydraulics,project.waterProtection]);
  const { floors: visibleRooms, openCourtyards } = useMemo(
    () => roomFloorPlan(project),
    [savedProject.geometry, savedProject.roomRegistry],
  );
  const plan = {
    climate:project.climate,
    id: workspace.activePlanId,
    name: project.name,
    underlay: project.underlay,
    openCourtyards,
    renovationOverlay: renovationOverlay && hasRenovationUnderlay(project),
    ...project.geometry,
    floorSurfaces:
      visibleRooms,
    surfaceFinishes:
      project.surfaceFinishes || [],
    floorHeatingZones:
      project.floorHeatingZones || [],
    equipment:
      project.equipment || [],
    baseboards:
      project.baseboards || [],
    roomRegistry:
      project.roomRegistry || [],
    showFloorHeating,
  };
  const dimensions = planBounds(plan);
  const terminals=useMemo(()=>airTerminals(project),[savedProject]);
  const airActive=climateVisible&&location==='apartment'&&!equipmentEdit;
  const overviewActive=openOverview&&finishPreview&&!airActive&&!environmentVisible&&location==='apartment'&&view!=='walk'&&!equipmentEdit;
  const toggleFinishView=()=>{setFinishPreview(!finishPreview);setXray(finishPreview);setInstallationView(finishPreview?'all-hidden':'finish');setLocation('apartment');};
  useEffect(()=>{setAirInspection(false);},[selection?.type,selection?.id,plan.id]);
  const history = geometryHistory[plan.id] || { past: [], future: [] };
  const route = selection?.type === 'route' ? project.routes.find((item) => item.id === selection.id) : null;
  const selectedInstallation=route?.installationSections?.find(s=>installationSectionIndex(route,s)===(selection?.segmentIndex??0));
  const device = selection?.type === 'device' ? project.devices.find(item => item.id === selection.id) : null;
  const cabinetRevealed=!!device&&device.id===revealedCabinetId&&location==='apartment'&&!equipmentEdit;
  const cabinetRouteIds=cabinetRevealed?new Set(cabinetBranches(project,device).flatMap(branch=>branch.routes.map(route=>route.id))):undefined;
  const equipment = selection?.type === 'equipment' ? project.equipment.find(item => item.id === selection.id) : null;
  const fixturePorts=useMemo(()=>isKitchenSink(equipment)?fixtureConnections(project,equipment):null,[project.routes,project.equipment,equipment]);
  const revealedFixture=project.equipment.find(item=>item.id===revealedFixtureId);
  const revealedPorts=useMemo(()=>isKitchenSink(revealedFixture)?fixtureConnections(project,revealedFixture):null,
    [project.routes,project.equipment,revealedFixture]);
  const revealFixture=!!revealedPorts&&!equipmentEdit&&location==='apartment';
  const revealedRouteIds=revealFixture?new Set(revealedPorts.flatMap(port=>port.links.map(link=>link.id))):undefined;
  const fixtureFlowIds=revealFixture?fixtureFlowRoutes(revealedPorts,hydraulicStates):undefined;
  const fixtureNodes=[];
  for(const port of fixturePorts||[]){
    if(!['cws','hws'].includes(port.system))continue;
    for(const link of port.links){
      for(const id of hydraulicStates[link.id]?.upstreamSourceIds||[]){
        if(!fixtureNodes.some(node=>node.id===id))fixtureNodes.push({id,label:port.system==='cws'?'К вводу ХВС':'К вводу ГВС'});
      }
      const sourceId=project.routes.find(route=>route.id===link.id)?.sourcePort?.equipmentId;
      if(project.equipment.some(item=>item.id===sourceId&&isWaterManifold(item.type))&&!fixtureNodes.some(node=>node.id===sourceId)){
        fixtureNodes.push({id:sourceId,label:'К коллектору'});
      }
    }
  }
  const fixtureFlowPlaying=fixtureMotion??!reducedMotion;
  const toggleFixtureFlow=()=>setFixtureMotion(!fixtureFlowPlaying);
  useEffect(()=>{setRevealedFixtureId(null);setFixtureMotion(null);},[plan.id]);
  const [placementIds,setPlacementIds]=useState([]);
  const [frameSelection,setFrameSelection]=useState(false);
  useEffect(()=>{setPlacementIds([]);setFrameSelection(false);},[workspace.activePlanId,equipmentEdit]);
  const activeIds=useMemo(()=>{
    if(!equipment)return [];
    if(!equipmentEdit)return [equipment.id];
    return expandSelection(savedProject.equipment,placementIds.includes(equipment.id)?placementIds:[equipment.id]);
  },[equipmentEdit,placementIds,equipment?.id,savedProject]);
  const draftPreview=useMemo(()=>equipmentDraft?previewPlacement(project,equipmentDraft.id,equipmentDraft.patch,activeIds):null,[equipmentDraft,savedProject,activeIds]);
  const arrangedEquipment=equipment&&draftPreview?.item?.id===equipment.id?draftPreview.item:equipment;
  useEffect(()=>{setEquipmentDraft(null);},[savedProject,equipmentEdit,view,location]);
  useEffect(()=>{setEquipmentDraft(current=>current&&current.id!==selection?.id?null:current);},[selection?.id]);
  useEffect(()=>{const cancel=event=>{if(event.key==='Escape')setEquipmentDraft(null);};window.addEventListener('keydown',cancel);return()=>window.removeEventListener('keydown',cancel);},[]);
  const protectionRole = equipment ? waterProtectionStatus(project.waterProtection, equipment.id) : null;
  const wall = selection?.type === 'wall' ? plan.walls.find((item) => item.id === selection.id) : null;
  const wallFace = wall ? wallFinishFaces(plan, wall).find(item => item.id === selection.faceId) : null;
  const sceneFinishes = mobilePanel === 'inspector' && tab === 'properties' && wallFace &&
    wallMaterialDraft?.faceId === wallFace.id ? wallMaterialDraft.finishes : null;
  const collisions = useMemo(() => { const saved = workspace.projects[workspace.activePlanId]; return routeCollisions(saved.routes, saved.devices || []); }, [workspace]);
  const arrangementIssues=useMemo(()=>equipmentArrangementIssues(project),[project.equipment,project.devices,project.baseboards,project.geometry,project.roomRegistry,project.climate,project.surfaceFinishes]);
  const readiness=useMemo(()=>engineeringReadiness(project),[project.equipment,project.routes,project.geometry,project.roomRegistry,project.surfaceFinishes,project.finishes?.showerAssemblies,project.hydraulics,project.waterProtection,project.climate]);
  const openingIssues=useMemo(()=>openingWallObstructions(project.geometry)
    .map(({wallId,name,message})=>({type:'wall',id:wallId,name,message})),[project.geometry]);
  const issues = project.routes.flatMap((item) => routeIssues(item, project.devices).map((message) => ({ id: item.id, name: item.name, message }))).concat(openingIssues,collisions.items,arrangementIssues,readiness.items);
  const filteredRoutes = project.routes.filter((item) => (item.name + ' ' + systemFor(item).name).toLowerCase().includes(query.toLowerCase()));

  const save = async (next) => {
    const ticket = ++revision.current;
    setSaveStatus('Сохранение…');
    try {
      await persistence.save(next,{preserveRecovery:needsRecovery.current});
      if (ticket !== revision.current) return;
      needsRecovery.current = false;
      setSavedDraft(next);
      setSaveStatus('Сохранено в браузере');
      setWarning('');
    } catch (error) {
      if (ticket !== revision.current) return;
      setSaveStatus('Не сохранено');
      setWarning(workspaceSaveErrorMessage(error));
    }
  };
  const commit = (next) => {
    const updated = { ...next, version: WORKSPACE_VERSION };
    setWorkspace(updated);
    void save(updated);
  };
  // Отправляем на сервер только правки, успешно сохранённые в браузере.
  useEffect(() => {
    if (!serverWritable || savedDraft !== workspace) return;
    const timer = setTimeout(() => {
      putStoredProject(serializeWorkspace(workspace)).then(result => {
        if (!result.ok) setServerStatus({ online: true, stored: false, reason: result.reason });
        else setServerStatus({ online: true, stored: true, updatedAt: result.updatedAt });
      });
    }, 800);
    return () => clearTimeout(timer);
  }, [workspace, serverWritable, savedDraft]);
  const updateProject = (patch) => commit({ ...workspace, projects: { ...workspace.projects, [plan.id]: invalidateWallRouteBindings({ ...project, ...patch }) } });
  const changeDoorAngle=(id,angle)=>updateProject({climate:setDoorAngle(project,id,angle,view==='walk'?walkPosition.current:null)});
  // Only consecutive placement edits can share a history. A different project
  // revision (including imported data) must never inherit stale pipe endpoints.
  const placementHistory = equipmentHistory?.current === savedProject ? equipmentHistory : {past:[],future:[]};
  const applyPlacement = (patch,past,future) => {
    const current = invalidateWallRouteBindings({...project,...patch});
    commit({...workspace,projects:{...workspace.projects,[plan.id]:current}});
    setEquipmentHistory({current,past,future});
  };
  const stepPlacement = redo => {
    const {past,future} = placementHistory;
    const move = (redo ? future : past).at(-1);
    if (!move || equipmentDraft) return;
    if(move.assemblyId)choose(redo?{type:'equipment',id:move.assemblyId}:null);
    if(move.copyId){choose({type:"equipment",id:redo?move.copyId:move.sourceId});setPlacementIds(redo?[]:move.sourceIds);}
    if (redo) applyPlacement(move.after,[...past,move],future.slice(0,-1));
    else applyPlacement(move.before,past.slice(0,-1),[...future,move]);
  };
  const placeAssembly=({first,...after})=>{
    const before={equipment:project.equipment,devices:project.devices,routes:project.routes};
    restoreWorkspace(JSON.stringify({...workspace,projects:{...workspace.projects,[plan.id]:{...savedProject,...after}}}));
    const move={before,after,assemblyId:first};
    applyPlacement(after,[...placementHistory.past.slice(-29),move],[]);
    setAssemblyOpen(false);
    choose({type:'equipment',id:first});
  };
  const groupSelected=remove=>{
    if(equipmentDraft||activeIds.length<2)return;
    const after={equipment:setPlacementGroup(project,activeIds,remove)};
    const move={before:{equipment:project.equipment},after};
    setPlacementIds(activeIds);
    applyPlacement(after,[...placementHistory.past.slice(-29),move],[]);
  };
  const copySelected=()=>{
    if(!equipmentEdit||equipmentDraft||!equipment)return;
    try{
      const group=activeIds.length>1;
      const result=group?copyPlacementGroup(project,activeIds):null;
      const id=group?result.ids[0]:'eq-'+crypto.randomUUID();
      const before={equipment:project.equipment,devices:project.devices,routes:project.routes};
      const after=group?{equipment:result.equipment,devices:result.devices,routes:result.routes}
        :{equipment:copyNearby(project,equipment,id)};
      if(group)restoreWorkspace(JSON.stringify({...workspace,projects:{...workspace.projects,[plan.id]:{...savedProject,...after}}}));
      const move={before,after,copyId:id,sourceId:equipment.id,sourceIds:activeIds};
      applyPlacement(after,[...placementHistory.past.slice(-29),move],[]);
      choose({type:'equipment',id});
    }catch(error){setWarning(error.message);}
  };
  const changeEquipment=(id,patch)=>{
    try{
      const checked=previewPlacement(project,id,patch,activeIds);
      if(!checked.valid)throw Error(checked.message);
      const next=checked.project;
      const before={equipment:project.equipment,devices:project.devices,routes:project.routes};
      const after={equipment:next.equipment,devices:next.devices,routes:next.routes};
      if(JSON.stringify(before)===JSON.stringify(after))return true;
      applyPlacement(after,[...placementHistory.past.slice(-29),{before,after}],[]);
      return true;
    }catch(error){setWarning(error.message);return false;}
  };
  const stageEquipment=(id,patch)=>setEquipmentDraft(current=>({id,patch:{...(current?.id===id?current.patch:{}),...patch}}));
  const toggleEquipmentEdit=()=>{
    if(equipmentEdit&&equipmentDraft)return;
    setEquipmentEdit(v=>!v);setLocation('apartment');
    if(!equipmentEdit){ceilingBeforeEquipmentEdit.current=ceilingVisible;if(view==='walk')setView('orbit');setEquipmentVisible(true);setCeilingVisible(false);}
    else{if(ceilingBeforeEquipmentEdit.current!==null)setCeilingVisible(ceilingBeforeEquipmentEdit.current);ceilingBeforeEquipmentEdit.current=null;}
  };
  const moveEquipment=(id,position)=>stageEquipment(id,{position});
  const dragEquipment=(id,position,snap)=>{
    const target=snap?snapPlacement(project,id,position,activeIds):position;
    stageEquipment(id,{position:target});
    return target;
  };
  const finishEquipmentDrag=(id,position,initialDraft)=>{
    // Use the last pointer sample, even when React has not painted it yet.
    // Dragging a resize or rotation draft must not silently accept those edits.
    const pending=initialDraft?.id===id?initialDraft.patch:null;
    const patch={...pending,position};
    if((pending&&Object.keys(pending).some(key=>key!=='position')) ||
       !previewPlacement(project,id,patch,activeIds).valid){
      setEquipmentDraft({id,patch});
      return;
    }
    if(changeEquipment(id,patch))setEquipmentDraft(null);
  };
  const confirmEquipment=()=>{
    if(!equipmentDraft || !draftPreview?.valid)return;
    // Revalidate against the saved model on application; preview data is never persisted.
    if(changeEquipment(equipmentDraft.id,equipmentDraft.patch))setEquipmentDraft(null);
  };
  const applyElectrical = operation => {
    try { const next = operation(); updateProject({devices: next.devices, routes: next.routes, electricalCircuits:next.electricalCircuits}); }
    catch (cause) { setWarning(cause.message); }
  };
  const checkHeight = next => {
    validateProjectHeight(project,next.height);
    return checkedGeometry(next,{allowExistingWorldOpeningConflicts:true});
  };
  const reviewGeometry = next => prepareGeometryChange(project, checkHeight(next));
  const updateGeometry = (next, reviewed = reviewGeometry(next)) => {
    const before = planHistoryState(project);
    const after = planHistoryState(invalidateWallRouteBindings(reviewed.project));
    if (matchesPlanHistory(project, after)) return;
    const past = matchesPlanHistory(project, history.past.at(-1)?.after) ? history.past : [];
    setGeometryHistory(current => ({ ...current, [plan.id]: { past: [...past, {before, after}].slice(-50), future: [] } }));
    updateProject(after);
  };
  const canUndoGeometry = editorOpen && matchesPlanHistory(project, history.past.at(-1)?.after);
  const canRedoGeometry = editorOpen && matchesPlanHistory(project, history.future[0]?.before);
  const undoGeometry = () => {
    if (!canUndoGeometry) return;
    const entry = history.past.at(-1);
    checkHeight(entry.before.geometry);
    setGeometryHistory(current => ({ ...current, [plan.id]: { past: history.past.slice(0, -1), future: [entry, ...history.future] } }));
    updateProject(entry.before);
  };
  const redoGeometry = () => {
    if (!canRedoGeometry) return;
    const entry = history.future[0];
    checkHeight(entry.after.geometry);
    setGeometryHistory(current => ({ ...current, [plan.id]: { past: [...history.past, entry], future: history.future.slice(1) } }));
    updateProject(entry.after);
  };
  const updateRoute = (patch) => updateProject({ routes: project.routes.map((item) => item.id === route.id ? { ...item, ...patch } : item) });
  const isAirSelection = next => !!selectedAirTerminal(terminals,next) || next?.type==='door'&&project.climate?.doors.some(d=>d.openingId===next.id);
  const selectMembers=(ids,add=false)=>{
    const keys=expandSelection(project.equipment,add?[...activeIds,...ids]:ids);
    setFrameSelection(false);
    choose(keys.length?{type:'equipment',id:keys.includes(equipment?.id)?equipment.id:keys[0]}:null);
    setPlacementIds(keys);
  };
  const toggleMember=id=>{
    if(equipmentDraft)return;
    if(!id){selectMembers([equipment.id]);return;}
    const keys=expandSelection(project.equipment,[id]);
    selectMembers(activeIds.includes(id)?activeIds.filter(k=>!keys.includes(k)):[...activeIds,...keys]);
  };
  useEffect(()=>{
    if(routing || placing || assemblyOpen || !equipmentEdit || view==='walk' || editorOpen || electricalOpen || servicesOpen || libraryOpen || floorOpen || ceilingOpen || outputsOpen || workflowOpen)return;
    const shortcut=event=>{
      if(event.defaultPrevented||event.isComposing||event.altKey||event.target.closest?.('input,textarea,select,[contenteditable=true],[role=dialog]'))return;
      if(event.key==='Escape'){
        if(frameSelection)setFrameSelection(false);
        else if(!equipmentDraft){setPlacementIds([]);setSelection(null);}
        return;
      }
      if(!(event.ctrlKey||event.metaKey))return;
      if(event.code==='KeyG'&&activeIds.length>1){
        event.preventDefault();
        if(!event.repeat)groupSelected(event.shiftKey);
        return;
      }
      if(event.code==='KeyD'&&equipment){
        event.preventDefault();
        if(!event.repeat)copySelected();
        return;
      }
      if(event.code!=='KeyZ'&&event.code!=='KeyY')return;
      event.preventDefault();
      if(!event.repeat)stepPlacement(event.code==='KeyY'||event.shiftKey);
    };
    window.addEventListener('keydown',shortcut);
    return ()=>window.removeEventListener('keydown',shortcut);
  });
  const choose = (next) => {
    if(equipmentEdit&&!placementIds.includes(next?.id))setPlacementIds([]);
    if(workspaceMode==='tour'&&!equipmentEdit&&next?.type==='equipment'&&next.id===EXHIBITION_WATER_BACK&&
      project.equipment.some(item=>item.id===EXHIBITION_WATER_MANIFOLD)){
      next={...next,id:EXHIBITION_WATER_MANIFOLD};
    }
    if(next?.type!=='device'||next.id!==revealedCabinetId)setRevealedCabinetId(null);
    const nextEquipment=next?.type==='equipment'?project.equipment.find(item=>item.id===next.id):null;
    if(revealedFixtureId&&next?.id!==revealedFixtureId&&
      !isWaterManifold(nextEquipment?.type)&&!['water-inlet-cws','water-inlet-hws','shutoff-cws','shutoff-hws'].includes(nextEquipment?.type)){
      setRevealedFixtureId(null);
    }
    setContextFindRequest(0);
    setSelection(next);
    setTab('properties');
    setMobilePanel(next ? airActive&&isAirSelection(next) ? smallScreen?'air':null : 'inspector' : null);
  };
  const closePlanEditor = snapshot => {
    planNavigation.current.set(plan.id, snapshot);
    setPlanReturnId(null);
    setEditorOpen(false);
  };
  const showWallInScene = (wall, face, target) => {
    const room = visibleRooms.find(item => item.id === face?.roomId);
    const camera = wallSceneView(wall, face, room, wall.height ?? plan.height);
    setWallFocus({projectId:plan.id, wallId:wall.id, camera});
    setLocation('apartment');
    setView('orbit');
    setFocusRoomId('');
    setFinishPreview(true);
    setInstallationView('finish');
    setXray(false);
    setWallsVisible(true);
    setOpenOverview(true);
    setClimateVisible(false);
    setAirInspection(false);
    setEquipmentEdit(false);
    setMobilePanel(smallScreen ? null : 'inspector');
    setTab('properties');
    setSelection(target);
  };
  const openWallFromPlan = (wall, face, snapshot) => {
    closePlanEditor(snapshot);
    setPlanReturnId(plan.id);
    setWorkspaceMode('project');
    showWallInScene(wall, face, {type:'wall', id:wall.id, roomId:face?.roomId, faceId:face?.id});
  };
  const focusWallInScene = target => {
    if (equipmentDraft || !target) return;
    const wall = plan.walls.find(item=>item.id===target.id);
    if (!wall) return;
    const face = wallFinishFaces(plan,wall).find(item=>item.id===target.faceId);
    showWallInScene(wall, face, target);
  };
  const returnToPlan = () => {
    if (equipmentDraft) return;
    setWallFocus(null);
    setPlanReturnId(null);
    if (selection?.wallRelocation) setSelection(null);
    setEditorOpen(true);
  };
  const chooseRoute = (id) => {
    const selectedRoute = project.routes.find((item) => item.id === id);
    if(!selectedRoute || !systemFor(selectedRoute))return;
    setVisibleSystems((current) => ({ ...current, [systemFor(selectedRoute).id]: true }));
    setLocation('apartment');
    setClimateVisible(false);
    choose({ type: 'route', id, inspect:true });
    if(!(airActive&&isAirSelection({type:'route',id})))setMobilePanel('inspector');
  };
  const openWallBindingFromPlan = (previous,review,snapshot) => {
    const first = previous[0];
    closePlanEditor(snapshot);
    setPlanReturnId(plan.id);
    setWorkspaceMode('project');
    chooseRoute(first.routeId);
    setSelection({type:'route',id:first.routeId,segmentIndex:first.index,inspect:true,
      wallRelocation:{previous,project:review.project,base:savedProject}});
  };
  const applyRouteRelocation = next => {
    if (selection.wallRelocation.base!==savedProject) throw Error('Проект изменился. Вернитесь в планировку и повторите проверку.');
    updateGeometry(next.geometry,{project:next});
    setSelection(current=>({...current,wallRelocation:null,segmentIndex:undefined}));
  };
  const editRelocationOnPlan = target => {
    const draft = selection.wallRelocation;
    if (draft.base!==savedProject) throw Error('Проект изменился. Вернитесь в планировку и повторите проверку.');
    updateGeometry(draft.project.geometry,{project:draft.project});
    editContextInstallation({type:'route',id:target.routeId,segmentIndex:target.index});
  };
  const navigateContext=(next,properties=false)=>{
    if(equipmentDraft)return;
    if(next?.type==='route'){
      if(!project.routes.some(r=>r.id===next.id))return;
      chooseRoute(next.id);
      setSelection({...next,inspect:true});
    }else choose(next);
    setTab(properties?'properties':'context');setMobilePanel('inspector');
  };
  const engineeringEditorFor=id=>{
    const item=project.routes.find(route=>route.id===id),system=item&&systemFor(item);
    return system&&(['electric','data'].includes(system.id)?'electrical':'services');
  };
  const editContextInstallation=next=>{
    if(equipmentDraft)return;
    const editor=engineeringEditorFor(next.id);
    if(!editor)return;
    navigateContext(next,true);
    if(editor==='electrical')setElectricalOpen(true);else setServicesOpen(true);
  };
  const openLevelIssue=(target,onReturn)=>{
    if (equipmentDraft) throw Error('Завершите расстановку перед редактированием трасс.');
    const baseProject=workspace.projects[plan.id];
    if (target.type==='shower') {
      const shower=project.finishes?.showerAssemblies?.find(item=>item.id===target.id&&item.surfaceId===target.surfaceId);
      if (!shower) throw Error('Душевая уже изменилась. Обновите проверку.');
      setLevelIssue({target,onReturn,baseProject,mode:'shower'});
      return;
    }
    const mode=engineeringEditorFor(target.id);
    if (!mode) throw Error('Трасса уже изменилась. Обновите проверку.');
    const segmentIndex=target.segmentIndex>=0?target.segmentIndex:undefined;
    if (segmentIndex!==undefined&&!project.routes.find(route=>route.id===target.id)?.points[segmentIndex+1]) {
      throw Error('Участок трассы изменился. Обновите проверку.');
    }
    const selection={type:'route',id:target.id,segmentIndex,inspect:true};
    setLevelIssue({target,onReturn,baseProject,mode,selection});
  };
  const closeLevelIssue=()=>{
    setLevelIssue(null);
    levelIssue.onReturn?.(levelIssue.baseProject!==workspace.projects[plan.id]);
  };
  const openFixtureRoute=target=>{
    if(equipmentDraft||!project.routes.find(route=>route.id===target.id)?.points[target.segmentIndex+1])return;
    setLevelIssue({mode:'services',selection:target,source:'fixture',title:'Участок трассы мойки',
      returnLabel:'К мойке',target:{context:equipment.name}});
  };
  const toggleFixtureReveal=()=>{
    const revealing=revealedFixtureId!==equipment?.id;
    setRevealedFixtureId(revealing?equipment?.id:null);
    if(smallScreen&&revealing)closeScenePanels();
  };
  const openFixtureWaterNode=id=>{
    setRevealedFixtureId(equipment.id);
    choose({type:'equipment',id});
  };
  const findMountingNodes=()=>{
    if(equipmentDraft)return;
    setWorldControlsOpen(false);setTab('context');setContextFindRequest(v=>v+1);setMobilePanel('inspector');
  };
  const showContextSystem=id=>{
    if(equipmentDraft||!SYSTEMS.some(s=>s.id===id))return;
    if(!contextView)setContextView({visibleSystems,finishPreview,xray,installationView,installationDepthMm,focusRoomId,view,location,ceilingVisible,wallsVisible,equipmentVisible,openOverview,climateVisible,airInspection,equipmentEdit,flow});
    setVisibleSystems(Object.fromEntries(SYSTEMS.map(s=>[s.id,s.id===id])));
    setLocation('apartment');setFocusRoomId('');setView('orbit');setReset(v=>v+1);
    setFinishPreview(false);setXray(true);setInstallationView('all');setInstallationDepthMm(2000);
    setCeilingVisible(false);setWallsVisible(true);setEquipmentVisible(true);setOpenOverview(false);
    setEquipmentEdit(false);setClimateVisible(false);setAirInspection(false);setFlow(false);
  };
  const restoreContextView=()=>{
    if(equipmentDraft||!contextView)return;
    setVisibleSystems(contextView.visibleSystems);setFinishPreview(contextView.finishPreview);setXray(contextView.xray);
    setInstallationView(contextView.installationView);setInstallationDepthMm(contextView.installationDepthMm);
    setFocusRoomId(contextView.focusRoomId);setView(contextView.view);setLocation(contextView.location);
    setCeilingVisible(contextView.ceilingVisible);setWallsVisible(contextView.wallsVisible);setEquipmentVisible(contextView.equipmentVisible);
    setOpenOverview(contextView.openOverview);setClimateVisible(contextView.climateVisible);setAirInspection(contextView.airInspection);
    setEquipmentEdit(contextView.equipmentEdit);setFlow(contextView.flow);setReset(v=>v+1);setContextView(null);
  };
  const focusAirRoom=(id,point=null)=>{if(!point){setSelection(null);setAirInspection(false);setMobilePanel(null);}setFocusRoomId(id);setView(point?'walk':id&&view==='walk'?'walk':'top');setLocation('apartment');setWalkFocus(point?{point:[...point]}:null);setReset(v=>v+1);};
  const changeAirMode=mode=>{
    if(equipmentDraft)return;
    setClimateMode(mode==='interior'?'air':mode);setClimateVisible(mode!=='interior');setAirInspection(false);setMobilePanel(null);
    setLocation('apartment');setFinishPreview(true);setXray(false);setInstallationView('finish');setCeilingVisible(true);setEquipmentVisible(true);setWallsVisible(true);
    if(mode!=='interior'&&view!=='walk'){const room=plan.floorSurfaces.find(r=>r.id===focusRoomId)||plan.floorSurfaces.find(r=>r.name==='Кухня-гостиная')||plan.floorSurfaces[0];setFocusRoomId(room?.id||'');setView('walk');}
  };
  const enterCleanOverview=()=>{
    setWalkFocus(null);setClimateVisible(false);setClimateMode('air');setAirInspection(false);setFinishPreview(true);setXray(false);setInstallationView('finish');setCeilingVisible(true);setMobilePanel(null);setFocusRoomId('');setView('orbit');setOpenOverview(true);setSelection(null);
  };
  const stops=plan.id===EXHIBITION_ID?exhibitionStops(plan.floorSurfaces):[];
  const hallStop=stops.find(stop=>stop.id==='hall');
  const waterBoard=hallStop&&project.equipment.find(item=>item.id===EXHIBITION_WATER_BACK);
  const tourStops=waterBoard?[...stops,{
    id:'water',label:'Щит воды',roomId:hallStop.roomId,detail:true,
    from:{x:waterBoard.position[0]-(smallScreen?0:.24),z:waterBoard.position[2]-(smallScreen?4.65:3.55)},
    aim:[waterBoard.position[0]-(smallScreen?0:.37),1.14,waterBoard.position[2]],
  }]:stops;
  const showExhibitionStop=stop=>{
    if(!stop||equipmentDraft)return;
    setRevealedFixtureId(null);setRevealedCabinetId(null);
    setWorkspaceMode('tour');setLocation('apartment');setView('walk');
    setFocusRoomId(stop.roomId);setWalkFocus({point:stop.aim,start:stop.from,stopId:stop.id});
    setFinishPreview(true);setXray(false);setInstallationView('finish');
    setWallsVisible(true);setCeilingVisible(true);setEquipmentVisible(true);
    setVisibleSystems(Object.fromEntries(SYSTEMS.map(system=>[system.id,true])));
    setClimateVisible(false);setAirInspection(false);setEquipmentEdit(false);setSelection(null);
    closeScenePanels();
    if(stop.id==='water'){
      setFlow(true);
      setSelection({type:'equipment',id:EXHIBITION_WATER_MANIFOLD});
      setTab('properties');
      if(!smallScreen)setMobilePanel('inspector');
    }
  };
  const focusWalkInspection=kind=>{
    if(!kind){setWalkFocus(null);return;}
    const table=project.equipment.find(item=>item.id===INSPECTION_TABLE_ID);
    if(!table||equipmentDraft)return;
    try{
      const next=addInspectionFridge(project);
      const fridge=next.equipment.find(item=>item.id===INSPECTION_FRIDGE_ID);
      const focus=inspectionFocus(kind,table,fridge);
      if(!focus)return;
      if(next!==project)updateProject({equipment:next.equipment});
      setFocusRoomId(kind==='fridge'?fridge.roomId:table.roomId);
      setInspectionFinish();
      setWalkFocus({...focus,inspection:true});
    }catch(error){setWarning(error.message);}
  };
  const setInspectionFinish=()=>{
    setRevealedFixtureId(null);setRevealedCabinetId(null);
    setSelection(null);setFinishPreview(true);setXray(false);setInstallationView('finish');
    setEquipmentVisible(true);setWallsVisible(true);setCeilingVisible(true);
    setClimateVisible(false);setAirInspection(false);closeScenePanels();
  };
  const revealWallLayers = (source, wallId = WALL_LAYERS_EXAMPLES[0].id) => {
    const target = wallLayersExampleSelection(source,wallId);
    if (!target) return;
    setSelection(current=>({...target,layersRequest:(current?.layersRequest||0)+1}));
    setTab('properties');
    setMobilePanel('inspector');
  };
  const inspectBenchmarkFloor = room => {
    if (!room) return;
    setOpenOverview(true);
    setLocation('apartment');
    setView('orbit');
    setFocusRoomId(room.id);
    setWallFocus(null);
    setSelection(current=>({type:'floor',id:room.surfaceId,inspectLayers:true,layersRequest:(current?.layersRequest||0)+1}));
    setTab('properties');
    if (smallScreen) setMobilePanel(null);
  };
  const isLayersBenchmark = plan.id===WALL_LAYERS_BENCHMARK_ID;
  const ceilingExample = isLayersBenchmark
    ? project.ceilings.find(item=>item.id===CEILING_EXAMPLE_ID) : null;
  const benchmarkWalls = isLayersBenchmark ? WALL_LAYERS_EXAMPLES.filter(
    example=>plan.walls.some(item=>item.id===example.id&&(item.construction||item.frameAssembly))
  ) : [];
  const benchmarkFloors = isLayersBenchmark ? [[false,'Пол комнаты'],[true,'Пол душевой']]
    .map(([wet,label])=>({room:layerBenchmarkRoom(project,wet),label}))
    .filter(({room})=>room&&project.surfaceFinishes?.some(item=>item.surfaceId===room.surfaceId&&item.construction)) : [];
  const selectedBenchmarkFloor = selection?.type==='floor' && benchmarkFloors.find(({room})=>room.surfaceId===selection.id);
  const selectedCeilingExample = selection?.type==='ceiling' && ceilingExample?.id===selection.id;
  const previewBenchmarkFloor = selectedBenchmarkFloor && selection.inspectLayers;
  const browsingExamples = isLayersBenchmark && tab==='examples';
  const selectLayerExample = id => {
    if (benchmarkWalls.some(item=>item.id===id)) {
      setFocusRoomId('');
      setWallFocus(null);
      revealWallLayers(project,id);
    } else if (ceilingExample?.id===id) {
      choose({type:'ceiling',id});
    } else {
      inspectBenchmarkFloor(benchmarkFloors.find(({room})=>room.surfaceId===id)?.room);
    }
  };
  const changePlan = (id, nextWorkspace = workspace) => {
    if(id===EXHIBITION_ID)nextWorkspace=openExhibition(nextWorkspace);
    setWallFocus(null);
    setPlanReturnId(null);
    setContextFindRequest(0);
    if (browsingExamples) setTab('properties');
    setGuideStart(0);setFloorEntry({});
    if (nextWorkspace !== workspace || id !== workspace.activePlanId) {
      commit({ ...nextWorkspace, activePlanId: id });
    }
    setSelection(null);
    setQuery('');
    setFocusRoomId('');
    setAirInspection(false);setClimateVisible(false);setWalkFocus(null);
    setFinishPreview(true);setXray(false);setInstallationView('finish');setView('orbit');setOpenOverview(true);
    setReset((value) => value + 1);
    if(nextWorkspace.projects[id]?.climate)enterCleanOverview();
    if(id===WALL_LAYERS_BENCHMARK_ID){
      enterCleanOverview();
      setWorkspaceMode('project');
      setWallsVisible(true);
      setEnvironmentVisible(false);
      setEquipmentEdit(false);
      revealWallLayers(nextWorkspace.projects[id]);
    }
  };

  const openProjectFloor=(surfaceId='',section='',mode='rooms')=>{if(surfaceId&&!visibleRooms.some(r=>r.surfaceId===surfaceId))return;setWorkflowOpen(false);setFloorEntry({initialSurfaceId:surfaceId,initialMode:mode,initialSection:section});setFloorOpen(true);};
  const inspectProjectFloor=surfaceId=>{const room=visibleRooms.find(r=>r.surfaceId===surfaceId);if(!room)return;setWorkflowOpen(false);enterCleanOverview();setWorkspaceMode('project');setFocusRoomId(room.id);choose({type:'floor',id:surfaceId});setReset(v=>v+1);};
  const guideContext=editorOpen?'plan':floorOpen?'floor':ceilingOpen?'ceiling':electricalOpen||servicesOpen?'engineering':workflowOpen?'workflow':outputsOpen?'outputs':libraryOpen?'library':climateOpen?'climate':'workspace';
  const navigateGuide=id=>{
    // Never close a live tool or throw away its draft to advance a tutorial.
    if(equipmentDraft||guideContext!=='workspace')return;
    if(id==='plan')setEditorOpen(true);
    else if(id==='pour')openProjectFloor('','','pour');
    else if(id==='floor'){const wet=visibleRooms.find(r=>project.finishes?.showerAssemblies?.some(s=>s.surfaceId===r.surfaceId))||visibleRooms[0];openProjectFloor(wet?.surfaceId||'');}
    else if(id==='ceiling')setCeilingOpen(true);
    else if(id==='engineering')setElectricalOpen(true);
    else if(id==='finishes'){setWorkflowTab('finishes');setWorkflowOpen(true);}
    else if(id==='reports')setOutputsOpen(true);
    else if(id==='checks'){setWorkspaceMode('control');setTab('checks');setMobilePanel('inspector');}
    else if(id==='tour'){setWorkspaceMode('tour');setLocation('apartment');setView('walk');setFinishPreview(true);setXray(false);setMobilePanel(null);}
    else{enterCleanOverview();setWorkspaceMode('project');setReset(v=>v+1);}
  };
  const guide=<ProjectGuide {...guideProgress} context={guideContext} onNavigate={navigateGuide} blocked={!!equipmentDraft}/>;
  if (!storageReady) return <div role="status">Открываем проекты…</div>;
  if(welcomeOpen)return <><VisionWelcome workspace={workspace} status={saveStatus} warning={warning} onDownload={()=>downloadWorkspace(workspace)} onLibrary={()=>setLibraryOpen(true)} onOpen={(id,options)=>{changePlan(id);if(options?.guide)setGuideStart(Date.now());setWelcomeOpen(false);}} onCreate={(next,options)=>{if(options?.presentation){changePlan(next.activePlanId,next);showExhibitionStop(exhibitionStops(floorSurfaces(next.projects[next.activePlanId]))[0]);setWelcomeOpen(false);return;}if(next.activePlanId===WALL_LAYERS_BENCHMARK_ID){changePlan(next.activePlanId,next);setWelcomeOpen(false);return;}commit(next);setWorkspaceMode('project');setView('orbit');setLocation('apartment');setFocusRoomId('');setWalkFocus(null);setMobilePanel(null);setEquipmentEdit(false);setOpenOverview(true);setGuideStart(options?.guide?Date.now():0);setFloorEntry({});const climateDemo=!!next.projects[next.activePlanId].climate;setClimateVisible(false);if(climateDemo){setVisibleSystems(Object.fromEntries(SYSTEMS.map(s=>[s.id,false])));setFlow(false);enterCleanOverview();}setSelection(null);setGeometryHistory({});setReset(v=>v+1);setWelcomeOpen(false);}}/>{libraryOpen&&<ProjectLibrary workspace={workspace} onClose={()=>setLibraryOpen(false)} onChange={next=>{if([WALL_LAYERS_BENCHMARK_ID,EXHIBITION_ID].includes(next.activePlanId) && next.activePlanId!==workspace.activePlanId){changePlan(next.activePlanId,next);setLibraryOpen(false);setWelcomeOpen(false);return;}commit(next);setSelection(null);setGeometryHistory({});setReset(v=>v+1);if(next.activePlanId!==workspace.activePlanId){setGuideStart(0);setLibraryOpen(false);setWelcomeOpen(false);}}}/>}</>;

  return (
    <main className={`vision-workspace vw-studio ${wall && tab==='properties' ? 'vw-wall-inspection' : ''} ${touchNavigation?'vw-touch-input':''} ${smallScreen&&mobilePanel&&mobilePanel!=='rooms'?'vw-scene-panel-open':''} ${guideProgress.state.active&&!guideProgress.state.folded?'vw-guide-expanded':''} ${airActive?'vw-air-active':''} ${workspaceMode==='tour'?'vw-tour-mode':''} ${mobilePanel==='inspector'?'vw-inspector-open':'vw-inspector-closed'}`}>
      <header className="vw-header">
        <a className="vw-brand" href="/vision" aria-label="VISION — стартовый экран" onClick={e=>{e.preventDefault();setWelcomeOpen(true);}}><span className="vw-brand-icon"><Box size={22} /></span><span>4Solutions <b>VISION</b></span></a>
        <span className="vw-header-divider" />
        <nav className="vw-mode-nav" aria-label="Режим рабочего пространства">{[['project','Проект',Box],['control','Контроль',ShieldCheck],['tour','Тур',Eye]].map(([id,label,Icon])=><button key={id} data-guide={`mode-${id}`} aria-pressed={workspaceMode===id} onClick={()=>{setWorkspaceMode(id);setLocation('apartment');setClimateVisible(false);setAirInspection(false);if(id==='control'){setTab('checks');setMobilePanel('inspector');}else if(id==='tour'){setView('walk');setFinishPreview(true);setXray(false);setMobilePanel(null);}else{setFocusRoomId('');setReset(v=>v+1);setView('orbit');setTab('properties');setMobilePanel(null);}}}><Icon size={17}/>{label}</button>)}</nav>
        <div className="vw-project-heading"><span>Рабочее пространство</span><strong>{project.name || 'Без названия'} <ChevronRight size={13} /> <em>Локальный проект</em></strong></div>
        <div className="vw-header-actions"><button className="vw-button vw-guide-launch" data-testid="start-project-guide" aria-label="Пошаговое знакомство" onClick={()=>{closeScenePanels();setGuideStart(v=>v+1);}}><Compass size={15}/><span>Пошагово</span></button><span className="vw-save-status" role="status"><i />{equipmentDraft?'Предпросмотр · не сохранён':saveStatus}</span><button className="vw-button" aria-label="Скачать JSON" onClick={() => downloadWorkspace(workspace)}><Download size={15} /><span>Скачать JSON</span></button><button className="vw-button vw-button-primary" aria-label="Сохранить проект" disabled={!!equipmentDraft} title={equipmentDraft?'Подтвердите размещение галочкой или отмените черновик':'Сохранить проект'} onClick={() => save(workspace)}><Save size={15} /><span>Сохранить</span></button></div>
      </header>

      <div className="vw-mobile-nav">
        <button aria-label={smallScreen?'Инструменты проекта':'Структура проекта'} aria-expanded={mobilePanel === (smallScreen?'tools':'project')} onClick={() => toggleScenePanel(smallScreen?'tools':'project')}><Layers3 size={16} />{smallScreen?'Инструменты':'Проект'}</button>
        {smallScreen?<button aria-label="Настройки 3D-вида" aria-expanded={mobilePanel==='scene'} onClick={()=>toggleScenePanel('scene')}><Eye size={16}/>Вид</button>:<span>Инженерная модель</span>}
        <button aria-expanded={mobilePanel === 'inspector' && !browsingExamples} onClick={() => {
          if (browsingExamples) { setTab('properties'); setMobilePanel('inspector'); }
          else toggleScenePanel('inspector');
        }}><SlidersHorizontal size={16} />Свойства</button>
      </div>

      <div className="vw-body">
        {smallScreen&&mobilePanel&&mobilePanel!=='rooms'&&<button className="vw-mobile-backdrop" aria-label="Закрыть меню и вернуться к 3D" onClick={closeScenePanels}/>}
        <nav className={`vw-tool-rail ${mobilePanel==='tools'?'is-open':''}`} aria-label="Инструменты проекта" onClick={e=>{if(smallScreen&&e.target.closest('button')&&!e.target.closest('button').hasAttribute('aria-expanded'))setMobilePanel(null);}}>
          <div className="vw-mobile-sheet-heading"><strong>Инструменты проекта</strong><button aria-label="Закрыть инструменты" onClick={closeScenePanels}><X size={18}/></button></div>
          <button aria-label="Выбор объекта" onClick={()=>{setSelection(null);setMobilePanel(null);}}><Focus size={23}/><span>Выбор</span></button>
          {isLayersBenchmark&&workspaceMode!=='tour'&&<button type="button" data-testid="browse-assembly-examples"
            aria-label="Примеры конструкций" aria-expanded={mobilePanel==='inspector'&&browsingExamples}
            onClick={()=>{
              const close = mobilePanel==='inspector'&&browsingExamples;
              setTab(close?'properties':'examples');
              setMobilePanel(close?null:'inspector');
            }}>
            <Layers3 size={23}/><span>Примеры</span>
          </button>}
          <button data-guide="tool-plan" title="Планировка и размеры" onClick={()=>setEditorOpen(true)}><Box size={23}/><span>План</span></button>
          <button data-guide="tool-engineering" title="Инженерия: электрика, вода и климат" onClick={()=>{setElectricalOpen(true);setServicesOpen(false);}}><Workflow size={23}/><span>Сети</span></button>
          <button data-guide="tool-pour" onClick={()=>openProjectFloor('','','pour')}><Layers3 size={23}/><span>Полы</span></button>
          <button data-guide="tool-ceiling" onClick={()=>setCeilingOpen(true)}><Layers3 size={23}/><span>Потолки</span></button>
          <button title="Зоны уровня: сдвиг частей плана" onClick={()=>{if(document.pointerLockElement)document.exitPointerLock();closeScenePanels();setLevelZonesOpen(v=>!v);}}><Grid3x3 size={23}/><span>Зоны</span></button>
          <button aria-pressed={finishPreview} onClick={toggleFinishView}><Palette size={23}/><span>Отделка</span></button>
          <details className="vw-rail-more" data-testid="project-more-tools" onKeyDown={e=>{if(e.key==='Escape')e.currentTarget.removeAttribute('open');}}>
          <summary><SlidersHorizontal size={23}/><span>Ещё</span></summary>
          <div onClick={e=>{if(e.target.closest('button'))e.currentTarget.parentElement.removeAttribute('open');}}>
          <button aria-expanded={mobilePanel==='project'} onClick={()=>setMobilePanel(mobilePanel==='project'?null:'project')}><SlidersHorizontal size={23}/><span>Слои и трассы</span></button>
          <button data-guide="tool-reports" title="Ведомости и документы" onClick={()=>setOutputsOpen(true)}><FileText size={23}/><span>Отчёты</span></button>
          <button data-guide="tool-finishes" title="Работы, бюджет и контроль" onClick={()=>{setWorkflowTab('finishes');setWorkflowOpen(true);}}><ShieldCheck size={23}/><span>Работы</span></button>
          <button onClick={()=>setLibraryOpen(true)}><FolderOpen size={23}/><span>Проекты</span></button>
          </div></details>
        </nav>
        <aside className={'vw-sidebar vw-project-panel ' + (mobilePanel === 'project' ? 'is-open' : '')} aria-label="Структура проекта">
          <div className="vw-panel-title"><span><Layers3 size={16} />Видимость объекта</span><button className="vw-panel-close" aria-label="Закрыть структуру проекта" onClick={() => setMobilePanel(null)}><X size={16} /></button></div>
          <div className="vw-visibility-tabs">{[['layers','Слои'],['routes','Трассы']].map(([id,label])=><button key={id} aria-pressed={visibilityTab===id} onClick={()=>setVisibilityTab(id)}>{label}</button>)}</div>
          <div className="vw-legacy-project-links" hidden>
          <div className="vw-project-card"><span className="vw-overline">Ваши проекты</span><label className="vw-sr-only" htmlFor="vw-plan">Планировка</label><select id="vw-plan" value={plan.id} onChange={(event) => changePlan(event.target.value)}>{Object.entries(workspace.projects).map(([id,item]) => <option key={id} value={id}>{item.name || 'Без названия'}</option>)}</select><div className="vw-plan-meta"><span>{format(dimensions.width)} × {format(dimensions.depth)} м <small>габарит плана</small></span><span>h = {format(plan.height)} м</span></div></div>
          <button className="vw-library-launch vw-work-launch" onClick={()=>setLibraryOpen(true)}><FolderOpen size={16}/>Проекты и резервные копии<ChevronRight size={14}/></button>
          <button className="vw-plan-launch" onClick={() => setEditorOpen(true)}><Box size={16} />Планировка и размеры <ChevronRight size={14} /></button>
          <button className="vw-electric-launch" onClick={() => { setElectricalOpen(true); setServicesOpen(false); }}><Workflow size={16} />Инженерия · ЭОМ, СКС, вода и климат <ChevronRight size={14} /></button>
          <button className="vw-ceiling-launch vw-work-launch" onClick={()=>setCeilingOpen(true)}><Layers3 size={16}/>Потолочные системы<ChevronRight size={14}/></button>
          <button className="vw-workflow-launch vw-work-launch" onClick={()=>setWorkflowOpen(true)}><Palette size={16}/>Отделка, бюджет и контроль<ChevronRight size={14}/></button>
          <button className="vw-workflow-launch vw-work-launch" onClick={()=>setFloorOpen(true)}><Layers3 size={16}/>Полы и покрытия<ChevronRight size={14}/></button>
          <button className="vw-outputs-launch vw-work-launch" onClick={()=>setOutputsOpen(true)}><FileText size={16}/>Ведомость и документы<ChevronRight size={14}/></button>
          </div>
          <div className="vw-visibility-list" hidden={visibilityTab!=='layers'}>
          <div className="vw-section-title">Слои модели <span>{SYSTEMS.length + 7}</span></div>
          <button className={'vw-layer ' + (finishLayersVisible.tile ? 'is-visible' : '')} aria-pressed={finishLayersVisible.tile} onClick={() => setFinishLayersVisible(current => ({ ...current, tile: !current.tile }))}><i className="vw-system-dot" style={{ background: '#d7a84b' }} /><span>Плитка и отделка</span>{finishLayersVisible.tile ? <Eye size={15} /> : <EyeOff size={15} />}</button>
          <button className={'vw-layer ' + (finishLayersVisible.waterproofing ? 'is-visible' : '')} aria-pressed={finishLayersVisible.waterproofing} onClick={() => setFinishLayersVisible(current => ({ ...current, waterproofing: !current.waterproofing }))}><i className="vw-system-dot" style={{ background: '#4ea6a0' }} /><span>Гидроизоляция / влажные зоны</span><small>{project.finishes?.wetZones?.length || 0}</small>{finishLayersVisible.waterproofing ? <Eye size={15} /> : <EyeOff size={15} />}</button>
          <button className={'vw-layer ' + (ceilingVisible ? 'is-visible' : '')} aria-pressed={ceilingVisible} onClick={() => setCeilingVisible(current => !current)}><i className="vw-system-dot" style={{ background: '#b9c5ce' }} /><span>Потолки</span><small>{project.ceilings?.length || 0}</small>{ceilingVisible ? <Eye size={15} /> : <EyeOff size={15} />}</button>
          <button className={'vw-layer ' + (wallsVisible ? 'is-visible' : '')} aria-pressed={wallsVisible} onClick={() => setWallsVisible(!wallsVisible)}><Box size={16} /><span>Стены и проёмы</span><small>{plan.walls.length}</small>{wallsVisible ? <Eye size={15} /> : <EyeOff size={15} />}</button>
          <button className={'vw-layer ' + (equipmentVisible ? 'is-visible' : '')} aria-pressed={equipmentVisible} onClick={() => setEquipmentVisible(current => !current)}><Box size={16} /><span>Оборудование</span><small>{project.equipment.length}</small>{equipmentVisible ? <Eye size={15} /> : <EyeOff size={15} />}</button>
          <button className={'vw-layer ' + (baseboardsVisible ? 'is-visible' : '')} aria-pressed={baseboardsVisible} onClick={() => setBaseboardsVisible(current => !current)}><i className="vw-system-dot" style={{ background: '#b8aaa0' }} /><span>Плинтусы</span><small>{project.baseboards.length}</small>{baseboardsVisible ? <Eye size={15} /> : <EyeOff size={15} />}</button>
          <button className={'vw-layer ' + (equipmentPortsVisible ? 'is-visible' : '')} aria-pressed={equipmentPortsVisible} onClick={() => setEquipmentPortsVisible(current => !current)}><i className="vw-system-dot" style={{ background: '#62b8ec' }} /><span>Инженерные порты</span><small>{project.equipment.reduce((sum, item) => sum + equipmentPorts(item).length, 0)}</small>{equipmentPortsVisible ? <Eye size={15} /> : <EyeOff size={15} />}</button>
          {SYSTEMS.map((system) => <button key={system.id} className={'vw-layer ' + (visibleSystems[system.id] ? 'is-visible' : '')} aria-pressed={visibleSystems[system.id]} onClick={() => setVisibleSystems((current) => ({ ...current, [system.id]: !current[system.id] }))}><i className="vw-system-dot" style={{ background: system.color }} /><span>{system.name}</span><small>{project.routes.filter((item) => system.kinds.includes(item.kind)).length}</small>{visibleSystems[system.id] ? <Eye size={15} /> : <EyeOff size={15} />}</button>)}
          </div>
          <div className="vw-project-card">
            <span className="vw-overline">Фокус помещения</span>
            <select
              aria-label="Фокус помещения в 3D"
              value={focusRoomId}
              onChange={event => {
                setFocusRoomId(event.target.value);
                setLocation('apartment');
                setView('orbit');
              }}
            >
              <option value="">Вся квартира</option>
              {(plan.floorSurfaces || []).map(room => <option key={room.id} value={room.id}>{room.name}</option>)}
            </select>
            <label className="vw-depth-filter"><span>Показывать до глубины <b>{installationDepthMm} мм</b></span><input type="range" min="0" max="2000" step="10" value={installationDepthMm} onChange={event => setInstallationDepthMm(Number(event.target.value))} /></label>
          </div>
          <div hidden={visibilityTab!=='routes'}>
          <div className="vw-section-title">Все трассы <span>{project.routes.length}</span></div>
          <p className="vw-muted">Включая скрытые отделкой и фильтрами. Выбор показывает реальные координаты сквозь поверхности, не меняя слои и проект.</p>
          <label className="vw-search"><Search size={14} /><input aria-label="Поиск трасс" placeholder="Найти трассу…" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
          <div className="vw-route-list">{filteredRoutes.map((item) => <button key={item.id} className={'vw-route ' + (route?.id === item.id ? 'is-selected' : '')} onClick={() => chooseRoute(item.id)}><Workflow size={15} style={{ color: systemFor(item).color }} /><span>{item.name || 'Без названия'}<small>{format(routeLength(item))} м · {routeIssues(item, project.devices).length ? 'нужны данные' : 'данные заполнены'}</small></span><ChevronRight size={13} /></button>)}{!filteredRoutes.length && <p className="vw-muted vw-empty">Трассы не найдены.</p>}</div>
          </div>
          <div className="vw-sidebar-bottom"><p>Видимость не изменяет проект и расчёты. Выберите трассу, чтобы открыть её свойства.</p></div>
        </aside>

        <section className={`vw-viewport vw-world-view ${location === 'site' ? 'is-site' : ''} ${view === 'walk' ? 'is-walk' : ''}`} aria-label="3D-модель квартиры">
          {planReturnId === plan.id && mobilePanel !== 'inspector' && <button type="button" className="vw-button vw-plan-return"
            disabled={!!equipmentDraft} data-testid="return-to-plan" onClick={returnToPlan}><ArrowLeft size={15}/>Назад на план</button>}
          <div className={`vw-scene-tools ${mobilePanel==='scene'?'is-open':''}`}>
          <div className="vw-mobile-sheet-heading"><strong>Настройки вида</strong><button aria-label="Закрыть настройки вида" onClick={closeScenePanels}><X size={18}/></button></div>
          {!equipmentEdit&&!airActive&&<button className="vw-button vw-hidden-route-launch" data-testid="hidden-route-browser" onClick={findMountingNodes}><Search size={15}/>Найти под отделкой</button>}
          <div className="vw-interaction-tools" style={{position:'absolute',right:workspaceMode==='tour'&&mobilePanel==='inspector'?360:16,top:workspaceMode==='tour'?20:76,zIndex:25,display:'flex',gap:8,flexWrap:'wrap',justifyContent:'flex-end',maxWidth:'calc(100% - 32px)'}}>
            <button className="vw-button" data-testid="equipment-edit-3d" disabled={equipmentEdit&&!!equipmentDraft} aria-pressed={equipmentEdit} onClick={()=>{toggleEquipmentEdit();if(smallScreen)closeScenePanels();}}>{equipmentEdit?'Завершить расстановку':'Редактировать расстановку'}</button>
            {equipmentEdit&&<button className="vw-button" data-testid="pipe-3d" disabled={!!equipmentDraft} onClick={()=>{setFrameSelection(false);setRouting(true);}}>Труба в 3D</button>}
            {equipmentEdit&&<button className="vw-button" data-testid="open-assemblies" disabled={!!equipmentDraft} onClick={()=>{setFrameSelection(false);setAssemblyOpen(true);}}>Сборки</button>}
            {equipmentEdit&&<button className="vw-button" data-testid="placement-frame" aria-pressed={frameSelection} disabled={!!equipmentDraft} onClick={()=>setFrameSelection(!frameSelection)}>{frameSelection?'Отмена рамки':'Рамка'}</button>}
            {equipmentEdit && placementHistory.past.length>0 && <button className="vw-button" data-testid="placement-undo" disabled={!!equipmentDraft} onClick={()=>stepPlacement(false)} aria-label="Отменить изменение" title="Отменить изменение">Отменить изменение</button>}
            {equipmentEdit && placementHistory.future.length>0 && <button className="vw-button" data-testid="placement-redo" disabled={!!equipmentDraft} onClick={()=>stepPlacement(true)} title="Повторить изменение">↷ Повторить</button>}
          </div>
          <div className="vw-scene-toolbar">
            <div className="vw-segment"><button className={view === 'orbit' ? 'active' : ''} aria-pressed={view === 'orbit'} onClick={() => { setView('orbit'); setLocation('apartment');if(smallScreen)closeScenePanels(); }}><Box size={14} />3D</button><button className={view === 'top' ? 'active' : ''} aria-pressed={view === 'top'} onClick={() => { setView('top'); setLocation('apartment');if(smallScreen)closeScenePanels(); }}>План</button></div>
            {hasRenovationUnderlay(plan) && location === 'apartment' && view !== 'walk' && !equipmentEdit && (
              <button className="vw-button" aria-pressed={renovationOverlay} onClick={() => setRenovationOverlay(value => !value)}
                title="Коричневые линии — перегородки · бирюзовые — двери · синие — открытые проходы · фиолетовый пунктир — участки без назначенного покрытия по РД">
                Границы работ
              </button>
            )}
            {location==='apartment'&&view!=='walk'&&!equipmentEdit&&!airActive&&<button className="vw-overview-toggle" data-testid="open-overview" aria-pressed={overviewActive} title="Кадр всего проекта и разрез стен для просмотра" onClick={()=>{if(overviewActive){setOpenOverview(false);}else{enterCleanOverview();setEnvironmentVisible(false);setWallsVisible(true);setEquipmentVisible(true);setReset(v=>v+1);}}}><Box size={15}/><span>Открытый обзор</span></button>}
            <div className="vw-scene-options"><label className="vw-installation-view" title="Слой монтажа"><Layers3 size={15}/><select aria-label="Режим монтажной видимости" value={installationView} onChange={event => { const next = event.target.value; setInstallationView(next); setFinishPreview(next==='finish');setXray(next!=='finish'); }}>{INSTALLATION_VIEW_MODES.map(mode => <option key={mode.id} value={mode.id}>{mode.label}</option>)}</select></label><button data-testid="finish-preview" className={finishPreview ? 'active' : ''} aria-pressed={finishPreview} onClick={toggleFinishView}><Palette size={15}/><span>Отделка</span></button><button className={xray && location !== 'window' ? 'active' : ''} aria-pressed={xray && location !== 'window'} disabled={location === 'window'} onClick={() => {if(finishPreview){setFinishPreview(false);setInstallationView('all');setXray(true);}else setXray(!xray);}}><Layers3 size={15} /><span>Сквозь стены</span></button><button title="Показать всю квартиру" aria-label="Показать всю квартиру" onClick={() => {setWallFocus(null);setReset(value=>value+1);}}><Focus size={17} /></button></div>
          </div>
          <div className="vw-scene-label"><span className="vw-overline">4SOLUTIONS · ВИРТУАЛЬНЫЙ КВАРТАЛ</span><h1>{location === 'site' ? 'Место для будущего.' : location === 'window' ? 'Жизнь за окном.' : 'Всё важное — внутри.'}</h1><p>{location === 'site' ? 'Дом, коммерция и наша квартира. Первый эскиз окружения.' : 'Демонстрационный объект · квартира на третьем этаже'}</p></div>
          <button className="vw-environment-toggle vw-button" aria-label="Сцена и время" title="Сцена и время" aria-expanded={worldControlsOpen} onClick={()=>setWorldControlsOpen(v=>!v)}><SlidersHorizontal size={15}/>Сцена и время</button>
          <div className={'vw-world-controls '+(worldControlsOpen?'is-open':'')}>
            <label style={{display:'flex',gap:8,alignItems:'center',marginBottom:8}}><input type="checkbox" checked={environmentVisible} onChange={e=>setEnvironmentVisible(e.target.checked)}/>Окружение квартиры</label>
            <label style={{display:'flex',gap:8,alignItems:'center',marginBottom:8}}><input aria-label="Анимация инженерных потоков" type="checkbox" checked={flow} onChange={e=>setFlow(e.target.checked)}/>Анимация инженерных потоков</label>
            <div className="vw-world-places">{[['site', 'Весь объект'], ['apartment', 'Квартира'], ['window', 'Из окна']].map(([id, label]) => <button key={id} aria-pressed={location === id} className={location === id ? 'active' : ''} onClick={() => setLocation(id)}>{label}</button>)}</div>
            <div className="vw-world-time"><label htmlFor="vw-hour">Время <output data-testid="world-time">{timeLabel}</output></label><input id="vw-hour" aria-label="Время суток" type="range" min="0" max="23.99" step="0.05" value={hour} onChange={event => { setHour(Number(event.target.value)); setTimeRunning(false); }} /><button aria-label={timeRunning ? 'Остановить время' : 'Запустить время'} aria-pressed={timeRunning} onClick={() => setTimeRunning(!timeRunning)}>{timeRunning ? <Pause size={14} /> : <Play size={14} />}</button><button className={life ? 'active' : ''} aria-pressed={life} onClick={() => setLife(!life)}>{life ? 'Жизнь: вкл' : 'Жизнь: пауза'}</button></div>
            <span className="vw-world-caption">Условное солнце · 1 сек = 3 мин при запуске времени</span>
          </div>
          </div>
          {(workspaceMode==='tour'||airActive)&&<TourNavigator compact={smallScreen} expanded={mobilePanel==='rooms'} onToggle={()=>toggleScenePanel('rooms')} rooms={plan.floorSurfaces||[]} focusRoomId={focusRoomId} view={view} stops={workspaceMode==='tour'?tourStops:[]} activeStopId={walkFocus?.stopId} onStop={showExhibitionStop}
            onWaterControls={smallScreen&&!mobilePanel&&workspaceMode==='tour'&&view==='walk'&&walkFocus?.stopId==='water'?
              ()=>choose({type:'equipment',id:EXHIBITION_WATER_MANIFOLD}):undefined}
            onRoom={id=>{if(smallScreen)closeScenePanels();if(airActive)focusAirRoom(id);else{setWalkFocus(null);setFocusRoomId(id);if(!id||view!=='walk')setView('top');setLocation('apartment');setReset(v=>v+1);}}} onView={next=>{setView(next);if(smallScreen)closeScenePanels();}}/>}
          {location==='apartment'&&!equipmentEdit&&<AirExperience compact={smallScreen} panelOpen={mobilePanel==='air'} onPanelToggle={()=>toggleScenePanel('air')} project={project} mode={airActive?climateMode:'interior'} onMode={next=>{changeAirMode(next);if(smallScreen)closeScenePanels();}} selection={selection} onSelect={next=>{setAirInspection(false);choose(next);}} focusRoomId={focusRoomId} onFocus={focusAirRoom} inspection={airInspection} onInspection={setAirInspection} onCalculation={()=>{setClimateOpen(true);}} onProperties={()=>{setTab('properties');setMobilePanel('inspector');}} onDoorAngle={changeDoorAngle} disabled={!!equipmentDraft} hidden={!finishPreview&&xray} onHidden={()=>{setClimateVisible(false);setFinishPreview(v=>!v);setXray(v=>!v);setInstallationView(finishPreview?'all-hidden':'finish');}}/>}
          {smallScreen&&revealFixture&&mobilePanel!=='inspector'&&<div className="vw-fixture-active">
            <button type="button" className="vw-button" data-testid="fixture-reopen" onClick={()=>choose({type:'equipment',id:revealedFixtureId})}>Подключения мойки</button>
            {!!fixtureFlowIds?.size&&<button type="button" className="vw-button" data-testid="fixture-flow-mobile-toggle"
              aria-pressed={fixtureFlowPlaying} aria-label={fixtureFlowPlaying?'Пауза анимации':'Запустить анимацию'} onClick={toggleFixtureFlow}>
              {fixtureFlowPlaying?<Pause size={16}/>:<Play size={16}/>}</button>}
            <button type="button" className="vw-button" aria-label="Скрыть трассы мойки" onClick={()=>setRevealedFixtureId(null)}><X size={16}/></button>
          </div>}
          {!editorOpen && !electricalOpen && !servicesOpen && !ceilingOpen && !libraryOpen && !workflowOpen && !outputsOpen && !floorOpen && <WorkspaceScene routePlacement={routing?{project,onCancel:()=>setRouting(false),onSave:({project:next,route})=>{
            restoreWorkspace(JSON.stringify({...workspace,projects:{...workspace.projects,[plan.id]:{...savedProject,routes:next.routes}}}));
            updateProject({routes:next.routes});
            setRouting(false);toggleEquipmentEdit();setEquipmentHistory(null);setFinishPreview(false);setXray(true);setInstallationView('all');
            setVisibleSystems(current=>({...current,[systemFor(route).id]:true}));
            choose({type:'route',id:route.id,inspect:true});
          }}:null} assemblyPlacement={placing?{template:placing,project,onCancel:()=>setPlacing(null),onPlace:patch=>{placeAssembly(patch);setPlacing(null);}}:null} frameSelection={frameSelection} onFrameSelection={selectMembers} onCopyPlacement={copySelected} onStagePlacement={stageEquipment} compactPlacement={smallScreen} placementIds={activeIds} onToggleMember={toggleMember} onInventoryChange={inspectionInventory=>updateProject({inspectionInventory})} onWalkOverview={()=>{setView('orbit');setWalkFocus(null);setFocusRoomId('');setMobilePanel(null);setReset(v=>v+1);}} onInspectionFocus={workspaceMode==='tour'&&view==='walk'&&location==='apartment'&&plan.id===EXHIBITION_ID&&walkFocus?.stopId!=='water'&&!equipmentEdit?focusWalkInspection:undefined} cabinetRouteIds={cabinetRouteIds} revealedRouteIds={revealedRouteIds} fixtureFlowIds={fixtureFlowIds} fixtureFlowPlaying={fixtureFlowPlaying&&!levelIssue} onFocusWall={focusWallInScene} wallFocus={wallFocus?.projectId === plan.id && wallFocus.wallId === selection?.id ? wallFocus.camera : null} wallFocusId={wallFocus?.projectId === plan.id && wallFocus.wallId === selection?.id ? wallFocus.wallId : null} wallAssemblyOpen={Boolean(tab === 'properties' && mobilePanel === 'inspector' && selection?.inspectAssembly)} navigationPaused={(view==='walk'||touchNavigation)&&(!!mobilePanel||worldControlsOpen||guideProgress.state.active&&!guideProgress.state.folded)} openOverview={openOverview} floorBindingPreview={floorBindingPreview} embeddingControlsTarget={routeEmbeddingTarget} onSceneReady={onSceneReady} climateVisible={airActive} climateMode={climateMode} airInspection={airInspection} walkFocus={walkFocus} onWalkPosition={point=>{walkPosition.current=point;}} showerDrainPreview={selection?.type==='floor'&&selection.id===showerDrainPreview?.draft.surfaceId?showerDrainPreview:null} onEditFloor={(surfaceId,layerId)=>{choose({type:'floor',id:surfaceId,layerId,editConstruction:true});setMobilePanel('inspector');}} plan={plan} equipmentPreview={draftPreview} onEquipmentPreview={dragEquipment} onEquipmentDragBegin={()=>equipmentDraft} onEquipmentDragCancel={setEquipmentDraft} onEquipmentConfirm={confirmEquipment} onEquipmentCancel={()=>setEquipmentDraft(null)} equipmentEdit={equipmentEdit} editProject={project} onEquipmentMove={finishEquipmentDrag} equipmentMovePlane={equipmentMovePlane} finishes={sceneFinishes || project.finishes || defaultFinishes()} finishPreview={finishPreview} finishLayersVisible={finishLayersVisible} ceilingVisible={ceilingVisible} routes={project.routes} devices={project.devices} ceilings={project.ceilings} equipment={project.equipment} baseboards={project.baseboards} equipmentVisible={equipmentVisible} baseboardsVisible={baseboardsVisible} equipmentPortsVisible={equipmentPortsVisible} environmentVisible={environmentVisible} focusRoomId={focusRoomId} waterValveStates={waterValveStates} hydraulicStates={hydraulicStates} visibleSystems={visibleSystems} wallsVisible={wallsVisible} xray={finishPreview ? false : xray} flow={flow} selection={selection} onSelect={choose} view={view} reset={reset} location={location} hour={hour} life={life} onLocation={setLocation} installationView={installationView} installationDepthMm={installationDepthMm} />}
          {!finishPreview&&<div className="vw-scene-legend"><span className="vw-installation-legend"><Layers3 size={11}/>{INSTALLATION_VIEW_MODES.find(mode => mode.id === installationView)?.label} · ≤ {installationDepthMm} мм</span>{SYSTEMS.filter((system) => visibleSystems[system.id]).map((system) => <span key={system.id}><i style={{ background: system.color }} />{system.name}</span>)}</div>}
          <div className="vw-scene-bottom"><span><i className="vw-live-dot" />{airActive?(climateMode==='heat'?'Средние температуры помещений':'Направления воздуха · эскиз'):flow ? 'Визуализация потоков' : 'Потоки на паузе'}</span><span>{view === 'walk' ? 'Нажатие — вход · WASD — идти · Shift — бежать · мышь — взгляд · E — действие · I — шумомер · Esc — курсор' : equipmentEdit ? 'ЛКМ — тянуть · ПКМ — обзор · колесо — масштаб · ✓ — применить · Escape — отменить' : 'WASD / стрелки — перемещение · мышь — обзор · колесо — масштаб'}</span></div>
        </section>

        {workspaceMode==='tour'&&view==='walk'&&selection?.id===EXHIBITION_WATER_MANIFOLD&&mobilePanel==='inspector' ? <aside className="vw-tour-water" aria-label="Краны щита воды">
          <header><strong>Щит воды</strong><button type="button" aria-label="Закрыть краны щита" onClick={()=>setMobilePanel(null)}>✕</button></header>
          <p className="vw-muted">Стрелки — направление доступной подачи, не расчёт расхода.</p><button className="vw-button" aria-pressed={flow} onClick={()=>setFlow(value=>!value)}>{flow?'Пауза стрелок':'Показать направление подачи'}</button>
          <button className="vw-button vw-button-primary" onClick={()=>{choose({type:'equipment',id:'exhibit-water-board',waterAssembly:true});setMobilePanel(null);setServicesOpen(true);}}>Комплектовать щит · трубы и приборы</button>
          <div className="vw-inspection-actions">{['cws','hws'].map(system=><button key={system} className="vw-button" onClick={()=>choose({type:'equipment',id:`exhibit-${system}-filter`})}>Фильтр {system==='cws'?'ХВС':'ГВС'} · обслуживание</button>)}</div>
          <WaterNetworkControls project={project} item={project.equipment.find(item=>item.id===EXHIBITION_WATER_MANIFOLD)} onChange={next=>updateProject({hydraulics:next.hydraulics})}/>
          <button className="vw-button" onClick={()=>setMobilePanel(null)}>Вернуться к прогулке</button>
        </aside> : <aside className={'vw-sidebar vw-inspector ' + (mobilePanel === 'inspector' ? 'is-open' : '')} aria-label="Свойства и проверки">
          <div className="vw-panel-title"><span><SlidersHorizontal size={16} />{browsingExamples?'Примеры конструкций':'Инспектор'}</span><button className="vw-panel-close" aria-label="Закрыть инспектор" onClick={() => {if(browsingExamples)setTab('properties');setMobilePanel(null);}}><X size={16} /></button></div>
          {!browsingExamples&&<div className="vw-tabs vw-tabs-with-context">{[['properties', 'Свойства'], ['context', 'Связи'], ['checks', 'Проверки'], ['quantities', 'Объёмы']].map(([id, label]) => <button key={id} data-inspector-tab={id} className={tab === id ? 'active' : ''} aria-pressed={tab === id} onClick={() => setTab(id)}>{label}{id === 'checks' && <small>{issues.length}</small>}</button>)}</div>}
          <div className="vw-inspector-content">
            {planReturnId === plan.id && <button type="button" className="vw-button vw-plan-return-inline"
              disabled={!!equipmentDraft} data-testid="return-to-plan" onClick={returnToPlan}><ArrowLeft size={15}/>Назад на план</button>}
            {browsingExamples&&<label className="vw-field vw-bench-assembly-picker">
                <span>Что посмотреть</span>
                <select data-testid="benchmark-assembly-picker" value="" disabled={!!equipmentDraft}
                  onChange={event=>selectLayerExample(event.target.value)}>
                  <option value="" disabled>Выберите конструкцию</option>
                  {benchmarkWalls.length>0&&<optgroup label="Стены">{benchmarkWalls.map(({id,label})=><option key={id} value={id}>{label}</option>)}</optgroup>}
                  {benchmarkFloors.length>0&&<optgroup label="Полы">{benchmarkFloors.map(({room,label})=><option key={label} value={room.surfaceId}>{label}</option>)}</optgroup>}
                  {ceilingExample&&<optgroup label="Потолки"><option value={ceilingExample.id}>Потолок ГКЛ</option></optgroup>}
                </select>
              </label>}
            {tab === 'properties' && <>
              {selectedCeilingExample&&<section>
                <CeilingLayersPreview ceiling={ceilingExample} height={project.geometry.height}/>
                <button type="button" className="vw-button" onClick={()=>setCeilingOpen(true)}>Изменить потолок</button>
              </section>}
              {!selection?.wallRelocation&&!previewBenchmarkFloor&&['route','equipment','device','floor'].includes(selection?.type)&&<button className="vw-button vw-context-entry" data-testid="context-entry" onClick={()=>setTab('context')}><Workflow size={14}/>Связи в проекте<ChevronRight size={14}/></button>}
              {selection?.type==='floor-joint'&&(()=>{const joint=floorDoorways(plan).find(j=>j.id===selection.id);return joint?<FloorJointInspector key={joint.id} joint={joint} project={project} onChange={updateProject}/>:null;})()}
              {selection?.type==='door'&&<DoorControls key={selection.id} project={project} openingId={selection.id} onDoorAngle={changeDoorAngle}/>}
              {selection?.type === 'baseboard' && (() => { const item = project.baseboards.find(candidate => candidate.id === selection.id); const room = floorSurfaces(project).find(candidate => candidate.id === item?.roomId); return room ? <BaseboardPanel key={item.id} project={project} room={room} onChange={updateProject}/> : null; })()}
              {previewBenchmarkFloor ? <section className="vw-bench-floor-summary">
                <h2>{selectedBenchmarkFloor.room.name}</h2>
                <p className="vw-muted">Выберите слой под 3D-моделью, чтобы увидеть его толщину и отметки.</p>
                <button type="button" className="vw-button" onClick={()=>choose({type:'floor',id:selection.id,editConstruction:true})}>Изменить состав</button>
              </section> : selection?.type === 'floor' && <FloorInspector key={selection.id} project={project} surfaceId={selection.id} focusLayerId={selection.layerId||''} openConstruction={selection.editConstruction||false} onChange={updateProject} showHeating={showFloorHeating} onShowHeating={setShowFloorHeating} onDrainPreview={setShowerDrainPreview} onOpenLevelIssue={openLevelIssue}/>}
              {selection?.wallRelocation ? <WallRouteRelocationPanel
                project={selection.wallRelocation.project} previous={selection.wallRelocation.previous}
                onApply={applyRouteRelocation} onEdit={editRelocationOnPlan}/>
              : route ? <>
                <div className="vw-object-heading"><span className="vw-object-icon" style={{ color: systemFor(route).color }}><Workflow size={23} /></span><div><span className="vw-overline">{systemFor(route).name}</span><h2>{route.name || 'Без названия'}</h2></div></div>
                <div className="vw-measure"><span>Длина по оси трассы</span><strong>{format(routeLength(route))} <small>м</small></strong></div>
                <div ref={setRouteEmbeddingTarget} data-testid="workspace-embedding-controls"/>
                <label className="vw-field"><span>Участок монтажа</span><select aria-label="Участок монтажа" value={selection?.segmentIndex??0} onChange={e=>choose({...selection,segmentIndex:Number(e.target.value),inspect:true})}>{route.points.slice(0,-1).map((p,i)=><option key={i} value={i}>{i+1} · {format(p[1])} → {format(route.points[i+1][1])} м</option>)}</select></label>
                {selectedInstallation?.method==='chase'?<WallRouteBindingPanel key={'wall:'+route.id+':'+(selection?.segmentIndex??0)} project={project} route={route} index={selection?.segmentIndex??0} onApply={next=>updateProject({routes:next.routes})}/>:<FloorRouteBindingPanel key={route.id+':'+(selection?.segmentIndex??0)} project={project} route={route} index={selection?.segmentIndex??0} onPreview={setFloorBindingPreview} onApply={next=>updateProject({routes:next.routes})}/>}
                <PropertyInput label="Название трассы" value={route.name} onChange={(name) => updateRoute({ name })} />
                <div className="vw-form-divider">Назначение</div>
                {route.origin === 'user' ? <label className="vw-field"><span>Откуда</span><input readOnly value={project.devices.find(item => item.id === route.sourceId)?.name || route.source} /></label> : <PropertyInput label="Откуда" value={route.source} placeholder="Например, щит ЩК-1" onChange={(source) => updateRoute({ source })} />}
                {route.origin === 'user' ? <label className="vw-field"><span>Куда</span><input readOnly value={project.devices.find(item => item.id === route.destinationId)?.name || route.destination} /></label> : <PropertyInput label="Куда" value={route.destination} placeholder="Группа или потребитель" onChange={(destination) => updateRoute({ destination })} />}
                <p className="vw-field-hint">{route.origin === 'user' ? 'Приборы связаны с линией. Проверяется совпадение её концов, без электрического расчёта.' : 'Текстовые подписи не создают подключение. Явные связи портов — во вкладке «Связи».'}</p>
                {<button className="vw-button" onClick={() => route.origin==='user'||systemFor(route).id === 'electric' ? setElectricalOpen(true) : setServicesOpen(true)}>Открыть линию на плане</button>}
                <div className="vw-form-divider">Монтажное решение</div>
                <PropertyInput label="Материал / марка" value={route.material} placeholder="Укажите выбранное изделие" onChange={(material) => updateRoute({ material })} />
                <label className="vw-field"><span>Способ прокладки</span><select value={route.installation} onChange={(event) => updateRoute({ installation: event.target.value })}><option value="">Не задан</option><option>По полу</option><option>По потолку</option><option>В стене</option><option>Открыто по поверхности</option><option>В монтажной полости</option></select></label>
                <PropertyInput label="Чем закрыта трасса" value={route.covering || ''} placeholder="Стяжка, плитка, штукатурка, потолок" onChange={(covering) => updateRoute({ covering })} />
                <label className="vw-field"><span>Глубина от чистовой поверхности, мм</span><input type="number" min="0" max="2000" step="1" value={route.mountingDepthMm ?? 0} onChange={event => updateRoute({ mountingDepthMm: Math.max(0, Math.min(2000, Number(event.target.value) || 0)) })} /></label>
                <label className="vw-field"><span>Статус скрытых работ</span><select value={route.hiddenWorkStatus || 'planned'} onChange={event => updateRoute({ hiddenWorkStatus: event.target.value })}><option value="not-required">Не требуется</option><option value="planned">Запланирован</option><option value="ready">Готов к освидетельствованию</option><option value="accepted">Принят / зафиксирован</option></select></label>
                <PropertyInput label="Локальный акт" value={route.hiddenWorkAct || ''} placeholder="Номер, дата или ссылка" onChange={(hiddenWorkAct) => updateRoute({ hiddenWorkAct })} />
                <PropertyInput label={systemFor(route).id === 'electric' ? 'Защитная оболочка / решение' : 'Изоляция / защитное решение'} value={route.protection} placeholder="Уточняется по условиям монтажа" onChange={(protection) => updateRoute({ protection })} />
                <details className="vw-coordinates"><summary>Точки трассы <span>{route.points.length} · м</span></summary><p className="vw-field-hint">X и Z — на плане, Y — высота от пола. Enter или выход из поля применяет координату.</p>{route.points.map((point, index) => <div className="vw-point" key={index}><b>{index + 1}</b>{point.map((value, axis) => <label key={axis}><span>{['X', 'Y', 'Z'][axis]}</span><CoordinateInput key={plan.id + '-' + route.id + '-' + index + '-' + axis} label={'Точка ' + (index + 1) + ' ' + ['X', 'Y', 'Z'][axis]} max={axis === 1 ? plan.height : 100} value={value} onCommit={(next) => updateRoute({ points: route.points.map((oldPoint, oldIndex) => oldIndex === index ? oldPoint.map((n, oldAxis) => oldAxis === axis ? next : n) : oldPoint) })} /></label>)}</div>)}</details>
                <div className="vw-guidance"><ShieldCheck size={18} /><div><strong>{routeIssues(route, project.devices).length ? 'Заполните исходные данные' : 'Исходные данные заполнены'}</strong><p>{routeIssues(route, project.devices)[0] || 'Следующий этап — инженерная проверка выбранного решения.'}</p><button onClick={() => setTab('checks')}>Открыть проверки <ChevronRight size={12} /></button></div></div>
              </> : device ? <>
                <div className="vw-object-heading"><Zap size={25} /><div><span className="vw-overline">{DEVICE_TYPES[device.type]}</span><h2>{device.name}</h2></div></div>
                <CabinetControls project={project} device={device} apply={applyElectrical} onSelectRoute={chooseRoute}
                  revealed={cabinetRevealed} onReveal={()=>setRevealedCabinetId(cabinetRevealed?null:device.id)}/>
                <p className="vw-muted">X: {format(device.point[0])} м · Z: {format(device.point[2])} м<br />Высота: {format(device.point[1])} м</p>
                {device.massKg!=null&&<p className="vw-muted">Масса по паспорту · {format(device.massKg)} кг</p>}
                <button className="vw-button" onClick={() => setElectricalOpen(true)}>Редактировать прибор</button>
                {!device.equipmentId && ['socket', 'switch', 'thermostat'].includes(device.type) && <>
                  <button className="vw-button" onClick={() => { setFinishPreview(false); setXray(true); setInstallationView('all'); setVisibleSystems(current => ({ ...current, electric: true })); }}>Показать подрозетник и кабели</button>
                  <p className="vw-muted">Подрозетник показан условно Ø68 × 45 мм. Тип коробки, штроба и допустимость её устройства требуют задания по конструкции стены.</p>
                </>}
                {!['panel','data-panel'].includes(device.type)&&<><h3>Подключённые линии</h3>
                {project.routes.filter(item => item.sourceId === device.id || item.destinationId === device.id).map(item => <button className="vw-button" key={item.id} onClick={() => chooseRoute(item.id)}>{item.name}</button>)}
                {!project.routes.some(item => item.sourceId === device.id || item.destinationId === device.id) && <p className="vw-muted">Нет привязанной кабельной линии.</p>}</>}
                {device.type === 'switch' && <SwitchControls device={device} project={project} onApply={applyElectrical} assignment={false} />}
                {device.type === 'light' && <LightStatus device={device} project={project} />}
              </> : equipment ? <>
                <div className="vw-object-heading"><Box size={25} /><div><span className="vw-overline">{EQUIPMENT_TYPES[equipment.type]?.label || 'Оборудование'}</span><h2>{equipment.name}</h2></div></div>
                {equipmentEdit&&<button className="vw-button" disabled={!!equipmentDraft} onClick={()=>setAssemblyOpen(true)}>Сохранить в библиотеку</button>}
                {equipmentEdit&&<PlacementSelection key={equipment.id} project={project} item={equipment} ids={activeIds} onGroup={groupSelected} onCopy={copySelected} onChange={toggleMember} onMove={moveEquipment} preview={draftPreview} onConfirm={confirmEquipment} onCancel={()=>setEquipmentDraft(null)}/>}
                {activeIds.length<2&&<EquipmentArrangementPanel project={project} item={arrangedEquipment} preview={draftPreview} onConfirm={confirmEquipment} onCancel={()=>setEquipmentDraft(null)} onApply={patch=>stageEquipment(equipment.id,patch)} moving={equipmentEdit} onMove={toggleEquipmentEdit} movePlane={equipmentMovePlane} onMovePlane={setEquipmentMovePlane}/>}
                {fixturePorts&&!equipmentEdit&&<FixtureConnectionsPanel key={equipment.id} connections={fixturePorts}
                  waterStates={hydraulicStates} revealed={revealFixture&&revealedFixtureId===equipment.id}
                  flowPlaying={fixtureFlowPlaying} flowAvailable={!!fixtureFlowIds?.size} onToggleFlow={toggleFixtureFlow}
                  onReveal={toggleFixtureReveal} onOpenRoute={openFixtureRoute} nodes={fixtureNodes} onOpenNode={openFixtureWaterNode}/>}
                {!equipmentEdit&&<>
                  {revealFixture&&revealedFixtureId!==equipment.id&&(isWaterManifold(equipment.type)||['water-inlet-cws','water-inlet-hws','shutoff-cws','shutoff-hws'].includes(equipment.type))&&
                    <button type="button" className="vw-button" data-testid="fixture-return" onClick={()=>choose({type:'equipment',id:revealedFixtureId})}><ArrowLeft size={14}/>К мойке</button>}
                  <WaterNetworkControls project={project} item={equipment} onChange={next=>updateProject({hydraulics:next.hydraulics})} onSelectRoute={chooseRoute}/>
                </>}
                <p className="vw-muted">X: {format(equipment.position[0])} м · Z: {format(equipment.position[2])} м<br />Отметка: {format(equipment.position[1])} м · поворот: {format(equipment.rotation)}°</p>
                <dl className="vw-wall-properties"><dt>Габарит Ш×В×Г</dt><dd>{equipmentDimensions(equipment).map(value => format(value)).join(' × ')} м</dd><dt>Производитель</dt><dd>{equipment.manufacturer || 'Не задан'}</dd><dt>Модель / артикул</dt><dd>{[equipment.model, equipment.article].filter(Boolean).join(' · ') || 'Не заданы'}</dd>{equipment.massKg!=null&&<><dt>Масса по паспорту</dt><dd>{format(equipment.massKg)} кг</dd></>}</dl>
                {fixturePorts?<details className="vw-finish-details"><summary>Координаты портов</summary>
                  <EquipmentPortSummary item={equipment} routes={project.routes} onSelectRoute={chooseRoute}/></details>:
                  <><div className="vw-form-divider">Точки подключения</div>
                    <EquipmentPortSummary item={equipment} routes={project.routes} onSelectRoute={chooseRoute}/></>}
                {protectionRole && <div className={'vw-guidance ' + (project.waterProtection.state === 'armed' ? '' : 'vw-protection-alert')}><ShieldCheck size={18}/><div><strong>{protectionRole.role} · {project.waterProtection.state === 'armed' ? 'система на охране' : project.waterProtection.state === 'closed' ? 'краны перекрыты' : 'требуется проверка'}</strong><p>Автоперекрытие: {project.waterProtection.autoClose ? 'включено' : 'отключено'}. {project.waterProtection.lastEvent || 'Событий протечки нет.'}</p>{equipment.type === 'leak-sensor' && <button onClick={() => updateProject(triggerLeakProtection(project, equipment.id))}>Имитировать протечку</button>}{project.waterProtection.state !== 'armed' && <button onClick={() => updateProject(resetLeakProtection(project))}>Сбросить сигнал после осмотра</button>}</div></div>}
                <p className="vw-muted">Порты вычисляются из положения и поворота оборудования. Связанные трассы следуют за прибором; логические связи автоматики хранятся отдельно от гидравлических линий.</p>
              </> : wall ? <>
                <div className="vw-object-heading wmc-wall-heading"><Box size={23} /><div>
                  <span className="vw-overline">{wallFace?.roomName || 'Конструкция'}</span><h2>Стена {wall.id.toUpperCase()}</h2>
                </div><button type="button" className="vw-button" aria-label="Приблизить стену" title="Приблизить стену"
                  data-testid="focus-wall" onClick={()=>focusWallInScene(selection)}><Focus size={16}/></button></div>
                <WallFinishQuickEditor key={plan.id+':'+(wallFace?.id||wall.id)+':'+(selection.zone||'all')+':'+(selection.layersRequest||0)}
                  project={project} wall={wall} face={wallFace} initialZone={selection.zone} initialLayersOpen={selection.inspectLayers}
                  catalogFaces={wallFace ? plan.walls.flatMap(item => wallFinishFaces(plan, item)) : []}
                  assemblyOpen={Boolean(selection.inspectAssembly)}
                  onAssemblyChange={inspectAssembly=>setSelection(current=>({...current,inspectAssembly}))}
                  systemsPanel={<>
                    {selection.inspectAssembly && wall.frameAssembly && <AssemblyNodePreview plan={plan} wall={wall}
                      devices={project.devices} routes={project.routes} roomId={wallFace?.roomId}/>}
                    {wallFace && <WallSystemsPanel project={project} face={wallFace} onChange={updateProject} onSelectDevice={id => choose({ type: 'device', id })}/>}
                  </>}
                  onMaterialDraft={setWallMaterialDraft} onChange={updateProject}
                  onPreview={()=>{setFinishPreview(true);setXray(false);setLocation('apartment');}}/>
              </> : selection?.type==='floor'||selectedCeilingExample ? null : <div className="vw-selection-empty"><Focus size={30} /><h2>Выберите элемент</h2><p>Нажмите на трассу, оборудование или стену в 3D. Здесь появятся её свойства.</p></div>}
              {!selection?.wallRelocation&&!wall&&!previewBenchmarkFloor&&!selectedCeilingExample && <><div className="vw-form-divider">Проект</div><PropertyInput label="Название проекта" value={project.name} onChange={(name) => updateProject({ name })} /></>}
            </>}
            {tab === 'context' && <ProjectContextPanel key={plan.id} project={project} rooms={visibleRooms} selection={selection} disabled={!!equipmentDraft} findRequest={contextFindRequest} onSceneReady={onSceneReady} onNavigate={next=>navigateContext(next)} onProperties={next=>navigateContext(next,true)} onEditInstallation={editContextInstallation} onShowSystem={showContextSystem} onRestoreView={restoreContextView} viewIsolated={!!contextView}/>}
            {tab === 'checks' && <>
              <div className="vw-object-heading"><ShieldCheck size={25} /><div><span className="vw-overline">Данные и геометрия</span><h2>{issues.length ? issues.length + ' замечаний' : 'Поля заполнены'}</h2></div></div>
              <p className="vw-muted">Связи инженерии: {readiness.errors} ошибок · {readiness.unverified} непроверенных решений. Это проверка модели, не разрешение на монтаж.</p>
              <div className="vw-notice"><strong>Нормативная проверка ещё не подключена</strong><p>Сейчас проверяем пересечения трасс в 3D, заполнение свойств, совпадение соседних точек и концов собственных линий с приборами. Соответствие СП, ГОСТ и инструкциям производителей не оценивалось.</p></div>
              {collisions.incomplete && <p className="vw-notice">Проверка пересечений неполная: достигнут предел сложности или числа замечаний.</p>}
              <div className="vw-check-filters" role="group" aria-label="Категории проверок">{[['all','Все'],['error','Ошибки связей'],['unverified','Не проверено'],['review','Данные и геометрия']].map(([value,label])=><button key={value} type="button" aria-pressed={checkFilter===value} onClick={()=>setCheckFilter(value)}>{label} <small>{issues.filter(i=>value==='all'||(i.status||'review')===value).length}</small></button>)}</div>
              {issues.filter(issue=>checkFilter==='all'||(issue.status||'review')===checkFilter).map((issue, index) => <button className="vw-issue" data-status={issue.status||'review'} key={issue.id + '-' + index} onClick={() => {if(issue.type==='climate'){setClimateOpen(true);}else if(issue.type==='wall'){
                const target={type:'wall',id:issue.id};
                choose(target);
                planNavigation.current.set(plan.id,{...planNavigation.current.get(plan.id),selection:target});
                setEditorOpen(true);
              }else if(['equipment','floor','device'].includes(issue.type)){choose({type:issue.type,id:issue.id});setTab('properties');}else chooseRoute(issue.id);}}><span className="vw-issue-dot" /><span><strong>{issue.name || 'Без названия'}</strong>{issue.status&&<em className="vw-issue-status">{issue.status==='error'?'Ошибка связи':'Не проверено'}</em>}<small>{issue.message}</small></span><ChevronRight size={12} /></button>)}
              {!issues.some(issue=>checkFilter==='all'||(issue.status||'review')===checkFilter)&&<p className="vw-muted" role="status">В этой категории замечаний нет. Непроверенные требования остаются непроверенными.</p>}
            </>}
            {tab === 'quantities' && <>
              <div className="vw-object-heading"><Workflow size={25} /><div><span className="vw-overline">Ведомость трасс</span><h2>Объёмы без цен</h2></div></div><p className="vw-muted">Геометрическая длина всех трасс проекта, включая скрытые слои. Без запаса, соединений и расходных материалов.</p>
              {SYSTEMS.map((system) => <div className="vw-quantity" key={system.id}><span><i style={{ background: system.color }} />{system.name}</span><strong>{format(project.routes.filter((item) => system.kinds.includes(item.kind)).reduce((sum, item) => sum + routeLength(item), 0))} м</strong></div>)}
              <button className="vw-button" onClick={()=>setOutputsOpen(true)}>Ведомость, бюджет и выгрузка</button><div className="vw-notice"><strong>Демонстрационные и собственные линии</strong><p>Координаты можно уточнять в свойствах трассы. Ведомость обновляется при каждом изменении.</p></div>
            </>}
          </div>
          <div className="vw-inspector-footer"><Zap size={14} /><span>Рабочий прототип · данные на этом устройстве</span></div>
        </aside>}
      </div>
      <footer className="vw-statusbar"><span><i />VISION / Редактор инженерных систем</span><span>{plan.walls.length} стен · {project.routes.length} трасс · {project.equipment.length} ед. оборудования · {project.baseboards.length} систем плинтуса · единицы: м</span><button onClick={() => { setTab('checks'); setMobilePanel('inspector'); }}>Нужна проверка специалистом <ChevronRight size={12} /></button></footer>
      {libraryOpen && <ProjectLibrary guide={guide} workspace={workspace} onChange={next=>{if([WALL_LAYERS_BENCHMARK_ID,EXHIBITION_ID].includes(next.activePlanId) && next.activePlanId!==workspace.activePlanId){changePlan(next.activePlanId,next);return;}commit(next);setSelection(null);setQuery('');setGeometryHistory({});setReset(value=>value+1);}} onClose={()=>setLibraryOpen(false)}/>}
      {workflowOpen && <ProjectWorkflow guide={guide} project={project} onChange={updateProject} onClose={()=>setWorkflowOpen(false)} onPreview={()=>{setFinishPreview(true);setLocation('apartment');}} initialTab={workflowTab} onOpenFloor={openProjectFloor} onInspectFloor={inspectProjectFloor} onOpenPour={()=>openProjectFloor('','','pour')}/>}
      {climateOpen&&<ClimatePanel guide={guide} project={project} onChange={updateProject} onClose={()=>setClimateOpen(false)} onSelectDoor={id=>{setClimateVisible(true);setSelection({type:'door',id});setMobilePanel(null);}} onSelectRoute={id=>{setClimateVisible(true);setClimateMode('air');setFinishPreview(true);setXray(false);setSelection({type:'route',id});setLocation('apartment');setMobilePanel(null);}} onDoorAngle={changeDoorAngle} visual={climateVisible} onVisual={setClimateVisible}/>}
      {assemblyOpen&&<AssemblyLibrary onPlace={item=>{setAssemblyOpen(false);setSelection(null);setPlacing(item);}} project={project} ids={activeIds} onClose={()=>setAssemblyOpen(false)} onInsert={placeAssembly}/>}
      {outputsOpen && <ProjectOutputs guide={guide} project={project} routeFocusId={outputRouteId} onClose={()=>{
        setOutputsOpen(false);
        if(outputRouteId)setServicesOpen(true);
        setOutputRouteId('');
      }}/>}
      {levelZonesOpen && <LevelZonesPanel project={project} onChange={next=>updateProject({geometry:next.geometry,equipment:next.equipment,devices:next.devices,routes:next.routes,baseboards:next.baseboards,roomRegistry:next.roomRegistry})} onClose={()=>setLevelZonesOpen(false)}/>}
      {servicesOpen && <ServicesEditor guide={guide} key={plan.id} plan={plan} project={project} onChange={updateProject} onClose={()=>setServicesOpen(false)} onSwitchEditor={next => { if(next)choose(next); setServicesOpen(false); setElectricalOpen(true); }} initialSelection={selection}
        onOpenShower={()=>{
          setServicesOpen(false);
          setFloorEntry({initialSection:'shower',returnToServices:true});
          setFloorOpen(true);
        }}
        onOpenRouteReport={id=>{
          setSelection({type:'route',id});
          setServicesOpen(false);
          setOutputRouteId(id);
          setOutputsOpen(true);
        }}/>}
      {ceilingOpen && <CeilingEditor guide={guide} key={plan.id} plan={plan} project={project} onChange={updateProject} onClose={()=>setCeilingOpen(false)} onOpenLevelIssue={openLevelIssue}/>}
      {floorOpen && <FloorEditor guide={guide} key={plan.id} {...floorEntry} plan={plan} project={project} onChange={updateProject} onClose={()=>{
        setFloorOpen(false);
        if(floorEntry.returnToServices)setServicesOpen(true);
      }} onSceneReady={onSceneReady} saveStatus={saveStatus} saveWarning={warning} onOpenLevelIssue={openLevelIssue}/>}
      {electricalOpen && <ElectricalEditor guide={guide} key={plan.id} plan={plan} project={project} onChange={updateProject} onClose={() => setElectricalOpen(false)} onSwitchEditor={next => { if(next)choose(next); setElectricalOpen(false); setServicesOpen(true); }} initialSelection={selection} />}
      {editorOpen && <PlanEditor guide={guide} key={plan.id} plan={plan} finishes={project.finishes || defaultFinishes()} onFinishesChange={finishes => updateProject({ finishes })} roomRegistry={project.roomRegistry} onRoomRegistryChange={roomRegistry=>updateProject({roomRegistry})} onUnderlayChange={underlay => updateProject({ underlay })} onChange={updateGeometry} onReviewGeometry={reviewGeometry} initialNavigation={planNavigation.current.get(plan.id)} onOpenWall3D={openWallFromPlan} onOpenWallBinding={openWallBindingFromPlan} onClose={closePlanEditor} onUndo={undoGeometry} onRedo={redoGeometry} canUndo={canUndoGeometry} canRedo={canRedoGeometry} onSceneReady={onSceneReady} saveStatus={saveStatus} saveWarning={warning}/>}
      {levelIssue&&<LevelIssueEditor issue={levelIssue} plan={plan} project={project} onChange={updateProject} onClose={closeLevelIssue}/>}
      {warning && <div className="vw-storage-warning" role="alert">{warning}<button aria-label="Закрыть уведомление" onClick={() => setWarning('')}><X size={16} /></button></div>}
      {guideContext==='workspace'&&guide}
    </main>
  );
}
