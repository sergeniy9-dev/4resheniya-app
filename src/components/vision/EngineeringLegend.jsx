import { useLayerStore } from '../../store/useLayerStore';

const ITEMS = [
  { color: '#d05050', name: 'ГВС' },
  { color: '#4a90d9', name: 'ХВС' },
  { color: '#e0b040', name: 'Электрика' },
  { color: '#9aa0a6', name: 'Вентиляция' },
];

export function EngineeringLegend() {
  const show = useLayerStore((s) => (!s.soloId || s.soloId === 'engineering') && s.layers.engineering.visible);
  if (!show) return null;
  return (
    <div style={{
      position: 'absolute', zIndex: 10, bottom: '110px', left: '50%', transform: 'translateX(-50%)',
      display: 'flex', gap: '14px', alignItems: 'center',
      background: 'rgba(8, 8, 8, 0.7)', backdropFilter: 'blur(16px)',
      border: '1px solid rgba(215, 168, 75, 0.18)', borderRadius: '10px', padding: '8px 16px',
      fontFamily: 'Manrope, sans-serif',
    }}>
      {ITEMS.map((it) => (
        <span key={it.name} style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#d8c7a3', fontSize: '11px' }}>
          <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: it.color, boxShadow: '0 0 8px ' + it.color }} />
          {it.name}
        </span>
      ))}
      <span style={{ color: '#d8c7a3', fontSize: '10px', opacity: 0.5 }}>светящиеся точки = поток (вода / ток / воздух)</span>
    </div>
  );
}