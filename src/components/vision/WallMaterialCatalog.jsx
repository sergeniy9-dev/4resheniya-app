import { useEffect, useRef, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { paintWallSample, sampleTexture, WALL_MATERIAL_SAMPLES } from './wallMaterialLibrary.js';
import { applyWallMaterial, materialTargets } from './wallMaterialApplication.js';
import './WallMaterialCatalog.css';

const types = [['all', 'Все'], ['paint', 'Краска'], ['wallpaper', 'Обои'], ['tile', 'Плитка'], ['decorative-plaster', 'Штукатурка']];
const scopes = [['face', 'Эта грань'], ['wall', 'Вся стена'], ['room', 'Комната']];
const shades = [['Молочный','#ded8cd'], ['Песочный','#c6b28c'], ['Серый','#a4a5a1'],
  ['Шалфей','#9da994'], ['Глина','#ba8873'], ['Графит','#555b60']];
const variants = { 'paint-sage':'paint-matte', 'paint-chalk':'paint-matte', 'wallpaper-sand':'wallpaper-linen', 'plaster-clay':'plaster-concrete' };

function Swatch({ sample, color }) {
  const canvas = useRef(null);
  useEffect(() => {
    const context = canvas.current.getContext('2d');
    if (context) paintWallSample(context, { color, finishType: sample.type, texture: sampleTexture(sample) }, 128);
  }, [sample, color]);
  return <canvas ref={canvas} width="128" height="128" aria-hidden="true" />;
}

export default function WallMaterialCatalog({ project, finishes, faces, face, value, zone, onDraft, onApply, onClose }) {
  const [query, setQuery] = useState('');
  const [type, setType] = useState('all');
  const savedSample = WALL_MATERIAL_SAMPLES.find(item => item.id === value.texture?.sampleId);
  const [sample, setSample] = useState(savedSample || null);
  const [dirty, setDirty] = useState(false);
  const [scope, setScope] = useState('face');
  const [color, setColor] = useState(value.color);
  const targets = materialTargets(faces, face, finishes.wallAssignments || [], scope, zone);
  const matching = WALL_MATERIAL_SAMPLES.filter(item => (
    !variants[item.id] && (type === 'all' || type === item.type) &&
    item.name.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru'))
  ));

  useEffect(() => () => onDraft(null), [onDraft]);

  function trySample(nextSample, nextColor, nextScope) {
    if (!nextSample) return;
    setDirty(true);
    const nextTargets = materialTargets(faces, face, finishes.wallAssignments || [], nextScope, zone);
    onDraft({ faceId: face.id, finishes: applyWallMaterial(project, finishes, nextTargets, nextSample, nextColor, zone) });
  }

  return <section className="wmc" aria-label="Каталог отделки стены" data-testid="wall-material-catalog"
    onKeyDown={event => {
      if (event.key === 'Escape') { event.stopPropagation(); onClose(); }
    }}>
    <header><div><small>{face.roomName}{zone === 'upper' ? ' · верхняя зона' : zone === 'lower' ? ' · нижняя зона' : ''}</small><h3>Материалы стены</h3></div>
      <button className="vw-button" type="button" aria-label="Закрыть каталог" onClick={onClose}><X size={16}/></button></header>
    <label className="wmc-search"><Search size={15}/><input aria-label="Поиск материала" placeholder="Найти материал" value={query} onChange={event => setQuery(event.target.value)}/></label>
    <div className="wmc-options" aria-label="Вид покрытия">{types.map(([id, label]) =>
      <button key={id} type="button" aria-pressed={id === type} onClick={() => setType(id)}>{label}</button>
    )}</div>
    <div className="wmc-grid">{matching.map(item =>
      <button key={item.id} type="button" data-sample={item.id} aria-pressed={item === sample || variants[sample?.id] === item.id} onClick={() => {
        const nextSample = variants[sample?.id] === item.id ? sample : item;
        setSample(nextSample); trySample(nextSample, color, scope);
      }}>
        <Swatch sample={item} color={item === sample || variants[sample?.id] === item.id ? color : item.color || value.color}/><span>{item.name}</span>
      </button>
    )}{!matching.length && <p>Образцы не найдены</p>}</div>
    <fieldset className="wmc-shades" disabled={!sample}><legend>Оттенок</legend>
      <div className="wf-colors">{shades.map(([name, hex]) => <button key={hex} type="button"
        aria-label={name} aria-pressed={color === hex} onClick={() => { setColor(hex); trySample(sample, hex, scope); }}>
        <i style={{background:hex}}/><span>{name}</span>
      </button>)}</div>
      <label className="wmc-color">Свой цвет<input type="color" value={color} onChange={event => {
        setColor(event.target.value); trySample(sample, event.target.value, scope);
      }}/></label>
    </fieldset>
    <div className="wmc-options" aria-label="Область применения">{scopes.filter(([id]) => zone !== 'upper' || id === 'face').map(([id, label]) =>
      <button key={id} type="button" aria-pressed={id === scope} onClick={() => { setScope(id); trySample(sample, color, id); }}>{label}</button>
    )}</div>
    <p className="wmc-note">{scope === 'room' ? `Граней: ${targets.length}. Другие индивидуальные покрытия сохранятся.` :
      scope === 'wall' ? `Граней: ${targets.length}. Учитываются все стороны стены внутри помещений.` :
      `Текущее покрытие: ${value.material}`}</p>
    <footer><small role="status">{dirty ? 'Примерка в 3D' : 'Эскизные образцы VISION'}</small>
      <button type="button" className="vw-button vw-button-primary" disabled={!dirty} onClick={() => {
        onApply(applyWallMaterial(project, finishes, targets, sample, color, zone)); onClose();
      }}><Check size={15}/>Применить</button></footer>
  </section>;
}
