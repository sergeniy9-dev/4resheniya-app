import {useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import AnimatedTurn from './AnimatedTurn.jsx';
import {EQUIPMENT_TYPES, isWaterInline} from './equipmentModel.js';

const steel = '#969da0';
const brass = '#bd9254';
const colors = {cws:'#3d9de0',hws:'#e96053'};

function Fitting({position, length, radius, color=brass, rotation, sides=24}) {
  return <mesh position={position} rotation={rotation} castShadow receiveShadow>
    <cylinderGeometry args={[radius,radius,length,sides]}/>
    <meshStandardMaterial color={color} metalness={.64} roughness={.32}/>
  </mesh>;
}

function Panel({position,size,color,metalness=.2}) {
  return <mesh position={position} castShadow receiveShadow>
    <boxGeometry args={size}/><meshStandardMaterial color={color} metalness={metalness} roughness={.62}/>
  </mesh>;
}

function Board({width,height,depth,selected}) {
  const rim=.032, face=depth*.39;
  return <group userData={{waterCabinetBack:true}}>
    <Panel position={[0,height/2,-depth*.1]} size={[width,height,depth*.71]} color={selected?'#546168':'#42494a'} metalness={.05}/>
    {[-1,1].map(side=><group key={side}>
      <Panel position={[side*(width-rim)/2,height/2,face]} size={[rim,height,depth*.21]} color={steel} metalness={.52}/>
      <Panel position={[0,height/2+side*(height-rim)/2,face]} size={[width,rim,depth*.21]} color={steel} metalness={.52}/>
      {[.12,height-.12].map(y=><Fitting key={y} position={[side*(width/2-.10),y,face]} radius={.012} length={.008}
        color={steel} rotation={[Math.PI/2,0,0]} sides={8}/>)}
    </group>)}
  </group>;
}

function ServiceWater({item,height,depth,valveClosed}) {
  const state=valveClosed?.maintenance, drops=useRef([]), phase=useRef(0);
  const outletY=height*.05, floorY=-item.position[1]+.012;
  useFrame((_,delta)=>{
    phase.current+=Math.min(delta,.05);
    drops.current.forEach((mesh,index)=>{if(mesh){const t=(phase.current*1.5+index/8)%1;mesh.position.y=outletY+(floorY-outletY)*t*t;}});
  });
  if(!state)return null;
  return <group userData={{filterServiceVisual:true,coverOpen:state.coverOpen,drainOpen:state.drainOpen}}>
    {state.drainOpen&&state.remainingL>0&&Array.from({length:8},(_,index)=><mesh key={index} ref={mesh=>{drops.current[index]=mesh;}} position={[0,outletY,depth*.45]} raycast={()=>null}>
      <sphereGeometry args={[.012,8,8]}/><meshBasicMaterial color="#8edaff" transparent opacity={.8}/>
    </mesh>)}
    {state.spilledL>0&&<mesh position={[0,floorY,depth*.45]} rotation={[-Math.PI/2,0,0]} raycast={()=>null}>
      <circleGeometry args={[.08+Math.sqrt(state.spilledL)*.18,32]}/><meshStandardMaterial color="#68bad3" transparent opacity={.45} roughness={.1} depthWrite={false}/>
    </mesh>}
  </group>;
}

function Filter({width,height,depth,selected,valveClosed}) {
  const radius = depth*.21;
  const branchRotation = [0,0,Math.PI/4], y = height*.13/.19;
  const horizontal = [0,0,Math.PI/2];
  return <group userData={{waterStrainer:true}}>
    <Fitting position={[0,y,0]} length={width} radius={radius} color={selected?'#e2bb79':brass} rotation={horizontal}/>
    {[-.39,.39].map(offset=><Fitting key={offset} position={[width*offset,y,0]} length={width*.18} radius={radius*1.42}
      color={steel} sides={6} rotation={horizontal}/>)}
    <Fitting position={[width*.09,y-height*.20,0]} length={height*.51} radius={radius*1.3} rotation={branchRotation}/>
    <Fitting position={[width*.225+(valveClosed?.maintenance?.coverOpen?.12:0),y-height*.385-(valveClosed?.maintenance?.coverOpen?.06:0),0]} length={.023} radius={radius*1.48} rotation={branchRotation} sides={6}/>
  </group>;
}

// Schematic catalog geometry. Dimensions and ports belong to the shared item;
// no manufacturer accuracy or operating pressure is implied by the dial.
function InlineAssembly({item,width,height,depth,selected}) {
  const spec=EQUIPMENT_TYPES[item.type], y=spec.ports[0].localPoint[1]*height/spec.size[1];
  const family=item.type.replace(/-(cws|hws)$/,'');
  const tint=item.type.endsWith('-hws')?colors.hws:colors.cws;
  const horizontal=[0,0,Math.PI/2], radius=Math.min(height,depth)*.20;
  const dial=(cy,cz,r)=><group position={[0,cy,cz]}>
    <Fitting radius={r} length={depth*.14} color={steel} rotation={[Math.PI/2,0,0]}/>
    <mesh position={[0,0,depth*.08]} rotation={[Math.PI/2,0,0]}><circleGeometry args={[r*.86,32]}/><meshBasicMaterial color="#f0f1e8" side={2}/></mesh>
    <Panel position={[0,r*.25,depth*.09]} size={[r*.06,r*.7,.002]} color="#353f43"/>
    <Panel position={[0,-r*.42,depth*.10]} size={[r*.8,r*.12,.002]} color={tint}/>
  </group>;
  return <group userData={{waterInlineAssembly:family,schematic:true}}>
    <Fitting position={[0,y,0]} length={width} radius={radius} color={selected?'#e4bd79':brass} rotation={horizontal}/>
    {[-1,1].map(side=><group key={side}>
      <Fitting position={[side*width*.40,y,0]} length={width*.18} radius={radius*1.4} color={steel} rotation={horizontal} sides={6}/>
      <Fitting position={[side*width*.49,y,0]} length={width*.02} radius={radius*1.05} color={brass} rotation={horizontal}/>
    </group>)}
    {family==='water-check-valve'&&<>
      <Fitting position={[0,y,0]} length={width*.44} radius={radius*1.5} rotation={horizontal} sides={6}/>
      <Panel position={[-width*.035,y,depth*.28]} size={[width*.18,height*.035,.005]} color={tint}/>
      <mesh position={[width*.10,y,depth*.30]} rotation={[0,0,-Math.PI/2]}><coneGeometry args={[height*.07,width*.13,3]}/><meshBasicMaterial color={tint}/></mesh>
    </>}
    {family==='water-pressure-reducer'&&<>
      <Fitting position={[0,y-height*.25,0]} length={height*.42} radius={depth*.33}/>
      <Fitting position={[0,y-height*.49,0]} length={height*.13} radius={depth*.29} color="#34434a" sides={12}/>
      {dial(y+height*.08,depth*.25,Math.min(height*.19,depth*.32))}
    </>}
    {family==='water-pressure-gauge'&&dial(y-height*.20,depth*.12,Math.min(width*.34,height*.26))}
    {family==='water-water-meter'&&<>
      <Fitting position={[0,y-height*.15,0]} length={height*.34} radius={depth*.35} color={tint}/>
      <group position={[0,y,0]} rotation={[0,item.meterDisplaySide==='back'?Math.PI:0,0]}>
        <Panel position={[0,0,depth*.29]} size={[width*.34,height*.40,depth*.18]} color={steel}/>
        <Panel position={[0,0,depth*.39]} size={[width*.26,height*.18,.004]} color="#243c3e"/>
        {[0,1,2,3].map(n=><Panel key={n} position={[(n-1.5)*width*.052,0,depth*.42]} size={[width*.027,height*.08,.002]} color="#ceddca"/>)}
      </group>
    </>}
    {family==='water-flush-filter'&&<>
      <Fitting position={[0,y-height*.25,0]} length={height*.43} radius={depth*.34} color="#9eafb0"/>
      {[-.36,-.28,-.20,-.12].map(level=><Fitting key={level} position={[0,y+height*level,0]} length={height*.015} radius={depth*.35} color={brass}/>)}
      <Fitting position={[0,y-height*.50,0]} length={height*.14} radius={depth*.13}/>
      <Panel position={[0,y-height*.52,depth*.11]} size={[width*.28,height*.04,depth*.10]} color={tint}/>
    </>}
  </group>;
}

function Distribution({width,height,depth,item,valveClosed,routes,selected}) {
  const spec=EQUIPMENT_TYPES[item.type];
  const ports=spec.ports.map(port=>({...port,point:port.localPoint.map((value,axis)=>
    value*[width,height,depth][axis]/spec.size[axis])}));
  const connected=new Set(routes.filter(route=>route.sourcePort?.equipmentId===item.id).map(route=>route.sourcePort.portId));
  return <group userData={{waterDistribution:true}}>
    {Object.entries(colors).map(([system,color])=>{
      const inlet=ports.find(port=>port.id===system+'-in').point;
      const outlets=ports.filter(port=>port.system===system&&port.id!==system+'-in');
      const edge=outlets.at(system==='cws'?-1:0).point[0]+(system==='cws'?.060:-.060);
      const headerY=inlet[1], neck=depth*.15;
      const horizontal=[0,0,Math.PI/2];
      return <group key={system}>
        <Fitting position={[(inlet[0]+edge)/2,headerY,0]} length={Math.abs(edge-inlet[0])} radius={depth*.25}
          color={selected?'#ded6bf':steel} rotation={horizontal}/>
        {[inlet[0]+(system==='cws'?.03:-.03),edge].map(x=><Fitting key={x} position={[x,headerY,0]}
          radius={depth*.31} length={.028} rotation={horizontal} sides={6}/>)}
        {outlets.map(({id,point:[x,y,z]})=>{
          const closed=Boolean(valveClosed?.[id]);
          const leverY=(headerY+y)/2;
          return <group key={id}>
            <Fitting position={[x,headerY,z/2]} length={z} radius={neck} rotation={[Math.PI/2,0,0]}/>
            <Fitting position={[x,leverY,z]} length={headerY-y} radius={neck}/>
            <Fitting position={[x,y+.012,z]} length={.026} radius={neck*1.24} sides={6}/>
            {!connected.has(id)&&<Fitting position={[x,y-.009,z]} length={.022} radius={neck*1.16} color={steel} sides={6}/>}
            <AnimatedTurn position={[x,leverY,z+.029]} angle={closed?0:Math.PI/2} userData={{waterValveTurn:true,portId:id,closed}}>
              <Panel position={[.020,0,0]} size={[.065,.020,.015]} color={color} metalness={.3}/>
            </AnimatedTurn>
            <Fitting position={[x,leverY,z+.038]} length={.013} radius={.009} rotation={[Math.PI/2,0,0]} color={steel} sides={8}/>
          </group>;
        })}
      </group>;
    })}
  </group>;
}

export function WaterPanelPart(props) {
  if(props.item.type==='water-cabinet-back') return <Board {...props}/>;
  if(props.item.type.startsWith('water-filter-')) return <><Filter {...props}/><ServiceWater {...props}/></>;
  if(isWaterInline(props.item.type)) return <><InlineAssembly {...props}/>{props.item.type.startsWith('water-flush-filter')&&<ServiceWater {...props}/>}</>;
  return <Distribution {...props}/>;
}
