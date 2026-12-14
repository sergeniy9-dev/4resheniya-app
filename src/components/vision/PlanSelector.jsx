import { floorPlans } from '../../data/floorPlans';

export function PlanSelector({ currentId, onSelect }) {
  return (
    <div style={{
      position: 'absolute', zIndex: 10, top: '28px', left: '50%', transform: 'translateX(-50%)',
      display: 'flex', gap: '8px', padding: '8px',
      background: 'rgba(8, 8, 8, 0.65)', backdropFilter: 'blur(20px) saturate(180%)',
      border: '1px solid rgba(215, 168, 75, 0.18)', borderRadius: '12px',
    }}>
      {floorPlans.map((p) => (
        <button key={p.id} onClick={() => onSelect(p.id)} style={{
          padding: '8px 16px', fontSize: '12px', cursor: 'pointer', borderRadius: '8px',
          border: '1px solid ' + (currentId === p.id ? 'rgba(215, 168, 75, 0.6)' : 'rgba(215, 168, 75, 0.15)'),
          background: currentId === p.id ? 'rgba(215, 168, 75, 0.2)' : 'transparent',
          color: currentId === p.id ? '#d7a84b' : '#d8c7a3',
          transition: 'all 0.2s', fontFamily: 'Manrope, sans-serif',
        }}>
          {p.name}
        </button>
      ))}
    </div>
  );
}