import { Box, Cyl, Lathe, Leaves, Sph, Torus } from './parts.jsx';

// Декор, растения и посуда. Габарит изделия — это коробка, в которую модель
// обязана уложиться: x ∈ [−w/2, w/2], y ∈ [0, h], z ∈ [−d/2, d/2].

function vaseProfile(shape, radius, height) {
  const r = radius;
  const h = height;
  switch (shape) {
    case 'cylinder':
      return [[0.001, 0], [r * 0.92, 0], [r * 0.94, h * 0.06], [r * 0.94, h], [r * 0.86, h], [r * 0.84, h * 0.08], [0.001, h * 0.02]];
    case 'bottle':
      return [[0.001, 0], [r * 0.7, 0], [r * 0.95, h * 0.22], [r * 0.88, h * 0.45], [r * 0.4, h * 0.62], [r * 0.3, h * 0.78], [r * 0.34, h], [r * 0.22, h], [r * 0.18, h * 0.75], [r * 0.22, h * 0.6], [r * 0.7, h * 0.42], [r * 0.78, h * 0.2], [r * 0.5, h * 0.04]];
    case 'bowl':
      return [[0.001, 0], [r * 0.5, 0], [r * 0.9, h * 0.35], [r, h * 0.72], [r * 0.97, h], [r * 0.9, h], [r * 0.9, h * 0.75], [r * 0.72, h * 0.35], [r * 0.34, h * 0.05]];
    case 'taper':
      return [[0.001, 0], [r, 0], [r * 0.55, h], [r * 0.47, h], [r * 0.9, h * 0.05]];
    default:
      return [[0.001, 0], [r * 0.52, 0], [r * 0.72, h * 0.05], [r * 0.98, h * 0.33], [r * 0.93, h * 0.58], [r * 0.58, h * 0.82], [r * 0.66, h * 0.93], [r * 0.72, h], [r * 0.6, h], [r * 0.5, h * 0.88], [r * 0.82, h * 0.62], [r * 0.86, h * 0.34], [r * 0.6, h * 0.06], [r * 0.38, h * 0.02]];
  }
}

export function Vase({ size, color, selected, params = {} }) {
  const [width, height, depth] = size;
  const radius = Math.min(width, depth) / 2;
  const glass = params.material === 'glass';
  return (
    <group>
      <Lathe
        profile={vaseProfile(params.profile || 'amphora', radius, height)}
        segments={36}
        color={color}
        selected={selected}
        roughness={glass ? 0.08 : params.material === 'metal' ? 0.3 : 0.5}
        metalness={params.material === 'metal' ? 0.72 : 0.05}
        transparent={glass}
        opacity={glass ? 0.42 : 1}
        side={2}
      />
      {params.withBranches ? (
        <group position={[0, height, 0]}>
          {[-0.3, 0, 0.3].map((tilt, index) => (
            <group key={index} rotation={[tilt, index * 1.1, tilt * 0.6]}>
              <Cyl position={[0, height * 0.32, 0]} radius={radius * 0.03} height={height * 0.64} segments={6} color="#6f6a4d" selected={selected} />
              <Sph position={[0, height * 0.6, 0]} radius={radius * 0.16} segments={12} color="#7c8a5c" selected={selected} roughness={0.9} />
            </group>
          ))}
        </group>
      ) : null}
    </group>
  );
}

