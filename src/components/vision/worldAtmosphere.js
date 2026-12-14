export const GROUND = -7;
export function atmosphere(hour) {
  const daylight = Math.max(0, Math.sin((hour - 6) / 12 * Math.PI));
  const dusk = hour >= 17 && hour < 20 || hour >= 5 && hour < 8;
  return { daylight, night: daylight < 0.2, sky: daylight < 0.05 ? '#182638' : dusk ? '#bfa28d' : '#a7c7d4' };
}
