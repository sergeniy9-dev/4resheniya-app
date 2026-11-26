import { useToolStore, TOOLS } from '../../store/useToolStore';

export function ToolsPanel() {
  const tool = useToolStore((s) => s.tool);
  const setTool = useToolStore((s) => s.setTool);
  return (
    <div style={{
      position: 'absolute', zIndex: 10, top: '78px', left: '50%', transform: 'translateX(-50%)',
      display: 'flex', gap: '6px', alignItems: 'center', padding: '6px',
      background: 'rgba(8, 8, 8, 0.7)', backdropFilter: 'blur(16px)',
      border: '1px solid rgba(215, 168, 75, 0.18)', borderRadius: '12px',
    }}>
      {TOOLS.map((t) => (
        <button key={t.id} title={t.name} onClick={() => setTool(t.id)} style={{
          width: '38px', height: '38px', fontSize: '17px', cursor: 'pointer', borderRadius: '8px',
          border: '1px solid ' + (tool === t.id ? 'rgba(215, 168, 75, 0.6)' : 'transparent'),
          background: tool === t.id ? 'rgba(215, 168, 75, 0.25)' : 'rgba(215, 168, 75, 0.06)',
          transition: 'all 0.2s',
        }}>
          {t.icon}
        </button>
      ))}
      <span style={{ fontSize: '10px', color: '#d8c7a3', opacity: 0.6, padding: '0 8px', fontFamily: 'Manrope, sans-serif' }}>
        {tool === 'select' ? 'осмотр' : 'кликните по стене/полу'}
      </span>
    </div>
  );
}