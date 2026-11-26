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
}) {
  return (
    <g>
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

          return (
            <g
              key={item.id}
              data-service-equipment={item.id}
              className="se-equipment"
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

              {spec.ports.filter(port => !systems || systems.includes(port.system)).map(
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
            </g>
          );
        }
      )}
    </g>
  );
}
