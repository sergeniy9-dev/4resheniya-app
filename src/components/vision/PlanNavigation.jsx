import { Hand, Scan } from 'lucide-react';
export default function PlanNavigation({ viewport, label }) {
  return <div className="pe-navigation">
    <button title="Перемещение чертежа: тяните мышью или пальцем. Средняя кнопка мыши работает в любом инструменте." aria-label="Перемещать чертёж" aria-pressed={viewport.hand} onClick={() => viewport.setHand(!viewport.hand)}><Hand size={16} /></button>
    <button aria-label={'Приблизить ' + label} onClick={() => viewport.zoom(.8)}>＋</button>
    <button aria-label={'Отдалить ' + label} onClick={() => viewport.zoom(1.25)}>−</button>
    <button title="Показать весь план" aria-label="Показать весь план" onClick={viewport.fit}><Scan size={16} /></button>
  </div>;
}