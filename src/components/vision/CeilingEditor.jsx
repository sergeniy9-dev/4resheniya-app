import { isEditingTarget, isDeleteKey, isRedoShortcut, isUndoShortcut } from './editorKeyboard.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Layers3,
  Lightbulb,
  Plus,
  Trash2,
  Undo2,
  Redo2,
  X,
} from 'lucide-react';

import DrawingUnderlay from './DrawingUnderlay.jsx';
import { identifyRooms } from './roomIdentity.js';
import DragPreview from './DragPreview.jsx';
import InteractionFeedback from './InteractionFeedback.jsx';
import PlanNavigation from './PlanNavigation.jsx';
import PlanOpenings2D from './PlanOpenings2D.jsx';
import CeilingZonePreview from './CeilingZonePreview.jsx';
import LevelChangeReview from './LevelChangeReview.jsx';
import { ceilingLevelReview } from './levelChangeReview.js';
import { applyCeilingLights } from './ceilingLightRelocation.js';
import { applyCeilingVentilation } from './ceilingVentRelocation.js';
import { useElementDrag } from './useElementDrag';
import { usePlanViewport } from './usePlanViewport';
import { eventToPlan, normalizeMeters } from './planCoordinates.js';
import {
  INTERACTION_STATUS,
  interactionResult,
} from './interactionCore.js';
import { snapPointToWallFaces } from './snapEngine.js';

import {
  CEILING_MOUNT_BASES,
  CEILING_MOUNT_KINDS,
  CEILING_STAGES,
  CEILING_STATUS,
  CEILING_TYPES,
  ceilingAssemblyMetrics,
  ceilingContainsPoint,
  clearCeilingAssemblyInnerContour,
  ceilingContour,
  ceilingArea,
  updateCeilingStage,
  ceilingSummary,
  ceilingUsesDrywall,
  insertCeilingContourVertex,
  moveCeilingContourVertex,
  removeCeilingContourVertex,
  replaceCeilingContour,
  ceilingUsesStretch,
  newCeiling,
  newCeilingMount,
  patchCeilingRectangle,
  setCeilingAssemblyInnerContour,
  setCeilingAssemblyInnerRectangle,
  moveCeilingAssemblyInnerVertex,
  validateCeilings,
} from './ceilingSystem.js';

import './CeilingEditor.css';

const fmt = value =>
  Number(value || 0).toLocaleString('ru-RU', {
    maximumFractionDigits: 2,
  });

const stageLabels = Object.fromEntries(CEILING_STAGES);

function Field({
  label,
  name,
  value,
  numeric = false,
  min = 0,
  max = 3000,
  step = 'any',
  required = false,
}) {
  return (
    <label className="pe-field">
      <span>{label}</span>
      <input
        name={name}
        defaultValue={value}
        type={numeric ? 'number' : 'text'}
        min={numeric ? min : undefined}
        max={numeric ? max : undefined}
        step={numeric ? step : undefined}
        maxLength={160}
        required={required}
      />
    </label>
  );
}

function TextArea({ label, name, value }) {
  return (
    <label className="pe-field">
      <span>{label}</span>
      <textarea
        name={name}
        defaultValue={value}
        maxLength={2000}
        rows={3}
      />
    </label>
  );
}

function SelectField({
  label,
  name,
  value,
  children,
}) {
  return (
    <label className="pe-field">
      <span>{label}</span>
      <select
        name={name}
        defaultValue={value}
      >
        {children}
      </select>
    </label>
  );
}

function ZoneForm({
  ceiling,
  applyPatch,
}) {
  // CEILING_HEIGHT_CONTROL_V1
  //
  // User edits ceiling elevation in millimetres.
  // Internal model remains metres on the 1 mm grid.
  const shiftBottom =
    deltaMm => {
      const nextBottom =
        Math.round(
          (
            ceiling.bottom +
            deltaMm / 1000
          ) *
            1000
        ) /
        1000;

      applyPatch({
        bottom:
          nextBottom,
      });
    };
  return (
    <form
      key={[
        ceiling.id,
        ceiling.type,
        ceiling.x,
        ceiling.z,
        ceiling.width,
        ceiling.depth,
        ceiling.bottom,
      ].join(':')}
      className="pe-form"
      onSubmit={event => {
        event.preventDefault();

        const data =
          new FormData(
            event.currentTarget
          );

        applyPatch({
          name: data.get('name'),
          type: data.get('type'),
          x: Number(data.get('x')),
          z: Number(data.get('z')),
          width: Number(
            data.get('width')
          ),
          depth: Number(
            data.get('depth')
          ),
          bottom:
            Number(
              data.get(
                'bottomMm'
              )
            ) /
            1000,
        });
      }}
    >
      <h3>Зона потолка</h3>

      <Field
        label="Название"
        name="name"
        value={ceiling.name}
      />

      <SelectField
        label="Тип системы"
        name="type"
        value={ceiling.type}
      >
        {Object.entries(
          CEILING_TYPES
        ).map(
          ([id, label]) => (
            <option
              value={id}
              key={id}
            >
              {label}
            </option>
          )
        )}
      </SelectField>

      <div className="pe-fields-grid">
        <Field
          numeric
          required
          label="X, м"
          name="x"
          value={ceiling.x}
          max={100}
        />

        <Field
          numeric
          required
          label="Z, м"
          name="z"
          value={ceiling.z}
          max={100}
        />
      </div>

      <div className="pe-fields-grid">
        <Field
          numeric
          required
          label="Ширина, м"
          name="width"
          value={ceiling.width}
          min={0.1}
          max={100}
        />

        <Field
          numeric
          required
          label="Глубина, м"
          name="depth"
          value={ceiling.depth}
          min={0.1}
          max={100}
        />
      </div>

      <Field
        numeric
        required
        label="Чистовая отметка, мм"
        name="bottomMm"
        value={
          Math.round(
            ceiling.bottom *
              1000
          )
        }
        min={100}
        max={6000}
        step={1}
      />

      <div className="ce-subtitle">
        Быстрая корректировка
      </div>

      <div className="pe-fields-grid">
        <button
          type="button"
          className="vw-button"
          onClick={() =>
            shiftBottom(5)
          }
        >
          ↑ 5 мм
        </button>

        <button
          type="button"
          className="vw-button"
          onClick={() =>
            shiftBottom(-5)
          }
        >
          ↓ 5 мм
        </button>
      </div>

      <div className="pe-fields-grid">
        <button
          type="button"
          className="vw-button"
          onClick={() =>
            shiftBottom(10)
          }
        >
          ↑ 10 мм
        </button>

        <button
          type="button"
          className="vw-button"
          onClick={() =>
            shiftBottom(-10)
          }
        >
          ↓ 10 мм
        </button>
      </div>

      <div className="pe-fields-grid">
        <button
          type="button"
          className="vw-button"
          onClick={() =>
            shiftBottom(50)
          }
        >
          ↑ 50 мм
        </button>

        <button
          type="button"
          className="vw-button"
          onClick={() =>
            shiftBottom(-50)
          }
        >
          ↓ 50 мм
        </button>
      </div>

      <p className="vw-field-hint">
        ↑ поднимает чистовую плоскость
        потолка, ↓ опускает её.
        Быстрые шаги: 5, 10 и 50 мм.
        Точную отметку можно ввести
        вручную с шагом 1 мм.
      </p>

      <button
        type="submit"
        className="vw-button vw-button-primary"
      >
        Применить геометрию
      </button>
    </form>
  );
}

function DrywallForm({
  ceiling,
  applyPatch,
}) {
  return (
    <>
      <form
        key={
          'drywall:' +
          ceiling.id +
          ':' +
          ceiling.profile +
          ':' +
          ceiling.mainStepMm
        }
        className="pe-form"
        onSubmit={event => {
          event.preventDefault();

          const data =
            new FormData(
              event.currentTarget
            );

          applyPatch({
            direction:
              data.get(
                'direction'
              ),

            frameLevels:
              Number(
                data.get(
                  'frameLevels'
                )
              ),

            profileHeightMm:
              Number(
                data.get(
                  'profileHeightMm'
                )
              ),

            profile:
              data.get('profile'),

            hanger:
              data.get('hanger'),

            anchor:
              data.get('anchor'),

            connector:
              data.get(
                'connector'
              ),

            base:
              data.get('base'),

            source:
              data.get('source'),

            nodes:
              data.get('nodes'),

            mainStepMm:
              Number(
                data.get(
                  'mainStepMm'
                )
              ),

            crossStepMm:
              Number(
                data.get(
                  'crossStepMm'
                )
              ),

            hangerStepMm:
              Number(
                data.get(
                  'hangerStepMm'
                )
              ),

            edgeMm:
              Number(
                data.get(
                  'edgeMm'
                )
              ),

            maxMainStepMm:
              Number(
                data.get(
                  'maxMainStepMm'
                )
              ),

            maxCrossStepMm:
              Number(
                data.get(
                  'maxCrossStepMm'
                )
              ),

            maxHangerStepMm:
              Number(
                data.get(
                  'maxHangerStepMm'
                )
              ),

            maxEdgeMm:
              Number(
                data.get(
                  'maxEdgeMm'
                )
              ),

            maxLayers:
              Number(
                data.get(
                  'maxLayers'
                )
              ),

            maxMass:
              Number(
                data.get(
                  'maxMass'
                )
              ),

            extraLoad:
              Number(
                data.get(
                  'extraLoad'
                )
              ),
          });
        }}
      >
        <h3>Конструкция ГКЛ</h3>

        <Field
          label="Основание"
          name="base"
          value={ceiling.base}
        />

        <Field
          label="Профиль / система"
          name="profile"
          value={ceiling.profile}
        />

        <Field
          label="Подвес"
          name="hanger"
          value={ceiling.hanger}
        />

        <Field
          label="Крепление к основанию"
          name="anchor"
          value={ceiling.anchor}
        />

        <Field
          label="Соединители"
          name="connector"
          value={ceiling.connector}
        />

        <div className="pe-fields-grid">
          <SelectField
            label="Направление"
            name="direction"
            value={
              ceiling.direction
            }
          >
            <option value="x">
              По X
            </option>
            <option value="z">
              По Z
            </option>
          </SelectField>

          <SelectField
            label="Уровней каркаса"
            name="frameLevels"
            value={
              ceiling.frameLevels
            }
          >
            <option value="1">
              1
            </option>
            <option value="2">
              2
            </option>
          </SelectField>
        </div>

        <Field
          numeric
          label="Высота профиля, мм"
          name="profileHeightMm"
          value={
            ceiling.profileHeightMm
          }
          min={1}
          max={500}
        />

        <div className="ce-subtitle">
          Рабочие шаги
        </div>

        <div className="pe-fields-grid">
          <Field
            numeric
            label="Основные профили, мм"
            name="mainStepMm"
            value={
              ceiling.mainStepMm
            }
          />

          <Field
            numeric
            label="Поперечные профили, мм"
            name="crossStepMm"
            value={
              ceiling.crossStepMm
            }
          />
        </div>

        <div className="pe-fields-grid">
          <Field
            numeric
            label="Подвесы, мм"
            name="hangerStepMm"
            value={
              ceiling.hangerStepMm
            }
          />

          <Field
            numeric
            label="Отступ от края, мм"
            name="edgeMm"
            value={
              ceiling.edgeMm
            }
          />
        </div>

        <div className="ce-subtitle">
          Пределы из документации
        </div>

        <div className="pe-fields-grid">
          <Field
            numeric
            label="Макс. основной шаг"
            name="maxMainStepMm"
            value={
              ceiling.maxMainStepMm
            }
          />

          <Field
            numeric
            label="Макс. поперечный шаг"
            name="maxCrossStepMm"
            value={
              ceiling.maxCrossStepMm
            }
          />
        </div>

        <div className="pe-fields-grid">
          <Field
            numeric
            label="Макс. шаг подвесов"
            name="maxHangerStepMm"
            value={
              ceiling.maxHangerStepMm
            }
          />

          <Field
            numeric
            label="Макс. отступ"
            name="maxEdgeMm"
            value={
              ceiling.maxEdgeMm
            }
          />
        </div>

        <div className="pe-fields-grid">
          <Field
            numeric
            label="Допустимо слоёв"
            name="maxLayers"
            value={
              ceiling.maxLayers
            }
            min={0}
            max={3}
            step={1}
          />

          <Field
            numeric
            label="Допустимая нагрузка"
            name="maxMass"
            value={
              ceiling.maxMass
            }
            min={0}
            max={500}
          />
        </div>

        <Field
          numeric
          label="Дополнительная нагрузка"
          name="extraLoad"
          value={
            ceiling.extraLoad
          }
          min={0}
          max={500}
        />

        <TextArea
          label="Документ / система / страница"
          name="source"
          value={ceiling.source}
        />

        <TextArea
          label="Узлы, примыкания и доступ"
          name="nodes"
          value={ceiling.nodes}
        />

        <button
          type="submit"
          className="vw-button vw-button-primary"
        >
          Применить конструкцию
        </button>
      </form>

      <section className="ce-card">
        <div className="ce-card-heading">
          <div>
            <strong>
              Слои обшивки
            </strong>
            <small>
              {ceiling.layers.length}
            </small>
          </div>

          <button
            className="vw-button"
            disabled={
              ceiling.layers.length >=
              3
            }
            onClick={() =>
              applyPatch({
                layers: [
                  ...ceiling.layers,
                  {
                    material:
                      'ГКЛ',
                    thicknessMm:
                      12.5,
                    mass: 0,
                    screwStepMm:
                      0,
                  },
                ],
              })
            }
          >
            <Plus size={13} />
            Слой
          </button>
        </div>

        {ceiling.layers.map(
          (item, index) => (
            <form
              key={
                index +
                ':' +
                JSON.stringify(
                  item
                )
              }
              className="ce-layer"
              onSubmit={event => {
                event.preventDefault();

                const data =
                  new FormData(
                    event.currentTarget
                  );

                const layers =
                  ceiling.layers.map(
                    (
                      existing,
                      currentIndex
                    ) =>
                      currentIndex ===
                      index
                        ? {
                            material:
                              data.get(
                                'material'
                              ),
                            thicknessMm:
                              Number(
                                data.get(
                                  'thicknessMm'
                                )
                              ),
                            mass:
                              Number(
                                data.get(
                                  'mass'
                                )
                              ),
                            screwStepMm:
                              Number(
                                data.get(
                                  'screwStepMm'
                                )
                              ),
                          }
                        : existing
                  );

                applyPatch({
                  layers,
                });
              }}
            >
              <div className="ce-layer-title">
                <strong>
                  Слой {index + 1}
                </strong>

                <button
                  type="button"
                  aria-label={
                    'Удалить слой ' +
                    (index + 1)
                  }
                  disabled={
                    ceiling.layers
                      .length <= 1
                  }
                  onClick={() =>
                    applyPatch({
                      layers:
                        ceiling.layers.filter(
                          (
                            _,
                            currentIndex
                          ) =>
                            currentIndex !==
                            index
                        ),
                    })
                  }
                >
                  <Trash2
                    size={13}
                  />
                </button>
              </div>

              <Field
                label="Материал"
                name="material"
                value={
                  item.material
                }
              />

              <div className="pe-fields-grid">
                <Field
                  numeric
                  label="Толщина, мм"
                  name="thicknessMm"
                  value={
                    item.thicknessMm
                  }
                  min={1}
                  max={100}
                />

                <Field
                  numeric
                  label="Масса, кг/м²"
                  name="mass"
                  value={
                    item.mass
                  }
                  min={0}
                  max={200}
                />
              </div>

              <Field
                numeric
                label="Шаг крепежа, мм"
                name="screwStepMm"
                value={
                  item.screwStepMm
                }
                min={0}
                max={1000}
              />

              <button
                className="vw-button"
                type="submit"
              >
                Применить слой
              </button>
            </form>
          )
        )}
      </section>
    </>
  );
}

