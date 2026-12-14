import { useId } from 'react';
import { OPENING_TYPES } from '../../data/openingTypes.js';
import {wallFaceLevels} from './wallFinishElevation.js';

const fmt = value => value.toLocaleString('ru-RU', { maximumFractionDigits: 2 });

export default function WallFinishPreview({ project, face, value, baseColor }) {
  const patternId = useId();
  const {floorM,clearHeightM:height}=wallFaceLevels(project,face);
  const width = face.to - face.from;
  const physicalBottom=Math.max(0,-floorM);
  const scale = Math.min(360 / width, 150 / height);
  const w = width * scale, h = height * scale, x = (400 - w) / 2, y = 20;
  const split = value.splitFinish?.enabled ? value.splitFinish : null;
  const splitBoundary = split ? Math.min(height, Math.max(0, split.heightM)) : null;
  const finishHeight = Math.min(height, value.heightM) * scale;
  const tileW = Math.max(.02, (value.tileWidthMm + value.jointMm) / 1000) * scale;
  const tileH = Math.max(.02, (value.tileHeightMm + value.jointMm) / 1000) * scale;
  const openings = project.geometry.openings.filter(item => item.wallId === face.wallId).map(item => {
    const type = OPENING_TYPES[item.type] || OPENING_TYPES.door;
    const from = Math.max(face.from, item.position), to = Math.min(face.to, item.position + (item.width || type.defaultWidth));
    const sill=(item.sillHeight??type.defaultSill)-floorM;
    const bottom = Math.max(physicalBottom, sill);
    const top = Math.min(height, sill + (item.height || type.defaultHeight));
    return { id: item.id, from, to, bottom, top };
  }).filter(item => item.to > item.from && item.top > item.bottom);

  const splitTileId = `${patternId}-upper`;
  const materialFill = (item, pattern) => item?.texture?.kind==='image' ? `url(#${pattern}-image)` : item?.finishType === 'tile' ? `url(#${pattern})` : (item?.color || baseColor);
  return <figure className="wf-preview">
    <svg viewBox={`0 0 400 ${h + 53}`} role="img" aria-label={`Схема поверхности: ${fmt(width)} на ${fmt(height)} м, отделка до ${fmt(value.heightM)} м`}>
      <defs><pattern id={patternId} width={tileW} height={tileH} patternUnits="userSpaceOnUse" x={x} y={y + h}>
        <rect width={tileW} height={tileH} fill={value.color}/>
        {value.jointMm > 0 && <path d={`M0 ${tileH}V0H${tileW}`} fill="none" stroke="#dedbd4" strokeWidth={Math.max(.5, value.jointMm / 1000 * scale)}/>}
      </pattern>{split && <pattern id={splitTileId} width={Math.max(.02, ((split.tileWidthMm || 600) + (split.jointMm || 2)) / 1000) * scale} height={Math.max(.02, ((split.tileHeightMm || 300) + (split.jointMm || 2)) / 1000) * scale} patternUnits="userSpaceOnUse" x={x} y={y}>
        <rect width="100%" height="100%" fill={split.color || baseColor}/><path d="M0 100%V0H100%" fill="none" stroke="#dedbd4" strokeWidth={Math.max(.5, (split.jointMm || 2) / 1000 * scale)}/>
      </pattern>}{[[value,patternId],[split,splitTileId]].filter(([item])=>item?.texture?.kind==='image').map(([item,id])=>{const pw=(item.finishType==='tile'?(item.tileWidthMm||600)/1000:item.texture.repeatWidthM)*scale,ph=(item.finishType==='tile'?(item.tileHeightMm||300)/1000:item.texture.repeatHeightM)*scale;return <pattern key={id} id={id+'-image'} width={pw} height={ph} patternUnits="userSpaceOnUse" x={x} y={y}><image href={item.texture.imageData} width={pw} height={ph} preserveAspectRatio="none"/>{item.finishType==='tile'&&<path d={`M0 ${ph}V0H${pw}`} stroke="#dedbd4" fill="none" strokeWidth={(item.jointMm??2)/1000*scale}/>}</pattern>;})}</defs>
      <rect x={x} y={y} width={w} height={h-physicalBottom*scale} fill={baseColor}/>
      {split ? <><rect x={x} y={y + h - splitBoundary * scale} width={w} height={Math.max(0,splitBoundary-physicalBottom) * scale} fill={materialFill(value, patternId)}/><rect x={x} y={y} width={w} height={(height - Math.max(physicalBottom,splitBoundary)) * scale} fill={materialFill(split, splitTileId)}/><line x1={x} x2={x + w} y1={y + h - splitBoundary * scale} y2={y + h - splitBoundary * scale} stroke="#f3d28c" strokeWidth="1.5"/></> : <rect x={x} y={y + h - finishHeight} width={w} height={Math.max(0,finishHeight-physicalBottom*scale)} fill={materialFill(value,patternId)}/>} 
      {openings.map((item, index) => <rect key={item.id || index} x={x + (item.from - face.from) * scale} y={y + h - item.top * scale} width={(item.to - item.from) * scale} height={(item.top - item.bottom) * scale} fill="#14252f" stroke="#91a5af" strokeWidth="1"/>)}
      <rect x={x} y={y} width={w} height={h} fill="none" stroke="#a7b6bb" strokeWidth="1"/>
      <text x="200" y={y + h + 22} textAnchor="middle" fill="#b8c8cf" fontSize="11">{fmt(width)} × {fmt(height)} м · размеры из планировки</text>
    </svg>
    <figcaption>{split ? `${value.material} · ${split.material}` : value.material}<span>{split ? `Зоны: ${fmt(splitBoundary)} м / ${fmt(height - splitBoundary)} м` : value.heightM < height ? 'Выше — общий материал стены' : 'На всю высоту стены'}</span></figcaption>
  </figure>;
}
