import AnimatedTurn from './AnimatedTurn.jsx';
import {EQUIPMENT_TYPES, isWaterFilter} from './equipmentModel.js';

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

function Filter({width,height,depth,selected}) {
  const radius = depth*.21;
  const branchRotation = [0,0,Math.PI/4], y = height*.13/.19;
  const horizontal = [0,0,Math.PI/2];
  return <group userData={{waterStrainer:true}}>
    <Fitting position={[0,y,0]} length={width} radius={radius} color={selected?'#e2bb79':brass} rotation={horizontal}/>
    {[-.39,.39].map(offset=><Fitting key={offset} position={[width*offset,y,0]} length={width*.18} radius={radius*1.42}
      color={steel} sides={6} rotation={horizontal}/>)}
    <Fitting position={[width*.09,y-height*.20,0]} length={height*.51} radius={radius*1.3} rotation={branchRotation}/>
    <Fitting position={[width*.225,y-height*.385,0]} length={.023} radius={radius*1.48} rotation={branchRotation} sides={6}/>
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
  if(isWaterFilter(props.item.type)) return <Filter {...props}/>;
  return <Distribution {...props}/>;
}
