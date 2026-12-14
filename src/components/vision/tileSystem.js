const positive = value => Number.isFinite(value) && value > 0;
const round = (value, digits = 3) => Number(value.toFixed(digits));

export const TILE_LAYOUT_MODES = ['jointed', 'butt-joint'];

export function validateTileLayout(layout) {
  if (!layout || !positive(layout.tileWidthMm) || !positive(layout.tileHeightMm) || !positive(layout.areaWidthM) || !positive(layout.areaHeightM)) throw new Error('Задайте размеры плитки и участка укладки.');
  if (!TILE_LAYOUT_MODES.includes(layout.mode)) throw new Error('Неизвестный режим шва плитки.');
  const jointMm = layout.mode === 'butt-joint' ? 0 : layout.jointMm;
  if (!Number.isFinite(jointMm) || jointMm < 0 || jointMm > 20) throw new Error('Шов должен быть от 0 до 20 мм.');
  if (layout.miter45 && !Number.isFinite(layout.miterLengthMm)) throw new Error('Укажите длину запила под 45 градусов.');
  return { ...layout, jointMm };
}

function countAlong(lengthMm, tileMm, jointMm) {
  return Math.max(1, Math.ceil((lengthMm + jointMm) / (tileMm + jointMm)));
}

export function calculateTileLayout(input) {
  const layout = validateTileLayout(input);
  const widthMm = layout.areaWidthM * 1000;
  const heightMm = layout.areaHeightM * 1000;
  const columns = countAlong(widthMm, layout.tileWidthMm, layout.jointMm);
  const rows = countAlong(heightMm, layout.tileHeightMm, layout.jointMm);
  const fullTileArea = layout.tileWidthMm * layout.tileHeightMm / 1e6;
  const areaM2 = positive(layout.areaM2) ? layout.areaM2 : layout.areaWidthM * layout.areaHeightM;
  const theoreticalTiles = areaM2 / fullTileArea;
  const cuts = Math.max(0, columns * rows - Math.floor(theoreticalTiles));
  const perimeterJoints = layout.mode === 'jointed' ? (columns - 1) * rows + (rows - 1) * columns : 0;
  const svpPerJoint = Number.isFinite(layout.svpPerJoint) ? Math.max(0, Math.ceil(layout.svpPerJoint)) : 4;
  const clips = layout.mode === 'jointed' ? perimeterJoints * svpPerJoint : 0;
  const wedges = clips;
  const miterEdges = layout.miter45 ? Math.max(0, Math.ceil(layout.miterLengthMm / Math.max(layout.tileHeightMm, layout.tileWidthMm))) : 0;
  return {
    ...layout,
    columns, rows,
    fullTiles: Math.floor(theoreticalTiles),
    tilesToOrder: Math.ceil(theoreticalTiles * (1 + (layout.wastePercent ?? 10) / 100)),
    areaM2: round(areaM2),
    cuts,
    perimeterJoints,
    svp: { clips, wedges, perJoint: svpPerJoint },
    miter45: { enabled: Boolean(layout.miter45), edges: miterEdges, lengthMm: layout.miterLengthMm || 0 },
  };
}

export function calculateShowerTray(input) {
  const widthM = input.widthM;
  const depthM = input.depthM;
  const drainWidthMm = input.drainWidthMm;
  const drainDepthMm = input.drainDepthMm;
  const stepHeightMm = input.stepHeightMm;
  const slopePercent = input.slopePercent ?? 2;
  if (![widthM, depthM, drainWidthMm, drainDepthMm, stepHeightMm, slopePercent].every(Number.isFinite) || widthM <= 0 || depthM <= 0 || drainWidthMm <= 0 || drainDepthMm <= 0 || stepHeightMm < 0 || slopePercent <= 0 || slopePercent > 10) throw new Error('Некорректные параметры душевой зоны или трапа.');
  return {
    widthM, depthM,
    areaM2: round(widthM * depthM),
    drain: { type: 'rectangular', widthMm: drainWidthMm, depthMm: drainDepthMm },
    step: { heightMm: stepHeightMm, waterproofingTurnUpMm: Math.max(100, stepHeightMm) },
    slopePercent,
    riseMm: round(Math.max(widthM, depthM) * 1000 * slopePercent / 100),
    waterproofing: { floor: true, walls: true, perimeterBandMm: 200 },
  };
}