export function Planter({ size, color, selected, params = {} }) {
  const [width, height, depth] = size;
  const radius = Math.min(width, depth) / 2;
  const potHeight = params.withPlant ? height * 0.55 : height;
  const soil = Math.max(0.01, potHeight * 0.08);
  return (
    <group>
      <Lathe
        profile={[
          [0.001, 0], [radius * 0.72, 0], [radius * 0.8, soil * 0.4], [radius * 0.98, potHeight * 0.86], [radius, potHeight],
          [radius * 0.9, potHeight], [radius * 0.88, potHeight * 0.84], [radius * 0.72, soil * 0.5], [radius * 0.4, soil * 0.2],
        ]}
        segments={32}
        color={color}
        selected={selected}
        roughness={0.72}
        metalness={params.material === 'metal' ? 0.4 : 0.03}
        side={2}
      />
      <Cyl position={[0, potHeight - soil / 2, 0]} radius={radius * 0.9} height={soil} segments={20} color="#3b3126" selected={selected} roughness={1} />
      {params.withPlant ? (
        <group position={[0, potHeight, 0]}>
          <Cyl position={[0, (height - potHeight) * 0.35, 0]} radius={radius * 0.05} height={(height - potHeight) * 0.7} segments={8} color="#5c6b45" selected={selected} />
          <group position={[0, (height - potHeight) * 0.62, 0]}>
            <Leaves count={9} radius={radius * 1.15} height={(height - potHeight) * 0.5} color="#4f7a45" dark="#37603a" selected={selected} seed={1.7} />
          </group>
        </group>
      ) : null}
    </group>
  );
}

export function CandleHolder({ size, color, selected, params = {} }) {
  const [width, height, depth] = size;
  const radius = Math.min(width, depth) / 2;
  const candles = Math.max(1, Math.min(3, params.candles || 1));
  const candleHeight = height * (candles > 1 ? 0.5 : 0.62);
  const holderHeight = Math.max(0.01, height - candleHeight);
  return (
    <group>
      <Lathe
        profile={params.shape === 'stem'
          ? [[0.001, 0], [radius, 0], [radius * 0.9, holderHeight * 0.08], [radius * 0.24, holderHeight * 0.3], [radius * 0.2, holderHeight * 0.8], [radius * 0.46, holderHeight], [radius * 0.4, holderHeight], [radius * 0.12, holderHeight * 0.78], [radius * 0.16, holderHeight * 0.28], [radius * 0.7, holderHeight * 0.05]]
          : [[0.001, 0], [radius, 0], [radius, holderHeight * 0.8], [radius * 0.94, holderHeight], [radius * 0.82, holderHeight], [radius * 0.84, holderHeight * 0.82], [radius * 0.9, holderHeight * 0.1]]}
        segments={28}
        color={color}
        selected={selected}
        roughness={0.45}
        metalness={0.35}
        side={2}
      />
      {Array.from({ length: candles }).map((_, index) => {
        const offset = candles === 1 ? 0 : (index - (candles - 1) / 2) * radius * 0.7;
        return (
          <group key={index} position={[offset, 0, candles > 1 ? offset * 0.4 : 0]}>
            <Cyl position={[0, holderHeight + candleHeight / 2, 0]} radius={radius * 0.34} height={candleHeight} segments={16} color={params.candleColor || '#efe7d8'} selected={selected} roughness={0.85} />
            <Sph position={[0, holderHeight + candleHeight + radius * 0.12, 0]} radius={radius * 0.16} segments={14} color="#ffd9a0" selected={selected} emissive="#ffbe6a" emissiveIntensity={1.2} />
          </group>
        );
      })}
    </group>
  );
}

export function Figurine({ size, color, selected, params = {} }) {
  const [width, height, depth] = size;
  const radius = Math.min(width, depth) / 2;
  if (params.shape === 'sphere') {
    return (
      <group>
        <Cyl position={[0, radius * 0.12, 0]} radius={radius * 0.8} height={radius * 0.24} segments={24} color="#4a443c" selected={selected} roughness={0.6} />
        <Sph position={[0, height * 0.56, 0]} radius={height * 0.42} segments={28} color={color} selected={selected} roughness={0.42} metalness={0.2} />
      </group>
    );
  }
  return (
    <group>
      <Cyl position={[0, height * 0.04, 0]} radius={radius * 0.86} height={height * 0.08} segments={24} color="#3f3a33" selected={selected} roughness={0.7} />
      <Lathe
        profile={[[0.001, 0], [radius * 0.6, 0], [radius * 0.74, height * 0.18], [radius * 0.5, height * 0.42], [radius * 0.62, height * 0.62], [radius * 0.36, height * 0.8], [radius * 0.3, height * 0.94], [radius * 0.14, height], [radius * 0.1, height * 0.9], [radius * 0.22, height * 0.76], [radius * 0.46, height * 0.58], [radius * 0.34, height * 0.4], [radius * 0.58, height * 0.16], [radius * 0.4, height * 0.03]]}
        position={[0, height * 0.08, 0]}
        segments={30}
        color={color}
        selected={selected}
        roughness={0.4}
        metalness={0.25}
        side={2}
      />
    </group>
  );
}