function StretchForm({
  ceiling,
  applyPatch,
}) {
  const stretch =
    ceiling.stretch;

  return (
    <form
      key={
        'stretch:' +
        ceiling.id +
        ':' +
        JSON.stringify(
          stretch
        )
      }
      className="pe-form"
      onSubmit={event => {
        event.preventDefault();

        const data =
          new FormData(
            event.currentTarget
          );

        applyPatch({
          stretch: {
            ...stretch,

            membrane:
              data.get(
                'membrane'
              ),

            manufacturer:
              data.get(
                'manufacturer'
              ),

            finish:
              data.get('finish'),

            color:
              data.get('color'),

            profile:
              data.get('profile'),

            profileMount:
              data.get(
                'profileMount'
              ),

            base:
              data.get('base'),

            source:
              data.get('source'),

            nodes:
              data.get('nodes'),

            perimeterFastenerStepMm:
              Number(
                data.get(
                  'perimeterFastenerStepMm'
                )
              ),

            maxPerimeterFastenerStepMm:
              Number(
                data.get(
                  'maxPerimeterFastenerStepMm'
                )
              ),

            membraneMassKgM2:
              Number(
                data.get(
                  'membraneMassKgM2'
                )
              ),

            maxMembraneMassKgM2:
              Number(
                data.get(
                  'maxMembraneMassKgM2'
                )
              ),
          },
        });
      }}
    >
      <h3>
        Натяжной потолок
      </h3>

      <Field
        label="Полотно / материал"
        name="membrane"
        value={
          stretch.membrane
        }
      />

      <Field
        label="Производитель / система"
        name="manufacturer"
        value={
          stretch.manufacturer
        }
      />

      <div className="pe-fields-grid">
        <Field
          label="Фактура"
          name="finish"
          value={
            stretch.finish
          }
        />

        <Field
          label="Цвет"
          name="color"
          value={
            stretch.color
          }
        />
      </div>

      <Field
        label="Профиль / багет"
        name="profile"
        value={
          stretch.profile
        }
      />

      <SelectField
        label="Куда крепится профиль"
        name="profileMount"
        value={
          stretch.profileMount
        }
      >
        <option value="wall">
          К стене
        </option>
        <option value="ceiling">
          К базовому потолку
        </option>
        <option value="mixed">
          Комбинированно
        </option>
      </SelectField>

      <Field
        label="Основание крепления"
        name="base"
        value={
          stretch.base
        }
      />

      <div className="pe-fields-grid">
        <Field
          numeric
          label="Шаг крепления, мм"
          name="perimeterFastenerStepMm"
          value={
            stretch.perimeterFastenerStepMm
          }
        />

        <Field
          numeric
          label="Макс. шаг, мм"
          name="maxPerimeterFastenerStepMm"
          value={
            stretch.maxPerimeterFastenerStepMm
          }
        />
      </div>

      <div className="pe-fields-grid">
        <Field
          numeric
          label="Масса полотна, кг/м²"
          name="membraneMassKgM2"
          value={
            stretch.membraneMassKgM2
          }
          max={100}
        />

        <Field
          numeric
          label="Допустимая масса, кг/м²"
          name="maxMembraneMassKgM2"
          value={
            stretch.maxMembraneMassKgM2
          }
          max={100}
        />
      </div>

      <TextArea
        label="Документ / система / страница"
        name="source"
        value={
          stretch.source
        }
      />

      <TextArea
        label="Ниши, проходки, примыкания, доступ"
        name="nodes"
        value={
          stretch.nodes
        }
      />

      <button
        type="submit"
        className="vw-button vw-button-primary"
      >
        Применить натяжную систему
      </button>
    </form>
  );
}


// CEILING_ASSEMBLY_CORE_V1
// CEILING_INNER_ZONE_V1
function HybridAssemblyForm({
  ceiling,
  isDrawing,
  draftCount,
  startDrawing,
  finishDrawing,
  cancelDrawing,
  clearInnerZone,
  applyExactRectangle,
}) {
  const metrics =
    ceilingAssemblyMetrics(
      ceiling
    );


  return (
    <section className="ce-card">
      <div className="ce-card-heading">
        <div>
          <strong>
            Состав комбинированного потолка
          </strong>

          <small>
            ГКЛ + натяжная зона
          </small>
        </div>
      </div>


      {metrics ? (
        <>
          <p className="pe-hint">
            <strong>
              ГКЛ часть
            </strong>
            {' · '}
            {fmt(
              metrics.drywallArea
            )}{' '}
            м²
          </p>

          <p className="pe-hint">
            <strong>
              Натяжная часть
            </strong>
            {' · '}
            {fmt(
              metrics.stretchArea
            )}{' '}
            м²
          </p>

          <p className="pe-hint">
            <strong>
              Граница стыка
            </strong>
            {' · '}
            {fmt(
              metrics.jointLength
            )}{' '}
            м
          </p>

          <p className="vw-field-hint">
            Геометрия стыка известна.
            Конкретный профиль / узел
            перехода пока: ПРОВЕРИТЬ.
          </p>
        </>
      ) : (
        <p className="vw-field-hint">
          Текущий контур потолка —
          внешняя оболочка. Задайте
          внутреннюю натяжную зону,
          чтобы VISION получил
          фактическую площадь ГКЛ,
          полотна и длину стыка.
        </p>
      )}


      <form
        key={
          'hybrid-size:' +
          ceiling.id +
          ':' +
          (
            metrics
              ?.stretchArea ||
            0
          )
        }
        className="pe-form"
        onSubmit={event => {
          event.preventDefault();

          const data =
            new FormData(
              event.currentTarget
            );

          applyExactRectangle({
            widthMm:
              Number(
                data.get(
                  'innerWidthMm'
                )
              ),

            depthMm:
              Number(
                data.get(
                  'innerDepthMm'
                )
              ),
          });
        }}
      >
        <div className="ce-subtitle">
          Точная внутренняя зона
        </div>

        <div className="pe-fields-grid">
          <Field
            numeric
            required
            label="Ширина, мм"
            name="innerWidthMm"
            value={
              metrics
                ? Math.round(
                    metrics
                      .innerBounds
                      .width *
                    1000
                  )
                : ''
            }
            min={1}
            max={100000}
            step={1}
          />

          <Field
            numeric
            required
            label="Глубина, мм"
            name="innerDepthMm"
            value={
              metrics
                ? Math.round(
                    metrics
                      .innerBounds
                      .depth *
                    1000
                  )
                : ''
            }
            min={1}
            max={100000}
            step={1}
          />
        </div>

        <button
          type="submit"
          className="vw-button"
        >
          Построить по размерам
        </button>

        <p className="vw-field-hint">
          Создаёт ровный прямоугольник.
          При повторном изменении
          сохраняется текущий центр
          внутренней зоны.
        </p>
      </form>
      {isDrawing ? (
        <>
          <p className="pe-hint">
            Точек: {draftCount}.
            Кликайте внутри внешнего
            контура. Enter или клик
            рядом с первой точкой —
            завершить. Esc — отмена.
          </p>

          <div className="pe-fields-grid">
            <button
              type="button"
              className="vw-button vw-button-primary"
              disabled={
                draftCount < 3
              }
              onClick={
                finishDrawing
              }
            >
              Завершить
            </button>

            <button
              type="button"
              className="vw-button"
              onClick={
                cancelDrawing
              }
            >
              Отмена
            </button>
          </div>
        </>
      ) : (
        <div className="pe-fields-grid">
          <button
            type="button"
            className="vw-button vw-button-primary"
            onClick={
              startDrawing
            }
          >
            {metrics
              ? 'Перерисовать внутреннюю зону'
              : 'Задать внутреннюю зону'}
          </button>

          {metrics && (
            <button
              type="button"
              className="vw-button"
              onClick={
                clearInnerZone
              }
            >
              Удалить внутреннюю зону
            </button>
          )}
        </div>
      )}
    </section>
  );
}
function MountForm({
  mount,
  project,
  applyMount,
  removeMount,
}) {
  const lights =
    project.devices.filter(
      item =>
        item.type === 'light'
    );

  return (
    <form
      key={
        mount.id +
        ':' +
        JSON.stringify(
          mount
        )
      }
      className="pe-form ce-mount-form"
      onSubmit={event => {
        event.preventDefault();

        const data =
          new FormData(
            event.currentTarget
          );

        applyMount({
          kind:
            data.get('kind'),

          name:
            data.get('name'),

          x:
            Number(
              data.get('x')
            ),

          z:
            Number(
              data.get('z')
            ),

          deviceId:
            data.get(
              'deviceId'
            ),

          routeId:
            data.get(
              'routeId'
            ),

          mountBase:
            data.get(
              'mountBase'
            ),

          support:
            data.get(
              'support'
            ),

          product:
            data.get(
              'product'
            ),

          loadKg:
            Number(
              data.get(
                'loadKg'
              )
            ),

          openingMm:
            Number(
              data.get(
                'openingMm'
              )
            ),

          source:
            data.get(
              'source'
            ),

          note:
            data.get('note'),
        });
      }}
    >
      <div className="ce-property-heading">
        <div>
          <span>
            Монтажная точка
          </span>
          <h3>
            {mount.name ||
              CEILING_MOUNT_KINDS[
                mount.kind
              ]}
          </h3>
        </div>

        <button
          type="button"
          className="ce-icon-delete"
          aria-label="Удалить монтажную точку"
          onClick={removeMount}
        >
          <Trash2 size={14} />
        </button>
      </div>

      <SelectField
        label="Тип элемента"
        name="kind"
        value={mount.kind}
      >
        {Object.entries(
          CEILING_MOUNT_KINDS
        ).map(
          ([id, label]) => (
            <option
              value={id}
              key={id}
            >
              {label}
            </option>
          )
        )}
      </SelectField>

      <Field
        label="Название"
        name="name"
        value={mount.name}
      />

      <div className="pe-fields-grid">
        <Field
          numeric
          label="X, м"
          name="x"
          value={mount.x}
          max={100}
        />

        <Field
          numeric
          label="Z, м"
          name="z"
          value={mount.z}
          max={100}
        />
      </div>

      <SelectField
        label="Основание крепления"
        name="mountBase"
        value={
          mount.mountBase
        }
      >
        {Object.entries(
          CEILING_MOUNT_BASES
        ).map(
          ([id, label]) => (
            <option
              value={id}
              key={id}
            >
              {label}
            </option>
          )
        )}
      </SelectField>

      <Field
        label="Закладная / платформа / крепёж"
        name="support"
        value={
          mount.support
        }
      />

      <Field
        label="Изделие / модель"
        name="product"
        value={
          mount.product
        }
      />

      <div className="pe-fields-grid">
        <Field
          numeric
          label="Нагрузка, кг"
          name="loadKg"
          value={
            mount.loadKg
          }
          max={1000}
        />

        <Field
          numeric
          label="Отверстие, мм"
          name="openingMm"
          value={
            mount.openingMm
          }
          max={3000}
        />
      </div>

      <SelectField
        label="Связанный светильник"
        name="deviceId"
        value={
          mount.deviceId
        }
      >
        <option value="">
          Не связан
        </option>

        {lights.map(
          device => (
            <option
              value={device.id}
              key={device.id}
            >
              {device.name}
            </option>
          )
        )}
      </SelectField>

      <SelectField
        label="Связанная трасса"
        name="routeId"
        value={
          mount.routeId
        }
      >
        <option value="">
          Не связана
        </option>

        {project.routes.map(
          route => (
            <option
              value={route.id}
              key={route.id}
            >
              {route.name}
            </option>
          )
        )}
      </SelectField>

      <TextArea
        label="Монтажный узел / источник"
        name="source"
        value={
          mount.source
        }
      />

      <TextArea
        label="Примечание"
        name="note"
        value={mount.note}
      />

      <button
        type="submit"
        className="vw-button vw-button-primary"
      >
        Применить монтажную точку
      </button>
    </form>
  );
}


