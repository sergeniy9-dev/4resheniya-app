import * as luminaires from './luminaires.jsx';
import * as decor from './decor.jsx';
import { geometryManifest } from './geometryManifest.js';
import { FallbackVolume } from './fallback.jsx';

const COMPONENTS = { ...luminaires, ...decor };

// Реестр собирается из манифеста: если семейство объявлено как параметрическое,
// а компонента нет — это ошибка сборки, а не тихий фолбэк.
export const catalogModelRegistry = {};

for (const [family, componentName] of Object.entries(geometryManifest)) {
  const Component = COMPONENTS[componentName];
  if (!Component) {
    throw new Error(`Каталог: семейство ${family} объявлено в geometryManifest, но компонента ${componentName} нет.`);
  }
  catalogModelRegistry[family] = Component;
}

export const customGeometryFamilies = Object.keys(catalogModelRegistry);

export const fallbackModel = FallbackVolume;