export function BookStack({ size, color, selected, params = {} }) {
  const [width, height, depth] = size;
  const count = Math.max(2, Math.min(6, params.books || 3));
  const bookHeight = height / count;
  const palette = params.palette ? params.palette.split(',') : ['#7d4b3a', '#3f4c5c', '#6d6a52', '#8a7350', '#4a4a4a'];
  const baseColor = color || palette[0];
  return (
    <group>
      {Array.from({ length: count }).map((_, index) => {
        const shrink = 1 - index * 0.06;
        return (
          <group key={index} position={[0, bookHeight * index, 0]} rotation={[0, (index % 2 ? 1 : -1) * 0.06, 0]}>
            <Box position={[0, bookHeight / 2, 0]} size={[width * shrink, bookHeight * 0.82, depth * shrink]} color={index === 0 && color ? baseColor : palette[index % palette.length]} selected={selected} roughness={0.85} />
            <Box position={[width * shrink * 0.47, bookHeight / 2, 0]} size={[width * 0.02, bookHeight * 0.7, depth * shrink * 0.9]} color="#efe9dc" selected={selected} roughness={0.9} />
          </group>
        );
      })}
    </group>
  );
}

export function Basket({ size, color, selected, params = {} }) {
  const [width, height, depth] = size;
  const radius = Math.min(width, depth) / 2;
  const rings = 7;
  return (
    <group>
      <Cyl position={[0, 0.008, 0]} radius={radius * 0.92} height={0.016} segments={26} color={color} selected={selected} roughness={0.92} />
      {Array.from({ length: rings }).map((_, index) => {
        const t = index / (rings - 1);
        const ringRadius = radius * (0.92 + t * 0.08);
        return (
          <Cyl key={index} position={[0, 0.016 + t * (height - 0.05), 0]} radius={ringRadius} radiusTop={ringRadius + 0.004} radiusBottom={ringRadius} height={height / rings * 0.94} segments={26} color={index % 2 ? color : '#8b7a5e'} selected={selected} roughness={0.95} openEnded />
        );
      })}
      {params.handle !== false ? (
        <Torus position={[0, height - 0.02, 0]} rotation={[Math.PI / 2, 0, 0]} radius={radius * 0.8} tube={0.01} color="#8b7a5e" selected={selected} roughness={0.9} arc={Math.PI} />
      ) : null}
      <Cyl position={[0, height + (params.handle !== false ? 0.04 : 0.005), 0]} radius={radius * 0.98} radiusTop={radius * 1.02} height={0.014} segments={26} color="#8b7a5e" selected={selected} roughness={0.9} openEnded />
    </group>
  );
}

export function StorageBox({ size, color, selected, params = {} }) {
  const [width, height, depth] = size;
  const lidHeight = Math.max(0.01, height * 0.18);
  return (
    <group>
      <Box position={[0, (height - lidHeight) / 2, 0]} size={[width, height - lidHeight, depth]} color={color} selected={selected} roughness={0.66} />
      <Box position={[0, height - lidHeight / 2, 0]} size={[width * 1.03, lidHeight, depth * 1.03]} color={params.lidColor || '#8f8271'} selected={selected} roughness={0.6} />
      {params.knob !== false ? (
        <Sph position={[0, height + lidHeight * 0.18, 0]} radius={Math.min(width, depth) * 0.06} segments={16} color="#c9b48a" selected={selected} metalness={0.5} roughness={0.35} />
      ) : null}
      {params.divider ? (
        <Box position={[0, (height - lidHeight) * 0.55, 0]} size={[width * 0.02, height - lidHeight, depth * 0.96]} color="#6f6555" selected={selected} roughness={0.8} />
      ) : null}
    </group>
  );
}

