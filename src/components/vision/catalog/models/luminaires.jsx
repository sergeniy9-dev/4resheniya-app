import { Box, Cyl, Lathe, Plane, Sph, Torus } from './parts.jsx';

// Светильники. Коробка изделия: y = 0 — низ по габариту изделия, y = h — верх
// (для подвесных и потолочных это плоскость потолка, от которой идёт подвес).

const CORD = 0.005;
const CANOPY_H = 0.022;

function Shade({ shape, width, height, color, selected, bottomRadius }) {
  const y = height / 2;
  if (shape === 'cylinder') return <Cyl position={[0, y, 0]} radius={width / 2} height={height} color={color} selected={selected} roughness={0.5} openEnded />;
  if (shape === 'dome') return <Sph position={[0, height, 0]} radius={width / 2} segments={28} thetaStart={Math.PI / 2} thetaLength={Math.PI / 2} scale={[1, height / (width / 2), 1]} color={color} selected={selected} roughness={0.5} />;
  if (shape === 'sphere') return <Sph position={[0, y, 0]} radius={width / 2} segments={28} scale={[1, height / width, 1]} color={color} selected={selected} roughness={0.5} />;
  if (shape === 'box') return <Box position={[0, y, 0]} size={[width, height, width * 0.9]} color={color} selected={selected} roughness={0.5} />;
  if (shape === 'glass') return <Cyl position={[0, y, 0]} radiusTop={width * 0.28} radiusBottom={bottomRadius ?? width / 2} height={height} color={color} selected={selected} roughness={0.15} metalness={0.02} openEnded />;
  return <Cyl position={[0, y, 0]} radiusTop={width * 0.3} radiusBottom={bottomRadius ?? width / 2} height={height} color={color} selected={selected} roughness={0.5} openEnded />;
}

function Bulb({ y, color, selected, radius = 0.028 }) {
  return <Sph position={[0, y, 0]} radius={radius} segments={16} color={color} selected={selected} emissive={color} emissiveIntensity={1.1} roughness={0.35} />;
}

export function PendantLamp({ size, color, selected, params = {} }) {
  const [width, height, depth] = size;
  const shadeHeight = Math.min(height * 0.85, Math.max(0.1, (params.shadeHeightMm ? params.shadeHeightMm / 1000 : depth * 0.85)));
  const cordLength = Math.max(0.01, height - shadeHeight - CANOPY_H);
  return (
    <group>
      <Shade shape={params.shape || 'cone'} width={width} height={shadeHeight} color={color} selected={selected} bottomRadius={params.bottomDiameterMm ? params.bottomDiameterMm / 2000 : undefined} />
      <Bulb y={Math.min(shadeHeight * 0.6, shadeHeight - 0.02)} color="#ffd9a0" selected={selected} />
      <Cyl position={[0, shadeHeight + cordLength / 2, 0]} radius={CORD} height={cordLength} segments={8} color="#3a3630" selected={selected} roughness={0.4} />
      <Cyl position={[0, height - CANOPY_H / 2, 0]} radius={Math.min(width / 2, 0.055)} height={CANOPY_H} color="#2f2c28" selected={selected} roughness={0.45} />
    </group>
  );
}

