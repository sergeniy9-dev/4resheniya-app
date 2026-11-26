import { useProjectStore } from '../../store/useProjectStore';

const fmt = (n) => n.toLocaleString('ru-RU') + ' ₽';

export function EstimatePanel() {
  const estimate = useProjectStore((s) => s.estimate);
  const planId = useProjectStore((s) => s.planId);
  useProjectStore((s) => s.objects.length);
  const { rows, totalMaterial, totalWork, total } = estimate();
  const paid = rows.filter((r) => r.material + r.work > 0);

  return (
    <div style={{
      position: 'absolute', zIndex: 10, right: '28px', bottom: '28px', width: '320px',
      maxHeight: '300px', display: 'flex', flexDirection: 'column',
      background: 'rgba(8, 8, 8, 0.7)', backdropFilter: 'blur(20px) saturate(180%)',
      border: '1px solid rgba(215, 168, 75, 0.18)', borderRadius: '16px', padding: '16px',
      color: '#d8c7a3', fontFamily: 'Manrope, sans-serif',
      boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
    }}>
      <h4 style={{ margin: '0 0 10px', color: '#d7a84b', fontSize: '13px', fontWeight: '700', letterSpacing: '0.5px' }}>
        СМЕТА (ориентировочно)
      </h4>
      <div style={{ overflowY: 'auto', flex: 1, marginBottom: '10px' }}>
        {paid.map((r) => (
          <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', padding: '4px 0', borderBottom: '1px solid rgba(215, 168, 75, 0.08)' }}>
            <span style={{ opacity: 0.75, flex: 1, paddingRight: '8px' }}>{r.name}</span>
            <span style={{ opacity: 0.5, whiteSpace: 'nowrap' }}>{r.qty} {r.unit}</span>
            <span style={{ color: '#d7a84b', whiteSpace: 'nowrap', paddingLeft: '8px' }}>{fmt(r.material + r.work)}</span>
          </div>
        ))}
        {paid.length === 0 && <p style={{ fontSize: '11px', opacity: 0.4 }}>Нет платных позиций</p>}
      </div>
      <div style={{ fontSize: '11px', opacity: 0.6, display: 'flex', justifyContent: 'space-between' }}>
        <span>Материалы</span><span>{fmt(totalMaterial)}</span>
      </div>
      <div style={{ fontSize: '11px', opacity: 0.6, display: 'flex', justifyContent: 'space-between' }}>
        <span>Работы</span><span>{fmt(totalWork)}</span>
      </div>
      <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid rgba(215, 168, 75, 0.3)', display: 'flex', justifyContent: 'space-between', fontSize: '15px', fontWeight: '700', color: '#d7a84b' }}>
        <span>ИТОГО</span><span>{fmt(total)}</span>
      </div>
    </div>
  );
}