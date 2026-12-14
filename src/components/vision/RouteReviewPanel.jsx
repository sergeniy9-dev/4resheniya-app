import { useMemo } from 'react';
import { reviewRoute } from './routeReview.js';

export default function RouteReviewPanel({project,route}) {
  const result=useMemo(()=>reviewRoute(project,route),[project,route]);
  return <section className="ee-connection" aria-label="Статус проверки трассы">
    <strong>Проверка трассы — {result.errors.length ? 'есть ошибки данных' : result.review.length ? 'нужно решение' : 'проверка неполная'}</strong>
    {[[result.errors,'Ошибки данных и подключений'],[result.review,'Геометрия: требуется проверка'],[result.missing,'Не задано или не проверено']].map(([items,title])=>items.length>0 && <details key={title} open={title==='Ошибки данных и подключений'}><summary>{title} · {items.length}</summary><ul>{items.map((message,index)=><li key={index}>{message}</li>)}</ul></details>)}
    <small>Отсутствие ошибок данных не подтверждает безопасность или нормативное соответствие монтажа.</small>
  </section>;
}
