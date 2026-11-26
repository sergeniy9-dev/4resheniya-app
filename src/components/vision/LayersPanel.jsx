import { useLayerStore } from '../../store/useLayerStore';

const ORDER = ['furniture', 'finish', 'finishComms', 'engineering', 'walls', 'base'];

export function LayersPanel() {
  const layers = useLayerStore((s) => s.layers);
  const soloId = useLayerStore((s) => s.soloId);
  const toggle = useLayerStore((s) => s.toggleLayer);
  const showAll = useLayerStore((s) => s.showAll);
  const hideAll = useLayerStore((s) => s.hideAll);
  const solo = useLayerStore((s) => s.solo);

  const btn = {
    flex: 1, padding: '6px', fontSize: '10px', cursor: 'pointer',
    background: 'rgba(215, 168, 75, 0.08)', border: '1px solid rgba(215, 168, 75, 0.25)',
    color: '#d7a84b', borderRadius: '6px', transition: 'all 0.2s',
  };

  return (
    <div style={{
      position: 'absolute', zIndex: 10, left: '28px', bottom: '28px', width: '260px',
      background: 'rgba(8, 8, 8, 0.65)', backdropFilter: 'blur(20px) saturate(180%)',
      border: '1px solid rgba(215, 168, 75, 0.18)', borderRadius: '16px', padding: '16px',
      color: '#d8c7a3', fontFamily: 'Manrope, sans-serif',
      boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
        <h4 style={{ margin: 0, color: '#d7a84b', fontSize: '13px', fontWeight: '700', letterSpacing: '0.5px' }}>СЛОИ ПРОЕКТА</h4>
        {soloId && <span style={{ fontSize: '9px', color: '#080808', background: '#d7a84b', borderRadius: '4px', padding: '2px 6px', fontWeight: '700' }}>SOLO: {layers[soloId].name}</span>}
      </div>

      {ORDER.map((id) => {
        const on = (!soloId || soloId === id) && layers[id].visible;
        return (
          <div key={id} style={{
            display: 'flex', alignItems: 'center', gap: '8px', padding: '7px 8px',
            borderRadius: '8px', marginBottom: '3px', fontSize: '11px',
            background: soloId === id ? 'rgba(215, 168, 75, 0.2)' : on ? 'rgba(215, 168, 75, 0.08)' : 'transparent',
            border: '1px solid ' + (soloId === id ? 'rgba(215, 168, 75, 0.5)' : 'transparent'),
            transition: 'all 0.2s ease',
          }}>
            <span style={{ color: layers[id].color, fontSize: '9px' }}>■</span>
            <span style={{ flex: 1, opacity: on ? 1 : 0.35, cursor: 'pointer' }} onClick={() => toggle(id)}>{layers[id].name}</span>
            <span title="Изолировать слой" onClick={() => solo(id)} style={{ cursor: 'pointer', opacity: soloId === id ? 1 : 0.3, fontSize: '11px' }}>◎</span>
            <span onClick={() => toggle(id)} style={{ cursor: 'pointer', opacity: on ? 1 : 0.25, fontSize: '12px' }}>{on ? '👁' : '—'}</span>
          </div>
        );
      })}

      <div style={{ display: 'flex', gap: '6px', marginTop: '10px' }}>
        <button style={btn} onClick={showAll}>Показать все</button>
        <button style={btn} onClick={hideAll}>Скрыть все</button>
      </div>
      <p style={{ margin: '8px 0 0', fontSize: '9px', opacity: 0.4, lineHeight: '1.5' }}>
        👁 видимость • ◎ изолировать (SOLO) • все скрыты = пустая сцена
      </p>
    </div>
  );
}