export function Tray({ size, color, selected }) {
  const [width, height, depth] = size;
  const rim = Math.max(0.012, height * 0.6);
  return (
    <group>
      <Box position={[0, height * 0.3, 0]} size={[width, height * 0.6, depth]} color={color} selected={selected} roughness={0.45} />
      {[-1, 1].map(side => (
        <Box key={`x${side}`} position={[side * (width / 2 - rim / 2), height * 0.8, 0]} size={[rim, height * 0.4, depth]} color={color} selected={selected} roughness={0.45} />
      ))}
      {[-1, 1].map(side => (
        <Box key={`z${side}`} position={[0, height * 0.8, side * (depth / 2 - rim / 2)]} size={[width, height * 0.4, rim]} color={color} selected={selected} roughness={0.45} />
      ))}
    </group>
  );
}

// ── Растения ────────────────────────────────────────────────────────────────

function PlantBody({ size, color, selected, params = {}, scale = 1 }) {
  const [width, height] = size;
  const radius = Math.min(width, size[2]) / 2;
  const potHeight = Math.max(0.06, height * (params.potRatio ?? 0.22));
  const form = params.form || 'bushy';
  const trunkTop = height - potHeight;
  return (
    <group>
      <Lathe
        profile={[
          [0.001, 0], [radius * 0.78, 0], [radius * 0.86, potHeight * 0.2], [radius * 0.98, potHeight * 0.84], [radius, potHeight],
          [radius * 0.9, potHeight], [radius * 0.88, potHeight * 0.82], [radius * 0.74, potHeight * 0.24], [radius * 0.5, potHeight * 0.06],
        ]}
        segments={28}
        color={params.potColor || color}
        selected={selected}
        roughness={0.74}
        side={2}
      />
      {form === 'palm' ? (
        <group>
          <Cyl position={[0, potHeight + trunkTop * 0.35, 0]} radius={radius * 0.09} height={trunkTop * 0.7} segments={10} color="#7a6a4a" selected={selected} roughness={0.9} />
          {Array.from({ length: 7 }).map((_, index) => {
            const angle = (index / 7) * Math.PI * 2;
            return (
              <group key={index} position={[0, potHeight + trunkTop * 0.72, 0]} rotation={[0, -angle, 0]}>
                <Box position={[radius * 0.9, trunkTop * 0.06, 0]} rotation={[0, 0, -0.35 - (index % 3) * 0.18]} size={[radius * 1.7, 0.035, radius * 0.34]} color="#3f6b3f" selected={selected} roughness={0.92} />
              </group>
            );
          })}
        </group>
      ) : null}
      {form === 'tree' ? (
        <group>
          <Cyl position={[0, potHeight + trunkTop * 0.3, 0]} radius={radius * 0.12} radiusTop={radius * 0.07} height={trunkTop * 0.6} segments={12} color="#6b5a3f" selected={selected} roughness={0.92} />
          <Leaves count={11} radius={radius * 1.25} height={trunkTop * 0.72} color="#44703f" dark="#2f5432" selected={selected} seed={0.6} />
        </group>
      ) : null}
      {form === 'grass' ? (
        <group>
          {Array.from({ length: 18 }).map((_, index) => {
            const angle = (index / 18) * Math.PI * 2;
            const lean = 0.1 + ((index * 31) % 40) / 160;
            return (
              <Box
                key={index}
                position={[Math.cos(angle) * radius * 0.5, potHeight + trunkTop * 0.45, Math.sin(angle) * radius * 0.5]}
                rotation={[lean * Math.sin(angle), -angle, lean * Math.cos(angle)]}
                size={[0.02, trunkTop * (0.7 + ((index * 17) % 30) / 100), 0.012]}
                color={index % 3 === 0 ? '#41693c' : '#55803f'}
                selected={selected}
                roughness={0.95}
              />
            );
          })}
        </group>
      ) : null}
      {form === 'bushy' ? (
        <group>
          <Cyl position={[0, potHeight + trunkTop * 0.16, 0]} radius={radius * 0.08} height={trunkTop * 0.32} segments={10} color="#5c6b45" selected={selected} />
          <Leaves count={12} radius={radius * 1.2 * scale} height={trunkTop * 0.9} color="#4f7a45" dark="#356036" selected={selected} seed={1.2} />
        </group>
      ) : null}
    </group>
  );
}

