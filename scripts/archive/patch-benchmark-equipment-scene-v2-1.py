from pathlib import Path
from datetime import datetime
import hashlib
import shutil
import subprocess

ROOT = Path(r"C:\Code\4sn\4sn")

EXPECTED = {
    'src/components/vision/workspaceModel.js': 'f35f895a49e7ffee20f45fa36782172457fc72902c401ed01077658d810a3fee',
    'src/components/vision/VisionWorkspace.jsx': 'c97738424dbea924720dd08db6cb1edf45fd354c2712159d871cfbdfee7ab4d1',
    'src/components/vision/WorkspaceScene.jsx': '61483fe6040a1d9e29f8bbc4e7384da2872c3a046ce2cef19c68baa14d7b7ab2',
    'src/components/vision/visionBenchmark86.js': 'ccc3ba9086ef68de63cb9e6b3763216de94f5cbc03872908cf0c126c49f14b7b',
    'src/components/vision/ServicesEditor.jsx': 'b5e74e6c422fe0ba5513b9471662d478ad9ca11fb3d81de76a542a4ddde0453f',
    'src/components/vision/equipmentModel.js': 'f88f863a827bd326f5320396b0a66d886acb60593b3d777cbe3447a30bae1c05',
    'src/components/vision/EquipmentScene.jsx': '35a769750722c1d4701f3685a7f3a768b7d98c3c5109bad4cd9ebd9ef2525de9',
}

MODIFIED = [Path(rel) for rel in EXPECTED]


def sha256(path):
    # Compare source content, not platform newline bytes.
    # Windows rewrites LF to CRLF when previous patches save text files.
    data = path.read_bytes().decode('utf-8')
    normalized = data.replace('\r\n', '\n').replace('\r', '\n').encode('utf-8')
    return hashlib.sha256(normalized).hexdigest()


def read(rel):
    return (ROOT / rel).read_text(encoding='utf-8')


def write(rel, content):
    path = ROOT / rel
    path.write_text(content, encoding='utf-8', newline='\n')
    print('[WRITE]', rel)


def replace_once(text, old, new, label):
    count = text.count(old)
    if count != 1:
        raise RuntimeError(f'{label}: expected exactly 1 match, found {count}')
    return text.replace(old, new, 1)


def backup_files():
    stamp = datetime.now().strftime('%Y%m%d-%H%M%S')
    backup_root = ROOT / 'backups' / f'benchmark-equipment-scene-v2-{stamp}'
    for rel in MODIFIED:
        src = ROOT / rel
        dst = backup_root / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)
    print('BACKUP:', backup_root)
    return backup_root


def restore_backup(backup_root):
    for rel in MODIFIED:
        src = backup_root / rel
        if src.exists():
            dst = ROOT / rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, dst)


def patch_equipment_model(text):
    marker = "  toilet: {\n"
    insert = r"""  'kitchen-run': {
    label: 'Кухонный ряд',
    category: 'casework',
    size: [3.30, 0.72, 0.36],
    ports: [],
  },

  'bar-counter': {
    label: 'Бар / остров',
    category: 'casework',
    size: [2.20, 0.92, 0.85],
    ports: [],
  },

"""
    return replace_once(text, marker, insert + marker, 'equipment catalog extension')


