import { Suspense, useMemo } from 'react';
import { Box3, Vector3 } from 'three';
import { useGLTF } from '@react-three/drei';
import { catalogItemOfEquipment } from '../../../data/catalog/index.js';
import { familyOfType } from './families.js';
import { CATALOG_FAMILIES } from './familySpecs.js';
import { catalogModelRegistry, fallbackModel as FallbackVolume } from './models/registry.js';

// Цвет по умолчанию для семейства: используется, когда товар не найден в каталоге
// (например, артикул введён вручную) — тогда форма семейства остаётся, а цвет
// не выдаётся за цвет конкретного изделия.
const DEFAULT_COLOR = {
  lamp: '#3a3630',
  decor: '#b8ada0',
  plant: '#3f6b3f',
  textile: '#c9bfae',
  'wall-decor': '#8a7f6d',
  tableware: '#e6e1d6',
  seat: '#a49a8a',
  table: '#a88358',
  case: '#9a8a74',
  appliance: '#c7cccd',
  sanitary: '#e8e6df',
};

function GltfBody({ url, size, selected, spec }) {
  const { scene } = useGLTF(url);
  const fitted = useMemo(() => {
    const clone = scene.clone(true);
    const bounds = new Box3().setFromObject(clone);
    const measured = bounds.getSize(new Vector3());
    // Приведение единиц и масштаба: минимальное отношение само переводит
    // миллиметры заводской модели в метры проекта, не растягивая изделие.
    const scale = Math.min(
      size[0] / (measured.x || 1),
      size[1] / (measured.y || 1),
      size[2] / (measured.z || 1),
    ) || 1;
    clone.scale.setScalar(scale);
    const anchored = new Box3().setFromObject(clone);
    const center = anchored.getCenter(new Vector3());
    clone.position.set(-center.x, -anchored.min.y, -center.z);
    return { object: clone, bodyHeight: measured.y * scale };
  }, [scene, size]);

  // Подвесные изделия: заводская модель описывает корпус, а гибкий подвес
  // задан карточкой как высота. Он достраивается от корпуса до верха габарита.
  const connector = spec.mount === 'ceiling' ? Math.max(0, size[1] - fitted.bodyHeight) : 0;

  return (
    <group>
      <primitive object={fitted.object} />
      {connector > 0.02 ? (
        <mesh position={[0, fitted.bodyHeight + connector / 2, 0]} castShadow>
          <cylinderGeometry args={[0.006, 0.006, connector, 8]} />
          <meshStandardMaterial color="#3a3630" roughness={0.45} metalness={0.05} />
        </mesh>
      ) : null}
      {selected ? (
        <mesh position={[0, size[1] / 2, 0]}>
          <boxGeometry args={[size[0] * 1.02, size[1] * 1.02, size[2] * 1.02]} />
          <meshBasicMaterial color="#d7a84b" wireframe transparent opacity={0.35} />
        </mesh>
      ) : null}
    </group>
  );
}

// Предмет каталога в сцене: форма берётся из семейства, цвет и параметры — из
// конкретного товара каталога, найденного по артикулу оборудования проекта.
// Превью в панели каталога передаёт товар и семейство напрямую: у товара ещё
// нет записи оборудования, но выглядеть он должен так же, как в сцене.
export default function CatalogModel({ item, size, selected = false, family: familyProp, product: productProp }) {
  const family = familyProp || familyOfType(item?.type);
  const spec = family ? CATALOG_FAMILIES[family] : null;
  const dimensions = size || (spec ? spec.defaultSizeMm.map(value => value / 1000) : null);
  if (!family || !spec || !dimensions) return null;

  const product = productProp || catalogItemOfEquipment(item);
  const visual = product?.visual;
  const color = visual?.color || DEFAULT_COLOR[spec.kind] || '#b9b2a4';
  const params = visual?.params || {};

  if (visual?.media === 'gltf' && visual.gltf) {
    return (
      <Suspense fallback={<FallbackVolume size={dimensions} color={color} selected={selected} />}>
        <GltfBody url={visual.gltf} size={dimensions} selected={selected} spec={spec} />
      </Suspense>
    );
  }

  const Model = catalogModelRegistry[family] || FallbackVolume;
  return <Model size={dimensions} color={color} selected={selected} params={params} />;
}
