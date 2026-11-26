import {
  PROTECTION_TYPES,
  createElectricalCircuit,
  editElectricalCircuit,
  electricalCircuitIssues,
  electricalCircuitMembers,
  electricalPanelAudit,
  removeElectricalCircuit,
} from './electricalCircuitModel.js';


const nullableNumber = (
  data,
  name
) => {
  const raw =
    String(
      data.get(name) ??
      ''
    ).trim();

  if (!raw) {
    return null;
  }

  const value =
    Number(raw);

  return Number.isFinite(value)
    ? value
    : null;
};

function DinRail({ audit, onSelectRoute }) {
  const slots = Math.max(18, Math.ceil((audit.lastOccupiedPosition + 2) / 18) * 18);
  const owners = new Map();
  for (const { circuit } of audit.circuits) {
    if (circuit.panelPosition == null) continue;
    for (let position = circuit.panelPosition; position < circuit.panelPosition + circuit.modules; position += 1) {
      if (!owners.has(position)) owners.set(position, []);
      owners.get(position).push(circuit);
    }
  }
  return <div className="ee-din-board" aria-label={`Раскладка щита ${audit.panel.name}`}>
    {Array.from({ length: slots / 18 }, (_, row) => <div className="ee-din-rail" key={row}>
      {Array.from({ length: 18 }, (_, index) => {
        const position = row * 18 + index + 1;
        const circuits = owners.get(position) || [];
        const circuit = circuits[0];
        return <button
          type="button"
          key={position}
          className={`${circuit ? 'occupied' : 'empty'} ${circuits.length > 1 ? 'conflict' : ''}`}
          title={circuit ? `${position}: ${circuits.map(item => item.name).join(' / ')}` : `${position}: свободно`}
          onClick={() => circuit && onSelectRoute(circuit.rootRouteId)}
          disabled={!circuit}
        ><span>{position}</span>{circuit && <strong>{circuit.phase}</strong>}</button>;
      })}
    </div>)}
    <div className="ee-din-legend"><span><i className="occupied" />занято</span><span><i className="empty" />резерв</span><span><i className="conflict" />конфликт</span></div>
  </div>;
}