def patch_benchmark(text):
    helper_marker = "function benchmarkEquipment(\n  project\n) {"
    helper = r"""function benchmarkRoomRegistry(
  geometry
) {
  return createRoomRegistry(
    geometry
  ).map(
    identity => ({
      ...identity,
      name:
        roomName({
          label:
            identity.anchor,
        }),
    })
  );
}


"""
    text = replace_once(
        text,
        helper_marker,
        helper + helper_marker,
        'benchmark named room registry',
    )

    text = replace_once(
        text,
        "    roomRegistry:\n      createRoomRegistry(\n        geometry\n      ),",
        "    roomRegistry:\n      benchmarkRoomRegistry(\n        geometry\n      ),",
        'benchmark room registry use',
    )

    equipment_anchor = "    [\n      {\n        id:\n          'b86-eq-kitchen-sink',"
    equipment_prefix = r"""    [
      {
        id:
          'b86-eq-kitchen-run',

        type:
          'kitchen-run',

        name:
          'Кухонный ряд · benchmark',

        roomId:
          kitchen.id,

        position:
          [4.50, 1.35, .23],

        rotation:
          0,
      },

      {
        id:
          'b86-eq-bar',

        type:
          'bar-counter',

        name:
          'Бар / остров · кухня-гостиная',

        roomId:
          kitchen.id,

        position:
          [3.15, 0, 2.65],

        rotation:
          0,
      },

      {
        id:
          'b86-eq-kitchen-sink',"""
    text = replace_once(
        text,
        equipment_anchor,
        equipment_prefix,
        'benchmark kitchen and bar',
    )
    return text


def patch_workspace_model(text):
    return replace_once(
        text,
        "        baseboards: mergeById(latest.baseboards, current.baseboards),\n        finishes:",
        "        baseboards: mergeById(latest.baseboards, current.baseboards),\n        roomRegistry: latest.roomRegistry,\n        finishes:",
        'benchmark room names refresh',
    )


