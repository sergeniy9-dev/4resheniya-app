import {
  ELECTRIC_HEATING_TYPES,
  HEATING_TYPES,
  editFloorHeatingZone,
} from './floorHeating.js';

import {
  floorHeatingZoneElectricalState,
} from './electricalCircuitModel.js';


const powerValue = data => {
  const raw =
    String(
      data.get(
        'powerW'
      ) ??
      ''
    ).trim();

  if (!raw) {
    return null;
  }

  return Number(raw);
};


function HeatingZoneCard({
  zone,
  project,
  apply,
  selected,
  onSelect,
}) {
  const state =
    floorHeatingZoneElectricalState(
      project,
      zone
    );

  const thermostats =
    (
      project.devices ||
      []
    ).filter(
      device =>
        device.type ===
        'thermostat'
    );

  return (
    <form
      className={
        'ee-heating-card' +
        (
          selected
            ? ' is-selected'
            : ''
        )
      }
      key={
        JSON.stringify([
          zone.id,
          zone.controllerDeviceId,
          zone.power,
        ])
      }
      onSubmit={
        event => {
          event.preventDefault();

          const data =
            new FormData(
              event.currentTarget
            );

          const controller =
            String(
              data.get(
                'controllerDeviceId'
              ) ??
              ''
            ).trim();

          apply(
            () =>
              editFloorHeatingZone(
                project,
                zone.id,
                {
                  controllerDeviceId:
                    controller ||
                    null,

                  power: {
                    basis:
                      'declared',

                    valueW:
                      powerValue(
                        data
                      ),
                  },
                }
              )
          );
        }
      }
    >
      <div className="ee-heating-heading">
        <div>
          <span>
            Нагревательная зона · {HEATING_TYPES[zone.type]}
          </span>

          <strong>
            {zone.name}
          </strong>
        </div>

        <button
          type="button"
          onClick={
            () =>
              onSelect(
                zone.id
              )
          }
        >
          На плане
        </button>
      </div>

      <div className="ee-heating-chain">
        <span>
          Зона
        </span>

        <b>→</b>

        <span>
          {state.controller
            ?.name ||
            'терморегулятор не назначен'}
        </span>

        <b>→</b>

        <span>
          {state.circuit
            ?.name ||
            'группа не определена'}
        </span>
      </div>

      <label className="pe-field">
        <span>
          Терморегулятор
        </span>

        <select
          name="controllerDeviceId"
          defaultValue={
            zone.controllerDeviceId ||
            ''
          }
        >
          <option value="">
            Не назначен
          </option>

          {thermostats.map(
            thermostat => (
              <option
                key={
                  thermostat.id
                }
                value={
                  thermostat.id
                }
              >
                {thermostat.name}
              </option>
            )
          )}
        </select>
      </label>

      <label className="pe-field">
        <span>
          Мощность зоны, Вт
        </span>

        <input
          name="powerW"
          type="number"
          min="1"
          max="100000"
          step="any"
          placeholder="По проекту / паспорту"
          defaultValue={
            zone.power
              ?.valueW ??
            ''
          }
        />
      </label>

      <button
        type="submit"
        className="vw-button vw-button-primary"
      >
        Сохранить электрику зоны
      </button>

      {!thermostats.length && (
        <p className="pe-hint">
          В проекте пока нет
          терморегулятора. Добавьте его
          инструментом
          «Терморегулятор» на плане
          электрики.
        </p>
      )}

      <div
        className={
          'ee-heating-issues ' +
          (
            state.issues.length
              ? 'has-issues'
              : 'is-ready'
          )
        }
      >
        <strong>
          {state.issues.length
            ? `${state.issues.length} замечаний`
            : 'Цепочка зоны собрана'}
        </strong>

        {state.issues.map(
          issue => (
            <p key={issue}>
              {issue}
            </p>
          )
        )}
      </div>
    </form>
  );
}


export default function ElectricalHeatingPanel({
  project,
  apply,
  selectedZoneId,
  onSelectZone,
}) {
  const zones =
    (
      project
        .floorHeatingZones ||
      []
    ).filter(
      zone =>
        ELECTRIC_HEATING_TYPES.has(
          zone.type
        )
    );

  return (
    <section className="ee-heating-panel">
      <div className="ee-heating-panel-title">
        <div>
          <span>
            Электрическое отопление
          </span>

          <h3>
            Тёплый пол
          </h3>
        </div>

        <strong>
          {zones.length}
        </strong>
      </div>

      <p className="pe-hint">
        Это параметры выбранной зоны тёплого пола, а не обычной кабельной линии. Здесь зона связывается с
        физическим терморегулятором.
        Питающая группа определяется
        по реальной кабельной цепочке
        терморегулятора до щита.
      </p>

      {!zones.length && (
        <div className="ee-heating-empty">
          Электрических зон тёплого
          пола пока нет. Создайте
          кабель или нагревательный
          мат в инспекторе пола.
        </div>
      )}

      {zones.map(
        zone => (
          <HeatingZoneCard
            key={zone.id}
            zone={zone}
            project={project}
            apply={apply}
            selected={
              selectedZoneId ===
              zone.id
            }
            onSelect={
              onSelectZone
            }
          />
        )
      )}
    </section>
  );
}