export function FloorPlant({ size, color, selected, params = {} }) {
  return <PlantBody size={size} color={color} selected={selected} params={params} />;
}

export function TablePlant({ size, color, selected, params = {} }) {
  return <PlantBody size={size} color={color} selected={selected} params={{ potRatio: 0.3, ...params }} scale={0.85} />;
}

export function ArtificialPlant({ size, color, selected, params = {} }) {
  return <PlantBody size={size} color={color} selected={selected} params={{ potRatio: 0.26, ...params }} />;
}

export function HangingPlant({ size, color, selected, params = {} }) {
  const [width, height] = size;
  const radius = Math.min(width, size[2]) / 2;
  const potHeight = height * 0.24;
  const vines = Math.max(3, Math.min(9, params.vines || 6));
  return (
    <group>
      <Cyl position={[0, height - 0.004, 0]} radius={0.03} height={0.008} segments={12} color="#5a5450" selected={selected} />
      <Lathe
        position={[0, height - potHeight - 0.06, 0]}
        profile={[
          [0.001, 0], [radius * 0.72, 0], [radius * 0.88, potHeight * 0.3], [radius, potHeight * 0.86], [radius * 1.02, potHeight],
          [radius * 0.92, potHeight], [radius * 0.9, potHeight * 0.84], [radius * 0.7, potHeight * 0.32], [radius * 0.44, potHeight * 0.06],
        ]}
        segments={26}
        color={params.potColor || color}
        selected={selected}
        roughness={0.72}
        side={2}
      />
      <Cyl position={[0, height - (potHeight + 0.06) / 2, 0]} radius={0.012} height={potHeight + 0.06} segments={8} color="#5a5450" selected={selected} />
      {Array.from({ length: vines }).map((_, index) => {
        const angle = (index / vines) * Math.PI * 2;
        const length = (height - potHeight - 0.08) * (0.35 + ((index * 23) % 50) / 100);
        return (
          <group key={index} position={[Math.cos(angle) * radius * 0.8, height - potHeight - 0.06, Math.sin(angle) * radius * 0.8]}>
            <Cyl position={[0, -length / 2, 0]} radius={0.006} height={length} segments={6} color="#4b6b42" selected={selected} />
            {[0.35, 0.7, 1].map(step => (
              <Sph key={step} position={[Math.cos(angle) * 0.02, -length * step, Math.sin(angle) * 0.02]} radius={radius * 0.22} segments={10} color={step === 1 ? '#3f6b3f' : '#4f7a45'} selected={selected} roughness={0.92} />
            ))}
          </group>
        );
      })}
    </group>
  );
}

// ── Посуда ──────────────────────────────────────────────────────────────────