EQUIPMENT_SCENE = r'''import {
  EQUIPMENT_TYPES,
} from './equipmentModel.js';

const PORT_COLORS = {
  cws: '#62b8ec',
  hws: '#ef786a',
  sewer: '#aa92c2',
  electric: '#e3b55f',
  heating: '#d58d5e',
  vent: '#91b8ae',
  data: '#84b972',
};

function Material({
  color,
  selected,
  metalness = 0.04,
  roughness = 0.56,
}) {
  return (
    <meshStandardMaterial
      color={color}
      roughness={roughness}
      metalness={metalness}
      emissive={
        selected
          ? '#6f542e'
          : '#000000'
      }
      emissiveIntensity={
        selected
          ? 0.22
          : 0
      }
    />
  );
}

function BoxPart({
  position,
  size,
  color,
  selected,
  metalness,
  roughness,
  castShadow = true,
  receiveShadow = true,
}) {
  return (
    <mesh
      position={position}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    >
      <boxGeometry args={size} />
      <Material
        color={color}
        selected={selected}
        metalness={metalness}
        roughness={roughness}
      />
    </mesh>
  );
}

function WashingMachine({
  width,
  height,
  depth,
  selected,
}) {
  return (
    <>
      <BoxPart
        position={[0, height / 2, 0]}
        size={[width, height, depth]}
        color="#c7cccd"
        selected={selected}
      />
      <mesh
        position={[0, height * 0.49, depth / 2 + .012]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
      >
        <cylinderGeometry
          args={[width * .25, width * .25, .035, 36]}
        />
        <Material
          color="#222a2d"
          selected={selected}
          roughness={.24}
          metalness={.08}
        />
      </mesh>
      <mesh
        position={[0, height * .49, depth / 2 + .032]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <cylinderGeometry
          args={[width * .18, width * .18, .012, 36]}
        />
        <meshStandardMaterial
          color="#60727a"
          transparent
          opacity={.62}
          roughness={.12}
          metalness={.18}
        />
      </mesh>
      <BoxPart
        position={[0, height * .84, depth / 2 + .015]}
        size={[width * .78, .055, .025]}
        color="#e8e8e4"
        selected={selected}
      />
    </>
  );
}

function Dishwasher({
  width,
  height,
  depth,
  selected,
}) {
  return (
    <>
      <BoxPart
        position={[0, height / 2, 0]}
        size={[width, height, depth]}
        color="#aeb6b8"
        selected={selected}
        metalness={.18}
        roughness={.42}
      />
      <BoxPart
        position={[0, height * .62, depth / 2 + .012]}
        size={[width * .90, height * .66, .025]}
        color="#d7dad8"
        selected={selected}
        metalness={.08}
        roughness={.36}
      />
      <BoxPart
        position={[0, height * .89, depth / 2 + .03]}
        size={[width * .58, .028, .025]}
        color="#343a3c"
        selected={selected}
        metalness={.45}
        roughness={.25}
      />
    </>
  );
}

function SinkOrBasin({
  width,
  height,
  depth,
  selected,
  basin = false,
}) {
  const cabinetHeight =
    basin
      ? height * .76
      : height * .92;

  return (
    <>
      <BoxPart
        position={[0, cabinetHeight / 2, 0]}
        size={[width, cabinetHeight, depth]}
        color={basin ? '#cbc6bb' : '#77716a'}
        selected={selected}
        roughness={.7}
      />
      <BoxPart
        position={[0, height - .025, 0]}
        size={[width * 1.04, .05, depth * 1.04]}
        color="#d9d5ca"
        selected={selected}
        roughness={.34}
      />
      <mesh
        position={[0, height + .015, .02]}
        scale={[width * .34, .07, depth * .31]}
        castShadow
      >
        <sphereGeometry args={[1, 32, 16]} />
        <Material
          color="#9fa8aa"
          selected={selected}
          metalness={.28}
          roughness={.22}
        />
      </mesh>
      <mesh
        position={[0, height + .14, -depth * .16]}
        castShadow
      >
        <cylinderGeometry args={[.018, .018, .27, 14]} />
        <Material
          color="#7d8586"
          selected={selected}
          metalness={.72}
          roughness={.18}
        />
      </mesh>
    </>
  );
}

function Bathtub({
  width,
  height,
  depth,
  selected,
}) {
  const rim = .075;
  return (
    <>
      <BoxPart
        position={[0, .10, 0]}
        size={[width, .20, depth]}
        color="#e7e4dd"
        selected={selected}
        roughness={.30}
      />
      <BoxPart
        position={[0, height - rim / 2, depth / 2 - rim / 2]}
        size={[width, rim, rim]}
        color="#f0eee9"
        selected={selected}
        roughness={.25}
      />
      <BoxPart
        position={[0, height - rim / 2, -depth / 2 + rim / 2]}
        size={[width, rim, rim]}
        color="#f0eee9"
        selected={selected}
        roughness={.25}
      />
      <BoxPart
        position={[width / 2 - rim / 2, height - rim / 2, 0]}
        size={[rim, rim, depth - rim * 2]}
        color="#f0eee9"
        selected={selected}
        roughness={.25}
      />
      <BoxPart
        position={[-width / 2 + rim / 2, height - rim / 2, 0]}
        size={[rim, rim, depth - rim * 2]}
        color="#f0eee9"
        selected={selected}
        roughness={.25}
      />
      <BoxPart
        position={[0, .20, 0]}
        size={[width - .18, .03, depth - .18]}
        color="#8fa0a4"
        selected={selected}
        metalness={.10}
        roughness={.20}
      />
    </>
  );
}

function Toilet({
  width,
  height,
  depth,
  selected,
}) {
  return (
    <>
      <BoxPart
        position={[0, height * .58, -depth * .31]}
        size={[width * .88, height * .72, depth * .30]}
        color="#e6e3dc"
        selected={selected}
        roughness={.28}
      />
      <mesh
        position={[0, height * .28, depth * .09]}
        scale={[width * .48, height * .23, depth * .48]}
        castShadow
        receiveShadow
      >
        <sphereGeometry args={[1, 32, 20]} />
        <Material
          color="#e9e6df"
          selected={selected}
          roughness={.25}
        />
      </mesh>
      <BoxPart
        position={[0, height * .41, depth * .13]}
        size={[width * .90, .045, depth * .57]}
        color="#f0eee9"
        selected={selected}
        roughness={.22}
      />
    </>
  );
}

function KitchenRun({
  width,
  height,
  depth,
  selected,
}) {
  const moduleWidth = width / 5;
  return (
    <>
      {Array.from({ length: 5 }, (_, index) => (
        <BoxPart
          key={index}
          position={[
            -width / 2 + moduleWidth * (index + .5),
            height / 2,
            0,
          ]}
          size={[moduleWidth - .025, height, depth]}
          color={index % 2 ? '#6a625a' : '#756d64'}
          selected={selected}
          roughness={.72}
        />
      ))}
      <BoxPart
        position={[0, height + .025, depth * .04]}
        size={[width + .04, .05, depth + .035]}
        color="#b6aea2"
        selected={selected}
        roughness={.44}
      />
    </>
  );
}

function BarCounter({
  width,
  height,
  depth,
  selected,
}) {
  return (
    <>
      <BoxPart
        position={[0, height * .46, 0]}
        size={[width * .76, height * .86, depth * .64]}
        color="#5f5851"
        selected={selected}
        roughness={.76}
      />
      <BoxPart
        position={[0, height - .035, 0]}
        size={[width, .07, depth]}
        color="#b8aa98"
        selected={selected}
        roughness={.40}
      />
    </>
  );
}

function EquipmentBody({
  item,
  selected,
  showBodies,
}) {
  if (!showBodies) {
    return null;
  }

  const spec =
    EQUIPMENT_TYPES[
      item.type
    ];

  const [
    width,
    height,
    depth,
  ] =
    spec.size;

  if (item.type === 'washing-machine') {
    return <WashingMachine {...{ width, height, depth, selected }} />;
  }

  if (item.type === 'dishwasher') {
    return <Dishwasher {...{ width, height, depth, selected }} />;
  }

  if (item.type === 'sink') {
    return <SinkOrBasin {...{ width, height, depth, selected }} />;
  }

  if (item.type === 'basin') {
    return <SinkOrBasin basin {...{ width, height, depth, selected }} />;
  }

  if (item.type === 'bathtub') {
    return <Bathtub {...{ width, height, depth, selected }} />;
  }

  if (item.type === 'toilet') {
    return <Toilet {...{ width, height, depth, selected }} />;
  }

  if (item.type === 'kitchen-run') {
    return <KitchenRun {...{ width, height, depth, selected }} />;
  }

  if (item.type === 'bar-counter') {
    return <BarCounter {...{ width, height, depth, selected }} />;
  }

  return (
    <BoxPart
      position={[0, height / 2, 0]}
      size={[width, height, depth]}
      color="#b7bec0"
      selected={selected}
    />
  );
}

function EquipmentPorts({
  item,
  selected,
  showPorts,
}) {
  const spec =
    EQUIPMENT_TYPES[
      item.type
    ];

  if (
    !spec ||
    (!showPorts && !selected)
  ) {
    return null;
  }

  return spec.ports.map(
    port => (
      <mesh
        key={port.id}
        position={port.localPoint}
        renderOrder={20}
      >
        <sphereGeometry
          args={[showPorts ? .055 : .045, 16, 16]}
        />
        <meshBasicMaterial
          color={PORT_COLORS[port.system] || '#ffffff'}
          depthTest={false}
          toneMapped={false}
        />
      </mesh>
    )
  );
}

function EquipmentItem({
  item,
  selection,
  onSelect,
  showBodies,
  showPorts,
}) {
  const selected =
    selection?.type === 'equipment' &&
    selection.id === item.id;

  return (
    <group
      position={item.position}
      rotation={[
        0,
        -item.rotation * Math.PI / 180,
        0,
      ]}
      onClick={event => {
        event.stopPropagation();
        onSelect?.({
          type: 'equipment',
          id: item.id,
        });
      }}
    >
      <EquipmentBody
        item={item}
        selected={selected}
        showBodies={showBodies}
      />
      <EquipmentPorts
        item={item}
        selected={selected}
        showPorts={showPorts}
      />
    </group>
  );
}

export default function EquipmentScene({
  equipment = [],
  selection,
  onSelect,
  showBodies = true,
  showPorts = false,
}) {
  if (!showBodies && !showPorts) {
    return null;
  }

  return equipment.map(
    item => (
      <EquipmentItem
        key={item.id}
        item={item}
        selection={selection}
        onSelect={onSelect}
        showBodies={showBodies}
        showPorts={showPorts}
      />
    )
  );
}
'''


