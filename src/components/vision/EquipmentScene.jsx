import { useEffect, useMemo } from 'react';
import { BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Path, Shape, Vector2, Vector3 } from 'three';
import {
  EQUIPMENT_TYPES,
  equipmentDimensions,
  equipmentPorts,
  equipmentPortConnectionState,
  isWaterInline,
} from './equipmentModel.js';
import { familyOfType } from './catalog/families.js';
import CatalogModel from './catalog/CatalogModel.jsx';
import AnimatedTurn from './AnimatedTurn.jsx';
import { InspectionFridge } from './WalkInspection.jsx';
import { INSPECTION_FRIDGE_ID } from './walkInspection.js';
import { WaterPanelPart } from './WaterPanelParts.jsx';
import { isSewerRiser } from './engineeringSystems.js';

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

function roundedOutline(width, depth, roundness, centerZ = 0) {
  const rx = width * roundness / 2;
  const rz = depth * roundness / 2;
  const x = width / 2 - rx;
  const z = depth / 2 - rz;
  return [[x,z],[-x,z],[-x,-z],[x,-z]].flatMap(([cx,cz],corner) =>
    Array.from({length:9},(_,step) => {
      const angle = (corner + step / 8) * Math.PI / 2;
      return [cx + rx * Math.cos(angle), centerZ + cz + rz * Math.sin(angle)];
    }));
}

function sinkGeometry(width, height, depth, basin) {
  const topThickness = Math.min(.034, height * .09);
  const bowlDepth = Math.min(basin ? .145 : .195, height * .27, depth * .37);
  const bowlFloor = height - bowlDepth;
  const centerZ = depth * .075;
  const mouthWidth = width * (basin ? .79 : .80);
  const mouthDepth = depth * .66;
  const roundness = basin ? .84 : .22;
  const outline = (scale) => roundedOutline(mouthWidth * scale, mouthDepth * scale, roundness, centerZ);
  const counter = new Shape(roundedOutline(width, depth, .08).map(([x,z]) => new Vector2(x,-z)));
  counter.holes.push(new Path(outline(1.03).map(([x,z]) => new Vector2(x,-z))));

  // Levels from the thin flange to the gently sloped bottom of the bowl.
  const lip = Math.min(.004, bowlDepth * .06);
  const sections = [
    [1.10, height], [1.08, height + lip], [1, height + lip], [.98, height - lip],
    [.95, height - bowlDepth * .22], [.84, height - bowlDepth * .88],
    [.75, bowlFloor + bowlDepth * .06], [.65, bowlFloor + bowlDepth * .024],
    [.28, bowlFloor + bowlDepth * .008],
  ];
  const rings = sections.map(([scale,y]) => outline(scale).map(([x,z]) => [x,y,z]));
  const perimeter = rings[0].length;
  const positions = [...rings.flat(), [0,bowlFloor,centerZ]].flat();
  const indices = [];
  for (let level = 1; level < rings.length; level++) {
    for (let i = 0; i < perimeter; i++) {
      const next = (i + 1) % perimeter;
      const outer = (level - 1) * perimeter;
      const inner = level * perimeter;
      indices.push(outer+i, inner+i, outer+next, outer+next, inner+i, inner+next);
    }
  }
  const last = (rings.length - 1) * perimeter;
  for (let i = 0; i < perimeter; i++) indices.push(last+i, last+perimeter, last+(i+1)%perimeter);
  const bowl = new BufferGeometry();
  bowl.setAttribute('position', new Float32BufferAttribute(positions, 3));
  bowl.setIndex(indices);
  bowl.computeVertexNormals();
  return { counter, counterOptions:{depth:topThickness,bevelEnabled:false}, topThickness, bowl, bowlFloor, centerZ };
}

