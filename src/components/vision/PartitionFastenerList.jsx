export default function PartitionFastenerList({groups}) {
  return <dl className="vw-fastener-list">
    {groups.map(group=><div key={group.id} data-fastener-group={group.id} data-count={group.count??'unknown'}>
      <dt><strong>{group.item}</strong><small>{group.work}{group.openingId&&` · ${group.openingId}`}</small></dt>
      <dd>{group.count===null?'Не определено':`${group.count.toLocaleString('ru-RU')} шт.`}
        {group.count>0&&group.positions.length===0&&<small>Координаты не заданы</small>}
      </dd>
    </div>)}
  </dl>;
}