// CEILING_MAGNETIC_FIT_V1
//
// Ceiling vertices prefer the canonical INNER ROOM contour.
// This keeps ceiling geometry attached to the same exact
// room boundary used by the room geometry engine.
function snapPointToRoomContours({
  svg,
  point,
  rooms,
  cornerDistancePx = 20,
  edgeDistancePx = 18,
}) {
  const matrix =
    svg?.getScreenCTM?.();


  if (
    !matrix ||
    !point ||
    !Number.isFinite(point.x) ||
    !Number.isFinite(point.z) ||
    !Array.isArray(rooms)
  ) {
    return null;
  }


  const toScreen =
    modelPoint => {
      const value =
        svg.createSVGPoint();

      value.x =
        modelPoint.x;

      value.y =
        modelPoint.z;

      return value.matrixTransform(
        matrix
      );
    };


  const sourceScreen =
    toScreen(point);


  let cornerBest =
    null;


  for (const room of rooms) {
    const contour =
      Array.isArray(room?.contour)
        ? room.contour
        : [];


    for (
      let index = 0;
      index < contour.length;
      index++
    ) {
      const vertex =
        contour[index];

      const targetScreen =
        toScreen(vertex);

      const distancePx =
        Math.hypot(
          targetScreen.x -
            sourceScreen.x,

          targetScreen.y -
            sourceScreen.y
        );


      if (
        distancePx >
          cornerDistancePx ||
        (
          cornerBest &&
          distancePx >=
            cornerBest.distancePx
        )
      ) {
        continue;
      }


      cornerBest = {
        point: {
          x:
            normalizeMeters(
              vertex.x
            ),

          z:
            normalizeMeters(
              vertex.z
            ),
        },

        label:
          'УГОЛ ПОМЕЩЕНИЯ',

        type:
          'room-corner',

        roomId:
          room.id,

        distancePx,
      };
    }
  }


  if (cornerBest) {
    return cornerBest;
  }


  let edgeBest =
    null;


  for (const room of rooms) {
    const contour =
      Array.isArray(room?.contour)
        ? room.contour
        : [];


    for (
      let index = 0;
      index < contour.length;
      index++
    ) {
      const a =
        contour[index];

      const b =
        contour[
          (
            index +
            1
          ) %
          contour.length
        ];


      const dx =
        b.x -
        a.x;

      const dz =
        b.z -
        a.z;

      const length2 =
        dx * dx +
        dz * dz;


      if (
        length2 <=
        1e-12
      ) {
        continue;
      }


      const t =
        Math.max(
          0,
          Math.min(
            1,
            (
              (
                point.x -
                a.x
              ) *
                dx +
              (
                point.z -
                a.z
              ) *
                dz
            ) /
              length2
          )
        );


      const projected = {
        x:
          a.x +
          dx * t,

        z:
          a.z +
          dz * t,
      };


      const targetScreen =
        toScreen(
          projected
        );

      const distancePx =
        Math.hypot(
          targetScreen.x -
            sourceScreen.x,

          targetScreen.y -
            sourceScreen.y
        );


      if (
        distancePx >
          edgeDistancePx ||
        (
          edgeBest &&
          distancePx >=
            edgeBest.distancePx
        )
      ) {
        continue;
      }


      edgeBest = {
        point: {
          x:
            normalizeMeters(
              projected.x
            ),

          z:
            normalizeMeters(
              projected.z
            ),
        },

        label:
          'ГРАНЬ ПОМЕЩЕНИЯ',

        type:
          'room-edge',

        roomId:
          room.id,

        edgeIndex:
          index,

        distancePx,
      };
    }
  }


  return edgeBest;
}
export default function CeilingEditor({
  plan,
  project,
  onChange,
  onClose,
  guide,
  onOpenLevelIssue,
}) {
  const ceilings =
    project.ceilings || [];
  const [levelReview,setLevelReview] = useState(null);

  const roomTopology =
    useMemo(
      () =>
        identifyRooms(
          project.geometry,
          project.roomRegistry ||
            []
        ),
      [
        project.geometry,
        project.roomRegistry,
      ]
    );

  const [
    fitRoomId,
    setFitRoomId,
  ] = useState('');

  const activeFitRoomId =
    roomTopology.rooms.some(
      room =>
        room.id ===
        fitRoomId
    )
      ? fitRoomId
      : (
          roomTopology.rooms[0]
            ?.id ||
          ''
        );

  const [selection, setSelection] =
    useState(
      ceilings[0]?.id || null
    );

  const [
    selectedMountId,
    setSelectedMountId,
  ] = useState(null);

  const [
    selectedVertex,
    setSelectedVertex,
  ] = useState(null);

  const [
    innerZoneDraft,
    setInnerZoneDraft,
  ] = useState(null);
  const [
    mountKind,
    setMountKind,
  ] = useState('light');


  // CEILING_PRECISION_UNDO_V1
  //
  // Ceiling changes have their own history.
  // Plan geometry history remains independent.
  const [
    ceilingHistory,
    setCeilingHistory,
  ] = useState({
    past: [],
    future: [],
  });
  const [error, setError] =
    useState('');

  const svg = useRef(null);
  const dialog = useRef(null);

  const ceilingFitPoints =
    ceilings.flatMap(item => [
      [item.x, item.z],
      [
        item.x + item.width,
        item.z + item.depth,
      ],
      ...(item.mounts || []).map(
        point => [
          point.x,
          point.z,
        ]
      ),
    ]);

  const viewport =
    usePlanViewport(
      svg,
      plan,
      project.routes,
      project.devices,
      ceilingFitPoints
    );

  const elementDrag =
    useElementDrag(svg);

  const ceilingVertexInteraction =
    (
      item,
      vertexIndex,
      point,
      snap = null
    ) => {
      const source =
        ceilingContour(
          item
        )[vertexIndex];

      try {
        const candidate =
          moveCeilingContourVertex(
            item,
            vertexIndex,
            point
          );

        /*
         * Same structural validator as commit.
         * Green means the operation is accepted
         * by the model, not normative approval.
         */
        const validated =
          validateCeilings(
            ceilings.map(
              current =>
                current.id ===
                item.id
                  ? candidate
                  : current
            )
          );

        const next =
          validated.find(
            current =>
              current.id ===
              item.id
          );

        if (!next) {
          throw Error(
            'Потолочная зона не найдена.'
          );
        }

        const vertex =
          ceilingContour(next).find(vertex => vertex.id === source.id);

        return {
          ceiling:
            next,

          source,

          vertex,

          feedback:
            interactionResult(
              INTERACTION_STATUS.VALID,
              {
                label:
                  (snap?.label || 'ВЕРШИНА') + ' · X ' +
                  Math.round(
                    vertex.x *
                    1000
                  ) +
                  ' · Z ' +
                  Math.round(
                    vertex.z *
                    1000
                  ) +
                  ' мм',

                commitAllowed:
                  true,

                targetId:
                  item.id,

                target:
                  vertex,
              }
            ),
        };
      } catch (cause) {
        const vertex = {
          x:
            Number.isFinite(
              point?.x
            )
              ? normalizeMeters(
                  point.x
                )
              : source.x,

          z:
            Number.isFinite(
              point?.z
            )
              ? normalizeMeters(
                  point.z
                )
              : source.z,
        };

        return {
          ceiling:
            null,

          source,

          vertex,

          feedback:
            interactionResult(
              INTERACTION_STATUS.INVALID,
              {
                label:
                  'НЕЛЬЗЯ',

                reason:
                  cause instanceof Error
                    ? cause.message
                    : 'Вершину нельзя переместить сюда.',

                commitAllowed:
                  false,

                targetId:
                  item.id,

                target:
                  vertex,
              }
            ),
        };
      }
    };

  const ceilingVertexPreview =
    elementDrag.preview
      ?.shape
      ?.kind ===
      'ceiling-vertex'
        ? (() => {
            const shape =
              elementDrag.preview
                .shape;

            const item =
              ceilings.find(
                current =>
                  current.id ===
                  shape.ceilingId
              );

            if (!item) {
              return null;
            }

            return {
              ceilingId:
                item.id,

              vertexIndex:
                shape.vertexIndex,

              ...ceilingVertexInteraction(
                item,
                shape.vertexIndex,
                elementDrag.preview
                  .point,
                elementDrag.preview
                  .snap
              ),
            };
          })()
        : null;

  // CEILING_INNER_DIRECT_EDIT_V1
  const innerZoneVertexInteraction =
    (
      item,
      vertexIndex,
      point
    ) => {
      const source =
        item.assembly
          ?.geometry
          ?.innerContour
          ?.[vertexIndex];


      if (!source) {
        return {
          ceiling:
            null,

          source:
            point,

          vertex:
            point,

          feedback:
            interactionResult(
              INTERACTION_STATUS.INVALID,
              {
                label:
                  'НЕЛЬЗЯ',

                reason:
                  'Вершина внутренней зоны не найдена.',

                commitAllowed:
                  false,
              }
            ),
        };
      }


      try {
        const candidate =
          moveCeilingAssemblyInnerVertex(
            item,
            vertexIndex,
            point
          );


        const vertex =
          candidate.assembly
            .geometry
            .innerContour[
              vertexIndex
            ];


        return {
          ceiling:
            candidate,

          source,

          vertex,

          feedback:
            interactionResult(
              INTERACTION_STATUS.VALID,
              {
                label:
                  'ВЕРШИНА',

                reason:
                  '',

                commitAllowed:
                  true,

                targetId:
                  item.id,

                target:
                  vertex,
              }
            ),
        };
      } catch (cause) {
        const vertex = {
          x:
            Number.isFinite(
              point?.x
            )
              ? normalizeMeters(
                  point.x
                )
              : source.x,

          z:
            Number.isFinite(
              point?.z
            )
              ? normalizeMeters(
                  point.z
                )
              : source.z,
        };


        return {
          ceiling:
            null,

          source,

          vertex,

          feedback:
            interactionResult(
              INTERACTION_STATUS.INVALID,
              {
                label:
                  'НЕЛЬЗЯ',

                reason:
                  cause instanceof Error
                    ? cause.message
                    : 'Вершину нельзя переместить сюда.',

                commitAllowed:
                  false,

                targetId:
                  item.id,

                target:
                  vertex,
              }
            ),
        };
      }
    };


  const innerZoneVertexPreview =
    elementDrag.preview
      ?.shape
      ?.kind ===
      'ceiling-inner-vertex'
        ? (() => {
            const shape =
              elementDrag.preview
                .shape;

            const item =
              ceilings.find(
                current =>
                  current.id ===
                  shape.ceilingId
              );


            if (!item) {
              return null;
            }


            return {
              ceilingId:
                item.id,

              vertexIndex:
                shape.vertexIndex,

              ...innerZoneVertexInteraction(
                item,
                shape.vertexIndex,
                elementDrag.preview
                  .point
              ),
            };
          })()
        : null;
  const ceiling =
    ceilings.find(
      item =>
        item.id === selection
    ) || null;

  const mount =
    ceiling?.mounts.find(
      item =>
        item.id ===
        selectedMountId
    ) || null;

  const summary =
    useMemo(
      () =>
        ceiling
          ? ceilingSummary(
              ceiling,
              project
            )
          : null,
      [ceiling, project]
    );

  useEffect(() => {
    const previous =
      document.activeElement;

    dialog.current
      ?.querySelector('button')
      ?.focus();

    return () => {
      if (
        previous?.isConnected
      ) {
        previous.focus();
      }
    };
  }, []);

  useEffect(() => {
    if (
      selection &&
      !ceilings.some(
        item =>
          item.id ===
          selection
      )
    ) {
      setSelection(
        ceilings[0]?.id ||
          null
      );
      setSelectedMountId(
        null
      );
    }
  }, [
    ceilings,
    selection,
  ]);

  const commitCeilings = (validated,engineering=null) => {
    const before={ceilings},after={ceilings:validated};
    for (const key of ['devices','routes','equipment','climate']) {
      if (engineering&&engineering[key]!==project[key]) {
        before[key]=project[key];
        after[key]=engineering[key];
      }
    }
    onChange(after);
    setCeilingHistory(current=>({past:[...current.past,{before,after}].slice(-50),future:[]}));
    setError('');
  };
  const buildLevelReview=validated=>({
    entries:ceilingLevelReview(project,validated),ceilings:validated,base:ceilings,geometry:project.geometry,
    routes:project.routes,devices:project.devices,surfaceFinishes:project.surfaceFinishes,
    equipment:project.equipment,climate:project.climate,
  });

  const apply =
    nextCeilings => {
      try {
        const validated =
          validateCeilings(
            nextCeilings
          );

        const review=buildLevelReview(validated);
        if (review.entries.length) setLevelReview(review);
        else commitCeilings(validated);
        return true;
      } catch (cause) {
        setError(
          cause.message
        );

        return false;
      }
    };

  const restoreCeilingsFromHistory =
    (next,expected) => {
      try {
        const fingerprint=value=>JSON.stringify(value,(_,entry)=>entry&&typeof entry==='object'&&!Array.isArray(entry)
          ? Object.fromEntries(Object.keys(entry).sort().map(key=>[key,entry[key]])) : entry);
        if (Object.entries(expected).some(([key,value])=>fingerprint(key==='ceilings'?ceilings:project[key])!==fingerprint(value))) {
          throw Error('Потолок или связанные линии изменились после этой операции.');
        }
        onChange({...next,ceilings:validateCeilings(next.ceilings)});

        elementDrag.cancel();

        setSelectedMountId(
          null
        );

        setSelectedVertex(
          null
        );

        setError('');

        return true;
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : 'Не удалось восстановить состояние потолков.'
        );

        return false;
      }
    };


  const undoCeilings =
    () => {
      /*
       * During inner-zone drawing Ctrl+Z first removes
       * the last draft point. It must not unexpectedly
       * alter the committed project behind the draft.
       */
      if (
        innerZoneDraft !==
        null
      ) {
        if (
          innerZoneDraft.length
        ) {
          setInnerZoneDraft(
            current =>
              current.slice(
                0,
                -1
              )
          );

          setError('');
        }

        return;
      }


      if (
        !ceilingHistory
          .past.length
      ) {
        return;
      }


      const previous =
        ceilingHistory
          .past
          .at(-1);


      if (
        !restoreCeilingsFromHistory(
          previous.before, previous.after
        )
      ) {
        return;
      }


      setCeilingHistory(
        current => ({
          past:
            current.past.slice(
              0,
              -1
            ),

          future: [
            previous,
            ...current.future,
          ].slice(
            0,
            50
          ),
        })
      );
    };


  const redoCeilings =
    () => {
      if (
        innerZoneDraft !==
          null ||
        !ceilingHistory
          .future.length
      ) {
        return;
      }


      const next =
        ceilingHistory
          .future[0];


      if (
        !restoreCeilingsFromHistory(
          next.after, next.before
        )
      ) {
        return;
      }


      setCeilingHistory(
        current => ({
          past: [
            ...current.past,
            next,
          ].slice(-50),

          future:
            current.future.slice(
              1
            ),
        })
      );
    };
  const patchCeiling =
    patch => {
      if (!ceiling) {
        return;
      }

      const geometryPatch =
        [
          'x',
          'z',
          'width',
          'depth',
        ].some(
          key =>
            Object.hasOwn(
              patch,
              key
            )
        );

      apply(
        ceilings.map(
          item =>
            item.id ===
            ceiling.id
              ? geometryPatch
                ? patchCeilingRectangle(
                    item,
                    patch
                  )
                : {
                    ...item,
                    ...patch,
                  }
              : item
        )
      );
    };


  const fitCeilingToRoom =
    () => {
      if (!ceiling) {
        setError(
          'Сначала выберите потолочную зону.'
        );

        return;
      }


      const room =
        roomTopology.rooms.find(
          item =>
            item.id ===
            activeFitRoomId
        );


      if (
        !room ||
        !Array.isArray(
          room.contour
        ) ||
        room.contour.length < 3
      ) {
        setError(
          'Не удалось получить внутренний контур помещения.'
        );

        return;
      }


      try {
        const next =
          replaceCeilingContour(
            ceiling,

            room.contour.map(
              point => ({
                x:
                  point.x,

                z:
                  point.z,
              })
            )
          );


        const committed =
          apply(
            ceilings.map(
              item =>
                item.id ===
                ceiling.id
                  ? next
                  : item
            )
          );


        if (
          committed !==
          false
        ) {
          setSelectedVertex(
            null
          );

          setSelectedMountId(
            null
          );

          setError('');
        }
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : 'Не удалось привязать потолок к помещению.'
        );
      }
    };
  // CEILING_LEVEL_INHERITANCE_V1
  //
  // New ceiling zones continue the currently used
  // finished ceiling elevation.
  //
  // Priority:
  // 1. selected ceiling;
  // 2. last existing ceiling;
  // 3. default only for the first ceiling.
  const addZone =
    type => {
      const template =
        newCeiling(
          'ceiling-' +
            crypto.randomUUID(),
          type
        );

      const reference =
        ceiling ||
        ceilings.at(-1) ||
        null;

      const inheritedBottom =
        Number.isFinite(
          reference?.bottom
        )
          ? reference.bottom
          : template.bottom;

      const item = {
        ...template,

        bottom:
          inheritedBottom,
      };

      const result =
        apply([
          ...ceilings,
          item,
        ]);

      if (result) {
        setSelection(
          item.id
        );

        setSelectedMountId(
          null
        );

        setSelectedVertex(
          null
        );
      }
    };

  // CEILING_LEVEL_SYNC_V1
  //
  // Existing ceiling zones can be aligned explicitly
  // to the finished underside elevation of the
  // currently selected zone.
  //
  // This is intentionally an explicit action:
  // lowered local zones remain possible.
  const alignAllCeilingsToSelectedLevel =
    () => {
      if (
        !ceiling ||
        !Number.isFinite(
          ceiling.bottom
        )
      ) {
        setError(
          'Сначала выберите потолочную зону с корректной отметкой.'
        );

        return;
      }


      const targetBottom =
        Math.round(
          ceiling.bottom *
          1000
        ) /
        1000;


      const changed =
        ceilings.some(
          item =>
            !Number.isFinite(
              item.bottom
            ) ||
            Math.abs(
              item.bottom -
              targetBottom
            ) >=
              0.0005
        );


      if (!changed) {
        setError('');

        return;
      }


      apply(
        ceilings.map(
          item => ({
            ...item,

            bottom:
              targetBottom,
          })
        )
      );
    };
  const removeZone = () => {
    if (!ceiling) {
      return;
    }

    const next =
      ceilings.filter(
        item =>
          item.id !==
          ceiling.id
      );

    if (apply(next)) {
      setSelection(
        next[0]?.id ||
          null
      );

      setSelectedMountId(
        null
      );
    }
  };

  const startInnerZoneDrawing =
    () => {
      if (
        !ceiling ||
        ceiling.type !==
          'hybrid'
      ) {
        setError(
          'Сначала выберите комбинированный потолок.'
        );

        return;
      }


      elementDrag.cancel();

      setSelectedMountId(
        null
      );

      setSelectedVertex(
        null
      );

      setInnerZoneDraft(
        []
      );

      setError('');
    };


  const cancelInnerZoneDrawing =
    () => {
      setInnerZoneDraft(
        null
      );

      setError('');
    };


  const finishInnerZoneDrawing =
    () => {
      if (
        !ceiling ||
        ceiling.type !==
          'hybrid' ||
        !Array.isArray(
          innerZoneDraft
        )
      ) {
        return;
      }


      if (
        innerZoneDraft.length <
        3
      ) {
        setError(
          'Для внутренней зоны требуется минимум три точки.'
        );

        return;
      }


      try {
        const next =
          setCeilingAssemblyInnerContour(
            ceiling,
            innerZoneDraft
          );


        const committed =
          apply(
            ceilings.map(
              item =>
                item.id ===
                ceiling.id
                  ? next
                  : item
            )
          );


        if (
          committed !==
          false
        ) {
          setInnerZoneDraft(
            null
          );

          setError('');
        }
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : 'Не удалось создать внутреннюю потолочную зону.'
        );
      }
    };


  const applyExactInnerRectangle =
    ({
      widthMm,
      depthMm,
    }) => {
      if (
        !ceiling ||
        ceiling.type !==
          'hybrid'
      ) {
        setError(
          'Сначала выберите комбинированный потолок.'
        );

        return;
      }


      try {
        const next =
          setCeilingAssemblyInnerRectangle(
            ceiling,
            {
              widthMm,
              depthMm,
            }
          );


        const committed =
          apply(
            ceilings.map(
              item =>
                item.id ===
                ceiling.id
                  ? next
                  : item
            )
          );


        if (
          committed !==
          false
        ) {
          setInnerZoneDraft(
            null
          );

          setError('');
        }
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : 'Не удалось построить внутреннюю зону по размерам.'
        );
      }
    };
  const removeInnerZone =
    () => {
      if (
        !ceiling ||
        ceiling.type !==
          'hybrid'
      ) {
        return;
      }


      try {
        const next =
          clearCeilingAssemblyInnerContour(
            ceiling
          );


        const committed =
          apply(
            ceilings.map(
              item =>
                item.id ===
                ceiling.id
                  ? next
                  : item
            )
          );


        if (
          committed !==
          false
        ) {
          setInnerZoneDraft(
            null
          );

          setError('');
        }
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : 'Не удалось удалить внутреннюю зону.'
        );
      }
    };


  const innerZoneFirstPointIsClose =
    event => {
      if (
        !svg.current ||
        !Array.isArray(
          innerZoneDraft
        ) ||
        !innerZoneDraft.length
      ) {
        return false;
      }


      const matrix =
        svg.current
          .getScreenCTM?.();


      if (!matrix) {
        return false;
      }


      const first =
        svg.current
          .createSVGPoint();

      first.x =
        innerZoneDraft[0].x;

      first.y =
        innerZoneDraft[0].z;


      const screen =
        first.matrixTransform(
          matrix
        );


      return (
        Math.hypot(
          event.clientX -
            screen.x,

          event.clientY -
            screen.y
        ) <=
        14
      );
    };


  const addInnerZonePoint =
    event => {
      if (
        !ceiling ||
        ceiling.type !==
          'hybrid' ||
        !Array.isArray(
          innerZoneDraft
        )
      ) {
        return;
      }


      if (
        innerZoneDraft.length >=
        3 &&
        innerZoneFirstPointIsClose(
          event
        )
      ) {
        finishInnerZoneDrawing();

        return;
      }


      if (
        innerZoneDraft.length >=
        64
      ) {
        setError(
          'Достигнут предел: 64 точки внутренней зоны.'
        );

        return;
      }


      const raw =
        eventToPlan(
          svg.current,
          event,
          {
            snapMm: 1,
          }
        );


      const point = {
        x:
          normalizeMeters(
            raw.x
          ),

        z:
          normalizeMeters(
            raw.z
          ),
      };


      if (
        !ceilingContainsPoint(
          ceiling,
          point,
          {
            includeBoundary:
              false,
          }
        )
      ) {
        setError(
          'Точка внутренней зоны должна находиться внутри внешнего контура потолка.'
        );

        return;
      }


      const previous =
        innerZoneDraft.at(-1);


      if (
        previous &&
        previous.x ===
          point.x &&
        previous.z ===
          point.z
      ) {
        return;
      }


      setInnerZoneDraft(
        current => [
          ...current,

          point,
        ]
      );

      setError('');
    };
  const addMount = () => {
    if (!ceiling) {
      return;
    }

    const item =
      newCeilingMount(
        'ceiling-mount-' +
          crypto.randomUUID(),
        mountKind
      );

    item.x =
      normalizeMeters(
        ceiling.x +
        ceiling.width / 2
      );

    item.z =
      normalizeMeters(
        ceiling.z +
        ceiling.depth / 2
      );

    const nextMounts = [
      ...ceiling.mounts,
      item,
    ];

    patchCeiling({
      mounts:
        nextMounts,
    });

    setSelectedMountId(
      item.id
    );
  };

  const patchMount =
    patch => {
      if (
        !ceiling ||
        !mount
      ) {
        return;
      }

      patchCeiling({
        mounts:
          ceiling.mounts.map(
            item =>
              item.id ===
              mount.id
                ? {
                    ...item,
                    ...patch,
                  }
                : item
          ),
      });
    };

  const removeMount = () => {
    if (
      !ceiling ||
      !mount
    ) {
      return;
    }

    patchCeiling({
      mounts:
        ceiling.mounts.filter(
          item =>
            item.id !==
            mount.id
        ),
    });

    setSelectedMountId(
      null
    );
  };

  const patchStage =
    (
      stageId,
      patch
    ) => {
      if (!ceiling) {
        return;
      }

      try {
        patchCeiling({ stages: updateCeilingStage(ceiling, project, stageId, patch) });
      } catch (cause) {
        setError(cause.message);
      }
    };

  const keyDown =
    event => {
      if (
        innerZoneDraft !==
          null &&
        !isEditingTarget(
          event.target
        )
      ) {
        if (
          event.key ===
          'Escape'
        ) {
          event.preventDefault();
          event.stopPropagation();

          cancelInnerZoneDrawing();

          return;
        }


        if (
          event.key ===
          'Enter'
        ) {
          event.preventDefault();
          event.stopPropagation();

          finishInnerZoneDrawing();

          return;
        }


        if (
          isDeleteKey(event)
        ) {
          event.preventDefault();
          event.stopPropagation();

          setInnerZoneDraft(
            current =>
              current.length
                ? current.slice(
                    0,
                    -1
                  )
                : current
          );

          setError('');

          return;
        }
      }
      if (
        event.key ===
        'Escape'
      ) {
        event.stopPropagation();

        if (
          selectedMountId
        ) {
          setSelectedMountId(
            null
          );
        } else if (
          selectedVertex
            ?.ceilingId ===
          ceiling?.id
        ) {
          setSelectedVertex(
            null
          );
        } else {
          onClose();
        }

        return;
      }

      const editingField =
        isEditingTarget(
          event.target
        );

      if (
        !editingField &&
        (
          event.ctrlKey ||
          event.metaKey
        )
      ) {
        if (
          isUndoShortcut(event) || isRedoShortcut(event)
        ) {
          event.preventDefault();
          event.stopPropagation();

          if (
            isRedoShortcut(event)
          ) {
            redoCeilings();
          } else {
            undoCeilings();
          }

          return;
        }


      }
      if (
        !editingField &&
        isDeleteKey(event)
      ) {
        event.preventDefault();
        event.stopPropagation();

        elementDrag.cancel();

        if (selectedMountId) {
          removeMount();
        } else if (
          ceiling &&
          selectedVertex
            ?.ceilingId ===
            ceiling.id
        ) {
          const contour =
            ceilingContour(
              ceiling
            );

          const vertexIndex =
            contour.findIndex(
              vertex =>
                vertex.id ===
                selectedVertex.vertexId
            );

          if (
            vertexIndex < 0
          ) {
            setSelectedVertex(
              null
            );
          } else if (
            contour.length <= 3
          ) {
            setError(
              'В потолочной зоне должно оставаться минимум три вершины.'
            );
          } else {
            try {
              const next =
                removeCeilingContourVertex(
                  ceiling,
                  vertexIndex
                );

              const committed =
                apply(
                  ceilings.map(
                    current =>
                      current.id ===
                      ceiling.id
                        ? next
                        : current
                  )
                );

              if (
                committed !==
                false
              ) {
                setSelectedVertex(
                  null
                );

                setError('');
              }
            }
            catch (cause) {
              setError(
                cause instanceof Error
                  ? cause.message
                  : 'Вершину нельзя удалить.'
              );
            }
          }
        } else if (ceiling) {
          removeZone();
        }

        return;
      }

      if (
        event.key === 'Tab'
      ) {
        const targets = [
          ...dialog.current.querySelectorAll(
            'button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled)'
          ),
        ].filter(
          node =>
            node.getClientRects()
              .length
        );

        if (
          !targets.length
        ) {
          return;
        }

        if (
          event.shiftKey &&
          document.activeElement ===
            targets[0]
        ) {
          event.preventDefault();

          targets
            .at(-1)
            ?.focus();
        } else if (
          !event.shiftKey &&
          document.activeElement ===
            targets.at(-1)
        ) {
          event.preventDefault();

          targets[0]?.focus();
        }
      }
    };

  const zoneColor =
    type =>
      type === 'stretch'
        ? '#6aa8c7'
        : type ===
            'hybrid'
          ? '#ba812a'
          : '#879ca5';

  return (
    <section
      className="pe-dialog ce-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ce-title"
      ref={dialog}
      onKeyDown={keyDown}
    >
      <header className="pe-header">
        <div>
          <span>
            4SOLUTIONS VISION ·
            ПРОИЗВОДСТВО РАБОТ
          </span>

          <h2 id="ce-title">
            Потолочные системы
          </h2>
        </div>

        <button
          className="vw-button"
          onClick={onClose}
        >
          <ArrowLeft size={15} />
          В проект
        </button>
      </header>

      <div className="pe-toolbar ce-toolbar">
        <div className="pe-tools">
          <button
            onClick={() =>
              addZone(
                'drywall'
              )
            }
          >
            <Plus size={14} />
            ГКЛ
          </button>

          <button
            onClick={() =>
              addZone(
                'stretch'
              )
            }
          >
            <Plus size={14} />
            Натяжной
          </button>

          <button
            onClick={() =>
              addZone(
                'hybrid'
              )
            }
          >
            <Plus size={14} />
            Комбинированный
          </button>

          <button
            type="button"
            title="Отменить изменение потолка · Ctrl+Z"
            aria-label="Отменить изменение потолка"
            disabled={
              innerZoneDraft !==
                null
                ? !innerZoneDraft
                    .length
                : !ceilingHistory
                    .past.length
            }
            onClick={
              undoCeilings
            }
          >
            <Undo2 size={16} />
          </button>

          <button
            type="button"
            title="Повторить изменение потолка · Ctrl+Shift+Z / Ctrl+Y"
            aria-label="Повторить изменение потолка"
            disabled={
              innerZoneDraft !==
                null ||
              !ceilingHistory
                .future.length
            }
            onClick={
              redoCeilings
            }
          >
            <Redo2 size={16} />
          </button>
        </div>

        <label className="ce-toolbar-field">
          Контур помещения
          <select
            value={
              activeFitRoomId
            }
            disabled={
              !roomTopology
                .rooms.length
            }
            onChange={event =>
              setFitRoomId(
                event.target.value
              )
            }
          >
            {roomTopology.rooms.map(
              (
                room,
                index
              ) => (
                <option
                  key={room.id}
                  value={room.id}
                >
                  {'Помещение ' +
                    (
                      index +
                      1
                    ) +
                    ' · ' +
                    fmt(
                      room.area
                    ) +
                    ' м\u00B2'}
                </option>
              )
            )}
          </select>
        </label>

        <button
          className="vw-button"
          disabled={
            !ceiling ||
            !activeFitRoomId
          }
          onClick={
            fitCeilingToRoom
          }
          title="Заменить контур выбранной потолочной зоны точным внутренним контуром помещения"
        >
          По контуру помещения
        </button>
        <label className="ce-toolbar-field">
          Монтажная точка
          <select
            value={mountKind}
            onChange={event =>
              setMountKind(
                event.target.value
              )
            }
          >
            {Object.entries(
              CEILING_MOUNT_KINDS
            ).map(
              ([id, label]) => (
                <option
                  key={id}
                  value={id}
                >
                  {label}
                </option>
              )
            )}
          </select>
        </label>

        <button
          className="vw-button ce-add-mount"
          disabled={!ceiling}
          onClick={addMount}
        >
          <Lightbulb size={14} />
          Добавить точку
        </button>

        <span className="ce-toolbar-summary">
          {ceilings.length}{' '}
          зон ·{' '}
          {ceilings.reduce(
            (
              total,
              item
            ) =>
              total +
              item.mounts.length,
            0
          )}{' '}
          монтажных точек
        </span>
      </div>

      <div className="pe-body">
        <div className="pe-drawing">
          <div className="pe-drawing-heading">
            <span>
              Зоны потолков,
              закладные и
              оборудование можно
              перемещать мышью. Вершины магнитятся к внутреннему контуру помещения; Alt - без привязки.
            </span>

            <PlanNavigation
              viewport={viewport}
              label="план потолков"
            />
          </div>

          <svg
            className="pe-svg ce-svg"
            ref={svg}
            {...viewport.svgProps}
            {...elementDrag.handlers}
            onPointerDownCapture={event => {
              if (
                innerZoneDraft !==
                  null &&
                event.button === 0
              ) {
                event.preventDefault();
                event.stopPropagation();

                addInnerZonePoint(
                  event
                );

                return;
              }
              elementDrag.handlers.onPointerDownCapture(
                event
              );

              viewport.svgProps.onPointerDownCapture(
                event
              );
            }}
            onClickCapture={event => {
              if (
                innerZoneDraft !==
                  null
              ) {
                event.preventDefault();
                event.stopPropagation();

                return;
              }
              viewport.svgProps.onClickCapture(
                event
              );

              if (
                !event.isPropagationStopped()
              ) {
                elementDrag.handlers.onClickCapture(
                  event
                );
              }
            }}
            onLostPointerCapture={event => {
              viewport.svgProps.onLostPointerCapture(
                event
              );

              elementDrag.handlers.onLostPointerCapture(
                event
              );
            }}
            aria-label="План потолочных систем"
          >
            <defs>
              <pattern
                id="ce-grid"
                width=".5"
                height=".5"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M .5 0 L 0 0 0 .5"
                  fill="none"
                  stroke="#c4d2d7"
                  strokeWidth=".008"
                />
              </pattern>
            </defs>

            <rect
              {...viewport.gridProps}
              fill="url(#ce-grid)"
            />

            <DrawingUnderlay
              value={plan.underlay}
            />

            <g pointerEvents="none">
              {plan.walls.map(
                wall => (
                  <line
                    key={wall.id}
                    x1={wall.x1}
                    y1={wall.z1}
                    x2={wall.x2}
                    y2={wall.z2}
                    stroke="#879ca5"
                    strokeWidth={
                      wall.thickness
                    }
                  />
                )
              )}

              <PlanOpenings2D walls={plan.walls} openings={plan.openings} background="#edf3f4"/>
            </g>

            {ceilings.map(
              item => {
                const selected =
                  item.id ===
                  ceiling?.id;

                const color =
                  zoneColor(
                    item.type
                  );

                return (
                  <g
                    key={item.id}
                    data-ceiling-zone={
                      item.id
                    }
                  >
                    <polygon
                      points={
                        ceilingContour(
                          item
                        )
                          .map(
                            point =>
                              point.x +
                              ',' +
                              point.z
                          )
                          .join(' ')
                      }
                      fill={
                        color + '25'
                      }
                      stroke={color}
                      strokeWidth={
                        selected
                          ? '.065'
                          : '.035'
                      }
                      strokeDasharray={
                        item.type ===
                        'stretch'
                          ? '.12 .06'
                          : undefined
                      }
                      onClick={event => {
                        event.stopPropagation();

                        setSelection(
                          item.id
                        );

                        setSelectedMountId(
                          null
                        );

                        setSelectedVertex(
                          null
                        );
                      }}
                      onPointerDown={event => {
                        setSelection(
                          item.id
                        );

                        setSelectedVertex(
                          null
                        );

                        setSelectedMountId(
                          null
                        );

                        elementDrag.start(
                          event,
                          {
                            x: item.x,
                            z: item.z,
                          },
                          point => {
                            const x =
                              point.x;

                            const z =
                              point.z;

                            apply(
                              ceilings.map(
                                current =>
                                  current.id ===
                                  item.id
                                    ? patchCeilingRectangle(
                                        current,
                                        {
                                          x:
                                            normalizeMeters(
                                              x
                                            ),
                                          z:
                                            normalizeMeters(
                                              z
                                            ),
                                        }
                                      )
                                    : current
                              )
                            );
                          }
                        );
                      }}
                    />

                    {item.type ===
                      'hybrid' &&
                      item.assembly
                        ?.geometry
                        ?.mode ===
                        'inner-contour' &&
                      Array.isArray(
                        item.assembly
                          .geometry
                          .innerContour
                      ) && (
                        <polygon
                          points={
                            item.assembly
                              .geometry
                              .innerContour
                              .map(
                                point =>
                                  point.x +
                                  ',' +
                                  point.z
                              )
                              .join(' ')
                          }
                          fill="#6aa8c742"
                          stroke="#6aa8c7"
                          strokeWidth=".045"
                          strokeDasharray=".10 .045"
                          pointerEvents="none"
                        />
                      )}
                    {selected &&
                      item.type ===
                        'hybrid' &&
                      item.assembly
                        ?.geometry
                        ?.mode ===
                        'inner-contour' &&
                      (() => {
                        const contour =
                          innerZoneVertexPreview
                            ?.ceilingId ===
                            item.id &&
                          innerZoneVertexPreview
                            .ceiling
                            ? innerZoneVertexPreview
                                .ceiling
                                .assembly
                                .geometry
                                .innerContour
                            : item.assembly
                                .geometry
                                .innerContour;


                        return (
                          <g
                            data-ceiling-inner-edit="true"
                          >
                            {innerZoneVertexPreview
                              ?.ceilingId ===
                                item.id && (
                                <polygon
                                  points={
                                    contour
                                      .map(
                                        point =>
                                          point.x +
                                          ',' +
                                          point.z
                                      )
                                      .join(' ')
                                  }
                                  fill="none"
                                  stroke={
                                    innerZoneVertexPreview
                                      .feedback
                                      .status ===
                                    INTERACTION_STATUS.VALID
                                      ? '#25865f'
                                      : '#bb4b3e'
                                  }
                                  strokeWidth=".05"
                                  strokeDasharray=".10 .045"
                                  pointerEvents="none"
                                />
                              )}


                            {contour.map(
                              (
                                vertex,
                                edgeIndex
                              ) => {
                                const next =
                                  contour[
                                    (
                                      edgeIndex +
                                      1
                                    ) %
                                    contour.length
                                  ];

                                const lengthMm =
                                  Math.round(
                                    Math.hypot(
                                      next.x -
                                        vertex.x,

                                      next.z -
                                        vertex.z
                                    ) *
                                      1000
                                  );

                                const x =
                                  (
                                    vertex.x +
                                    next.x
                                  ) /
                                  2;

                                const z =
                                  (
                                    vertex.z +
                                    next.z
                                  ) /
                                  2;


                                return (
                                  <text
                                    key={
                                      'inner-dim-' +
                                      edgeIndex
                                    }
                                    x={x}
                                    y={
                                      z -
                                      .10
                                    }
                                    textAnchor="middle"
                                    className="pe-dimension"
                                    pointerEvents="none"
                                  >
                                    {lengthMm}{' '}
                                    мм
                                  </text>
                                );
                              }
                            )}


                            {contour.map(
                              (
                                vertex,
                                vertexIndex
                              ) => {
                                const active =
                                  innerZoneVertexPreview
                                    ?.ceilingId ===
                                      item.id &&
                                  innerZoneVertexPreview
                                    .vertexIndex ===
                                    vertexIndex;

                                const valid =
                                  !active ||
                                  innerZoneVertexPreview
                                    ?.feedback
                                    ?.status ===
                                    INTERACTION_STATUS.VALID;


                                return (
                                  <circle
                                    key={
                                      'inner-edit-' +
                                      (
                                        vertex.id ||
                                        vertexIndex
                                      )
                                    }
                                    data-ceiling-inner-vertex={
                                      vertexIndex
                                    }
                                    cx={vertex.x}
                                    cy={vertex.z}
                                    r={
                                      active
                                        ? '.11'
                                        : '.075'
                                    }
                                    fill={
                                      active
                                        ? valid
                                          ? '#dff4e9'
                                          : '#fde4e1'
                                        : '#ffffff'
                                    }
                                    stroke={
                                      active
                                        ? valid
                                          ? '#25865f'
                                          : '#bb4b3e'
                                        : '#25865f'
                                    }
                                    strokeWidth=".03"
                                    style={{
                                      cursor:
                                        'move',
                                    }}
                                    onPointerDown={
                                      event => {
                                        if (
                                          event.button !==
                                          0
                                        ) {
                                          return;
                                        }

                                        event.preventDefault();
                                        event.stopPropagation();

                                        setSelection(
                                          item.id
                                        );

                                        setSelectedMountId(
                                          null
                                        );

                                        setSelectedVertex(
                                          null
                                        );


                                        elementDrag.start(
                                          event,

                                          {
                                            x:
                                              vertex.x,

                                            z:
                                              vertex.z,
                                          },

                                          nextPoint => {
                                            const interaction =
                                              innerZoneVertexInteraction(
                                                item,
                                                vertexIndex,
                                                nextPoint
                                              );


                                            if (
                                              !interaction
                                                .feedback
                                                .commitAllowed
                                            ) {
                                              setError(
                                                interaction
                                                  .feedback
                                                  .reason ||
                                                'Вершину нельзя переместить сюда.'
                                              );

                                              return;
                                            }


                                            apply(
                                              ceilings.map(
                                                current =>
                                                  current.id ===
                                                  item.id
                                                    ? interaction
                                                        .ceiling
                                                    : current
                                              )
                                            );
                                          },

                                          {
                                            kind:
                                              'ceiling-inner-vertex',

                                            ceilingId:
                                              item.id,

                                            vertexIndex,

                                            transform:
                                              (
                                                point,
                                                pointerEvent
                                              ) => {
                                                const normalized = {
                                                  x:
                                                    normalizeMeters(
                                                      point.x
                                                    ),

                                                  z:
                                                    normalizeMeters(
                                                      point.z
                                                    ),
                                                };


                                                if (
                                                  !pointerEvent
                                                    ?.shiftKey
                                                ) {
                                                  return {
                                                    point:
                                                      normalized,

                                                    snap:
                                                      null,
                                                  };
                                                }


                                                const dx =
                                                  normalized.x -
                                                  vertex.x;

                                                const dz =
                                                  normalized.z -
                                                  vertex.z;


                                                return {
                                                  point:
                                                    Math.abs(
                                                      dx
                                                    ) >=
                                                    Math.abs(
                                                      dz
                                                    )
                                                      ? {
                                                          x:
                                                            normalized.x,

                                                          z:
                                                            vertex.z,
                                                        }
                                                      : {
                                                          x:
                                                            vertex.x,

                                                          z:
                                                            normalized.z,
                                                        },

                                                  snap:
                                                    null,
                                                };
                                              },
                                          }
                                        );
                                      }
                                    }
                                  />
                                );
                              }
                            )}


                            {innerZoneVertexPreview
                              ?.ceilingId ===
                                item.id && (
                                <InteractionFeedback
                                  source={
                                    innerZoneVertexPreview
                                      .source
                                  }
                                  end={
                                    innerZoneVertexPreview
                                      .vertex
                                  }
                                  target={
                                    innerZoneVertexPreview
                                      .vertex
                                  }
                                  feedback={
                                    innerZoneVertexPreview
                                      .feedback
                                  }
                                  sourceRadius={0.04}
                                  targetRadius={0.10}
                                  showGuide
                                  showLabel
                                />
                              )}
                          </g>
                        );
                      })()}
                    {selected && (
                      <>
                        {ceilingVertexPreview
                          ?.ceilingId ===
                            item.id &&
                          ceilingVertexPreview
                            .ceiling && (
                            <polygon
                              points={
                                ceilingContour(
                                  ceilingVertexPreview
                                    .ceiling
                                )
                                  .map(
                                    point =>
                                      point.x +
                                      ',' +
                                      point.z
                                  )
                                  .join(' ')
                              }

                              fill="none"

                              stroke="#25865f"

                              strokeWidth=".045"

                              strokeDasharray=".10 .045"

                              pointerEvents="none"
                            />
                          )}

                        {(
                          ceilingVertexPreview
                            ?.ceilingId ===
                              item.id &&
                          ceilingVertexPreview
                            .ceiling
                            ? ceilingContour(
                                ceilingVertexPreview
                                  .ceiling
                              )
                            : ceilingContour(
                                item
                              )
                        ).map(
                          (
                            vertex,
                            edgeIndex,
                            contour
                          ) => {
                            const nextVertex =
                              contour[
                                (
                                  edgeIndex +
                                  1
                                ) %
                                contour.length
                              ];

                            const x =
                              (
                                vertex.x +
                                nextVertex.x
                              ) /
                              2;

                            const z =
                              (
                                vertex.z +
                                nextVertex.z
                              ) /
                              2;

                            return (
                              <g
                                key={
                                  'ce-edge-add-' +
                                  vertex.id
                                }

                                className="ce-edge-add"

                                data-ceiling-edge-add={
                                  edgeIndex
                                }

                                onPointerDown={
                                  event => {
                                    if (
                                      event.button !==
                                      0
                                    ) {
                                      return;
                                    }

                                    event.preventDefault();
                                    event.stopPropagation();

                                    setSelection(
                                      item.id
                                    );

                                    setSelectedMountId(
                                      null
                                    );

                                    try {
                                      const before =
                                        new Set(
                                          ceilingContour(
                                            item
                                          ).map(
                                            point =>
                                              point.id
                                          )
                                        );

                                      const next =
                                        insertCeilingContourVertex(
                                          item,
                                          edgeIndex
                                        );

                                      const inserted =
                                        ceilingContour(
                                          next
                                        ).find(
                                          point =>
                                            !before.has(
                                              point.id
                                            )
                                        );

                                      const committed =
                                        apply(
                                          ceilings.map(
                                            current =>
                                              current.id ===
                                              item.id
                                                ? next
                                                : current
                                          )
                                        );

                                      if (
                                        committed !==
                                        false
                                      ) {
                                        setSelectedVertex(
                                          inserted
                                            ? {
                                                ceilingId:
                                                  item.id,

                                                vertexId:
                                                  inserted.id,
                                              }
                                            : null
                                        );

                                        setError('');
                                      }
                                    }
                                    catch (cause) {
                                      setError(
                                        cause instanceof
                                        Error
                                          ? cause.message
                                          : 'Не удалось добавить вершину.'
                                      );
                                    }
                                  }
                                }
                              >
                                <circle
                                  cx={x}
                                  cy={z}
                                  r=".075"
                                  fill="#18232a"
                                  stroke="#b98224"
                                  strokeWidth=".025"
                                />

                                <path
                                  d={
                                    'M ' +
                                    (x - .038) +
                                    ' ' +
                                    z +
                                    ' L ' +
                                    (x + .038) +
                                    ' ' +
                                    z +
                                    ' M ' +
                                    x +
                                    ' ' +
                                    (z - .038) +
                                    ' L ' +
                                    x +
                                    ' ' +
                                    (z + .038)
                                  }
                                  fill="none"
                                  stroke="#fff7df"
                                  strokeWidth=".018"
                                  pointerEvents="none"
                                />
                              </g>
                            );
                          }
                        )}
                        {(
                          ceilingVertexPreview
                            ?.ceilingId ===
                              item.id &&
                          ceilingVertexPreview
                            .ceiling
                            ? ceilingContour(
                                ceilingVertexPreview
                                  .ceiling
                              )
                            : ceilingContour(
                                item
                              )
                        ).map(
                          (
                            vertex,
                            vertexIndex
                          ) => {
                            const active =
                              ceilingVertexPreview
                                ?.ceilingId ===
                                item.id &&
                              ceilingVertexPreview
                                .vertexIndex ===
                                vertexIndex;

                            const valid =
                              !active ||
                              ceilingVertexPreview
                                ?.feedback
                                ?.status ===
                                INTERACTION_STATUS.VALID;

                            return (
                              <circle
                                key={
                                  vertex.id
                                }

                                data-ceiling-vertex={
                                  vertex.id
                                }

                                className={
                                  selectedVertex
                                    ?.ceilingId ===
                                      item.id &&
                                  selectedVertex
                                    ?.vertexId ===
                                      vertex.id
                                    ? 'ce-ceiling-vertex is-selected'
                                    : 'ce-ceiling-vertex'
                                }

                                cx={
                                  vertex.x
                                }

                                cy={
                                  vertex.z
                                }

                                r={
                                  active
                                    ? '.12'
                                    : '.09'
                                }

                                fill={
                                  active
                                    ? valid
                                      ? '#dff4e9'
                                      : '#fde4e1'
                                    : '#fff7df'
                                }

                                stroke={
                                  active
                                    ? valid
                                      ? '#25865f'
                                      : '#bb4b3e'
                                    : '#936f36'
                                }

                                strokeWidth=".035"

                                style={{
                                  cursor:
                                    'move',
                                }}

                                onClick={
                                  event => {
                                    event.stopPropagation();

                                    setSelection(
                                      item.id
                                    );

                                    setSelectedMountId(
                                      null
                                    );
                                  }
                                }

                                onPointerDown={
                                  event => {
                                    event.stopPropagation();

                                    setSelection(
                                      item.id
                                    );

                                    setSelectedMountId(
                                      null
                                    );

                                    setSelectedVertex({
                                      ceilingId:
                                        item.id,

                                      vertexId:
                                        vertex.id,
                                    });

                                    elementDrag.start(
                                      event,

                                      {
                                        x:
                                          vertex.x,

                                        z:
                                          vertex.z,
                                      },

                                      next => {
                                        const interaction =
                                          ceilingVertexInteraction(
                                            item,
                                            vertexIndex,
                                            next
                                          );

                                        if (
                                          !interaction
                                            .feedback
                                            .commitAllowed
                                        ) {
                                          setError(
                                            interaction
                                              .feedback
                                              .reason ||
                                            'Вершину нельзя переместить сюда.'
                                          );

                                          return;
                                        }

                                        apply(
                                          ceilings.map(
                                            current =>
                                              current.id ===
                                              item.id
                                                ? interaction
                                                    .ceiling
                                                : current
                                          )
                                        );
                                      },

                                      {
                                        kind:
                                          'ceiling-vertex',

                                        ceilingId:
                                          item.id,

                                        vertexIndex,

                                        transform:
                                          (
                                            point,
                                            pointerEvent
                                          ) => {
                                            if (
                                              pointerEvent
                                                ?.altKey
                                            ) {
                                              return {
                                                point,
                                                snap:
                                                  null,
                                              };
                                            }

                                            const roomSnap =
                                              snapPointToRoomContours({
                                                svg:
                                                  svg.current,
                                                point,
                                                rooms:
                                                  roomTopology.rooms,
                                                cornerDistancePx:
                                                  20,
                                                edgeDistancePx:
                                                  18,
                                              });

                                            const snap =
                                              roomSnap ||
                                              snapPointToWallFaces({
                                                svg:
                                                  svg.current,
                                                point,
                                                walls:
                                                  plan.walls ||
                                                  [],
                                                maxDistancePx:
                                                  18,
                                              });

                                            return snap
                                              ? {
                                                  point:
                                                    snap.point,
                                                  snap,
                                                }
                                              : {
                                                  point,
                                                  snap:
                                                    null,
                                                };
                                          },
                                      }
                                    );
                                  }
                                }
                              />
                            );
                          }
                        )}

                        {ceilingVertexPreview
                          ?.ceilingId ===
                            item.id && (
                            <InteractionFeedback
                              source={
                                ceilingVertexPreview
                                  .source
                              }

                              end={
                                ceilingVertexPreview
                                  .vertex
                              }

                              target={
                                ceilingVertexPreview
                                  .vertex
                              }

                              feedback={
                                ceilingVertexPreview
                                  .feedback
                              }

                              sourceRadius={
                                0.05
                              }

                              targetRadius={
                                0.13
                              }

                              showGuide

                              showLabel
                            />
                          )}
                      </>
                    )}

                    <text
                      x={
                        item.x +
                        .12
                      }
                      y={
                        item.z +
                        .24
                      }
                      className="pe-dimension ce-zone-label"
                    >
                      {item.name}
                    </text>

                    {item.mounts.map(
                      point => {
                        const mountSelected =
                          selected &&
                          point.id ===
                            selectedMountId;

                        return (
                          <g
                            key={
                              point.id
                            }
                            data-ceiling-mount={
                              point.id
                            }
                          >
                            <circle
                              cx={
                                point.x
                              }
                              cy={
                                point.z
                              }
                              r={
                                mountSelected
                                  ? '.115'
                                  : '.085'
                              }
                              fill={
                                mountSelected
                                  ? '#f3bc50'
                                  : '#fff7df'
                              }
                              stroke="#835318"
                              strokeWidth=".025"
                              onClick={event => {
                                event.stopPropagation();

                                setSelection(
                                  item.id
                                );

                                setSelectedMountId(
                                  point.id
                                );
                              }}
                              onPointerDown={event => {
                                setSelection(
                                  item.id
                                );

                                setSelectedMountId(
                                  point.id
                                );

                                elementDrag.start(
                                  event,
                                  {
                                    x:
                                      point.x,
                                    z:
                                      point.z,
                                  },
                                  next => {
                                    const nextMounts =
                                      item.mounts.map(
                                        current =>
                                          current.id ===
                                          point.id
                                            ? {
                                                ...current,
                                                x:
                                                  normalizeMeters(
                                                    next.x
                                                  ),
                                                z:
                                                  normalizeMeters(
                                                    next.z
                                                  ),
                                              }
                                            : current
                                      );

                                    apply(
                                      ceilings.map(
                                        current =>
                                          current.id ===
                                          item.id
                                            ? {
                                                ...current,
                                                mounts:
                                                  nextMounts,
                                              }
                                            : current
                                      )
                                    );
                                  }
                                );
                              }}
                            />

                            <text
                              x={
                                point.x +
                                .13
                              }
                              y={
                                point.z -
                                .1
                              }
                              className="pe-dimension"
                            >
                              {point.name ||
                                CEILING_MOUNT_KINDS[
                                  point.kind
                                ]}
                            </text>
                          </g>
                        );
                      }
                    )}
                  </g>
                );
              }
            )}

            {innerZoneDraft !==
              null && (
              <g
                pointerEvents="none"
                data-ceiling-inner-zone-draft="true"
              >
                {innerZoneDraft.length >=
                  3 && (
                  <polygon
                    points={
                      innerZoneDraft
                        .map(
                          point =>
                            point.x +
                            ',' +
                            point.z
                        )
                        .join(' ')
                    }
                    fill="#6aa8c729"
                    stroke="none"
                  />
                )}

                {innerZoneDraft.length >=
                  2 && (
                  <polyline
                    points={
                      innerZoneDraft
                        .map(
                          point =>
                            point.x +
                            ',' +
                            point.z
                        )
                        .join(' ')
                    }
                    fill="none"
                    stroke="#25865f"
                    strokeWidth=".05"
                    strokeDasharray=".10 .045"
                  />
                )}

                {innerZoneDraft.map(
                  (
                    point,
                    index
                  ) => (
                    <g
                      key={
                        'inner-draft-' +
                        index
                      }
                    >
                      <circle
                        cx={point.x}
                        cy={point.z}
                        r={
                          index === 0
                            ? .11
                            : .075
                        }
                        fill={
                          index === 0
                            ? '#25865f'
                            : '#ffffff'
                        }
                        stroke="#25865f"
                        strokeWidth=".025"
                      />

                      <text
                        x={
                          point.x +
                          .1
                        }
                        y={
                          point.z -
                          .1
                        }
                        className="pe-dimension"
                      >
                        {index + 1}
                      </text>
                    </g>
                  )
                )}
              </g>
            )}
            <DragPreview
              value={
                elementDrag.preview
              }
            />
          </svg>

          <footer>
            <span>
              {ceilings.length}{' '}
              потолочных зон ·{' '}
              {ceilings.reduce(
                (
                  total,
                  item
                ) =>
                  total +
                  item.mounts
                    .length,
                0
              )}{' '}
              монтажных точек
            </span>

            <span>
              Единицы плана: м
            </span>
          </footer>
        </div>

        <aside className="pe-properties ce-properties">
          {ceiling && <CeilingZonePreview ceiling={ceiling}/>} 
          <div className="ce-zone-list">
            <div className="ce-zone-list-heading">
              <span>
                Зоны потолка
              </span>

              <strong>
                {ceilings.length}
              </strong>
            </div>

            {ceilings.map(
              item => (
                <button
                  key={item.id}
                  className={
                    item.id ===
                    ceiling?.id
                      ? 'active'
                      : ''
                  }
                  onClick={() => {
                    setSelection(
                      item.id
                    );

                    setSelectedMountId(
                      null
                    );
                  }}
                >
                  <i
                    style={{
                      background:
                        zoneColor(
                          item.type
                        ),
                    }}
                  />

                  <span>
                    {item.name}
                    <small>
                      {
                        CEILING_TYPES[
                          item.type
                        ]
                      }{' '}
                      ·{' '}
                      {fmt(
                        ceilingArea(item)
                      )}{' '}
                      м²
                    </small>
                  </span>

                  <strong>
                    {
                      item.mounts
                        .length
                    }
                  </strong>
                </button>
              )
            )}

            {!ceilings.length && (
              <p className="pe-hint">
                Потолочные зоны
                пока не созданы.
              </p>
            )}
          </div>

          <div className="pe-property-scroll">
            {error && (
              <div
                className="pe-error"
                role="alert"
              >
                {error}

                <button
                  aria-label="Закрыть ошибку"
                  onClick={() =>
                    setError('')
                  }
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {!ceiling ? (
              <div className="pe-placeholder">
                <Layers3 size={28} />

                <h3>
                  Добавьте потолочную
                  зону
                </h3>

                <p>
                  Выберите ГКЛ,
                  натяжной или
                  комбинированный
                  потолок. После этого
                  задайте геометрию,
                  конструкцию,
                  закладные и
                  оборудование.
                </p>
              </div>
            ) : (
              <>
                {mount ? (
                  <MountForm
                    ceiling={ceiling}
                    mount={mount}
                    project={project}
                    applyMount={
                      patchMount
                    }
                    removeMount={
                      removeMount
                    }
                  />
                ) : (
                  <>
                    <ZoneForm
                      ceiling={
                        ceiling
                      }
                      applyPatch={
                        patchCeiling
                      }
                    />

                    <section className="pe-form">
                      <div className="ce-subtitle">
                        Высотный уровень
                      </div>

                      <p className="vw-field-hint">
                        Чистовая отметка:{' '}
                        <strong>
                          {Math.round(
                            ceiling.bottom *
                              1000
                          )}{' '}
                          мм
                        </strong>
                        {' · '}
                        опускание от базового
                        перекрытия:{' '}
                        <strong>
                          {Math.round(
                            (
                              project.geometry
                                .height -
                              ceiling.bottom
                            ) *
                              1000
                          )}{' '}
                          мм
                        </strong>
                      </p>

                      <button
                        type="button"
                        className="vw-button"
                        disabled={
                          ceilings.length < 2
                        }
                        onClick={
                          alignAllCeilingsToSelectedLevel
                        }
                      >
                        Выровнять все по этой отметке
                      </button>

                      <p className="vw-field-hint">
                        Новые потолочные зоны
                        автоматически наследуют
                        высоту выбранной зоны.
                      </p>
                    </section>
                    {ceiling.type ===
                      'hybrid' && (
                      <HybridAssemblyForm
                        ceiling={
                          ceiling
                        }
                        isDrawing={
                          innerZoneDraft !==
                          null
                        }
                        draftCount={
                          innerZoneDraft
                            ?.length ||
                          0
                        }
                        startDrawing={
                          startInnerZoneDrawing
                        }
                        finishDrawing={
                          finishInnerZoneDrawing
                        }
                        cancelDrawing={
                          cancelInnerZoneDrawing
                        }
                        clearInnerZone={
                          removeInnerZone
                        }
                        applyExactRectangle={
                          applyExactInnerRectangle
                        }
                      />
                    )}
                    {ceilingUsesDrywall(
                      ceiling
                    ) && (
                      <DrywallForm
                        ceiling={
                          ceiling
                        }
                        applyPatch={
                          patchCeiling
                        }
                      />
                    )}

                    {ceilingUsesStretch(
                      ceiling
                    ) && (
                      <StretchForm
                        ceiling={
                          ceiling
                        }
                        applyPatch={
                          patchCeiling
                        }
                      />
                    )}

                    <section className="ce-card">
                      <div className="ce-card-heading">
                        <div>
                          <strong>
                            Закладные и
                            оборудование
                          </strong>

                          <small>
                            {
                              ceiling
                                .mounts
                                .length
                            }
                          </small>
                        </div>
                      </div>

                      <div className="ce-mount-list">
                        {ceiling.mounts.map(
                          item => (
                            <button
                              key={
                                item.id
                              }
                              onClick={() =>
                                setSelectedMountId(
                                  item.id
                                )
                              }
                            >
                              <Lightbulb
                                size={
                                  14
                                }
                              />

                              <span>
                                {item.name ||
                                  CEILING_MOUNT_KINDS[
                                    item.kind
                                  ]}
                                <small>
                                  X{' '}
                                  {fmt(
                                    item.x
                                  )}{' '}
                                  · Z{' '}
                                  {fmt(
                                    item.z
                                  )}
                                </small>
                              </span>
                            </button>
                          )
                        )}

                        {!ceiling.mounts
                          .length && (
                          <p className="pe-hint">
                            Закладные,
                            светильники,
                            треки,
                            карнизы и
                            другие точки
                            пока не
                            добавлены.
                          </p>
                        )}
                      </div>
                    </section>

                    <section className="ce-card">
                      <div className="ce-card-heading">
                        <div>
                          <strong>
                            Проверки
                          </strong>

                          <small>
                            {summary?.issues
                              .length ||
                              0}
                          </small>
                        </div>
                      </div>

                      {summary?.issues
                        .length ? (
                        <div className="ce-issues">
                          {summary.issues.map(
                            (
                              issue,
                              index
                            ) => (
                              <p
                                key={
                                  index
                                }
                              >
                                {issue}
                              </p>
                            )
                          )}
                        </div>
                      ) : (
                        <p className="ce-ok">
                          Исходные данные
                          не дают
                          предупреждений
                          модели.
                        </p>
                      )}

                      <div className="ce-metrics">
                        <span>
                          <small>
                            Площадь
                          </small>
                          <strong>
                            {fmt(
                              summary?.area
                            )}{' '}
                            м²
                          </strong>
                        </span>

                        <span>
                          <small>
                            Периметр
                          </small>
                          <strong>
                            {fmt(
                              summary?.perimeter
                            )}{' '}
                            м
                          </strong>
                        </span>

                        <span>
                          <small>
                            Опуск
                          </small>
                          <strong>
                            {fmt(
                              summary?.drop
                            )}{' '}
                            м
                          </strong>
                        </span>
                      </div>
                    </section>

                    <section className="ce-card">
                      <div className="ce-card-heading">
                        <div>
                          <strong>
                            Производственный
                            контроль
                          </strong>

                          <small>
                            {
                              ceiling.stages
                                .length
                            }
                          </small>
                        </div>
                      </div>

                      <div className="ce-stages">
                        {ceiling.stages.map(
                          stage => {
                            const state =
                              summary?.stages.find(
                                item =>
                                  item.id ===
                                  stage.id
                              );

                            return (
                              <div
                                className="ce-stage"
                                key={
                                  stage.id
                                }
                              >
                                <strong>
                                  {stageLabels[
                                    stage.id
                                  ] ||
                                    stage.id}
                                </strong>

                                {state?.stale && (
                                  <span className="ce-stale">
                                    Данные
                                    изменились
                                    после
                                    фиксации
                                  </span>
                                )}

                                <label className="pe-field">
                                  <span>
                                    Статус
                                  </span>

                                  <select
                                    value={
                                      stage.status
                                    }
                                    onChange={event =>
                                      patchStage(
                                        stage.id,
                                        {
                                          status:
                                            event
                                              .target
                                              .value,
                                        }
                                      )
                                    }
                                  >
                                    {Object.entries(
                                      CEILING_STATUS
                                    ).map(
                                      ([
                                        id,
                                        label,
                                      ]) => (
                                        <option
                                          value={
                                            id
                                          }
                                          key={
                                            id
                                          }
                                        >
                                          {
                                            label
                                          }
                                        </option>
                                      )
                                    )}
                                  </select>
                                </label>

                                <label className="pe-field">
                                  <span>
                                    Ответственный
                                  </span>

                                  <input
                                    value={
                                      stage.person
                                    }
                                    maxLength={
                                      160
                                    }
                                    onChange={event =>
                                      patchStage(
                                        stage.id,
                                        {
                                          person:
                                            event
                                              .target
                                              .value,
                                        }
                                      )
                                    }
                                  />
                                </label>

                                <label className="pe-field">
                                  <span>
                                    Подтверждение /
                                    комментарий
                                  </span>

                                  <textarea
                                    rows={2}
                                    maxLength={
                                      2000
                                    }
                                    value={
                                      stage.evidence
                                    }
                                    onChange={event =>
                                      patchStage(
                                        stage.id,
                                        {
                                          evidence:
                                            event
                                              .target
                                              .value,
                                        }
                                      )
                                    }
                                  />
                                </label>

                                {stage.date && (
                                  <small className="ce-stage-date">
                                    Зафиксировано:{' '}
                                    {new Date(
                                      stage.date
                                    ).toLocaleString(
                                      'ru-RU'
                                    )}
                                  </small>
                                )}
                              </div>
                            );
                          }
                        )}
                      </div>
                    </section>

                    <button
                      className="pe-delete ce-delete-zone"
                      onClick={
                        removeZone
                      }
                    >
                      <Trash2
                        size={14}
                      />
                      Удалить потолочную
                      зону
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </aside>
      </div>
      {levelReview&&<LevelChangeReview title="Что изменит новая отметка потолка" entries={levelReview.entries}
        onOpenTarget={onOpenLevelIssue} onRefresh={()=>{
          if (levelReview.base!==ceilings) throw Error('Потолок изменился. Вернитесь к редактированию отметки.');
          setLevelReview(buildLevelReview(levelReview.ceilings));
        }}
        applySelectionLabel="Применить потолок и выбранные переносы" onClose={()=>setLevelReview(null)} onApply={ids=>{
          if (levelReview.base!==ceilings||levelReview.geometry!==project.geometry||
            levelReview.routes!==project.routes||levelReview.devices!==project.devices||
            levelReview.surfaceFinishes!==project.surfaceFinishes||levelReview.equipment!==project.equipment||
            levelReview.climate!==project.climate) {
            throw Error('Проект изменился после предпросмотра. Проверьте отметку ещё раз.');
          }
          const lights=ids.filter(id=>id.startsWith('light:')).map(id=>id.slice(6));
          const vents=ids.filter(id=>id.startsWith('vent:')).map(id=>id.slice(5));
          const lighting=lights.length?applyCeilingLights(project,levelReview.ceilings,lights):project;
          const engineering=vents.length?applyCeilingVentilation({...lighting,ceilings},levelReview.ceilings,vents):lighting;
          commitCeilings(levelReview.ceilings,engineering);
          setLevelReview(null);
        }}/>}
      {guide}
    </section>
  );
}