function CircuitForm({
  circuit,
  project,
  apply,
  onSelectRoute,
}) {
  const panel =
    project.devices.find(
      device =>
        device.id ===
        circuit.panelId
    );

  const rootRoute =
    project.routes.find(
      route =>
        route.id ===
        circuit.rootRouteId
    );

  const members =
    electricalCircuitMembers(
      project,
      circuit
    );

  const issues =
    electricalCircuitIssues(
      project,
      circuit
    );

  return (
    <form
      className="ee-circuit-card"
      key={
        JSON.stringify(
          circuit
        )
      }
      onSubmit={
        event => {
          event.preventDefault();

          const data =
            new FormData(
              event.currentTarget
            );

          apply(
            () =>
              editElectricalCircuit(
                project,
                circuit.id,
                {
                  name:
                    String(
                      data.get(
                        'name'
                      ) ??
                      ''
                    ).trim(),

                  protection: {
                    type:
                      data.get(
                        'protectionType'
                      ),

                    ratedCurrentA:
                      nullableNumber(
                        data,
                        'ratedCurrentA'
                      ),

                    characteristic:
                      String(
                        data.get(
                          'characteristic'
                        ) ??
                        ''
                      ).trim(),

                    residualCurrentMa:
                      nullableNumber(
                        data,
                        'residualCurrentMa'
                      ),

                    poles:
                      nullableNumber(
                        data,
                        'poles'
                      ),
                  },
                  phase: data.get('phase'),
                  voltageV: Number(data.get('voltageV')),
                  panelPosition: nullableNumber(data, 'panelPosition'),
                  modules: Number(data.get('modules')),
                }
              )
          );
        }
      }
    >
      <div className="ee-circuit-heading">
        <div>
          <span>
            {panel?.name ||
              'Щит не найден'}
          </span>

          <strong>
            {circuit.name ||
              'Без названия'}
          </strong>
        </div>

        <button
          type="button"
          className="ee-circuit-focus"
          onClick={
            () =>
              onSelectRoute(
                circuit.rootRouteId
              )
          }
        >
          На плане
        </button>
      </div>

      <div className="ee-circuit-meta">
        <span>
          Корневая линия
        </span>

        <strong>
          {rootRoute?.name ||
            circuit.rootRouteId}
        </strong>
      </div>

      <div className="ee-circuit-stats">
        <span>
          {members.routes.length}{' '}
          линий
        </span>

        <span>
          {members.devices.length}{' '}
          приборов
        </span>

        <span>
          {members.floorHeatingZones
            .length}{' '}
          зон ТП
        </span>
      </div>

      <div className="ee-circuit-load">
        <span>
          Учтённая мощность
        </span>

        <strong>
          {members.knownPowerW
            .toLocaleString(
              'ru-RU'
            )}{' '}
          Вт
        </strong>

        <small>
          Расчётная: {members.demandPowerW.toLocaleString('ru-RU', { maximumFractionDigits: 0 })} Вт · {members.designCurrentA.toLocaleString('ru-RU', { maximumFractionDigits: 1 })} А
        </small>
        <small>
          Кабель: {members.geometricCableLengthM.toLocaleString('ru-RU', { maximumFractionDigits: 1 })} м по трассе · {members.installedCableLengthM.toLocaleString('ru-RU', { maximumFractionDigits: 1 })} м с запасом
        </small>
      </div>

      <div className="pe-fields-grid">
        <label className="pe-field"><span>Фаза</span><select name="phase" defaultValue={circuit.phase || 'L1'}><option value="L1">L1</option><option value="L2">L2</option><option value="L3">L3</option><option value="three">3 фазы</option></select></label>
        <label className="pe-field"><span>Напряжение, В</span><input name="voltageV" type="number" min="100" max="1000" defaultValue={circuit.voltageV || 230}/></label>
      </div>
      <div className="pe-fields-grid">
        <label className="pe-field"><span>Позиция в щите</span><input name="panelPosition" type="number" min="1" max="1000" step="1" defaultValue={circuit.panelPosition ?? ''}/></label>
        <label className="pe-field"><span>Модулей DIN</span><input name="modules" type="number" min="1" max="12" step="1" defaultValue={circuit.modules || 1}/></label>
      </div>

      <label className="pe-field">
        <span>
          Название группы
        </span>

        <input
          name="name"
          defaultValue={
            circuit.name
          }
          maxLength={160}
        />
      </label>

      <label className="pe-field">
        <span>
          Защитный аппарат
        </span>

        <select
          name="protectionType"
          defaultValue={
            circuit.protection
              ?.type ||
            'unset'
          }
        >
          {Object.entries(
            PROTECTION_TYPES
          ).map(
            ([
              value,
              label,
            ]) => (
              <option
                key={value}
                value={value}
              >
                {label}
              </option>
            )
          )}
        </select>
      </label>

      <div className="pe-fields-grid">
        <label className="pe-field">
          <span>
            Номинальный ток, А
          </span>

          <input
            name="ratedCurrentA"
            type="number"
            min="1"
            max="250"
            step="any"
            defaultValue={
              circuit.protection
                ?.ratedCurrentA ??
              ''
            }
          />
        </label>

        <label className="pe-field">
          <span>
            Полюсов
          </span>

          <input
            name="poles"
            type="number"
            min="1"
            max="4"
            step="1"
            defaultValue={
              circuit.protection
                ?.poles ??
              ''
            }
          />
        </label>
      </div>

      <div className="pe-fields-grid">
        <label className="pe-field">
          <span>
            Характеристика
          </span>

          <input
            name="characteristic"
            maxLength={16}
            placeholder="Не задана"
            defaultValue={
              circuit.protection
                ?.characteristic ||
              ''
            }
          />
        </label>

        <label className="pe-field">
          <span>
            ΔI, мА
          </span>

          <input
            name="residualCurrentMa"
            type="number"
            min="1"
            max="1000"
            step="any"
            defaultValue={
              circuit.protection
                ?.residualCurrentMa ??
              ''
            }
          />
        </label>
      </div>

      <button
        className="vw-button vw-button-primary"
        type="submit"
      >
        Сохранить группу
      </button>

      <div
        className={
          'ee-circuit-issues ' +
          (
            issues.length
              ? 'has-issues'
              : 'is-ready'
          )
        }
      >
        <strong>
          {issues.length
            ? `${issues.length} замечаний`
            : 'Данные группы заполнены'}
        </strong>

        {issues.map(
          issue => (
            <p key={issue}>
              {issue}
            </p>
          )
        )}
      </div>

      <button
        className="ee-circuit-remove"
        type="button"
        onClick={
          () =>
            apply(
              () =>
                removeElectricalCircuit(
                  project,
                  circuit.id
                )
            )
        }
      >
        Удалить группу из щита
      </button>
    </form>
  );
}


