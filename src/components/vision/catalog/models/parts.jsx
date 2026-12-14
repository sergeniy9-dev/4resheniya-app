import { Vector2 } from 'three';

// Общие примитивы каталога. Модели всегда строятся в локальных координатах
// так, чтобы низ предмета был на y = 0, а сам предмет занимал ровно свой
// габарит: x ∈ [−w/2, w/2], y ∈ [0, h], z ∈ [−d/2, d/2].

export const SELECT_EMISSIVE = '#6f542e';

export function Surface({ color = '#cfc7b6', selected = false, roughness = 0.58, metalness = 0.05, emissive, emissiveIntensity }) {
  return (
    <meshStandardMaterial
      color={color}
      roughness={roughness}
      metalness={metalness}
      emissive={emissive || (selected ? SELECT_EMISSIVE : '#000000')}
      emissiveIntensity={emissiveIntensity ?? (selected ? 0.22 : 0)}
    />
  );
}

export function Glow({ color = '#ffd9a0', selected = false, intensity = 0.9 }) {
  return <Surface color={color} emissive={color} emissiveIntensity={intensity} roughness={0.4} metalness={0} selected={selected} />;
}

export function Box({ position = [0, 0, 0], size, rotation, color, selected, roughness, metalness, emissive, emissiveIntensity, castShadow = true }) {
  return (
    <mesh position={position} rotation={rotation} castShadow={castShadow} receiveShadow>
      <boxGeometry args={size} />
      <Surface color={color} selected={selected} roughness={roughness} metalness={metalness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
    </mesh>
  );
}

export function Cyl({ position = [0, 0, 0], rotation, radius = 0.05, radiusTop, radiusBottom, height = 0.1, segments = 24, color, selected, roughness, metalness, emissive, emissiveIntensity, openEnded = false, castShadow = true }) {
  return (
    <mesh position={position} rotation={rotation} castShadow={castShadow} receiveShadow>
      <cylinderGeometry args={[radiusTop ?? radius, radiusBottom ?? radius, height, segments, 1, openEnded]} />
      <Surface color={color} selected={selected} roughness={roughness} metalness={metalness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
    </mesh>
  );
}

export function Sph({ position = [0, 0, 0], radius = 0.1, segments = 24, color, selected, roughness, metalness, scale, phiStart, phiLength, thetaStart, thetaLength, emissive, emissiveIntensity, castShadow = true }) {
  return (
    <mesh position={position} scale={scale} castShadow={castShadow} receiveShadow>
      <sphereGeometry args={[radius, segments, Math.max(8, Math.round(segments / 2)), phiStart, phiLength, thetaStart, thetaLength]} />
      <Surface color={color} selected={selected} roughness={roughness} metalness={metalness} emissive={emissive} emissiveIntensity={emissiveIntensity} />
    </mesh>
  );
}

export function Cone({ position = [0, 0, 0], radius = 0.1, height = 0.2, segments = 24, color, selected, roughness, metalness, rotation, openEnded = false, castShadow = true }) {
  return (
    <mesh position={position} rotation={rotation} castShadow={castShadow} receiveShadow>
      <coneGeometry args={[radius, height, segments, 1, openEnded]} />
      <Surface color={color} selected={selected} roughness={roughness} metalness={metalness} />
    </mesh>
  );
}

export function Torus({ position = [0, 0, 0], rotation, radius = 0.05, tube = 0.008, segments = 32, tubeSegments = 12, color, selected, roughness, metalness, arc = Math.PI * 2 }) {
  return (
    <mesh position={position} rotation={rotation} castShadow receiveShadow>
      <torusGeometry args={[radius, tube, tubeSegments, segments, arc]} />
      <Surface color={color} selected={selected} roughness={roughness} metalness={metalness} />
    </mesh>
  );
}

// Тело вращения: профиль задаётся точками [radius, y] в метрах.
export function Lathe({ profile, position = [0, 0, 0], rotation, segments = 40, color, selected, roughness, metalness, emissive, emissiveIntensity, transparent = false, opacity = 1, side }) {
  const points = profile.map(([radius, y]) => new Vector2(Math.max(radius, 0.0005), y));
  return (
    <mesh position={position} rotation={rotation} castShadow receiveShadow>
      <latheGeometry args={[points, segments]} />
      <meshStandardMaterial
        color={color}
        roughness={roughness ?? 0.55}
        metalness={metalness ?? 0.05}
        transparent={transparent || opacity < 1}
        opacity={opacity}
        side={side}
        emissive={emissive || (selected ? SELECT_EMISSIVE : '#000000')}
        emissiveIntensity={emissiveIntensity ?? (selected ? 0.22 : 0)}
      />
    </mesh>
  );
}

export function Plane({ position = [0, 0, 0], rotation, size = [1, 1], color, selected, roughness, metalness, transparent = false, opacity = 1, side = 2 }) {
  return (
    <mesh position={position} rotation={rotation} receiveShadow>
      <planeGeometry args={size} />
      <meshStandardMaterial color={color} roughness={roughness ?? 0.9} metalness={metalness ?? 0} transparent={transparent} opacity={opacity} side={side} emissive={selected ? SELECT_EMISSIVE : '#000000'} emissiveIntensity={selected ? 0.18 : 0} />
    </mesh>
  );
}

// Мягкий объём (подушка, плед, покрывало): сплюснутая сфера выглядит как
// набитый textile-объём и не даёт острых углов коробки.
export function Soft({ position = [0, 0, 0], size, rotation, color, selected, roughness = 0.95, segments = 20 }) {
  return (
    <mesh position={position} rotation={rotation} scale={[size[0] / 2, size[1] / 2, size[2] / 2]} castShadow receiveShadow>
      <sphereGeometry args={[1, segments, Math.max(10, Math.round(segments * 0.6))]} />
      <Surface color={color} selected={selected} roughness={roughness} metalness={0} />
    </mesh>
  );
}

// Складки ткани: набор тонких полос со смещением по синусоиде.
export function Drapery({ width, height, depth, color, selected, folds = 6, position = [0, 0, 0] }) {
  const amplitude = Math.min(depth / 2, width / (folds * 3));
  const foldWidth = width / folds;
  return (
    <group position={position}>
      {Array.from({ length: folds }).map((_, index) => {
        const x = -width / 2 + foldWidth * (index + 0.5);
        const z = Math.sin((index / folds) * Math.PI * 2) * amplitude;
        return (
          <mesh key={index} position={[x, 0, z]} rotation={[0, Math.sin((index / folds) * Math.PI) * 0.35, 0]} castShadow receiveShadow>
            <boxGeometry args={[foldWidth * 1.15, height, Math.max(0.006, depth / 6)]} />
            <Surface color={color} selected={selected} roughness={0.92} metalness={0} />
          </mesh>
        );
      })}
    </group>
  );
}

export function Leaves({ count = 7, radius = 0.2, height = 0.3, color = '#3f6b3f', dark = '#2f5432', selected, spread = 1, seed = 1 }) {
  const items = [];
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * Math.PI * 2 + seed;
    const ring = 0.35 + ((index * 37) % 100) / 160;
    const leafRadius = radius * (0.55 + ((index * 53) % 100) / 220);
    items.push({
      key: index,
      position: [Math.cos(angle) * radius * ring * spread, height * (0.55 + ((index * 29) % 100) / 260), Math.sin(angle) * radius * ring * spread],
      scale: [1, 0.62 + ((index * 17) % 60) / 100, 1],
      color: index % 3 === 0 ? dark : color,
      radius: leafRadius,
      angle,
    });
  }
  return (
    <group>
      {items.map(item => (
        <Sph key={item.key} position={item.position} radius={item.radius} scale={item.scale} segments={14} color={item.color} selected={selected} roughness={0.95} />
      ))}
    </group>
  );
}
