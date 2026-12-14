import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { detectGroups, shiftGroup, shiftSummary } from './levelZones.js';
import './LevelZonesPanel.css';

const STEPS = [0.25, 0.5, 1, 2, 5];

// Управление зонами уровня прямо в рабочем пространстве: выбрать зону, сдвинуть
// её кнопками или точным числом и увидеть результат. Без скачивания и повторного
// импорта JSON — положение зон подбирается на месте.
export default function LevelZonesPanel({ project, onChange, onClose }) {
  const groups = useMemo(() => detectGroups(project), [project]);
  const [zoneId, setZoneId] = useState(groups[0]?.id || '');
  const [step, setStep] = useState(1);
  const [message, setMessage] = useState('');
  const [history, setHistory] = useState([]);

  const zone = groups.find(group => group.id === zoneId) || null;

  const move = (dx, dz) => {
    if (!zone) return;
    try {
      const before = project;
      const after = shiftGroup(project, { prefix: zone.id, dx, dz });
      const summary = shiftSummary(before, after);
      if (summary.orthogonalAfter.skewed !== summary.orthogonalBefore.skewed) {
        setMessage('Отклонено: сдвиг изменил прямые углы, чего не должно происходить.');
        return;
      }
      setHistory(current => [...current.slice(-19), { project: before, label: `Сдвиг ${zone.id} на ${dx > 0 ? '+' : ''}${dx}; ${dz > 0 ? '+' : ''}${dz} м`, dx, dz }]);
      onChange(after);
      setMessage(`Зона ${zone.id.toUpperCase()} сдвинута: X ${dx > 0 ? '+' : ''}${dx} м, Z ${dz > 0 ? '+' : ''}${dz} м. Углы сохранены.`);
    } catch (error) {
      setMessage(error.message);
    }
  };

  const undo = () => {
    const last = history[history.length - 1];
    if (!last) return;
    onChange(last.project);
    setHistory(current => current.slice(0, -1));
    setMessage(`Отменено: ${last.label}.`);
  };

  return (
    <aside className="lz-panel" aria-label="Зоны уровня">
      <header className="lz-head">
        <div>
          <span className="lz-overline">Уровень</span>
          <h2>Зоны уровня</h2>
        </div>
        <button type="button" className="lz-close" aria-label="Закрыть панель зон" onClick={onClose}><X size={18} /></button>
      </header>

      {!groups.length && <p className="lz-note">В проекте нет обособленных зон: стены не имеют групповых префиксов.</p>}

      {groups.length > 0 && <>
        <div className="lz-zone-list">
          {groups.map(group => (
            <button
              key={group.id}
              type="button"
              className={`lz-zone ${group.id === zoneId ? 'is-active' : ''}`}
              aria-pressed={group.id === zoneId}
              onClick={() => { setZoneId(group.id); setMessage(''); }}
            >
              <strong>{group.id.toUpperCase()}</strong>
              <span>{group.count} стен</span>
              {group.bounds && <small>{group.bounds.widthM} × {group.bounds.depthM} м</small>}
            </button>
          ))}
        </div>

        {zone && <section className="lz-controls">
          <h3>Сдвинуть зону {zone.id.toUpperCase()}</h3>
          <label className="lz-step">
            <span>Шаг</span>
            <select value={step} onChange={event => setStep(Number(event.target.value))}>
              {STEPS.map(value => <option key={value} value={value}>{value} м</option>)}
            </select>
          </label>
          <div className="lz-pad" role="group" aria-label="Направление сдвига">
            <button type="button" aria-label="Вверх по Z" onClick={() => move(0, -step)}>↑</button>
            <button type="button" aria-label="Влево по X" onClick={() => move(-step, 0)}>←</button>
            <button type="button" aria-label="Вправо по X" onClick={() => move(step, 0)}>→</button>
            <button type="button" aria-label="Вниз по Z" onClick={() => move(0, step)}>↓</button>
          </div>
          <form className="lz-exact" onSubmit={event => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            move(Number(data.get('dx')) || 0, Number(data.get('dz')) || 0);
          }}>
            <label><span>ΔX, м</span><input name="dx" type="number" step="0.1" defaultValue="0" /></label>
            <label><span>ΔZ, м</span><input name="dz" type="number" step="0.1" defaultValue="0" /></label>
            <button type="submit" className="lz-apply">Сдвинуть</button>
          </form>
          <button type="button" className="lz-undo" disabled={!history.length} onClick={undo}>
            Отменить последний сдвиг{history.length ? ` (${history.length})` : ''}
          </button>
          {zone.bounds && <p className="lz-note">
            Сейчас: X {zone.bounds.minX}…{zone.bounds.maxX} м, Z {zone.bounds.minZ}…{zone.bounds.maxZ} м.
          </p>}
        </section>}

        {message && <p className="lz-message" role="status">{message}</p>}

        <p className="lz-note lz-important">
          Сдвиг — это только перенос: стены, проёмы, оборудование и трассы зоны едут вместе,
          длины и прямые углы не меняются. Зона A остаётся на месте, пока её не выбрать.
        </p>
      </>}
    </aside>
  );
}
