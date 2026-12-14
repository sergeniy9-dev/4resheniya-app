export default function DragPreview({ value }) {
  if(!value)return null;
  const {point,dx,dz,shape,snap}=value;
  const snapTarget = snap?.target;
  const invalid = snap?.feedback?.status === 'invalid';
  return <g pointerEvents="none" data-testid="drag-preview">
    {shape&&<line x1={shape.x1+dx} y1={shape.z1+dz} x2={shape.x2+dx} y2={shape.z2+dz} stroke="#cc842c" strokeWidth={shape.thickness} opacity=".7"/>}
    {snapTarget && <circle cx={snapTarget.x} cy={snapTarget.z} r=".17" fill="none" stroke={invalid ? '#d8574d' : '#42ad72'} strokeWidth=".045" />}
    {snapTarget && invalid && <path d={`M ${snapTarget.x-.08} ${snapTarget.z-.08} L ${snapTarget.x+.08} ${snapTarget.z+.08} M ${snapTarget.x+.08} ${snapTarget.z-.08} L ${snapTarget.x-.08} ${snapTarget.z+.08}`} stroke="#d8574d" strokeWidth=".035" />}
    <circle cx={point.x} cy={point.z} r=".12" fill={invalid ? '#d8574d' : snapTarget ? '#42ad72' : '#f3bc50'} stroke="#17313a" strokeWidth=".025"/>
    <text x={point.x+.2} y={point.z-.2} className="pe-dimension">ΔX {dx.toFixed(1)} · ΔZ {dz.toFixed(1)} м · отпустите для сохранения</text>
  </g>;
}