def patch_workspace_scene(text):
    old_camera = r'''function CameraView({ mode, reset, span, location, maxX, windowZ }) {
  const camera = useThree((state) => state.camera);
  const controls = useThree((state) => state.controls);
  const aspect = useThree((state) => state.size.width / Math.max(1, state.size.height));
  useEffect(() => {
    camera.up.set(0, 1, 0);
    const distance = span * Math.max(1, 1 / aspect);
    const target = location === 'site' ? [-3, -1, 4] : location === 'window' ? [maxX / 2 + 22, -2, windowZ + 4.4] : [0, 0.4, 0];
    const siteScale = Math.max(1, 0.8 / aspect);
    camera.position.set(...(location === 'site' ? [38 * siteScale, 28 * siteScale, 44 * siteScale] : location === 'window' ? [maxX / 2 - 2.5, 1.5, windowZ - 0.5] : mode === 'top' ? [0, distance * 2.1, 0.001] : [distance * 1.1, distance * 1.25, distance * 1.35]));
    camera.lookAt(...target);
    if (controls) { controls.target.set(...target); controls.update(); }
  }, [mode, reset, span, aspect, camera, controls, location, maxX, windowZ]);
  return null;
}'''

    new_camera = r'''function CameraView({ mode, reset, span, location, maxX, maxZ, windowZ, rooms = [], focusRoomId = '' }) {
  const camera = useThree((state) => state.camera);
  const controls = useThree((state) => state.controls);
  const aspect = useThree((state) => state.size.width / Math.max(1, state.size.height));
  useEffect(() => {
    camera.up.set(0, 1, 0);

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
    const target =
      location === 'site'
        ? [-3, -1, 4]
        : location === 'window'
          ? [maxX / 2 + 22, -2, windowZ + 4.4]
          : focusTarget || [0, .4, 0];

    const siteScale = Math.max(1, .8 / aspect);

    const apartmentPosition =
      mode === 'top'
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
  }, [mode, reset, span, aspect, camera, controls, location, maxX, maxZ, windowZ, focusRoomId]);
  return null;
}'''

    text = replace_once(text, old_camera, new_camera, 'room focus camera')

    text = replace_once(
        text,
        "export default function WorkspaceScene({ plan, routes, devices = [], ceilings = [], equipment = [], baseboards = [], visibleSystems, wallsVisible, xray, flow, hydraulicStates = {}, selection, onSelect, view, reset, location = 'apartment', hour = 16, life = true, onLocation, isolated = false, finishes, finishPreview = false, finishLayersVisible = { tile: true, waterproofing: true }, ceilingVisible = true }) {",
        "export default function WorkspaceScene({ plan, routes, devices = [], ceilings = [], equipment = [], baseboards = [], equipmentVisible = true, baseboardsVisible = true, equipmentPortsVisible = false, focusRoomId = '', visibleSystems, wallsVisible, xray, flow, hydraulicStates = {}, selection, onSelect, view, reset, location = 'apartment', hour = 16, life = true, onLocation, isolated = false, finishes, finishPreview = false, finishLayersVisible = { tile: true, waterproofing: true }, ceilingVisible = true }) {",
        'scene visibility props',
    )

    old_render = r'''          <BaseboardScene
            project={{
              geometry: plan,
              roomRegistry:
                plan.roomRegistry || [],
            }}
            baseboards={sceneBaseboards}
          />
          <EquipmentScene
            equipment={sceneEquipment}
            selection={selection}
            onSelect={onSelect}
          />'''
    new_render = r'''          {baseboardsVisible && (
            <BaseboardScene
              project={{
                geometry: plan,
                roomRegistry:
                  plan.roomRegistry || [],
              }}
              baseboards={sceneBaseboards}
            />
          )}
          {(equipmentVisible || equipmentPortsVisible) && (
            <EquipmentScene
              equipment={sceneEquipment}
              selection={selection}
              onSelect={onSelect}
              showBodies={equipmentVisible}
              showPorts={equipmentPortsVisible}
            />
          )}'''
    text = replace_once(text, old_render, new_render, 'scene equipment/baseboard visibility')

    text = replace_once(
        text,
        '<CameraView mode={view} reset={reset} span={span} location={location} maxX={maxX} windowZ={windowZ} />',
        '<CameraView mode={view} reset={reset} span={span} location={location} maxX={maxX} maxZ={maxZ} windowZ={windowZ} rooms={plan.floorSurfaces || []} focusRoomId={focusRoomId} />',
        'scene camera props',
    )

    return text


