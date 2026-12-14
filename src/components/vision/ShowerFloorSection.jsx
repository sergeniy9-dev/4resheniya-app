import {floorLevels} from './floorElevation.js';

const colors=['#969286','#b5aa92','#4c8e88','#c8c0ab','#dfd5bf'];
export default function ShowerFloorSection({draft,result,construction}) {
 const levels=floorLevels(construction),{section,placement}=result;
 if(!placement.valid||!Number.isFinite(levels.baseMm))return null;
 const low=Math.min(levels.baseMm,placement.referenceMm,placement.referenceMm+section.lowMm,placement.referenceMm+section.highMm),high=Math.max(levels.finishedMm,placement.referenceMm+section.lowMm,placement.referenceMm+section.highMm),span=Math.max(40,high-low);
 const y=mm=>148-(mm-low)/span*104;
 let bottom=levels.baseMm;
 return <svg className="shower-floor-section" data-testid="shower-floor-section" viewBox="0 0 320 182" role="img" aria-label="Черновик общего разреза пола и душевой">
  <text x="14" y="19">Пол комнаты</text><text x="168" y="19">Душевая · черновик</text>
  {construction.layers.map((l,i)=>{const a=bottom;bottom+=l.thicknessMm;return <rect key={l.id} x="14" y={y(bottom)} width="108" height={y(a)-y(bottom)} fill={colors[i%colors.length]}><title>{l.material}: {l.thicknessMm} мм</title></rect>;})}
  {section.layers.map((l,i)=>{const b=placement.referenceMm+l.bottomMm,t=placement.referenceMm+l.topMm,br=i>1?section.riseMm:0,tr=i>0?section.riseMm:0;return <polygon key={l.key} points={`170,${y(b)} 298,${y(b+br)} 298,${y(t+tr)} 170,${y(t)}`} fill={colors[i]}><title>{l.name}: {draft[l.key]} мм, объём {l.volumeM3.toFixed(4)} м³</title></polygon>;})}
  <line x1="10" x2="308" y1={y(levels.finishedMm)} y2={y(levels.finishedMm)} stroke="currentColor" strokeDasharray="4 4" opacity=".6"/>
  <text x="14" y="170">Общий проектный ноль · отметки в мм</text>
 </svg>;
}