export function DinnerwareSet({ size, color, selected, params = {} }) {
  const [width, height, depth] = size;
  const radius = Math.min(width, depth) / 2;
  const plates = Math.max(2, Math.min(6, params.plates || 4));
  const plateHeight = height / plates;
  return (
    <group>
      {Array.from({ length: plates }).map((_, index) => {
        const r = radius * (1 - index * 0.045);
        return (
          <Lathe
            key={index}
            position={[0, plateHeight * index, 0]}
            profile={[[0.001, 0], [r * 0.72, 0], [r * 0.97, plateHeight * 0.35], [r, plateHeight * 0.72], [r * 0.93, plateHeight], [r * 0.86, plateHeight * 0.94], [r * 0.9, plateHeight * 0.6], [r * 0.8, plateHeight * 0.2]]}
            segments={30}
            color={index % 2 ? color : (params.accent || '#f2ece1')}
            selected={selected}
            roughness={0.3}
            metalness={0.03}
            side={2}
          />
        );
      })}
      {params.bowlTop ? (
        <Lathe
          position={[0, height - plateHeight, 0]}
          profile={[[0.001, 0], [radius * 0.5, 0], [radius * 0.86, height * 0.4], [radius * 0.92, height * 0.62], [radius * 0.84, height * 0.62], [radius * 0.76, height * 0.4], [radius * 0.4, height * 0.06]]}
          segments={28}
          color={params.accent || '#f2ece1'}
          selected={selected}
          roughness={0.28}
          side={2}
        />
      ) : null}
    </group>
  );
}

export function GlasswareSet({ size, color, selected, params = {} }) {
  const [width, height, depth] = size;
  const glasses = Math.max(2, Math.min(8, params.glasses || 4));
  const columns = Math.ceil(Math.sqrt(glasses));
  const cell = Math.min(width, depth) / columns;
  const glassRadius = cell * 0.32;
  const rows = Math.ceil(glasses / columns);
  return (
    <group>
      {Array.from({ length: glasses }).map((_, index) => {
        const column = index % columns;
        const row = Math.floor(index / columns);
        const x = -width / 2 + cell * (column + 0.5);
        const z = -depth / 2 + (depth / rows) * (row + 0.5);
        const stem = params.stem !== false;
        const bowlHeight = height * (stem ? 0.52 : 0.94);
        const stemHeight = height - bowlHeight;
        return (
          <group key={index} position={[x, 0, z]}>
            {stem ? (
              <>
                <Cyl position={[0, 0.004, 0]} radius={glassRadius * 0.78} height={0.008} segments={18} color={color} selected={selected} roughness={0.12} />
                <Cyl position={[0, stemHeight * 0.5, 0]} radius={glassRadius * 0.13} height={stemHeight} segments={12} color={color} selected={selected} roughness={0.12} />
              </>
            ) : null}
            <Lathe
              position={[0, stemHeight, 0]}
              profile={[[0.001, 0], [glassRadius * 0.72, 0], [glassRadius, bowlHeight * 0.45], [glassRadius * 0.98, bowlHeight], [glassRadius * 0.92, bowlHeight], [glassRadius * 0.9, bowlHeight * 0.45], [glassRadius * 0.66, bowlHeight * 0.08]]}
              segments={26}
              color={color}
              selected={selected}
              roughness={0.08}
              metalness={0.02}
              transparent
              opacity={0.42}
              side={2}
            />
          </group>
        );
      })}
    </group>
  );
}

export function CutlerySet({ size, color, selected, params = {} }) {
  const [width, height, depth] = size;
  const items = Math.max(2, Math.min(6, params.items || 4));
  const pieceWidth = width / items;
  return (
    <group>
      {Array.from({ length: items }).map((_, index) => {
        const x = -width / 2 + pieceWidth * (index + 0.5);
        const spoon = index % 3 === 2;
        const knife = index % 3 === 1;
        return (
          <group key={index} position={[x, 0, 0]}>
            <Box position={[0, height * 0.35, 0]} size={[pieceWidth * 0.16, height * 0.7, depth * 0.9]} color={color} selected={selected} metalness={0.72} roughness={0.24} />
            <Sph position={[0, height * 0.78, 0]} radius={pieceWidth * (spoon ? 0.2 : knife ? 0.12 : 0.16)} segments={14} scale={[1, 0.5, knife ? 2.2 : 1.5]} color={color} selected={selected} metalness={0.72} roughness={0.24} />
          </group>
        );
      })}
    </group>
  );
}

