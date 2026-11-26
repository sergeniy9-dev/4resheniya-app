import {
  BASEBOARD_TYPES,
  baseboardSegments,
  baseboardLevels,
} from './baseboardModel.js';

function Segment({
  segment,
  item,
  preview,
  onSelect,
  bottomM,
}) {
  const dx =
    segment.end[0] -
    segment.start[0];

  const dz =
    segment.end[1] -
    segment.start[1];

  const length =
    Math.hypot(
      dx,
      dz
    );

  if (
    length <=
    1e-6
  ) {
    return null;
  }

  const height =
    item.profile.heightMm /
    1000;

  const thickness =
    item.profile.thicknessMm /
    1000;

  const x =
    (
      segment.start[0] +
      segment.end[0]
    ) /
    2;

  const z =
    (
      segment.start[1] +
      segment.end[1]
    ) /
    2;

  const faceOffset = Math.max(.008, thickness / 2 + .006);
  const renderX = x + (segment.inward?.[0] || 0) * faceOffset;
  const renderZ = z + (segment.inward?.[1] || 0) * faceOffset;

  const angle =
    -Math.atan2(
      dz,
      dx
    );

  const color =
    BASEBOARD_TYPES[
      item.type
    ]?.color ||
    '#c8c2b8';

  return (
    <group position={[0,bottomM,0]} userData={{ baseboardBottomM:bottomM, selectionTarget: { type: 'baseboard', id: item.id, label: 'Плинтус' } }} onClick={onSelect ? event => { event.stopPropagation(); onSelect({ type: 'baseboard', id: item.id }); } : undefined}>
      <mesh
        position={[
          renderX,
          height / 2,
          renderZ,
        ]}
        rotation={[
          0,
          angle,
          0,
        ]}
        receiveShadow
      >
        <boxGeometry
          args={[
            length,
            height,
            Math.max(
              0.004,
              thickness
            ),
          ]}
        />

        <meshStandardMaterial
          color={color}
          roughness={
            item.type ===
              'recessed-aluminum'
              ? 0.35
              : 0.7
          }
          metalness={
            item.type ===
              'recessed-aluminum'
              ? 0.55
              : 0.05
          }
        />
      </mesh>

      {item.features.led && (
        <group><mesh
          position={[
            renderX,
            Math.max(
              0.01,
              height -
                0.012
            ),
            renderZ,
          ]}
          rotation={[
            0,
            angle,
            0,
          ]}
        >
          <boxGeometry
            args={[
              length,
              0.008,
              Math.max(
                0.006,
                thickness *
                  0.7
              ),
            ]}
          />

          <meshBasicMaterial
            color="#f2d18a"
            toneMapped={false}
          />
        </mesh>{preview && <pointLight position={[renderX, Math.max(.06, height + .025), renderZ]} color="#ffd79b" intensity={1.3} distance={1.8}/>}</group>
      )}
    </group>
  );
}

export default function BaseboardScene({
  project,
  baseboards = [],
  preview = false,
  onSelect,
}) {
  if (
    !project ||
    !baseboards.length
  ) {
    return null;
  }

  return baseboards.flatMap(
    item =>
      baseboardSegments(
        project,
        item
      ).map(
        (
          segment,
          index
        ) => (
          <Segment
            key={
              item.id +
              ':' +
              index
            }
            segment={
              segment
            }
            item={item}
            bottomM={baseboardLevels(project,item).sceneBottomM}
            preview={preview}
            onSelect={onSelect}
          />
        )
      )
  );
}
