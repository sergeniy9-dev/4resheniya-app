export const INSTALLATION_VIEW_MODES = [
  { id: 'finish', label: 'Чистовой вид' },
  { id: 'floor', label: 'Под полом' },
  { id: 'wall', label: 'В стенах' },
  { id: 'ceiling', label: 'Под потолком' },
  { id: 'all-hidden', label: 'Все скрытые' },
  { id: 'all', label: 'Все трассы' },
];

export function routeInstallationLayer(route) {
  const value = String(route?.installation || '').toLowerCase();
  if (value.includes('открыто') || value.includes('поверхност')) return 'open';
  if (value.includes('потол')) return 'ceiling';
  if (value.includes('стен') || value.includes('штроб')) return 'wall';
  if (value.includes('пол') || value.includes('стяж')) return 'floor';
  return 'hidden';
}

export function routeVisibleInInstallationView(route, mode = 'all', maxDepthMm = 2000) {
  const layer = routeInstallationLayer(route);
  const depth = Number.isFinite(route?.mountingDepthMm) ? route.mountingDepthMm : 0;
  if (depth > maxDepthMm) return false;
  if (mode === 'finish') return layer === 'open';
  if (mode === 'all-hidden') return layer !== 'open';
  if (mode === 'all') return true;
  return layer === mode;
}