export function Chandelier({ size, color, selected, params = {} }) {
  const [width, height, depth] = size;
  const arms = Math.max(3, Math.min(12, params.arms || 6));
  const radius = Math.max(0.12, Math.min(width, depth) / 2);
  const shadeHeight = Math.max(0.08, height * 0.34);
  const hubY = height - shadeHeight * 1.5;
  return (
    <group>
      <Cyl position={[0, height - 0.015, 0]} radius={0.05} height={0.03} color="#2f2c28" selected={selected} roughness={0.45} />
      <Cyl position={[0, (hubY + height) / 2, 0]} radius={CORD} height={Math.max(0.01, height - hubY)} segments={8} color="#3a3630" selected={selected} />
      <Torus position={[0, hubY, 0]} rotation={[Math.PI / 2, 0, 0]} radius={radius * 0.75} tube={0.012} color="#8d7a54" selected={selected} metalness={0.5} roughness={0.4} />
      {Array.from({ length: arms }).map((_, index) => {
        const angle = (index / arms) * Math.PI * 2;
        const x = Math.cos(angle) * radius * 0.75;
        const z = Math.sin(angle) * radius * 0.75;
        return (
          <group key={index} position={[x, 0, z]}>
            <Cyl position={[0, hubY + shadeHeight / 2, 0]} radiusTop={0.05} radiusBottom={0.075} height={shadeHeight} color={color} selected={selected} roughness={0.5} openEnded />
            <Bulb y={hubY + shadeHeight * 0.25} color="#ffd9a0" selected={selected} radius={0.024} />
          </group>
        );
      })}
    </group>
  );
}

export function CeilingLamp({ size, color, selected, params = {} }) {
  const [width, height, depth] = size;
  const radius = Math.max(0.05, Math.min(width, depth) / 2);
  const dome = Math.max(0.03, height);
  return (
    <group>
      {params.shape === 'panel' ? (
        <>
          <Box position={[0, height - 0.012, 0]} size={[width, 0.024, depth]} color={color} selected={selected} roughness={0.5} />
          <Plane position={[0, height - 0.026, 0]} rotation={[Math.PI / 2, 0, 0]} size={[width * 0.92, depth * 0.92]} color="#fff1d6" selected={selected} />
        </>
      ) : (
        <>
          <Sph position={[0, height, 0]} radius={radius} segments={32} thetaStart={Math.PI / 2} thetaLength={Math.PI / 2} scale={[1, dome / radius, 1]} color={color} selected={selected} roughness={0.45} />
          <Sph position={[0, height - dome * 0.35, 0]} radius={radius * 0.72} segments={20} thetaStart={Math.PI / 2} thetaLength={Math.PI / 2} scale={[1, 0.5, 1]} color="#fff1d6" selected={selected} emissive="#ffe9c2" emissiveIntensity={0.8} />
        </>
      )}
    </group>
  );
}

export function TrackSpot({ size, color, selected, params = {} }) {
  const [width, height, depth] = size;
  const spots = Math.max(2, Math.min(8, params.spots || 4));
  const railHeight = 0.032;
  const spotHeight = Math.max(0.06, height - railHeight);
  const railY = height - railHeight / 2;
  return (
    <group>
      <Box position={[0, railY, 0]} size={[width, railHeight, Math.min(depth, 0.04)]} color={color} selected={selected} roughness={0.4} metalness={0.25} />
      <Cyl position={[0, height - CANOPY_H / 2, 0]} radius={0.03} height={CANOPY_H} color={color} selected={selected} roughness={0.4} />
      {Array.from({ length: spots }).map((_, index) => {
        const x = spots === 1 ? 0 : -width / 2 + (width / (spots - 1)) * index;
        return (
          <group key={index} position={[x, height - railHeight, 0]}>
            <Cyl position={[0, -spotHeight * 0.25, 0]} radius={0.008} height={spotHeight * 0.5} segments={8} color={color} selected={selected} />
            <Cyl position={[0, -spotHeight * 0.8, 0]} rotation={[params.tilt || 0.35, 0, 0]} radiusTop={0.028} radiusBottom={0.038} height={spotHeight * 0.55} color={color} selected={selected} roughness={0.35} />
            <Bulb y={-spotHeight * 0.95} color="#ffe6bb" selected={selected} radius={0.018} />
          </group>
        );
      })}
    </group>
  );
}