function SinkFaucet({ width, height, depth, selected }) {
  const back = -depth * .34;
  const rise = Math.min(.25, width * .46, height * .38);
  const reach = Math.min(.22, depth * .40);
  const radius = Math.min(.013, width * .035, depth * .029, rise * .11);
  const arc = useMemo(() => new CatmullRomCurve3([
    [0,0,0], [0,rise*.54,0], [0,rise*.88,reach*.16], [0,rise,reach*.52],
    [0,rise*.83,reach*.87], [0,rise*.59,reach], [0,rise*.49,reach],
  ].map(point => new Vector3(...point))), [rise,reach]);
  const finish = { color:'#b1bab9', metalness:.62, roughness:.27, selected };

  return (
    <group name="sink-faucet" position={[0,height,back]}>
      <mesh position={[0,radius*.5,0]} castShadow>
        <cylinderGeometry args={[radius*2,radius*2,radius,24]} />
        <Material {...finish} />
      </mesh>
      <mesh castShadow>
        <tubeGeometry args={[arc,32,radius,12,false]} />
        <Material {...finish} />
      </mesh>
      <mesh position={[0,rise*.49,reach]}>
        <cylinderGeometry args={[radius*1.17,radius*1.17,radius,20]} />
        <Material {...finish} />
      </mesh>
      <mesh position={[radius*1.65,rise*.16,0]} rotation={[0,0,Math.PI/2]} castShadow>
        <cylinderGeometry args={[radius*.85,radius*.85,radius*1.8,16]} />
        <Material {...finish} />
      </mesh>
      <BoxPart position={[radius*2.25,rise*.27,0]} size={[radius*.65,rise*.24,radius*.65]} {...finish} />
    </group>
  );
}

function SinkOrBasin({ width, height, depth, selected, basin = false }) {
  const geometry = useMemo(() => sinkGeometry(width, height, depth, basin), [width,height,depth,basin]);
  useEffect(() => () => geometry.bowl.dispose(), [geometry]);
  const { counter, counterOptions, topThickness, bowl, bowlFloor, centerZ } = geometry;
  const toe = Math.min(.09, height * .14);
  const body = height - toe - topThickness;
  const panel = Math.min(.018, width * .05, depth * .05);
  const doorColor = basin ? '#bdb8ad' : '#887059';
  const drain = Math.min(.031, width * .07, depth * .075);
  return (
    <>
      <BoxPart position={[0,toe/2,-depth*.045]} size={[width*.89,toe,depth*.81]} color="#484844" selected={selected} />
      <BoxPart position={[0,toe + (bowlFloor-toe)/3,0]} size={[width-panel*2,(bowlFloor-toe)*2/3,depth-panel*2]} color={doorColor} selected={selected} />
      <BoxPart position={[0,toe+body/2,-depth/2+panel/2]} size={[width,body,panel]} color={doorColor} selected={selected} />
      {[-1,1].map(side => <group key={side}>
        <BoxPart position={[side*(width-panel)/2,toe+body/2,0]} size={[panel,body,depth-panel*2]} color={doorColor} selected={selected} />
        <BoxPart position={[side*width*.248,toe+body/2,depth/2-panel*.82]} size={[width*.483,body*.98,panel]} color={doorColor} selected={selected} />
        <BoxPart position={[side*width*.20,toe+body*.89,depth/2-panel*.27]} size={[width*.24,panel*.53,panel*.54]} color="#49433d" selected={selected} />
      </group>)}
      <mesh name="sink-countertop" position={[0,height-topThickness,0]} rotation={[-Math.PI/2,0,0]} castShadow receiveShadow>
        <extrudeGeometry args={[counter,counterOptions]} />
        <Material color={basin ? '#e5e0d6' : '#d8d0bf'} roughness={.42} selected={selected} />
      </mesh>
      <mesh name="sink-bowl" receiveShadow castShadow>
        <primitive object={bowl} attach="geometry" />
        <Material color={basin ? '#eeeae3' : '#b4bfbd'} metalness={basin ? .04 : .52} roughness={.29} selected={selected} />
      </mesh>
      <mesh name="sink-strainer" position={[0,bowlFloor+drain*.09,centerZ]}>
        <cylinderGeometry args={[drain,drain,drain*.16,28]} />
        <Material color="#a9b5b5" metalness={.57} roughness={.31} selected={selected} />
      </mesh>
      {Array.from({length:6},(_,index) => {
        const angle = index * Math.PI / 3;
        return <mesh key={index} position={[drain*.55*Math.cos(angle),bowlFloor+drain*.18,centerZ+drain*.55*Math.sin(angle)]} rotation={[-Math.PI/2,0,0]}>
          <circleGeometry args={[drain*.12,10]} />
          <meshStandardMaterial color="#384347" roughness={.44} />
        </mesh>;
      })}
      <SinkFaucet {...{ width,height,depth,selected }} />
    </>
  );
}

