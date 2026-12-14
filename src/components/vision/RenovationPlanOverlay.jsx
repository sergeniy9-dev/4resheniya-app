import { useMemo } from 'react';
import { Line } from '@react-three/drei';

// Coordinates on the combined floor-finishes underlay, 1508 × 890.
const excludedFinishContours = [
  [[361,222],[435,222],[435,681],[361,681],[361,631],[274,546],[274,353],[361,267]],
  [[362,128],[413,128],[413,200],[362,200]],
  [[362,699],[413,699],[413,776],[362,776]],
  [[871,128],[913,128],[913,325],[871,325]],
  [[872,577],[914,577],[914,775],[872,775]],
  [[1237,495],[1476,495],[1476,505],[1502,505],[1502,580],[1471,580],[1471,637],[1450,637],[1450,612],[1378,612],[1378,592],[1237,592]],
  [[1333,638],[1434,638],[1434,685],[1333,685]],
];

export function hasRenovationUnderlay(plan) {
  return plan.underlay?.name === 'Общий план полов · совмещённый чертёж' && plan.underlay.page === 22;
}

export default function RenovationPlanOverlay({ plan }) {
  const { underlay, walls, openings } = plan;
  const { contours, partitions, doors, passages } = useMemo(() => {
    const contours = excludedFinishContours.map(points => [...points, points[0]].map(([x, y]) =>
      [underlay.x + x / 1508 * underlay.width, .06, underlay.z + y / 890 * underlay.height]));
    const partitions = [];
    const doors = [];
    const passages = [];
    const byWall = new Map();
    for (const opening of openings) {
      if (!opening.type.startsWith('door') && opening.type !== 'arch' && opening.type !== 'niche_through') continue;
      if (opening.sillHeight > .01) continue;
      if (!byWall.has(opening.wallId)) byWall.set(opening.wallId, []);
      byWall.get(opening.wallId).push(opening);
    }
    for (const wall of walls) {
      const dx = wall.x2 - wall.x1;
      const dz = wall.z2 - wall.z1;
      const length = Math.hypot(dx, dz);
      if (!length) continue;
      const at = distance => [wall.x1 + dx * distance / length, .08, wall.z1 + dz * distance / length];
      let end = 0;
      for (const opening of (byWall.get(wall.id) || []).sort((a, b) => a.position - b.position)) {
        const from = opening.position;
        const to = from + opening.width;
        if (wall.type === 'partition' && from > end) partitions.push(at(end), at(from));
        const markers = opening.type.startsWith('door') ? doors : passages;
        markers.push(at(from), at(to));
        end = Math.max(end, to);
      }
      if (wall.type === 'partition' && end < length) partitions.push(at(end), at(length));
    }
    return { contours, partitions, doors, passages };
  }, [underlay, walls, openings]);

  const overlay = { depthTest: false, depthWrite: false, raycast: () => null };
  return (
    <group>
      {partitions.length > 0 && <Line {...overlay} segments points={partitions} color="#675235" lineWidth={1.6} renderOrder={40} />}
      {doors.length > 0 && <Line {...overlay} segments points={doors} color="#007b83" lineWidth={3.5} renderOrder={41} />}
      {passages.length > 0 && <Line {...overlay} segments points={passages} color="#316ad0" lineWidth={3.5} renderOrder={41} />}
      {contours.map((points, index) => <Line {...overlay} key={index} points={points} color="#8144a6" lineWidth={2.5} dashed dashSize={.45} gapSize={.22} renderOrder={42} />)}
    </group>
  );
}