def patch_workspace_ui(text):
    text = replace_once(
        text,
        "  const [ceilingVisible, setCeilingVisible] = useState(true);\n  const [showFloorHeating, setShowFloorHeating] = useState(false);",
        "  const [ceilingVisible, setCeilingVisible] = useState(true);\n"
        "  const [equipmentVisible, setEquipmentVisible] = useState(true);\n"
        "  const [baseboardsVisible, setBaseboardsVisible] = useState(true);\n"
        "  const [equipmentPortsVisible, setEquipmentPortsVisible] = useState(false);\n"
        "  const [focusRoomId, setFocusRoomId] = useState('');\n"
        "  const [showFloorHeating, setShowFloorHeating] = useState(false);",
        'workspace layer states',
    )

    text = replace_once(
        text,
        "    setSelection(null);\n    setQuery('');\n    setReset((value) => value + 1);",
        "    setSelection(null);\n    setQuery('');\n    setFocusRoomId('');\n    setReset((value) => value + 1);",
        'reset room focus on project change',
    )

    text = replace_once(
        text,
        '<div className="vw-section-title">Слои модели <span>{SYSTEMS.length + 3}</span></div>',
        '<div className="vw-section-title">Слои модели <span>{SYSTEMS.length + 7}</span></div>',
        'layer count',
    )

    walls_button = '<button className={\'vw-layer \' + (wallsVisible ? \'is-visible\' : \'\')} aria-pressed={wallsVisible} onClick={() => setWallsVisible(!wallsVisible)}><Box size={16} /><span>Стены и проёмы</span><small>{plan.walls.length}</small>{wallsVisible ? <Eye size={15} /> : <EyeOff size={15} />}</button>'
    layer_insert = walls_button + "\n" + r'''          <button className={'vw-layer ' + (equipmentVisible ? 'is-visible' : '')} aria-pressed={equipmentVisible} onClick={() => setEquipmentVisible(current => !current)}><Box size={16} /><span>Оборудование</span><small>{project.equipment.length}</small>{equipmentVisible ? <Eye size={15} /> : <EyeOff size={15} />}</button>
          <button className={'vw-layer ' + (baseboardsVisible ? 'is-visible' : '')} aria-pressed={baseboardsVisible} onClick={() => setBaseboardsVisible(current => !current)}><i className="vw-system-dot" style={{ background: '#b8aaa0' }} /><span>Плинтусы</span><small>{project.baseboards.length}</small>{baseboardsVisible ? <Eye size={15} /> : <EyeOff size={15} />}</button>
          <button className={'vw-layer ' + (equipmentPortsVisible ? 'is-visible' : '')} aria-pressed={equipmentPortsVisible} onClick={() => setEquipmentPortsVisible(current => !current)}><i className="vw-system-dot" style={{ background: '#62b8ec' }} /><span>Инженерные порты</span><small>{project.equipment.reduce((sum, item) => sum + equipmentPorts(item).length, 0)}</small>{equipmentPortsVisible ? <Eye size={15} /> : <EyeOff size={15} />}</button>'''
    text = replace_once(text, walls_button, layer_insert, 'equipment layer buttons')

    systems_line = "          {SYSTEMS.map((system) => <button key={system.id} className={'vw-layer ' + (visibleSystems[system.id] ? 'is-visible' : '')} aria-pressed={visibleSystems[system.id]} onClick={() => setVisibleSystems((current) => ({ ...current, [system.id]: !current[system.id] }))}><i className=\"vw-system-dot\" style={{ background: system.color }} /><span>{system.name}</span><small>{project.routes.filter((item) => system.kinds.includes(item.kind)).length}</small>{visibleSystems[system.id] ? <Eye size={15} /> : <EyeOff size={15} />}</button>)}"
    focus_block = systems_line + "\n" + r'''          <div className="vw-project-card">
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
          </div>'''
    text = replace_once(text, systems_line, focus_block, 'room focus selector')

    old_scene = '<WorkspaceScene plan={plan} finishes={project.finishes || defaultFinishes()} finishPreview={finishPreview} finishLayersVisible={finishLayersVisible} ceilingVisible={ceilingVisible} routes={project.routes} devices={project.devices} ceilings={project.ceilings} equipment={project.equipment} baseboards={project.baseboards} hydraulicStates={hydraulicStates} visibleSystems={visibleSystems} wallsVisible={wallsVisible} xray={finishPreview ? false : xray} flow={flow} selection={selection} onSelect={choose} view={view} reset={reset} location={location} hour={hour} life={life} onLocation={setLocation} />'
    new_scene = '<WorkspaceScene plan={plan} finishes={project.finishes || defaultFinishes()} finishPreview={finishPreview} finishLayersVisible={finishLayersVisible} ceilingVisible={ceilingVisible} routes={project.routes} devices={project.devices} ceilings={project.ceilings} equipment={project.equipment} baseboards={project.baseboards} equipmentVisible={equipmentVisible} baseboardsVisible={baseboardsVisible} equipmentPortsVisible={equipmentPortsVisible} focusRoomId={focusRoomId} hydraulicStates={hydraulicStates} visibleSystems={visibleSystems} wallsVisible={wallsVisible} xray={finishPreview ? false : xray} flow={flow} selection={selection} onSelect={choose} view={view} reset={reset} location={location} hour={hour} life={life} onLocation={setLocation} />'
    text = replace_once(text, old_scene, new_scene, 'main scene layer props')

    old_ports = '<dl className="vw-wall-properties">{equipmentPorts(equipment).map(port => <div key={port.id} style={{ display: \'contents\' }}><dt>{port.label}</dt><dd>{port.system.toUpperCase()} · X {format(port.point[0])} · Y {format(port.point[1])} · Z {format(port.point[2])}</dd></div>)}</dl>'
    new_ports = "{equipmentPorts(equipment).length ? <dl className=\"vw-wall-properties\">{equipmentPorts(equipment).map(port => <div key={port.id} style={{ display: 'contents' }}><dt>{port.label}</dt><dd>{port.system.toUpperCase()} · X {format(port.point[0])} · Y {format(port.point[1])} · Z {format(port.point[2])}</dd></div>)}</dl> : <p className=\"vw-muted\">У этого элемента нет инженерных портов.</p>}"
    text = replace_once(text, old_ports, new_ports, 'equipment inspector empty ports')

    return text


