import { equipmentPortConnectionState, equipmentPorts } from './equipmentModel.js';
import { endpointContext } from './projectContext.js';
import { serviceLength, slopeSegments } from './servicesModel.js';

export const isKitchenSink = item => ['sink','cat-kitchen-sink'].includes(item?.type);

export function fixtureConnections(project,item) {
  return equipmentPorts(item).filter(port=>['cws','hws','sewer'].includes(port.system)).map(port=>{
    const links=project.routes.flatMap(route=>{
      const samePort=field=>route[field]?.equipmentId===item.id&&route[field].portId===port.id;
      const source=samePort('sourcePort');
      if (!source&&!samePort('destinationPort')) return [];
      const profile=slopeSegments(route);
      const segments=profile.filter(segment=>segment.horizontal>1e-7);
      const adjacent=source?segments[0]:segments.at(-1);
      return [{id:route.id,lengthM:serviceLength(route),installation:route.installation,material:route.material,
        source:endpointContext(project,route,'source'),destination:endpointContext(project,route,'destination'),at:source?'source':'destination',
        segmentIndex:adjacent?.index??(source?0:route.points.length-2),
        slopes:route.kind==='pipe-sewer'?segments.map(segment=>segment.slopePct):[],
        gravity:route.purpose==='wastewater'&&!!segments.length&&profile.every(segment=>segment.drop>1e-7)}];
    });
    return {...port,status:equipmentPortConnectionState(item,port,project.routes),links};
  });
}

export function fixtureFlowRoutes(connections,waterStates) {
  const linked=link=>link.source.status==='connected'&&link.destination.status==='connected';
  const supply=connections.filter(port=>port.system!=='sewer').flatMap(port=>port.links.filter(link=>
    link.at==='destination'&&linked(link)&&waterStates[link.id]?.status==='available'));
  const drain=supply.length?connections.filter(port=>port.system==='sewer').flatMap(port=>
    port.links.filter(link=>link.at==='source'&&linked(link)&&link.gravity)):[];
  return new Set([...supply,...drain].map(link=>link.id));
}
