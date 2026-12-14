import { useLayoutEffect, useRef, useState } from 'react';
import {
  EQUIPMENT_TYPES,
  equipmentDimensions,
  equipmentPortConnectionState,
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

export default function EquipmentPlanOverlay({
  equipment = [],
  routes = [],
  selection = null,
  onSelect,
  onPointerDown,
  systems = null,
  labelPorts = false,
  interactive = true,
  showLabels = true,
  compact = false,
}) {
  const group = useRef(null);
  const [labelSize, setLabelSize] = useState(.23);
  const [viewportKey,setViewportKey]=useState('');
  useLayoutEffect(() => {
    const svg = group.current?.ownerSVGElement;
    if (!svg) return;
    const update = () => {
      const matrix = svg.getScreenCTM();
      const scale = matrix && Math.hypot(matrix.a, matrix.b);
      if (scale > 0) {
        setLabelSize(11 / scale);
        setViewportKey([matrix.e,matrix.f,svg.clientWidth,svg.clientHeight].join('/'));
      }
    };
    update();
    const resize = new ResizeObserver(update);
    resize.observe(svg);
    const attributes = new MutationObserver(update);
    attributes.observe(svg, {attributes:true, attributeFilter:['viewBox']});
    return () => { resize.disconnect(); attributes.disconnect(); };
  }, []);
  // Measure in screen pixels so zoom, wall units and rotated equipment never scale the focus or label spacing.
  useLayoutEffect(()=>{
    const root=group.current,svg=root?.ownerSVGElement;
    if(!root||!svg||!showLabels)return;
    const frame=svg.getBoundingClientRect();
    if(!frame.width||!frame.height)return;
    const nodes=Array.from(root.querySelectorAll("[data-service-equipment]"));
    const obstacles=nodes.map(n=>n.querySelector('rect:not(.equipment-focus-ring),polygon')?.getBoundingClientRect()).filter(Boolean);
    const overlap=(a,b)=>a.left<b.right+4&&a.right>b.left-4&&a.top<b.bottom+3&&a.bottom>b.top-3;
    const labels=[];
    // Batch SVG measurements before writing positions to avoid repeated layouts.
    const sizes=new Map(nodes.map(n=>[n,n.querySelector('[data-equipment-label]')?.getComputedTextLength()]));
    const boxes=new Map(nodes.map((n,i)=>[n,obstacles[i]]));
    if(selection?.id)nodes.sort((a,b)=>Number(b.dataset.serviceEquipment===selection.id)-Number(a.dataset.serviceEquipment===selection.id));
    for(const n of nodes){
      const label=n.querySelector('[data-equipment-label]'),line=n.querySelector('[data-leader]');
      if(!label||!line)continue;
      label.setAttribute('visibility','hidden');line.setAttribute('visibility','hidden');
      const box=boxes.get(n);
      const cx=(box.left+box.right)/2,cy=(box.top+box.bottom)/2;
      if(cx<frame.left||cx>frame.right||cy<frame.top||cy>frame.bottom)continue;
      const scale=11/labelSize,half=sizes.get(n)*scale/2+3;
      const dx=box.width/2+half+10,dy=box.height/2+13;
      const slots=[[0,dy],[0,-dy],[dx,0],[-dx,0]];
      for(let j=1;j<=4;j++)for(const sign of [1,-1])slots.push([dx,j*18*sign],[-dx,j*18*sign]);
      for(const [x,y] of slots){
        const area={left:cx+x-half,right:cx+x+half,top:cy+y-7,bottom:cy+y+7};
        if(area.left<frame.left||area.right>frame.right||area.top<frame.top||area.bottom>frame.bottom||
          labels.some(b=>overlap(area,b))||obstacles.some(b=>overlap(area,b)))continue;
        labels.push(area);
        label.setAttribute('x',x/scale);label.setAttribute('y',(y+3.5)/scale);
        label.setAttribute('visibility','visible');
        if(x){
          line.setAttribute('x1',Math.sign(x)*box.width/2/scale);
          line.setAttribute('x2',(x-Math.sign(x)*half)/scale);
          line.setAttribute('y2',y/scale);line.setAttribute('visibility','visible');
        }
        break;
      }
    }
  },[equipment,selection?.id,labelSize,showLabels,compact,viewportKey]);
  return (
    <g ref={group}>

      {equipment.map(
        item => {
          const spec =
            EQUIPMENT_TYPES[
              item.type
            ];

          if (!spec) {
            return null;
          }

          const [width, , depth] = equipmentDimensions(item);
          const active=selection?.type==='equipment'&&selection.id===item.id;
          const name=item.name||spec.label;
          const short=compact&&!active&&name===spec.label?({
            'water-inlet-cws':'Ввод ХВС','water-inlet-hws':'Ввод ГВС','water-manifold':'Коллектор',
            'sewer-riser':'Стояк','washing-machine':'Стиральная машина'
          }[item.type]||name.split(' · ')[0]):name;

          return (
            <g
              key={item.id}
              data-service-equipment={item.id}
              className="se-equipment" style={{outline:'none'}}
              role={interactive ? "button" : undefined}
              aria-label={interactive ? `Выбрать оборудование: ${item.name || spec.label}` : undefined}
              tabIndex={interactive ? 0 : undefined}
              onKeyDown={event => { if (interactive && ["Enter", " "].includes(event.key)) { event.preventDefault(); onSelect?.(item); } }}
              pointerEvents={interactive ? 'auto' : 'none'}
              onClick={event => { event.stopPropagation(); onSelect?.(item); }}
              onPointerDown={event => onPointerDown?.(event, item)}
              transform={
                'translate(' +
                item.position[0] +
                ' ' +
                item.position[2] +
                ') rotate(' +
                item.rotation +
                ')'
              }
            >
              <title>{name}</title>
              <rect className="equipment-focus-ring" x={-width/2-.035} y={-depth/2-.035} width={width+.07} height={depth+.07} rx=".05" fill="none" stroke="#086d85" strokeWidth="2" vectorEffect="non-scaling-stroke" pointerEvents="none" visibility={active?'visible':'hidden'}/>
              {item.type === 'bathtub-corner' ? <polygon points={`${-width/2},${-depth/2} ${width/2},${-depth/2} ${-width/2},${depth/2}`} fill="rgba(240,235,222,.9)" stroke={selection?.id === item.id ? '#c18b31' : '#78674f'} strokeWidth=".035" /> : <rect
                x={
                  -width / 2
                }
                y={
                  -depth / 2
                }
                width={width}
                height={depth}
                rx=".04"
                fill="rgba(240,235,222,.72)"
                stroke={selection?.type === 'equipment' && selection.id === item.id ? '#c18b31' : '#78674f'}
                strokeWidth={selection?.type === 'equipment' && selection.id === item.id ? '.055' : '.025'}
              />}

              {(!compact||active||labelSize<.08)&&spec.ports.filter(port => !systems || systems.includes(port.system)).map(
                port => {
                  const state = equipmentPortConnectionState(item, port, routes);
                  return (
                  <g key={port.id}>
                  <circle
                    cx={
                      port.localPoint[0] * width / spec.size[0]
                    }
                    cy={
                      port.localPoint[2] * depth / spec.size[2]
                    }
                    r={state === 'connected' ? '.065' : '.05'}
                    fill={
                      PORT_COLORS[
                        port.system
                      ] ||
                      '#ffffff'
                    }
                    stroke={state === 'connected' ? '#42ad72' : state === 'invalid' ? '#d8574d' : state === 'nearby' ? '#dfba76' : '#ffffff'}
                    strokeWidth={state === 'free' ? '.012' : '.035'}
                  />
                  {labelPorts && <text x={port.localPoint[0] + .08} y={port.localPoint[2] - .07} className="pe-dimension" pointerEvents="none">{port.label}</text>}
                  </g>
                );}
              )}
              {showLabels && <g transform={`rotate(${-Number(item.rotation || 0)})`} pointerEvents="none">
                <line data-leader="" stroke="#526e79" strokeWidth="1" vectorEffect="non-scaling-stroke" visibility="hidden"/>
                <text y={Math.hypot(width, depth) / 2 + labelSize} textAnchor="middle" style={{letterSpacing:0, textTransform:'none'}} fontSize={labelSize} fontWeight="600" fill="#243b43" stroke="#f6f8f4" strokeWidth={labelSize * .3} paintOrder="stroke" strokeLinejoin="round" data-equipment-label={item.id}>
                  {short}
                </text>
              </g>}
            </g>
          );
        }
      )}
    </g>
  );
}
