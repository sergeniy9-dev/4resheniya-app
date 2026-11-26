import { sampleTexture } from './wallMaterialLibrary.js';
import { wallFaceLevels } from './wallFinishElevation.js';

export function materialTargets(faces, face, assignments, scope, zone) {
  if (scope === 'face' || zone === 'upper') return [face];
  if (scope === 'wall') return faces.filter(item => item.wallId === face.wallId);
  return faces.filter(item => item.roomId === face.roomId && (
    item.id === face.id || !assignments.some(a => a.faceId === item.id && !a.inheritFinish)
  ));
}

export function applyWallMaterial(project, finishes, targets, sample, color, zone) {
  const assignments = finishes.wallAssignments || [];
  const replacements = targets.map(face => {
    const previous = assignments.find(item => item.faceId === face.id);
    const { clearHeightM } = wallFaceLevels(project, face);
    const upper = zone === 'upper' && previous?.splitFinish?.enabled && !previous.inheritFinish;
    const currentZone = upper ? previous.splitFinish : previous;
    const decoration = {
      finishType: sample.type, material: sample.name, color, texture: sampleTexture(sample),
    };
    if (sample.type === 'tile') {
      decoration.tileWidthMm = currentZone?.tileWidthMm ?? 600;
      decoration.tileHeightMm = currentZone?.tileHeightMm ?? 300;
      decoration.jointMm = currentZone?.jointMm ?? 2;
    }
    if (upper) {
      return { ...previous, splitFinish: { ...previous.splitFinish, ...decoration } };
    }
    const inherited = !previous || previous.inheritFinish;
    return {
      ...previous, ...decoration,
      faceId: face.id, wallId: face.wallId, roomId: face.roomId,
      side: face.side, from: face.from, to: face.to, inheritFinish: false,
      fullHeight: inherited ? true : previous.fullHeight,
      heightM: inherited ? Math.max(.1, clearHeightM) : previous.heightM,
      splitFinish: inherited ? undefined : previous.splitFinish,
    };
  });
  const ids = new Set(replacements.map(item => item.faceId));
  return { ...finishes, wallAssignments: [...assignments.filter(item => !ids.has(item.faceId)), ...replacements] };
}