export function WallSconce({ size, color, selected, params = {} }) {
  const [width, height, depth] = size;
  const back = Math.max(0.012, depth * 0.1);
  const shadeHeight = Math.max(0.06, height * 0.5);
  return (
    <group>
      <Box position={[0, height / 2, -depth / 2 + back / 2]} size={[width * 0.45, height * 0.3, back]} color={color} selected={selected} roughness={0.42} metalness={0.2} />
      <Cyl position={[0, height * 0.55, -depth / 2 + depth * 0.28]} rotation={[Math.PI / 2, 0, 0]} radius={0.01} height={depth * 0.5} segments={10} color={color} selected={selected} metalness={0.3} />
      <group position={[0, height * 0.55, 0]}>
        <Shade shape={params.shape || 'cone'} width={width} height={shadeHeight} color={color} selected={selected} />
        <Bulb y={shadeHeight * 0.55} color="#ffd9a0" selected={selected} radius={0.022} />
      </group>
    </group>
  );
}

export function FloorLamp({ size, color, selected, params = {} }) {
  const [width, height, depth] = size;
  const baseRadius = Math.max(0.08, Math.min(width, depth) / 2);
  const shadeHeight = Math.min(height * 0.32, Math.max(0.12, (params.shadeHeightMm ? params.shadeHeightMm / 1000 : height * 0.28)));
  const poleTop = Math.max(0.05, height - shadeHeight);
  return (
    <group>
      <Cyl position={[0, 0.012, 0]} radius={baseRadius} height={0.024} color="#2f2c28" selected={selected} roughness={0.4} metalness={0.15} />
      <Cyl position={[0, poleTop / 2, 0]} radius={Math.max(0.01, width * 0.035)} height={poleTop} segments={12} color={color} selected={selected} roughness={0.45} metalness={0.25} />
      <group position={[0, poleTop, 0]}>
        <Shade shape={params.shape || 'cone'} width={width} height={shadeHeight} color={color} selected={selected} />
        <Bulb y={shadeHeight * 0.5} color="#ffd9a0" selected={selected} />
      </group>
      {params.arc ? <Torus position={[0, poleTop, 0]} rotation={[0, 0, Math.PI / 2]} radius={width * 0.35} tube={0.008} arc={Math.PI / 2} color={color} selected={selected} /> : null}
    </group>
  );
}

export function TableLamp({ size, color, selected, params = {} }) {
  const [width, height, depth] = size;
  const baseRadius = Math.max(0.05, Math.min(width, depth) / 2);
  const shadeHeight = Math.min(height * 0.45, Math.max(0.08, height * 0.4));
  const bodyHeight = Math.max(0.02, height - shadeHeight);
  const profile = params.silhouette === 'straight'
    ? [[baseRadius * 0.86, 0], [baseRadius * 0.86, bodyHeight], [baseRadius * 0.5, bodyHeight]]
    : [[baseRadius * 0.92, 0], [baseRadius * 0.98, bodyHeight * 0.18], [baseRadius * 0.55, bodyHeight * 0.72], [baseRadius * 0.7, bodyHeight], [baseRadius * 0.5, bodyHeight]];
  return (
    <group>
      <Lathe profile={profile} segments={30} color={color} selected={selected} roughness={params.silhouette === 'glass' ? 0.15 : 0.5} metalness={params.silhouette === 'metal' ? 0.55 : 0.08} />
      <group position={[0, bodyHeight, 0]}>
        <Shade shape={params.shape || 'cone'} width={width} height={shadeHeight} color={params.shadeColor || '#efe6d2'} selected={selected} />
        <Bulb y={shadeHeight * 0.5} color="#ffd9a0" selected={selected} />
      </group>
    </group>
  );
}

export function LedProfile({ size, color, selected }) {
  const [width, height, depth] = size;
  return (
    <group>
      <Box position={[0, height - Math.max(0.008, height / 2), 0]} size={[width, Math.max(0.015, height), depth]} color={color} selected={selected} roughness={0.35} metalness={0.4} />
      <Plane position={[0, height - Math.max(0.015, height) - 0.002, 0]} rotation={[Math.PI / 2, 0, 0]} size={[width * 0.98, depth * 0.7]} color="#fff4dc" selected={selected} />
    </group>
  );
}