export function TeawareSet({ size, color, selected }) {
  const [width, height, depth] = size;
  const potRadius = Math.min(width, depth) * 0.26;
  const potHeight = height * 0.72;
  const cupRadius = Math.min(width, depth) * 0.14;
  return (
    <group position={[-width * 0.18, 0, 0]}>
      <Lathe
        profile={[[0.001, 0], [potRadius * 0.6, 0], [potRadius * 0.92, potHeight * 0.25], [potRadius, potHeight * 0.55], [potRadius * 0.72, potHeight], [potRadius * 0.62, potHeight], [potRadius * 0.86, potHeight * 0.55], [potRadius * 0.8, potHeight * 0.24], [potRadius * 0.5, potHeight * 0.05]]}
        segments={30}
        color={color}
        selected={selected}
        roughness={0.24}
        metalness={0.05}
        side={2}
      />
      <Cyl position={[potRadius * 1.05, potHeight * 0.6, 0]} rotation={[0, 0, -0.9]} radius={potRadius * 0.12} height={potRadius * 0.9} segments={12} color={color} selected={selected} roughness={0.24} />
      <Torus position={[-potRadius * 0.95, potHeight * 0.6, 0]} rotation={[Math.PI / 2, 0, 0]} radius={potRadius * 0.42} tube={potRadius * 0.07} color={color} selected={selected} roughness={0.24} />
      <Sph position={[0, potHeight, 0]} radius={potRadius * 0.16} segments={14} color={color} selected={selected} roughness={0.3} />
      {[0, 1].map(index => (
        <group key={index} position={[width * 0.32 + index * cupRadius * 2.4, 0, (index - 0.5) * cupRadius * 1.6]}>
          <Lathe
            profile={[[0.001, 0], [cupRadius * 0.66, 0], [cupRadius * 0.92, cupRadius * 0.5], [cupRadius, cupRadius * 1.5], [cupRadius * 0.9, cupRadius * 1.5], [cupRadius * 0.82, cupRadius * 0.5], [cupRadius * 0.6, cupRadius * 0.08]]}
            segments={24}
            color={color}
            selected={selected}
            roughness={0.26}
            side={2}
          />
          <Torus position={[cupRadius, cupRadius * 0.85, 0]} rotation={[Math.PI / 2, 0, 0]} radius={cupRadius * 0.3} tube={cupRadius * 0.06} color={color} selected={selected} roughness={0.3} />
        </group>
      ))}
    </group>
  );
}

export function KitchenwareSet({ size, color, selected, params = {} }) {
  const [width, height, depth] = size;
  const board = params.board !== false;
  return (
    <group>
      {board ? (
        <Box position={[-width * 0.22, height * 0.06, 0]} rotation={[0, 0.12, 0]} size={[width * 0.44, height * 0.12, depth * 0.9]} color="#b08c5e" selected={selected} roughness={0.6} />
      ) : null}
      <Lathe
        position={[width * 0.22, 0, 0]}
        profile={[[0.001, 0], [width * 0.13, 0], [width * 0.15, height * 0.2], [width * 0.14, height * 0.86], [width * 0.12, height], [width * 0.1, height], [width * 0.11, height * 0.85], [width * 0.12, height * 0.2], [width * 0.1, height * 0.02]]}
        segments={26}
        color={color}
        selected={selected}
        roughness={0.18}
        metalness={0.05}
        transparent
        opacity={0.55}
        side={2}
      />
      {Array.from({ length: 5 }).map((_, index) => (
        <Cyl
          key={index}
          position={[width * 0.22 + Math.cos(index * 1.3) * width * 0.05, height * (0.7 + index * 0.06), Math.sin(index * 1.3) * width * 0.03]}
          rotation={[Math.cos(index) * 0.12, 0, Math.sin(index) * 0.14]}
          radius={0.006}
          height={height * 0.5}
          segments={6}
          color={index % 2 ? '#8a6f4a' : '#c9c2b4'}
          selected={selected}
          roughness={0.5}
        />
      ))}
    </group>
  );
}
