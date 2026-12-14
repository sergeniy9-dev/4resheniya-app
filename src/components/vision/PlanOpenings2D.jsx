function OpeningMark({ opening, wall, background = '#eef3f3' }) {
  const length = Math.hypot(wall.x2 - wall.x1, wall.z2 - wall.z1);
  if (!length) return null;
  const dx = (wall.x2 - wall.x1) / length;
  const dz = (wall.z2 - wall.z1) / length;
  const nx = -dz;
  const nz = dx;
  const start = { x: wall.x1 + dx * opening.position, z: wall.z1 + dz * opening.position };
  const end = { x: start.x + dx * opening.width, z: start.z + dz * opening.width };
  const gapWidth = Math.max((wall.thickness || .12) * 1.35, .13);
  const detail = { fill: 'none', vectorEffect: 'non-scaling-stroke', strokeWidth: 1.35, strokeLinecap: 'round' };

  if (opening.type === 'window') return <g pointerEvents="none">
    <line x1={start.x} y1={start.z} x2={end.x} y2={end.z} stroke={background} strokeWidth={gapWidth}/>
    <line {...detail} x1={start.x + nx * .045} y1={start.z + nz * .045} x2={end.x + nx * .045} y2={end.z + nz * .045} stroke="#169bc1"/>
    <line {...detail} x1={start.x - nx * .045} y1={start.z - nz * .045} x2={end.x - nx * .045} y2={end.z - nz * .045} stroke="#169bc1"/>
  </g>;

  const hingeAtEnd = opening.hingeSide === 'end';
  const hinge = hingeAtEnd ? end : start;
  const along = hingeAtEnd ? -1 : 1;
  const swing = opening.swingSide === -1 ? -1 : 1;
  const leafEnd = { x: hinge.x + nx * opening.width * swing, z: hinge.z + nz * opening.width * swing };
  const closedEnd = { x: hinge.x + dx * opening.width * along, z: hinge.z + dz * opening.width * along };
  const sweep = hingeAtEnd === (swing > 0) ? 1 : 0;
  return <g pointerEvents="none">
    <line x1={start.x} y1={start.z} x2={end.x} y2={end.z} stroke={background} strokeWidth={gapWidth}/>
    <line {...detail} x1={hinge.x} y1={hinge.z} x2={leafEnd.x} y2={leafEnd.z} stroke="#ba782d"/>
    <path {...detail} d={`M ${closedEnd.x} ${closedEnd.z} A ${opening.width} ${opening.width} 0 0 ${sweep} ${leafEnd.x} ${leafEnd.z}`} stroke="#ba782d"/>
  </g>;
}

export default function PlanOpenings2D({ walls, openings, background }) {
  return openings.map(opening => {
    const wall = walls.find(candidate => candidate.id === opening.wallId);
    return wall ? <OpeningMark key={opening.id} opening={opening} wall={wall} background={background}/> : null;
  });
}