export default function ElectricalCircuitPanel({
  project,
  apply,
  onSelectRoute,
}) {
  const circuits =
    project.electricalCircuits ||
    [];

  const rootRoutes =
    (
      project.routes ||
      []
    ).filter(
      route =>
        route.origin ===
          'user' &&
        route.kind ===
          'cable' &&
        project.devices.some(
          device =>
            device.id ===
              route.sourceId &&
            device.type ===
              'panel'
        )
    );

  const knownRoots =
    new Set(
      circuits.map(
        circuit =>
          circuit.rootRouteId
      )
    );

  const orphanRoots =
    rootRoutes.filter(
      route =>
        !knownRoots.has(
          route.id
        )
    );

  const panelAudits = (project.devices || [])
    .filter(device => device.type === 'panel')
    .map(panel => electricalPanelAudit(project, panel));

  return (
    <section className="ee-circuit-panel">
      <div className="ee-circuit-panel-title">
        <div>
          <span>
            Щит и распределение
          </span>

          <h3>
            Электрические группы
          </h3>
        </div>

        <strong>
          {circuits.length}
        </strong>
      </div>

      <p className="pe-hint">
        Группа — логическая цепь от
        щита. Кабельные линии остаются
        физическими трассами. Номиналы
        защиты здесь не подбираются
        автоматически: вводятся
        проектные значения.
      </p>

      {panelAudits.map(audit => (
        <div className={`ee-circuit-issues ${audit.issues.length ? 'has-issues' : 'is-ready'}`} key={audit.panel.id}>
          <strong>{audit.panel.name} · {audit.occupiedModules} DIN-мод.</strong>
          <p>
            Расчётная нагрузка: L1 {Math.round(audit.phaseDemandW.L1).toLocaleString('ru-RU')} Вт · L2 {Math.round(audit.phaseDemandW.L2).toLocaleString('ru-RU')} Вт · L3 {Math.round(audit.phaseDemandW.L3).toLocaleString('ru-RU')} Вт
          </p>
          <p>Отклонение от средней нагрузки фаз: {audit.phaseImbalancePercent.toLocaleString('ru-RU', { maximumFractionDigits: 0 })}%.</p>
          {audit.issues.map(issue => <p key={issue}>{issue}</p>)}
          {!audit.issues.length && <p>Позиции групп в щите не пересекаются, все отходящие линии оформлены.</p>}
          <DinRail audit={audit} onSelectRoute={onSelectRoute} />
        </div>
      ))}

      {orphanRoots.length >
        0 && (
        <div className="ee-circuit-orphans">
          <strong>
            Линии от щита без группы
          </strong>

          {orphanRoots.map(
            route => (
              <button
                type="button"
                key={route.id}
                onClick={
                  () =>
                    apply(
                      () =>
                        createElectricalCircuit(
                          project,
                          {
                            id:
                              'circuit-' +
                              route.id,

                            rootRouteId:
                              route.id,

                            name:
                              route.name ||
                              'Электрическая группа',
                          }
                        )
                    )
                }
              >
                <span>
                  {route.name ||
                    route.id}
                </span>

                <small>
                  Создать группу
                </small>
              </button>
            )
          )}
        </div>
      )}

      {!circuits.length &&
        !orphanRoots.length && (
        <div className="ee-circuit-empty">
          Сначала проведите питающую
          линию непосредственно от
          щита.
        </div>
      )}

      {circuits.map(
        circuit => (
          <CircuitForm
            key={
              circuit.id
            }
            circuit={
              circuit
            }
            project={
              project
            }
            apply={
              apply
            }
            onSelectRoute={
              onSelectRoute
            }
          />
        )
      )}
    </section>
  );
}