def patch_services_editor(text):
    old = '<WorkspaceScene plan={plan} routes={routes} devices={[]} equipment={project.equipment || []} baseboards={project.baseboards || []} visibleSystems={VISIBLE} wallsVisible xray flow={false} hydraulicStates={hydraulicStates} selection={selection} onSelect={setSelection} view="orbit" reset={0} location="apartment" isolated />'
    new = '<WorkspaceScene plan={plan} routes={routes} devices={[]} equipment={project.equipment || []} baseboards={project.baseboards || []} equipmentPortsVisible visibleSystems={VISIBLE} wallsVisible xray flow={false} hydraulicStates={hydraulicStates} selection={selection} onSelect={setSelection} view="orbit" reset={0} location="apartment" isolated />'
    return replace_once(text, old, new, 'MEP preview port visibility')


def validate_utf8(paths):
    for rel in paths:
        content = (ROOT / rel).read_text(encoding='utf-8')
        bad = content.count('\ufffd')
        print(rel, 'UTF8=OK', 'U+FFFD=', bad)
        if bad:
            raise RuntimeError(f'{rel} contains replacement characters')


def run_checked(args, label):
    result = subprocess.run(args, cwd=ROOT, check=False)
    if result.returncode != 0:
        raise RuntimeError(f'{label} failed with exit code {result.returncode}')