function CornerBathtub({width,height,depth,selected}) {
  const {shell,bottom} = useMemo(() => {
    const make = scale => {
      const shape = new Shape();
      const vertices = [[-width/2,-depth/2],[width/2,-depth/2],[-width/2,depth/2]];
      // Inset towards the triangle centroid; extrusion's Y becomes negative world Z.
      const cx=-width/6,cz=-depth/6;
      const points=vertices.map(([x,z])=>[cx+(x-cx)*scale,-(cz+(z-cz)*scale)]);
      shape.moveTo(...points[0]);points.slice(1).forEach(p=>shape.lineTo(...p));shape.closePath();
      return shape;
    };
    const shell=make(1),inner=make(.76),hole=new Path(inner.getPoints());
    shell.holes.push(hole);
    return {shell,bottom:make(1)};
  },[width,depth]);
  return <group rotation={[-Math.PI/2,0,0]}>
    <mesh position={[0,0,.1]} castShadow receiveShadow><extrudeGeometry args={[shell,{depth:height-.1,bevelEnabled:false}]} /><Material color="#f4f1e9" selected={selected} roughness={.22}/></mesh>
    <mesh position={[0,0,.08]} receiveShadow><extrudeGeometry args={[bottom,{depth:.05,bevelEnabled:false}]} /><Material color="#e3e4e0" selected={selected} roughness={.25}/></mesh>
  </group>;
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
        position={[0, height / 2, depth / 2 - rim / 2]}
        size={[width, height, rim]}
        color="#f0eee9"
        selected={selected}
        roughness={.25}
      />
      <BoxPart
        position={[0, height / 2, -depth / 2 + rim / 2]}
        size={[width, height, rim]}
        color="#f0eee9"
        selected={selected}
        roughness={.25}
      />
      <BoxPart
        position={[width / 2 - rim / 2, height / 2, 0]}
        size={[rim, height, depth - rim * 2]}
        color="#f0eee9"
        selected={selected}
        roughness={.25}
      />
      <BoxPart
        position={[-width / 2 + rim / 2, height / 2, 0]}
        size={[rim, height, depth - rim * 2]}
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

function HeatingEmitter({ width, height, depth, selected, trench = false, floor = false }) {
  const fins = trench ? 13 : 9;
  return <>
    {trench && <BoxPart position={[0, height / 2 - .025, 0]} size={[width, Math.max(.05, height - .05), depth]} color="#494f50" selected={selected} metalness={.45} roughness={.32} />}
    {!trench && <BoxPart position={[0, height / 2, 0]} size={[width, height, depth]} color="#e2e2de" selected={selected} metalness={.12} roughness={.38} />}
    {Array.from({ length: fins }, (_, index) => <BoxPart key={index}
      position={[-width / 2 + width * (index + .5) / fins, trench ? height + .012 : height / 2, trench ? 0 : depth / 2 + .012]}
      size={[Math.max(.018, width / fins * .36), trench ? .025 : height * .84, trench ? depth * .78 : .025]}
      color={trench ? '#9b8c70' : '#c8ccca'} selected={selected} metalness={trench ? .52 : .16} roughness={.3} />)}
    {floor && <><BoxPart position={[-width * .36, .035, 0]} size={[.045, .07, depth * .8]} color="#596164" selected={selected} /><BoxPart position={[width * .36, .035, 0]} size={[.045, .07, depth * .8]} color="#596164" selected={selected} /></>}
  </>;
}

function WaterTurn({ closed, position, size, tint, portId }) {
  return <AnimatedTurn angle={closed?Math.PI/2:0} position={position} userData={{waterValveTurn:true,portId,closed}}>
    <mesh><boxGeometry args={[size,size*.28,size*.18]}/><meshStandardMaterial color={tint} roughness={.45} metalness={.25}/></mesh>
  </AnimatedTurn>;
}

function EquipmentBody({
  item,
  selected,
  showBodies,
  valveClosed,
  inspection,
  routes,
}) {
  if (!showBodies) {
    return null;
  }

  const [width, height, depth] = equipmentDimensions(item);
  if(item.type==='cat-fridge'&&item.id===INSPECTION_FRIDGE_ID)return <InspectionFridge item={item} control={inspection} selected={selected}/>;
  const catalogFamily = familyOfType(item.type);
  if(item.type==='dining-chair')return <>
    <BoxPart position={[0,height*.51,0]} size={[width*.9,height*.08,depth*.84]} color="#8e8072" selected={selected}/>
    <BoxPart position={[0,height*.76,-depth*.38]} size={[width*.88,height*.48,depth*.085]} color="#8e8072" selected={selected}/>
    {[-1,1].flatMap(x=>[-1,1].map(z=><BoxPart key={x+':'+z} position={[x*width*.36,height*.24,z*depth*.34]} size={[width*.075,height*.48,depth*.065]} color="#464440" selected={selected}/>))}
  </>;
  if(item.type==='stair-flight')return <>{Array.from({length:10},(_,i)=>{
    const stepHeight=height*(i+1)/10;
    return <BoxPart key={i} position={[0,stepHeight/2,depth*(.45-i/10)]}
      size={[width,stepHeight,depth/10]} color="#c8b9a6" selected={selected}/>;
  })}</>;
  if(item.type==='stair-landing')return <BoxPart position={[0,height/2,0]} size={[width,height,depth]} color="#c8b9a6" selected={selected}/>;
  if(item.type==='elevator-cab')return <>
    <BoxPart position={[0,height/2,0]} size={[width,height,depth]} color="#999994" selected={selected}/>
    {[-1,1].map(side=><BoxPart key={side} position={[side*width*.206,height*.46,depth/2+.008]}
      size={[width*.40,height*.9,.016]} color="#c0bcb3" metalness={.58} roughness={.35} selected={selected}/>)}
  </>;
  if(item.type==='access-turnstile')return <>
    <BoxPart position={[-width*.33,height*.48,0]} size={[width*.34,height*.96,depth]} color="#506571" metalness={.55} selected={selected}/>
    <BoxPart position={[-width*.33,height*.98,-depth*.30]} size={[width*.29,height*.04,depth*.23]} color="#1c343d" selected={selected}/>
    <BoxPart position={[width*.14,height*.76,0]} size={[width*.62,.045,.045]} color="#9dafb5" metalness={.65} selected={selected}/>
  </>;
  if(item.type==='access-gate')return <>
    {[-1,1].map(side=><BoxPart key={side} position={[side*width*.46,height/2,0]} size={[width*.08,height,depth]} color="#506571" selected={selected}/>)}
    <BoxPart position={[width*.46,height*.72,width*.42]} size={[depth*.26,height*.38,width*.84]} color="#78a8b0" selected={selected}/>
  </>;
  if (catalogFamily) {
    return <CatalogModel item={item} size={[width, height, depth]} selected={selected} />;
  }
  if(['air-terminal-supply','air-terminal-exhaust'].includes(item.type))return <group userData={{airTerminal:item.id,purpose:item.type==='air-terminal-supply'?'supply':'exhaust'}}><BoxPart position={[0,height/2,0]} size={[width,height,depth]} color="#d1d4ce" selected={selected}/>{Array.from({length:7},(_,i)=><BoxPart key={i} position={[-width*.35+i*width*.7/6,-.001,0]} size={[width*.025,.003,depth*.7]} color="#4c6265" selected={selected}/>)}</group>;

  if (item.type === 'washing-machine') {
    return <WashingMachine {...{ width, height, depth, selected }} />;
  }
  if(['sofa','bed'].includes(item.type))return <><BoxPart position={[0,height*.28,0]} size={[width,height*.5,depth]} color={item.type==='sofa'?'#aaa08e':'#d8d0c0'} selected={selected}/><BoxPart position={[0,height*.72,-depth*.4]} size={[width,height*.5,depth*.18]} color="#8b8272" selected={selected}/></>;
  if(['desk','dining-table'].includes(item.type))return <><BoxPart position={[0,height-.04,0]} size={[width,.08,depth]} color="#a88358" selected={selected}/>{[-1,1].flatMap(x=>[-1,1].map(z=><BoxPart key={x+':'+z} position={[x*(width/2-.08),height/2,z*(depth/2-.08)]} size={[.06,height-.08,.06]} color="#465058" selected={selected}/>))}</>;
  if(item.type==='air-conditioner')return <><BoxPart position={[0,height/2,0]} size={[width,height,depth]} color="#e8e7df" selected={selected}/><BoxPart position={[0,height*.25,depth/2+.002]} size={[width*.85,.025,.006]} color="#53636a" selected={selected}/></>;
  // Generic project envelopes, not an invented branded pump/siphon interior.
  if(['condensate-pump','condensate-receiver'].includes(item.type))return <group userData={{drainageEquipment:item.id}}><BoxPart position={[0,height/2,0]} size={[width,height,depth]} color={item.type==='condensate-pump'?'#758c8c':'#c7c5b8'} selected={selected}/><BoxPart position={[0,height*.5,depth/2+.002]} size={[width*.65,height*.45,.005]} color="#43585b" selected={selected}/></group>;

  if (item.type === 'dishwasher') {
    return <Dishwasher {...{ width, height, depth, selected }} />;
  }

  if (item.type === 'sink') {
    return <SinkOrBasin {...{ width, height, depth, selected }} />;
  }

  if (item.type === 'basin') {
    return <SinkOrBasin basin {...{ width, height, depth, selected }} />;
  }

  if (item.type === 'shower-mixer') {
    const radius = Math.min(height, depth) * .27;
    const metal = {color:'#9aa8ad', metalness:.76, roughness:.25, selected};
    return <group name="shower-mixer">
      <mesh position={[0,height/2,depth*.11]} rotation={[0,0,Math.PI/2]}>
        <cylinderGeometry args={[radius,radius,width*.76,20]}/>
        <Material {...metal}/>
      </mesh>
      {[-1,1].map(side=><group key={side}>
        <mesh position={[side*width*.407,height/2,depth*.11]} rotation={[0,0,Math.PI/2]}>
          <cylinderGeometry args={[radius*1.12,radius*1.12,width*.18,20]}/>
          <Material {...metal}/>
        </mesh>
        <mesh position={[side*width*(.075/.26),height/2,-depth*.23]} rotation={[Math.PI/2,0,0]}>
          <cylinderGeometry args={[radius*.93,radius*.93,depth*.54,20]}/>
          <Material {...metal}/>
        </mesh>
      </group>)}
    </group>;
  }

  if (item.type === 'bathtub') {
    return <Bathtub {...{ width, height, depth, selected }} />;
  }
  if (item.type === 'bathtub-corner') return <CornerBathtub {...{width,height,depth,selected}} />;

  if (item.type === 'toilet') {
    return <Toilet {...{ width, height, depth, selected }} />;
  }

  if (item.type === 'kitchen-run') {
    return <KitchenRun {...{ width, height, depth, selected }} />;
  }

  if (item.type === 'bar-counter') {
    return <BarCounter {...{ width, height, depth, selected }} />;
  }

  if (item.type === 'radiator-wall') {
    return <HeatingEmitter {...{ width, height, depth, selected }} />;
  }

  if (item.type === 'radiator-floor') {
    return <HeatingEmitter floor {...{ width, height, depth, selected }} />;
  }

  if (item.type === 'convector-trench') {
    return <HeatingEmitter trench {...{ width, height, depth, selected }} />;
  }

  if (item.type === 'leak-sensor') {
    return <><mesh position={[0, height / 2, 0]}><cylinderGeometry args={[width / 2, width / 2, height, 28]} /><Material color="#4ea6a0" selected={selected} roughness={.3} /></mesh><BoxPart position={[0, height + .006, 0]} size={[width * .38, .012, depth * .38]} color="#d7eee9" selected={selected} /></>;
  }

  if (item.type === 'shutoff-cws' || item.type === 'shutoff-hws') {
    const tint=item.type==='shutoff-cws'?'#65acd8':'#df756c';
    const handle=Math.min(width*.33,height*.34,depth*.47);
    return <>
      <mesh position={[0,height*.38,0]} rotation={[0,0,Math.PI/2]}><cylinderGeometry args={[depth*.3,depth*.3,width,20]}/><Material color={tint} selected={selected} metalness={.38} roughness={.3}/></mesh>
      <BoxPart position={[0,height*.76,0]} size={[width*.48,height*.48,depth*.85]} color="#435259" selected={selected}/>
      <WaterTurn closed={valveClosed} position={[0,height*.75,depth*.46]} size={handle} tint={tint}/>
      <mesh userData={{waterValveIndicator:true,closed:valveClosed??null}} position={[width*.16,height*.82,depth*.46]}>
        <sphereGeometry args={[Math.min(.009,depth*.04),12,8]}/><meshBasicMaterial color={valveClosed===undefined?'#e8bb6e':valveClosed?'#df806c':'#72c3a5'}/>
      </mesh>
    </>;
  }
  if(isSewerRiser(item.type)||['water-inlet-cws','water-inlet-hws'].includes(item.type)){
    const tint=isSewerRiser(item.type)?'#949997':item.type==='water-inlet-cws'?'#65acd8':'#df756c';
    const spec=EQUIPMENT_TYPES[item.type],size=[width,height,depth];
    const radius=Math.min(width,depth);
    return <group userData={{serviceBoundaryBody:item.type}}>
      <mesh position={[0,height/2,0]}>
        <cylinderGeometry args={[radius*.30,radius*.30,height,24]}/>
        <Material color={tint} selected={selected}/>
      </mesh>
      {spec.ports.map(port=>{
        const [x,y,z]=port.localPoint.map((value,axis)=>value*size[axis]/spec.size[axis]);
        const rotation=x?[0,0,Math.PI/2]:[Math.PI/2,0,0];
        return <mesh key={port.id} position={[x/2,y,z/2]} rotation={rotation} userData={{boundaryPortId:port.id}}>
          <cylinderGeometry args={[radius*.22,radius*.22,Math.hypot(x,z),20]}/>
          <Material color={tint} selected={selected}/>
        </mesh>;
      })}
    </group>;
  }

  if (['water-cabinet-back','water-manifold-compact'].includes(item.type)||isWaterInline(item.type)) {
    return <WaterPanelPart {...{item,width,height,depth,selected,valveClosed,routes}}/>;
  }

  if (item.type === 'water-manifold') {
    const spec=EQUIPMENT_TYPES[item.type];
    const size=[width,height,depth];
    const handle=Math.min(width*.065,height*.10,depth*.36);
    return <>
      <BoxPart position={[0,height/2,-depth*.15]} size={[width,height,depth*.7]} color="#647477" selected={selected} metalness={.18} roughness={.36}/>
      {['cws','hws'].map(system=>{
        const outlets=spec.ports.filter(port=>port.system===system&&!port.id.endsWith('-in'));
        const tint=system==='cws'?'#65acd8':'#df756c';
        const y=outlets[0].localPoint[1]/spec.size[1]*height;
        return <group key={system}>
          <BoxPart position={[0,y,depth*.25]} size={[width*.91,height*.07,depth*.16]} color={tint} selected={selected}/>
          {outlets.map(port=><WaterTurn key={port.id} portId={port.id} closed={valveClosed?.[port.id]}
            position={port.localPoint.map((value,axis)=>axis===2?depth*.45:value/spec.size[axis]*size[axis])} size={handle} tint={tint}/>)}
        </group>;
      })}
    </>;
  }

  if (item.type === 'leak-controller') {
    return <><BoxPart position={[0, height / 2, 0]} size={[width, height, depth]} color="#42545a" selected={selected} /><BoxPart position={[0, height * .62, depth / 2 + .008]} size={[width * .62, height * .28, .018]} color="#76c99b" selected={selected} /></>;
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
  showPorts,
  routes,
}) {
  const spec =
    EQUIPMENT_TYPES[
      item.type
    ];

  if (
    !spec ||
    !showPorts
  ) {
    return null;
  }

  return spec.ports.map(
    port => {
      const state = equipmentPortConnectionState(item, port, routes);
      return (
      <mesh
        key={port.id}
        position={port.localPoint}
        renderOrder={20}
      >
        <sphereGeometry
          args={[.018, 12, 8]}
        />
        <meshBasicMaterial
          color={state === 'connected' ? '#42d47b' : state === 'invalid' ? '#e3524a' : state === 'nearby' ? '#dfba76' : (PORT_COLORS[port.system] || '#ffffff')}
          depthTest
          toneMapped={false}
        />
      </mesh>
      );
    }
  );
}

function EquipmentItem({
  item,
  selection,
  onSelect,
  showBodies,
  showPorts,
  routes,
  onMoveStart,
  valveClosed,
  onHover,
  inspection,
}) {
  const selected =
    selection?.type === 'equipment' &&
    selection.id === item.id;

  return (
    <group
      userData={{ selectionTarget: { type: 'equipment', id: item.id, label: item.name } }}
      position={item.position}
      onPointerDown={event=>onMoveStart?.(event,item)}
      onPointerOver={()=>{if(item.type==='air-terminal-supply'||item.type==='air-terminal-exhaust')onHover?.({type:'equipment',id:item.id});}}
      onPointerOut={()=>{if(item.type==='air-terminal-supply'||item.type==='air-terminal-exhaust')onHover?.(null);}}
      rotation={[
        0,
        -item.rotation * Math.PI / 180,
        0,
      ]}
      onClick={event => {
        event.stopPropagation();
        if(event.button!==0 || event.delta>5)return;
        onSelect?.({type:'equipment',id:item.id},event);
      }}
    >
      <EquipmentBody
        valveClosed={valveClosed}
        inspection={inspection}
        routes={routes}
        item={item}
        selected={selected}
        showBodies={showBodies}
      />
      <EquipmentPorts
        item={item}
        showPorts={showPorts}
        routes={routes}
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
  routes = [],
  onMoveStart,
  valveStates={},
  onHover,
  inspection,
}) {
  if (!showBodies && !showPorts) {
    return null;
  }

  return equipment.map(
    item => (
      <EquipmentItem
        valveClosed={valveStates[item.id]}
        inspection={inspection}
        key={item.id}
        item={item}
        onMoveStart={onMoveStart}
        selection={selection}
        onSelect={onSelect}
        onHover={onHover}
        showBodies={showBodies}
        showPorts={showPorts}
        routes={routes}
      />
    )
  );
}