def main():
    print('=== PRECHECK ===')
    for rel_text, expected in EXPECTED.items():
        path = ROOT / rel_text
        if not path.exists():
            raise RuntimeError(f'Required file missing: {path}')
        actual = sha256(path)
        print(rel_text, actual)
        if actual != expected:
            raise RuntimeError(
                'Source changed after Equipment + Baseboards V1. '
                'No files were modified. Hash mismatch: ' + rel_text
            )

    # Path.__str__ uses backslashes on Windows, while EXPECTED and all patch
    # lookups intentionally use repository-relative POSIX paths.
    source = {rel.as_posix(): read(rel) for rel in MODIFIED}

    patched = dict(source)
    patched['src/components/vision/workspaceModel.js'] = patch_workspace_model(source['src/components/vision/workspaceModel.js'])
    patched['src/components/vision/VisionWorkspace.jsx'] = patch_workspace_ui(source['src/components/vision/VisionWorkspace.jsx'])
    patched['src/components/vision/WorkspaceScene.jsx'] = patch_workspace_scene(source['src/components/vision/WorkspaceScene.jsx'])
    patched['src/components/vision/visionBenchmark86.js'] = patch_benchmark(source['src/components/vision/visionBenchmark86.js'])
    patched['src/components/vision/ServicesEditor.jsx'] = patch_services_editor(source['src/components/vision/ServicesEditor.jsx'])
    patched['src/components/vision/equipmentModel.js'] = patch_equipment_model(source['src/components/vision/equipmentModel.js'])
    patched['src/components/vision/EquipmentScene.jsx'] = EQUIPMENT_SCENE

    required = {
        'src/components/vision/equipmentModel.js': ["'kitchen-run'", "'bar-counter'"],
        'src/components/vision/visionBenchmark86.js': ['benchmarkRoomRegistry', 'b86-eq-kitchen-run', 'b86-eq-bar'],
        'src/components/vision/workspaceModel.js': ['roomRegistry: latest.roomRegistry'],
        'src/components/vision/VisionWorkspace.jsx': ['equipmentPortsVisible', 'baseboardsVisible', 'Фокус помещения'],
        'src/components/vision/WorkspaceScene.jsx': ['focusRoomId', 'showBodies={equipmentVisible}', 'showPorts={equipmentPortsVisible}'],
        'src/components/vision/ServicesEditor.jsx': ['equipmentPortsVisible visibleSystems'],
        'src/components/vision/EquipmentScene.jsx': ['function WashingMachine', 'function Bathtub', 'function BarCounter', 'showPorts = false'],
    }

    for rel, markers in required.items():
        for marker in markers:
            if marker not in patched[rel]:
                raise RuntimeError(f'Pre-write validation failed: {rel} missing {marker}')

    backup_root = backup_files()

    try:
        for rel_text, content in patched.items():
            if content != source[rel_text]:
                write(Path(rel_text), content)

        print()
        print('=== UTF8 ===')
        validate_utf8(MODIFIED)

        print()
        print('=== JS SYNTAX ===')
        for rel in [
            Path('src/components/vision/workspaceModel.js'),
            Path('src/components/vision/visionBenchmark86.js'),
            Path('src/components/vision/equipmentModel.js'),
        ]:
            run_checked(['node', '--check', str(rel)], 'node --check ' + str(rel))

        print()
        print('BENCHMARK EQUIPMENT SCENE V2 PATCH COMPLETE')
        print()
        print('=== BUILD ===')
        run_checked(['npm.cmd', 'run', 'build'], 'npm run build')

        print()
        print('BENCHMARK EQUIPMENT SCENE V2: SUCCESS')
        print('Backup:', backup_root)

    except Exception:
        restore_backup(backup_root)
        print()
        print('PATCH FAILED AND WAS ROLLED BACK.')
        print('Backup:', backup_root)
        raise


if __name__ == '__main__':
    main()
