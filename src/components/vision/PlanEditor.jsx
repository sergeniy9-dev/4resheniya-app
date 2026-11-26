import { isCommandKey, isEditingTarget, isDeleteKey, isRedoShortcut, isUndoShortcut } from './editorKeyboard.js';
import { useElementDrag } from './useElementDrag';
import DragPreview from './DragPreview.jsx';
import DrawingImport from './DrawingImport.jsx';
import DrawingUnderlay from './DrawingUnderlay.jsx';
import { identifyRooms, renameRoom } from './roomIdentity.js';
import PlanNavigation from './PlanNavigation.jsx';
import InteractionFeedback from './InteractionFeedback.jsx';
import {
  findNearestSvgTarget,
  INTERACTION_STATUS,
  interactionResult,
} from './interactionCore.js';
import { wallSnapCandidates, wallSnapFreePoint } from './wallSnap.js';
import { usePlanViewport } from './usePlanViewport';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Box, DoorOpen, MousePointer2, PencilRuler, Redo2, Undo2, Trash2, X } from 'lucide-react';
import { WALL_MATERIALS } from '../../data/openingTypes';
import {
  addOpening,
  addWall,
  checkedGeometry,
  openingWorldConflicts,
  openingWallObstructions,
  editOpening,
  openingPositionOnWall,
  openingResizePatchOnWall,
  OPENING_SNAP_MM,
  editWall,
  planBounds,
  removeWall,
  wallLength,
} from './planGeometry';
import WorkspaceScene from './WorkspaceScene';
import OpeningCadControls from './OpeningCadControls.jsx';
import WallConstructionEditor from './WallConstructionEditor.jsx';
import PartitionFrameEditor from './PartitionFrameEditor.jsx';
import PartitionInspectionDialog from './PartitionInspectionDialog.jsx';
import { wallFinishFaces } from './wallFinishFaces.js';

const fmt = n => n.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
const id = prefix => prefix + '-' + crypto.randomUUID();
function NumberField({ label, name, value, min = 0, max = 100 }) {
  return <label className="pe-field"><span>{label}</span><input name={name} aria-label={label} type="number" min={min} max={max} step="any" defaultValue={value} required /></label>;
}
function RoomNameForm({room,onRename}) {
  const input=useRef(null);
  useEffect(()=>{input.current?.scrollIntoView({block:'nearest'});input.current?.focus({preventScroll:true});},[room.id]);
  return <form className="pe-form pe-room-name" data-testid="room-name-form" onSubmit={event=>{event.preventDefault();onRename(room.id,new FormData(event.currentTarget).get('roomName'));}}>
    <h3>Помещение · {fmt(room.area)} м²</h3>
    <label className="pe-field"><span>Название помещения</span><input ref={input} name="roomName" aria-label="Название помещения" defaultValue={room.displayName} required maxLength={160}/></label>
    <button className="vw-button vw-button-primary" type="submit">Сохранить название</button>
    <p className="pe-hint">Это имя появится на плане, мини-карте, в полах и ведомости. Составы, площадь и связи комнаты не меняются.</p>
  </form>;
}
function GeometryReview({ changes, onConfirm, onCancel, canOpenBinding }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  const bindings = canOpenBinding ? changes.flatMap(item=>item.wallBinding?[item.wallBinding]:[]) : [];
  return <dialog ref={ref} className="pe-geometry-review" aria-labelledby="pe-geometry-review-title"
    onCancel={event => { event.preventDefault(); onCancel(); }}>
    <h2 id="pe-geometry-review-title">Что изменится в проекте</h2>
    <ul>{changes.map(({label,message}, index) => <li key={index}><strong>{label}</strong><span>{message}</span></li>)}</ul>
    <div className="pe-geometry-review-actions">
      <button type="button" className="vw-button" autoFocus onClick={onCancel}>Отмена</button>
      <button type="button" data-testid="apply-wall-geometry" className={bindings.length?'vw-button':'vw-button vw-button-primary'}
        onClick={()=>onConfirm()}>{bindings.length?'Применить только планировку':'Применить изменения'}</button>
      {bindings.length>0&&<button className="vw-button vw-button-primary" type="button" data-testid="review-wall-binding"
        onClick={()=>onConfirm(bindings)}>Предпросмотр трасс</button>}
    </div>
  </dialog>;
}

function WallForm({ wall, geometry, apply }) {
  return <>
    <form className="pe-form" onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      apply(() => editWall(geometry, wall.id, Object.fromEntries(['x1', 'z1', 'x2', 'z2', 'thickness'].map(key => [key, Number(data.get(key))]).concat([['material', data.get('material')]]))));
    }}>
      <h3>Стена · {fmt(wallLength(wall))} м</h3>
      <p className="pe-hint">{wall.type === 'bearing' ? 'Исходная несущая конструкция' : 'Перегородка'} · {wall.id.startsWith('wall-') ? 'новая' : wall.id.toUpperCase()}</p>
      <div className="pe-fields-grid">
        <NumberField label="Начало X, м" name="x1" value={wall.x1} />
        <NumberField label="Начало Z, м" name="z1" value={wall.z1} />
        <NumberField label="Конец X, м" name="x2" value={wall.x2} />
        <NumberField label="Конец Z, м" name="z2" value={wall.z2} />
      </div>
      <NumberField label="Толщина, м" name="thickness" value={wall.thickness} min={0.05} max={0.6} />
      <label className="pe-field"><span>Материал стены</span><select name="material" defaultValue={wall.material}>{Object.entries(WALL_MATERIALS).map(([key, material]) => <option key={key} value={key}>{material.name}</option>)}</select></label>
      <button className="vw-button vw-button-primary" type="submit">Применить стену</button>
      <p className="pe-hint">Общие концы соседних стен перемещаются вместе. Проёмы сохраняют отступ от начала стены.</p>
    </form>
    <form className="pe-form" onSubmit={event => {
      event.preventDefault();
      const length = Number(new FormData(event.currentTarget).get('length'));
      const ratio = length / wallLength(wall);
      apply(() => editWall(geometry, wall.id, { x2: wall.x1 + (wall.x2 - wall.x1) * ratio, z2: wall.z1 + (wall.z2 - wall.z1) * ratio }));
    }}><NumberField label="Точная длина, м" name="length" value={Number(wallLength(wall).toFixed(2))} min={0.1} max={142} /><button className="vw-button" type="submit">Задать длину от начала</button></form>
    <WallConstructionEditor wall={wall} geometry={geometry} apply={apply}/>
    <PartitionFrameEditor wall={wall} geometry={geometry} apply={apply}/>
    <button className="pe-delete" onClick={() => apply(() => removeWall(geometry, wall.id))}><Trash2 size={14} />Удалить стену и её проёмы</button>
  </>;
}
function OpeningForm({
  opening,
  geometry,
  apply,
}) {
  const isDoor =
    opening.type ===
    'door';

  const hingeSide =
    opening.hingeSide ??
    'start';

  const swingSide =
    opening.swingSide ??
    1;

  return (
    <>
      <form
        className="pe-form"
        onSubmit={
          event => {
            event.preventDefault();

            const data =
              new FormData(
                event.currentTarget
              );

            apply(
              () =>
                editOpening(
                  geometry,
                  opening.id,
                  {
                    position:
                      Number(
                        data.get(
                          'position'
                        )
                      ),

                    width:
                      Number(
                        data.get(
                          'width'
                        )
                      ),

                    height:
                      Number(
                        data.get(
                          'height'
                        )
                      ),

                    sillHeight:
                      isDoor
                        ? 0
                        : Number(
                            data.get(
                              'sillHeight'
                            )
                          ),

                    ...(
                      isDoor
                        ? {
                            hingeSide:
                              data.get(
                                'hingeSide'
                              ),

                            swingSide:
                              Number(
                                data.get(
                                  'swingSide'
                                )
                              ),
                          }
                        : {}
                    ),
                  }
                )
            );
          }
        }
      >
        <h3>
          {isDoor
            ? 'Дверной проём'
            : 'Оконный проём'}
        </h3>

        <p className="pe-hint">
          Стена{' '}
          {opening.wallId.startsWith(
            'wall-'
          )
            ? 'пользовательская'
            : opening.wallId.toUpperCase()}
        </p>

        <NumberField
          label="Отступ от начала стены, м"
          name="position"
          value={opening.position}
        />

        <NumberField
          label="Ширина проёма, м"
          name="width"
          value={opening.width}
          min={0.2}
          max={4}
        />

        <NumberField
          label="Высота проёма, м"
          name="height"
          value={opening.height}
          min={0.2}
          max={4}
        />

        {!isDoor && (
          <NumberField
            label="Подоконник от пола, м"
            name="sillHeight"
            value={
              opening.sillHeight
            }
            max={5}
          />
        )}

        {isDoor && (
          <>
            <label className="pe-field">
              <span>
                Петли
              </span>

              <select
                name="hingeSide"
                defaultValue={
                  hingeSide
                }
              >
                <option value="start">
                  Слева по направлению стены
                </option>

                <option value="end">
                  Справа по направлению стены
                </option>
              </select>
            </label>

            <label className="pe-field">
              <span>
                Сторона открывания
              </span>

              <select
                name="swingSide"
                defaultValue={
                  String(
                    swingSide
                  )
                }
              >
                <option value="1">
                  Сторона A
                </option>

                <option value="-1">
                  Сторона B
                </option>
              </select>
            </label>
          </>
        )}

        <button
          className="vw-button vw-button-primary"
          type="submit"
        >
          Применить проём
        </button>

        <p className="pe-hint">
          Мышью — магнит{' '}
          {OPENING_SNAP_MM} мм.
          Числом можно задать
          точный размер.
        </p>
      </form>

      {isDoor && (
        <div className="pe-opening-actions">
          <button
            className="vw-button"
            type="button"
            onClick={
              () =>
                apply(
                  () =>
                    editOpening(
                      geometry,
                      opening.id,
                      {
                        hingeSide:
                          hingeSide ===
                            'start'
                            ? 'end'
                            : 'start',
                      }
                    )
                )
            }
          >
            Поменять петли
          </button>

          <button
            className="vw-button"
            type="button"
            onClick={
              () =>
                apply(
                  () =>
                    editOpening(
                      geometry,
                      opening.id,
                      {
                        swingSide:
                          swingSide ===
                            1
                            ? -1
                            : 1,
                      }
                    )
                )
            }
          >
            Перевернуть открывание
          </button>
        </div>
      )}

      <button
        className="pe-delete"
        onClick={
          () =>
            apply(
              () => ({
                ...geometry,

                openings:
                  geometry.openings.filter(
                    item =>
                      item.id !==
                      opening.id
                  ),
              })
            )
        }
      >
        <Trash2 size={14} />
        Удалить проём
      </button>
    </>
  );
}

function WallSceneLink({ faces, initialFaceId, onOpen }) {
  const [faceId, setFaceId] = useState(() => initialFaceId ?? (faces.length === 1 ? faces[0].id : ''));
  const face = faces.find(item => item.id === faceId);
  return <div className="pe-wall-scene-link">
    {faces.length > 1 && <label className="pe-field"><span>С какой стороны смотреть</span>
      <select value={face?.id || ''} onChange={event=>setFaceId(event.target.value)}>
        <option value="">Стена целиком</option>
        {faces.map((item,index)=><option key={item.id} value={item.id}>{item.roomName} · грань {index+1}</option>)}
      </select>
    </label>}
    <button type="button" className="vw-button" data-testid="plan-wall-open-3d" onClick={()=>onOpen(face)}>
      <Box size={15}/>Показать в 3D
    </button>
  </div>;
}

export default function PlanEditor({ plan, roomRegistry = [], finishes = {}, onFinishesChange, onUnderlayChange, onRoomRegistryChange, onChange, onReviewGeometry, onClose, onUndo, onRedo, canUndo, canRedo,onSceneReady,saveStatus,saveWarning,guide, initialNavigation, onOpenWall3D, onOpenWallBinding }) {
  const geometry = plan;
  const rooms = useMemo(() => identifyRooms({ walls: plan.walls }, roomRegistry), [plan.walls, roomRegistry]);

  // ROOM_DISPLAY_ORDER_V1
  //
  // room.id is the permanent project identity.
  // displayNumber is only the contiguous ordinal
  // of rooms that physically exist right now.
  const displayRooms =
    useMemo(
      () =>
        rooms.rooms.map(
          (
            room,
            index
          ) => {
            const displayNumber =
              index + 1;

            const automaticName =
              !room.nameCustom &&
              typeof room.name ===
                'string' &&
              /^Помещение \d+$/.test(
                room.name
              );

            return {
              ...room,

              displayNumber,

              displayName:
                automaticName
                  ? 'Помещение ' +
                    displayNumber
                  : room.name,
            };
          }
        ),
      [
        rooms.rooms,
      ]
    );

  // ROOM_CREATION_FEEDBACK_V1
  //
  // Do not flash all existing rooms when the editor opens.
  // Only a room identity that appears after the initial render
  // is treated as a newly created room.
  const roomFeedbackReady =
    useRef(false);

  const previousRoomIds =
    useRef(
      new Set()
    );

  const [
    newRoomFeedback,
    setNewRoomFeedback,
  ] = useState(null);


  useEffect(
    () => {
      const currentIds =
        new Set(
          rooms.rooms.map(
            room =>
              room.id
          )
        );


      if (
        !roomFeedbackReady.current
      ) {
        previousRoomIds.current =
          currentIds;

        roomFeedbackReady.current =
          true;

        return;
      }


      const addedRooms =
        rooms.rooms.filter(
          room =>
            !previousRoomIds.current.has(
              room.id
            )
        );


      previousRoomIds.current =
        currentIds;


      if (
        !addedRooms.length
      ) {
        return;
      }


      const room =
        addedRooms.at(-1);


      setNewRoomFeedback({
        id:
          room.id,

        name:
          room.name,

        area:
          room.area,
      });


      const timer =
        window.setTimeout(
          () => {
            setNewRoomFeedback(
              current =>
                current?.id ===
                room.id
                  ? null
                  : current
            );
          },
          2400
        );


      return () =>
        window.clearTimeout(
          timer
        );
    },
    [
      rooms.rooms,
    ]
  );
  const [tool, setTool] = useState('select');
  const [selection, setSelection] = useState(() => initialNavigation?.selection || null);
  const openingObstructions = useMemo(() => openingWallObstructions(geometry), [geometry.walls, geometry.openings, geometry.height]);
  const obstruction = openingObstructions.find(issue =>
    (selection?.type === 'wall' && issue.wallId === selection.id) ||
    (selection?.type === 'opening' && issue.openingId === selection.id)) || openingObstructions[0];
  const [partitionInspection,setPartitionInspection]=useState(false);
  const [roomMessage,setRoomMessage]=useState('');
  const selectedRoom=selection?.type==='room'?displayRooms.find(room=>room.id===selection.id):null;
  const selectRoom=room=>{setSelection({type:'room',id:room.id});setRoomMessage('');setError('');};
  const applyRoomName=(roomId,name)=>{
    try{onRoomRegistryChange?.(renameRoom(geometry,roomRegistry,roomId,name));setRoomMessage('Название помещения применено.');setError('');}
    catch(cause){setError(cause.message);}
  };
  const [start, setStart] = useState(null);
  const [cursor, setCursor] = useState(null);
  const [error, setError] = useState('');
  const [geometryReview, setGeometryReview] = useState(null);
  const [wallInteraction, setWallInteraction] = useState(null);
  const [openingInteraction, setOpeningInteraction] = useState(null);
  const [tileDrag, setTileDrag] = useState(null);

  // CAD_CLIPBOARD_V1
  // Internal CAD clipboard.
  // Text inputs keep the normal operating-system clipboard.
  const [
    cadClipboard,
    setCadClipboard,
  ] = useState(null);

  const [
    pasteOpening,
    setPasteOpening,
  ] = useState(null);
  const [ortho, setOrtho] = useState(true);
  const bounds = planBounds(plan);
  const svg = useRef();
  const dialog = useRef();
  const elementDrag = useElementDrag(svg);
  const viewport = usePlanViewport(svg, plan, [], [], [], initialNavigation?.view);
  const navigationSnapshot = () => ({ selection, view:viewport.view });
  const closePlan = () => onClose(navigationSnapshot());
  const wall = selection?.type === 'wall' ? geometry.walls.find(item => item.id === selection.id) : null;
  const opening = selection?.type === 'opening' ? geometry.openings.find(item => item.id === selection.id) : null;
  useEffect(() => {
    const previous = document.activeElement;
    dialog.current.querySelector('button').focus();
    return () => { if (previous?.isConnected) previous.focus(); };
  }, []);
  useEffect(() => {
    const globalUndo = event => {
      if (!isUndoShortcut(event) && !isRedoShortcut(event)) return;
      event.preventDefault();
      event.stopPropagation();
      if (geometryReview) return;
      try { if (event.shiftKey) onRedo(); else onUndo(); }
      catch (cause) { setError(cause.message); }
    };
    window.addEventListener('keydown', globalUndo, true);
    return () => window.removeEventListener('keydown', globalUndo, true);
  }, [geometryReview, onUndo, onRedo]);
  const requestGeometry = next => {
    const checked = checkedGeometry(next,{baseline:geometry});
    const review = onReviewGeometry?.(checked);
    if (review?.changes.length) setGeometryReview({ next:checked, review, selection });
    else onChange(checked, review);
  };
  const apply = operation => {
    try {
      const next = operation();
      if (next) requestGeometry(next);
      setError('');
      return true;
    } catch (cause) {
      setError(cause.message);
      return false;
    }
  };
  const selectTool = next => {
    setTool(next);
    setStart(null);
    setCursor(null);
    setWallInteraction(null);
    setOpeningInteraction(null);
    setPasteOpening(null);
    setError('');
  };
  // MAGNETIC_WALL_SNAP_V2
  //
  // General plan point stays on the canonical
  // 1 mm model grid.
  // Magnetic wall snapping itself works in SCREEN pixels.
  const pointAt = event => {
    const point =
      svg.current.createSVGPoint();

    point.x =
      event.clientX;

    point.y =
      event.clientY;

    const pointOnPlan =
      point.matrixTransform(
        svg.current
          .getScreenCTM()
          .inverse()
      );

    return {
      x:
        Math.round(
          pointOnPlan.x *
          1000
        ) /
        1000,

      z:
        Math.round(
          pointOnPlan.y *
          1000
        ) /
        1000,
    };
  };
  useEffect(() => {
    if (!tileDrag || !onFinishesChange) return undefined;
    const move = event => {
      const point = pointAt(event);
      const dx = point.x - tileDrag.start.x;
      const dz = point.z - tileDrag.start.z;
      const currentLayout = finishes.tileLayouts?.[tileDrag.index];
      const room = displayRooms.find(item => item.id === currentLayout?.roomId) || displayRooms[tileDrag.index];
      const contour = room?.contour || [];
      const minX = contour.length ? Math.min(...contour.map(item => item.x)) : tileDrag.originX;
      const maxX = contour.length ? Math.max(...contour.map(item => item.x)) : tileDrag.originX + tileDrag.width;
      const minZ = contour.length ? Math.min(...contour.map(item => item.z)) : tileDrag.originZ;
      const maxZ = contour.length ? Math.max(...contour.map(item => item.z)) : tileDrag.originZ + tileDrag.depth;
      const nextX = Math.max(minX, Math.min(maxX - tileDrag.width, tileDrag.originX + dx));
      const nextZ = Math.max(minZ, Math.min(maxZ - tileDrag.depth, tileDrag.originZ + dz));
      const next = structuredClone(finishes);
      next.tileLayouts = (next.tileLayouts || []).map((item, index) => index === tileDrag.index ? { ...item, originX: nextX, originZ: nextZ } : item);
      onFinishesChange(next);
    };
    const up = event => {
      const point = pointAt(event);
      const target = displayRooms.find(room => {
        const contour = room.contour || [];
        if (!contour.length) return false;
        const minX = Math.min(...contour.map(item => item.x)); const maxX = Math.max(...contour.map(item => item.x));
        const minZ = Math.min(...contour.map(item => item.z)); const maxZ = Math.max(...contour.map(item => item.z));
        return point.x >= minX && point.x <= maxX && point.z >= minZ && point.z <= maxZ;
      });
      if (target && onFinishesChange) {
        const next = structuredClone(finishes);
        next.tileLayouts = (next.tileLayouts || []).map((item, index) => index === tileDrag.index ? { ...item, roomId: target.id } : item);
        onFinishesChange(next);
      }
      setTileDrag(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up, { once: true });
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, [tileDrag, finishes, onFinishesChange]);


  const nearestWallTarget =
    (
      event,
      targets,
      maxDistancePx
    ) =>
      findNearestSvgTarget({
        svg:
          svg.current,

        event,

        targets,

        getPoint:
          target =>
            target.point,

        maxDistancePx,

        evaluate:
          target =>
            interactionResult(
              INTERACTION_STATUS.VALID,
              {
                label:
                  target.label,

                commitAllowed:
                  true,

                snapPoint:
                  target.point,

                targetId:
                  target.id,

                target,
              }
            ),
      });


  const wallInteractionAt =
    event => {
      const rawPoint =
        pointAt(
          event
        );

      const freePoint =
        wallSnapFreePoint(
          rawPoint,
          start,
          ortho
        );


      /*
       * Alt temporarily disables object snap.
       * 1 mm model precision and ortho remain active.
       */
      let snapCandidate =
        null;


      if (!event.altKey) {

        const candidates =
          wallSnapCandidates(
            geometry,
            freePoint,
            start,
            ortho
          );


        /*
         * Semantic snap priority:
         *
         * ENDPOINT
         * INTERSECTION
         * MIDPOINT
         * WALL ATTACHMENT
         */
        snapCandidate =
          nearestWallTarget(
            event,
            candidates.endpoints,
            20
          ) ||
          nearestWallTarget(
            event,
            candidates.intersections,
            19
          ) ||
          nearestWallTarget(
            event,
            candidates.midpoints,
            15
          ) ||
          nearestWallTarget(
            event,
            candidates.attachments,
            18
          );
      }


      const point =
        snapCandidate
          ? {
              x:
                snapCandidate.point.x,

              z:
                snapCandidate.point.z,
            }
          : freePoint;


      const zeroLength =
        Boolean(
          start &&
          Math.hypot(
            point.x -
              start.x,

            point.z -
              start.z
          ) <
            0.001
        );


      let feedback;


      if (zeroLength) {

        feedback =
          interactionResult(
            INTERACTION_STATUS.INVALID,
            {
              label:
                'НЕЛЬЗЯ',

              reason:
                'Начало и конец стены совпадают.',

              commitAllowed:
                false,
            }
          );

      } else if (
        snapCandidate
      ) {

        feedback =
          snapCandidate.feedback;

      } else {

        feedback =
          interactionResult(
            INTERACTION_STATUS.VALID,
            {
              label:
                start
                  ? 'ПОСТАВИТЬ КОНЕЦ'
                  : 'НАЧАТЬ СТЕНУ',

              commitAllowed:
                true,
            }
          );
      }


      return {
        point,

        snap:
          snapCandidate
            ? {
                type:
                  snapCandidate
                    .target
                    .type,

                id:
                  snapCandidate
                    .target
                    .id,

                label:
                  snapCandidate
                    .target
                    .label,
              }
            : null,

        feedback,
      };
    };
  const updateWallInteraction =
    event => {
      if (
        tool !== 'wall'
      ) {
        return;
      }

      const next =
        wallInteractionAt(
          event
        );

      setCursor(
        next.point
      );

      setWallInteraction(
        next
      );
    };
  const draw = event => {
    if (
      tool !== 'wall'
    ) {
      if (
        tool === 'select'
      ) {
        setSelection(null);
      }

      return;
    }

    const interaction =
      wallInteractionAt(
        event
      );

    const point =
      interaction.point;

    setCursor(
      point
    );

    setWallInteraction(
      interaction
    );

    if (!start) {
      setStart(
        point
      );

      setError('');
      return;
    }

    if (
      !interaction.feedback
        .commitAllowed
    ) {
      setError(
        interaction.feedback.reason ||
        'Стена в этой точке недопустима.'
      );

      return;
    }

    const wallId =
      id('wall');

    if (
      apply(
        () =>
          addWall(
            geometry,
            start,
            point,
            wallId
          )
      )
    ) {
      setSelection({
        type:
          'wall',

        id:
          wallId,
      });

      setStart(point);
      setCursor(point);
      setWallInteraction(null);
      setError('');
    }
  };
  const openingMoveInteraction = (
    item,
    freePoint
  ) => {
    const host =
      geometry.walls.find(
        wall =>
          wall.id ===
          item.wallId
      );

    if (!host) {
      return {
        position:
          item.position,

        point:
          freePoint,

        feedback:
          interactionResult(
            INTERACTION_STATUS.INVALID,
            {
              label:
                'НЕЛЬЗЯ',

              reason:
                'Стена проёма не найдена.',

              commitAllowed:
                false,
            }
          ),
      };
    }

    let position;

    try {
      position =
        openingPositionOnWall(
          geometry,
          item.id,
          freePoint
        );
    } catch (cause) {
      return {
        position:
          item.position,

        point:
          freePoint,

        feedback:
          interactionResult(
            INTERACTION_STATUS.INVALID,
            {
              label:
                'НЕЛЬЗЯ',

              reason:
                cause instanceof Error
                  ? cause.message
                  : 'Не удалось переместить проём.',

              commitAllowed:
                false,
            }
          ),
      };
    }

    const length =
      wallLength(host);

    const dx =
      (
        host.x2 -
        host.x1
      ) / length;

    const dz =
      (
        host.z2 -
        host.z1
      ) / length;

    const x =
      host.x1 +
      dx *
        position;

    const z =
      host.z1 +
      dz *
        position;

    const center = {
      x:
        host.x1 +
        dx *
          (
            position +
            item.width /
              2
          ),

      z:
        host.z1 +
        dz *
          (
            position +
            item.width /
              2
          ),
    };

    const leftMm =
      Math.round(
        position *
        1000
      );

    const widthMm =
      Math.round(
        item.width *
        1000
      );

    const rightMm =
      Math.round(
        Math.max(
          0,
          length -
          position -
          item.width
        ) *
        1000
      );

    try {
      /*
       * Model validation is the authority.
       * No project mutation occurs here.
       */
      editOpening(
        geometry,
        item.id,
        {
          position,
        }
      );

      return {
        position,

        point: {
          x,
          z,
        },

        center,

        feedback:
          interactionResult(
            INTERACTION_STATUS.VALID,
            {
              label:
                'СЛЕВА ' +
                leftMm +
                ' · ПРОЁМ ' +
                widthMm +
                ' · СПРАВА ' +
                rightMm +
                ' мм',

              commitAllowed:
                true,

              targetId:
                item.wallId,

              target:
                host,
            }
          ),
      };
    } catch (cause) {
      return {
        position,

        point: {
          x,
          z,
        },

        center,

        feedback:
          interactionResult(
            INTERACTION_STATUS.INVALID,
            {
              label:
                'НЕЛЬЗЯ',

              reason:
                cause instanceof Error
                  ? cause.message
                  : 'Проём нельзя поставить здесь.',

              commitAllowed:
                false,

              targetId:
                item.wallId,

              target:
                host,
            }
          ),
      };
    }
  };
  const openingInteractionAt = (
    event,
    item
  ) => {
    const point =
      pointAt(event);

    const length =
      wallLength(item);

    if (
      !Number.isFinite(length) ||
      length <= 0
    ) {
      return {
        wallId:
          item.id,

        distance:
          0,

        point: {
          x:
            item.x1,

          z:
            item.z1,
        },

        feedback:
          interactionResult(
            INTERACTION_STATUS.INVALID,
            {
              label:
                'НЕЛЬЗЯ',

              reason:
                'Некорректная длина стены.',

              commitAllowed:
                false,
            }
          ),
      };
    }

    const dx =
      (
        item.x2 -
        item.x1
      ) / length;

    const dz =
      (
        item.z2 -
        item.z1
      ) / length;

    /*
     * Same distance formula that clickWall
     * historically used.
     */
    const distance =
      (
        (
          point.x -
          item.x1
        ) *
        (
          item.x2 -
          item.x1
        ) +
        (
          point.z -
          item.z1
        ) *
        (
          item.z2 -
          item.z1
        )
      ) / length;

    const previewId =
      '__opening-preview__';

    try {
      if (pasteOpening?.kind === 'opening') {
        const copy = pasteOpening.value;
        if (copy.width > length + 0.000001) throw new Error('Скопированный проём шире выбранной стены.');
        const position = Math.round(Math.max(0, Math.min(length - copy.width, distance - copy.width / 2)) * 1000) / 1000;
        const previewOpening = {
          id: previewId,
          wallId: item.id,
          type: copy.type,
          width: copy.width,
          height: copy.height,
          sillHeight: copy.type === 'door' ? 0 : copy.sillHeight,
          position,
        };
        checkedGeometry({ ...geometry, openings: [...geometry.openings, previewOpening] });
        const centerDistance = position + copy.width / 2;
        const leftMm = Math.round(position * 1000);
        const widthMm = Math.round(copy.width * 1000);
        const rightMm = Math.round(Math.max(0, length - position - copy.width) * 1000);
        return {
          wallId: item.id,
          distance,
          opening: previewOpening,
          point: { x: item.x1 + dx * centerDistance, z: item.z1 + dz * centerDistance },
          feedback: interactionResult(INTERACTION_STATUS.VALID, {
            label: `СЛЕВА ${leftMm} · ПРОЁМ ${widthMm} · СПРАВА ${rightMm} мм`,
            commitAllowed: true,
            targetId: item.id,
            target: item,
          }),
        };
      }

      /*
       * addOpening is the model authority.
       * This does not mutate geometry.
       */
      const previewGeometry =
        addOpening(
          geometry,
          item.id,
          distance,
          tool,
          previewId
        );

      const previewOpening =
        previewGeometry.openings.find(
          opening =>
            opening.id ===
            previewId
        );

      if (!previewOpening) {
        throw new Error(
          'Не удалось рассчитать положение проёма.'
        );
      }

      const centerDistance =
        previewOpening.position +
        previewOpening.width / 2;

      return {
        wallId:
          item.id,

        distance,

        opening:
          previewOpening,

        point: {
          x:
            item.x1 +
            dx *
              centerDistance,

          z:
            item.z1 +
            dz *
              centerDistance,
        },

        feedback:
          interactionResult(
            INTERACTION_STATUS.VALID,
            {
              label:
                tool === 'door'
                  ? 'ДВЕРЬ'
                  : 'ОКНО',

              commitAllowed:
                true,

              targetId:
                item.id,

              target:
                item,
            }
          ),
      };
    } catch (cause) {
      const projectedDistance =
        Math.max(
          0,
          Math.min(
            length,
            distance
          )
        );

      return {
        wallId:
          item.id,

        distance,

        point: {
          x:
            item.x1 +
            dx *
              projectedDistance,

          z:
            item.z1 +
            dz *
              projectedDistance,
        },

        feedback:
          interactionResult(
            INTERACTION_STATUS.INVALID,
            {
              label:
                'НЕЛЬЗЯ',

              reason:
                cause instanceof Error
                  ? cause.message
                  : 'Проём нельзя разместить в этой точке.',

              commitAllowed:
                false,
            }
          ),
      };
    }
  };

  const updateOpeningInteraction = (
    event,
    item
  ) => {
    if (
      tool !== 'door' &&
      tool !== 'window'
    ) {
      return;
    }

    setOpeningInteraction(
      openingInteractionAt(
        event,
        item
      )
    );
  };
  const clickWall = (event, item) => {
    event.stopPropagation();

    if (tool === 'wall') {
      draw(event);
      return;
    }

    if (
      tool === 'door' ||
      tool === 'window'
    ) {
      const interaction =
        openingInteractionAt(
          event,
          item
        );

      setOpeningInteraction(
        interaction
      );

      if (
        !pasteOpening &&
        !interaction.feedback
          .commitAllowed
      ) {
        setError(
          interaction.feedback.reason ||
          'Проём нельзя разместить здесь.'
        );

        return;
      }

      const openingId =
        id('opening');

      if (
        apply(
          () => {
            if (!pasteOpening) {
              return addOpening(
                geometry,
                item.id,
                interaction.distance,
                tool,
                openingId
              );
            }

            const copy =
              pasteOpening.value;

            const hostLength =
              wallLength(
                item
              );

            if (
              copy.width >
              hostLength +
              0.000001
            ) {
              throw new Error(
                'Скопированный проём шире выбранной стены.'
              );
            }

            const maxPosition =
              Math.max(
                0,
                hostLength -
                copy.width
              );

            const position =
              Math.round(
                Math.max(
                  0,
                  Math.min(
                    maxPosition,
                    interaction.distance -
                    copy.width /
                    2
                  )
                ) *
                1000
              ) /
              1000;

            return checkedGeometry({
              ...geometry,

              openings: [
                ...geometry.openings,

                {
                  id:
                    openingId,

                  wallId:
                    item.id,

                  type:
                    copy.type,

                  width:
                    copy.width,

                  height:
                    copy.height,

                  sillHeight:
                    copy.type ===
                      'door'
                      ? 0
                      : copy.sillHeight,

                  position,
                },
              ],
            });
          }
        )
      ) {
        setSelection({
          type:
            'opening',

          id:
            openingId,
        });

        setOpeningInteraction(
          null
        );

        setPasteOpening(
          null
        );

        setTool(
          'select'
        );

        setError('');
      }

      return;
    }

    setSelection({
      type:
        'wall',

      id:
        item.id,
    });

    setError('');
  };
  const clipboardItemForSelection =
    () => {
      if (
        selection?.type ===
        'wall'
      ) {
        const sourceWall =
          geometry.walls.find(
            item =>
              item.id ===
              selection.id
          );

        if (!sourceWall) {
          throw new Error(
            'Выбранная стена не найдена.'
          );
        }

        if (
          sourceWall.type ===
          'bearing'
        ) {
          throw new Error(
            'Несущую стену нельзя дублировать. Копирование доступно для перегородок.'
          );
        }

        return {
          kind:
            'wall',

          value: {
            x1:
              sourceWall.x1,

            z1:
              sourceWall.z1,

            dx:
              sourceWall.x2 -
              sourceWall.x1,

            dz:
              sourceWall.z2 -
              sourceWall.z1,

            thickness:
              sourceWall.thickness,

            material:
              sourceWall.material,
          },
        };
      }


      if (
        selection?.type ===
        'opening'
      ) {
        const sourceOpening =
          geometry.openings.find(
            item =>
              item.id ===
              selection.id
          );

        if (!sourceOpening) {
          throw new Error(
            'Выбранный проём не найден.'
          );
        }

        return {
          kind:
            'opening',

          value: {
            type:
              sourceOpening.type,

            width:
              sourceOpening.width,

            height:
              sourceOpening.height,

            sillHeight:
              sourceOpening.sillHeight,
          },
        };
      }


      throw new Error(
        'Сначала выберите стену, окно или дверь.'
      );
    };


  const copySelection =
    () => {
      try {
        const item =
          clipboardItemForSelection();

        setCadClipboard(
          item
        );

        setError('');

        return item;
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : 'Не удалось скопировать объект.'
        );

        return null;
      }
    };


  const pasteClipboard =
    source => {
      const item =
        source ||
        cadClipboard;

      if (!item) {
        setError(
          'Буфер CAD пуст. Сначала выберите объект и нажмите Ctrl+C.'
        );

        return false;
      }


      if (
        item.kind ===
        'opening'
      ) {
        setPasteOpening(
          item
        );

        setTool(
          item.value.type
        );

        setStart(null);
        setCursor(null);
        setWallInteraction(null);
        setOpeningInteraction(null);
        setError('');

        return true;
      }


      if (
        item.kind ===
        'wall'
      ) {
        const sourceWall =
          selection?.type ===
            'wall'
            ? geometry.walls.find(
                candidate =>
                  candidate.id ===
                  selection.id
              )
            : null;

        const baseX =
          sourceWall?.x1 ??
          item.value.x1;

        const baseZ =
          sourceWall?.z1 ??
          item.value.z1;

        const offset =
          .25;

        const x1 =
          Math.round(
            (
              baseX +
              offset
            ) *
            1000
          ) /
          1000;

        const z1 =
          Math.round(
            (
              baseZ +
              offset
            ) *
            1000
          ) /
          1000;

        const x2 =
          Math.round(
            (
              x1 +
              item.value.dx
            ) *
            1000
          ) /
          1000;

        const z2 =
          Math.round(
            (
              z1 +
              item.value.dz
            ) *
            1000
          ) /
          1000;

        const wallId =
          id('wall');

        const copiedWall = {
          id:
            wallId,

          x1,
          z1,
          x2,
          z2,

          thickness:
            item.value.thickness,

          material:
            item.value.material,

          type:
            'partition',
        };


        if (
          apply(
            () =>
              checkedGeometry({
                ...geometry,

                walls: [
                  ...geometry.walls,
                  copiedWall,
                ],
              })
          )
        ) {
          setSelection({
            type:
              'wall',

            id:
              wallId,
          });

          setTool(
            'select'
          );

          setError('');

          return true;
        }

        return false;
      }


      setError(
        'Тип объекта пока не поддерживается буфером CAD.'
      );

      return false;
    };
  const keyDown = event => {
    if(partitionInspection||geometryReview)return;
    if (event.key === 'Escape') {
      event.stopPropagation();
      if (pasteOpening) {
        event.preventDefault();
        setPasteOpening(null);
        setOpeningInteraction(null);
        setTool('select');
        setError('');
        return;
      }
      if (start) {
        setStart(null);
        setCursor(null);
        setWallInteraction(null);
        setOpeningInteraction(null);
      } else if (
        tool === 'door' ||
        tool === 'window'
      ) {
        setOpeningInteraction(null);
        setTool('select');
      } else {
        closePlan();
      }
    }
    const input = typeof event.target?.closest === 'function' && event.target.closest('input, select, textarea');

    const commandKey =
      !input &&
      (
        event.ctrlKey ||
        event.metaKey
      )
        ? isCommandKey(event, 'KeyC')
          ? 'c'
          : isCommandKey(event, 'KeyV')
            ? 'v'
            : isCommandKey(event, 'KeyD')
              ? 'd'
              : ''
        : '';

    if (commandKey === 'c') {
      event.preventDefault();
      event.stopPropagation();
      copySelection();
      return;
    }

    if (commandKey === 'v') {
      event.preventDefault();
      event.stopPropagation();
      pasteClipboard();
      return;
    }

    if (commandKey === 'd') {
      event.preventDefault();
      event.stopPropagation();

      const copied =
        copySelection();

      if (copied) {
        pasteClipboard(
          copied
        );
      }

      return;
    }
    if (!input && isDeleteKey(event) && selection) {
      event.preventDefault();
      event.stopPropagation();

      elementDrag.cancel();

      let deleted = false;

      if (selection.type === 'wall') {
        deleted = apply(
          () =>
            removeWall(
              geometry,
              selection.id
            )
        );
      } else if (
        selection.type === 'opening'
      ) {
        deleted = apply(
          () => ({
            ...geometry,
            openings:
              geometry.openings.filter(
                item =>
                  item.id !==
                  selection.id
              ),
          })
        );
      }

      if (deleted) {
        setSelection(null);
      }

      return;
    }

    if (isUndoShortcut(event) || isRedoShortcut(event)) {
      event.preventDefault();
      event.stopPropagation();
      if (isRedoShortcut(event)) onRedo(); else onUndo();
      return;
    }
    if (event.key === 'Tab') {
      const focusable = [...dialog.current.querySelectorAll('button:not(:disabled),input,select,[tabindex="0"]')].filter(node => node.getClientRects().length);
      const first = focusable[0], last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  };
  useEffect(() => {
    const globalClipboard = event => {
      if (!(event.ctrlKey || event.metaKey) || !['KeyC', 'KeyV', 'KeyD'].includes(event.code) || isEditingTarget(event.target)) return;
      keyDown(event);
    };
    window.addEventListener('keydown', globalClipboard, true);
    return () => window.removeEventListener('keydown', globalClipboard, true);
  }, [keyDown]);

  return <section className="pe-dialog" role="dialog" aria-modal="true" aria-labelledby="pe-title" ref={dialog} onKeyDown={keyDown}>
    <header className="pe-header"><div><span>4SOLUTIONS VISION</span><h2 id="pe-title">Планировка по размерам</h2></div><button className="vw-button" onClick={closePlan}><ArrowLeft size={15} />Вернуться в проект</button></header>
    <div className="pe-toolbar"><div className="pe-tools">
      {[[ 'select', 'Выбор', MousePointer2 ], ['wall', 'Стена', PencilRuler], ['door', 'Дверь', DoorOpen], ['window', 'Окно', Box]].map(([key, label, Icon]) => <button key={key} className={tool === key ? 'active' : ''} aria-pressed={tool === key} onClick={() => selectTool(key)}><Icon size={15} />{label}</button>)}
      <button title="Отменить изменение планировки" aria-label="Отменить планировку" disabled={!canUndo} onClick={() => { setStart(null); setCursor(null); setWallInteraction(null); setOpeningInteraction(null); apply(() => { onUndo(); }); }}><Undo2 size={16} /></button>
      <button title="Повторить изменение планировки" aria-label="Повторить планировку" disabled={!canRedo} onClick={() => { setStart(null); setCursor(null); setWallInteraction(null); setOpeningInteraction(null); apply(() => { onRedo(); }); }}><Redo2 size={16} /></button>
    </div><label className="pe-ortho"><input type="checkbox" checked={ortho} onChange={event => setOrtho(event.target.checked)} />Прямые углы</label><span>Точность модели 1 мм · проёмы: магнит 10 мм · привязки подсвечиваются</span></div>
    <div className="pe-body"><div className="pe-drawing">
      <div className="pe-drawing-heading"><span>{tool === 'wall' ? start ? 'Выберите конец стены · Esc — отменить' : 'Нажмите начало, затем конец стены' : tool === 'door' || tool === 'window' ? 'Нажмите на стену в месте проёма' : 'Стену и проём можно перетаскивать. Название комнаты — нажать и переименовать'}</span><PlanNavigation viewport={viewport} label="план" /></div>
      <svg
        ref={svg}
        className={
          'pe-svg tool-' +
          tool
        }

        {...viewport.svgProps}
        {...elementDrag.handlers}

        onPointerDownCapture={event => {
          elementDrag.handlers
            .onPointerDownCapture(
              event
            );

          viewport.svgProps
            .onPointerDownCapture(
              event
            );
        }}

        onClickCapture={event => {
          viewport.svgProps
            .onClickCapture(
              event
            );

          if (
            !event
              .isPropagationStopped()
          ) {
            elementDrag.handlers
              .onClickCapture(
                event
              );
          }
        }}

        onLostPointerCapture={event => {
          viewport.svgProps
            .onLostPointerCapture(
              event
            );

          elementDrag.handlers
            .onLostPointerCapture(
              event
            );
        }}

        aria-label="Чертёж планировки"

        onClick={draw}

        onPointerMove={event => {
          elementDrag.handlers
            .onPointerMove(
              event
            );

          updateWallInteraction(
            event
          );
        }}

        onPointerLeave={() => {
          if (
            tool === 'wall' &&
            !start
          ) {
            setCursor(null);
            setWallInteraction(
              null
            );
          }
        }}
      >
        <defs><pattern id="pe-grid-small" width=".1" height=".1" patternUnits="userSpaceOnUse"><path d="M .1 0 L 0 0 0 .1" fill="none" stroke="#dce3e4" strokeWidth=".004" /></pattern><pattern id="pe-grid" width="1" height="1" patternUnits="userSpaceOnUse"><rect width="1" height="1" fill="url(#pe-grid-small)" /><path d="M 1 0 L 0 0 0 1" fill="none" stroke="#a6b7bd" strokeWidth=".012" /></pattern>{(finishes.tileLayouts || []).map(layout => { const room = displayRooms.find(item => item.id === layout.roomId); const contour = room?.contour || []; return <clipPath id={'pe-tile-room-' + layout.id.replace(/[^a-zA-Z0-9_-]/g, '-')} key={'clip-' + layout.id}><path d={contour.length > 2 ? 'M ' + contour.map(point => point.x + ' ' + point.z).join(' L ') + ' Z' : ''} /></clipPath>; })}</defs>
        <rect {...viewport.gridProps} fill="url(#pe-grid)" />< DrawingUnderlay value={plan.underlay} />
        <rect x="0" y="0" width={bounds.width} height={bounds.depth} fill="#dde6e5" opacity=".4" pointerEvents="none" />
        {(finishes.tileLayouts || []).map((layout, index) => { const clipId = 'pe-tile-room-' + layout.id.replace(/[^a-zA-Z0-9_-]/g, '-'); return <g key={layout.id} clipPath={'url(#' + clipId + ')'} onPointerDown={event => { event.stopPropagation(); setSelection({ type: 'tile', id: layout.id }); if (!layout.followSurface) setTileDrag({ index, start: pointAt(event), originX: layout.originX || 0, originZ: layout.originZ || 0, width: layout.areaWidthM || 0, depth: layout.areaHeightM || 0 }); }}><rect x={layout.originX || 0} y={layout.originZ || 0} width={layout.areaWidthM || 0} height={layout.areaHeightM || 0} fill="#d7a84b" opacity={selection?.type === 'tile' && selection.id === layout.id ? '.42' : '.25'} stroke="#a77d2d" strokeWidth=".025" /><path pointerEvents="none" d={'M ' + (layout.originX || 0) + ' ' + (layout.originZ || 0) + ' h ' + (layout.areaWidthM || 0) + ' v ' + (layout.areaHeightM || 0) + ' h ' + -(layout.areaWidthM || 0)} fill="none" stroke="#a77d2d" strokeWidth=".012" /></g>; })}
        <text x="0" y="-.5" className="pe-axis">X → · метры</text><text x="-.85" y=".1" className="pe-axis">Z ↓</text>
        {displayRooms.map(room => {
          const fresh =
            newRoomFeedback?.id ===
            room.id;

          const contour =
            Array.isArray(
              room.contour
            )
              ? room.contour
              : [];

          const contourPath =
            contour.length >= 3
              ? (
                  'M ' +
                  contour
                    .map(
                      point =>
                        point.x +
                        ' ' +
                        point.z
                    )
                    .join(' L ') +
                  ' Z'
                )
              : '';

          return (
            <g
              key={room.id}
              pointerEvents="none"
              data-room-id={room.id}
              data-room-new={
                fresh
                  ? 'true'
                  : undefined
              }
            >
              {contourPath && (
                <path
                  d={contourPath}
                  fill={
                    fresh
                      ? 'rgba(63, 170, 116, .22)'
                      : 'rgba(81, 140, 132, .045)'
                  }
                  stroke={
                    fresh
                      ? '#319264'
                      : '#518c84'
                  }
                  strokeWidth={
                    fresh
                      ? '.045'
                      : '.025'
                  }
                />
              )}

              <text
                x={room.label[0]}
                y={room.label[1]}
                textAnchor="middle"
                className="pe-dimension pe-room-label"
                data-testid="plan-room-label"
                style={{pointerEvents:tool==='select'&&onRoomRegistryChange?'auto':'none'}}
                role={onRoomRegistryChange?'button':undefined}
                tabIndex={tool==='select'&&onRoomRegistryChange?0:undefined}
                aria-label={`Переименовать помещение ${room.displayName}`}
                onPointerDown={event=>event.stopPropagation()}
                onClick={event=>{event.stopPropagation();selectRoom(room);}}
                onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();selectRoom(room);}}}
              >
                {room.displayName} · {fmt(room.area)} м²
              </text>

              {fresh && (
                <text
                  x={room.label[0]}
                  y={
                    room.label[1] +
                    .28
                  }
                  textAnchor="middle"
                  className="pe-dimension"
                  style={{
                    fontWeight: 700,
                  }}
                >
                  НОВОЕ ПОМЕЩЕНИЕ
                </text>
              )}
            </g>
          );
        })}
        {geometry.walls.map(item => {
          const length = wallLength(item);
          const angle = Math.atan2(item.z2 - item.z1, item.x2 - item.x1) * 180 / Math.PI;
          const midX = (item.x1 + item.x2) / 2, midZ = (item.z1 + item.z2) / 2;
          return <g
            key={item.id}
            data-wall-id={item.id}

            onPointerDown={event => {
              if (tool === 'select') {
                elementDrag.start(
                  event,
                  {
                    x:
                      item.x1,

                    z:
                      item.z1,
                  },

                  p => {
                    if (
                      apply(
                        () =>
                          editWall(
                            geometry,
                            item.id,
                            {
                              x1:
                                p.x,

                              z1:
                                p.z,

                              x2:
                                item.x2 +
                                p.x -
                                item.x1,

                              z2:
                                item.z2 +
                                p.z -
                                item.z1,
                            }
                          )
                      )
                    ) {
                      setSelection({
                        type:
                          'wall',

                        id:
                          item.id,
                      });
                    }
                  },

                  item
                );
              }
            }}

            onPointerMove={event => {
              updateOpeningInteraction(
                event,
                item
              );
            }}

            onPointerLeave={() => {
              setOpeningInteraction(
                current =>
                  current?.wallId ===
                  item.id
                    ? null
                    : current
              );
            }}

            onClick={event =>
              clickWall(
                event,
                item
              )
            }
          >
            <line x1={item.x1} y1={item.z1} x2={item.x2} y2={item.z2} stroke={wall?.id === item.id ? '#be8e42' : item.type === 'bearing' ? '#3e535c' : '#7c949b'} strokeWidth={item.thickness} />
            <line className="pe-wall-hit" x1={item.x1} y1={item.z1} x2={item.x2} y2={item.z2} stroke="transparent" strokeWidth={Math.max(item.thickness, .24)} />
            <text transform={'translate(' + midX + ' ' + midZ + ') rotate(' + (angle > 90 || angle < -90 ? angle + 180 : angle) + ')'} y="-.2" textAnchor="middle" className="pe-dimension">{fmt(length)} м</text>
            {wall?.id === item.id && <><circle cx={item.x1} cy={item.z1} r=".065" fill="#c58f34" /><circle cx={item.x2} cy={item.z2} r=".065" fill="#c58f34" /></>}
          </g>;
        })}
        {geometry.openings.map(item => {
          const host =
            geometry.walls.find(
              wall =>
                wall.id ===
                item.wallId
            );

          if (!host) {
            return null;
          }

          const length =
            wallLength(host);

          const dx =
            (
              host.x2 -
              host.x1
            ) / length;

          const dz =
            (
              host.z2 -
              host.z1
            ) / length;

          const preview =
            elementDrag.preview;

          const previewKind =
            preview?.shape?.id ===
              item.id
              ? preview.shape.kind
              : null;

          const moving =
            previewKind ===
            'opening';

          const resizing =
            previewKind ===
            'opening-resize';

          const dragging =
            moving ||
            resizing;

          let displayPosition =
            item.position;

              let displayWidth =
            item.width;

          let dragValid =
            true;

          let dragInteraction =
            null;

          if (moving) {
            dragInteraction =
              openingMoveInteraction(
                item,
                preview.point
              );

            displayPosition =
              dragInteraction
                ?.position ??
              item.position;

            dragValid =
              Boolean(
                dragInteraction
                  ?.feedback
                  ?.commitAllowed
              );
          }

          if (resizing) {
            try {
              const patch =
                openingResizePatchOnWall(
                  geometry,
                  item.id,
                  preview.shape.edge,
                  preview.point,
                  OPENING_SNAP_MM
                );

              displayPosition =
                patch.position;

              displayWidth =
                patch.width;

              /*
               * Validate only.
               * The project is committed once on pointer-up.
               */
              editOpening(
                geometry,
                item.id,
                patch
              );

              dragValid =
                true;
            } catch {
              dragValid =
                false;
            }
          }

          const x =
            host.x1 +
            dx *
              displayPosition;

          const z =
            host.z1 +
            dz *
              displayPosition;

          const hingeSide =
            item.hingeSide ??
            'start';

          const swingSide =
            item.swingSide ??
            1;

          const hingeX =
            hingeSide ===
              'end'
              ? displayWidth
              : 0;

          const closedX =
            hingeSide ===
              'end'
              ? 0
              : displayWidth;

          const openY =
            swingSide *
            displayWidth;

          const sweep =
            hingeSide ===
             'start'
              ? (
                  swingSide > 0
                    ? 1
                    : 0
                )
              : (
                  swingSide > 0
                    ? 0
                    : 1
                );

          return (
            <g
              key={item.id}

              data-opening-id={
                item.id
              }

              data-opening-dragging={
                dragging
                  ? 'true'
                  : undefined
              }

              transform={
                'translate(' +
                x +
                ' ' +
                z +
                ') rotate(' +
                (
                  Math.atan2(
                    dz,
                    dx
                  ) *
                  180 /
                  Math.PI
                ) +
                ')'
              }

              onPointerDown={event => {
                if (
                  tool !== 'select'
                ) {
                  return;
                }

                setSelection({
                  type:
                    'opening',

                  id:
                    item.id,
                });

                setError('');
                setOpeningInteraction(
                  null
                );

                elementDrag.start(
                  event,

                  {
                    x,
                    z,
                  },

                  next => {
                    const interaction =
                      openingMoveInteraction(
                        item,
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
                        'Проём нельзя переместить сюда.'
                      );

                      return;
                    }

                    if (
                      apply(
                        () =>
                          editOpening(
                            geometry,
                            item.id,
                            {
                             position:
                                interaction
                                  .position,
                            }
                          )
                      )
                    ) {
                      setSelection({
                        type:
                          'opening',

                        id:
                          item.id,
                      });

                      setError('');
                    }
                  },

                  {
                    kind:
                      'opening',

                    id:
                      item.id,

                    wallId:
                      item.wallId,
                  }
                );
              }}

              onClick={event => {
                event.stopPropagation();

                if (
                  tool === 'wall'
                ) {
                  draw(event);
                  return;
                }

                setSelection({
                  type:
                    'opening',

                  id:
                    item.id,
                });

                setTool(
                  'select'
                );

                setError('');
              }}
            >
              <rect
                x="0"
                y={
                  -host.thickness /
                    2 -
                  .015
                }
                width={
                  displayWidth
                }
                height={
                  host.thickness +
                  .03
                }
                fill={
                  dragging
                    ? (
                        dragValid
                          ? '#e8f7ef'
                          : '#fdebea'
                      )
                    : opening?.id ===
                      item.id
                      ? '#efcf91'
                      : '#eef3f3'
                }
                stroke={
                  dragging
                    ? (
                        dragValid
                          ? '#25865f'
                          : '#bb4b3e'
                      )
                    : item.type ===
                      'window'
                      ? '#368eaf'
                      : '#ac7d43'
                }
                strokeWidth={
                  dragging
                    ? '.045'
                    : '.025'
                }
                />

              {item.type ===
              'window'
                ? (
                    <line
                      x1="0"
                      y1="0"
                      x2={
                        displayWidth
                      }
                      y2="0"
                      stroke={
                        dragging
                          ? (
                              dragValid
                                ? '#25865f'
                                : '#bb4b3e'
                            )
                          : '#368eaf'
                      }
                      strokeWidth=".035"
                    />
                  )
                : (
                    <>
                      <line
                        x1={hingeX}
                        y1="0"
                        x2={hingeX}
                        y2={openY}
                        stroke={
                          dragging
                            ? (
                                dragValid
                                  ? '#25865f'
                                  : '#bb4b3e'
                              )
                            : '#ac7d43'
                        }
                        strokeWidth=".025"
                      />

                      <path
                        d={
                          'M ' +
                          closedX +
                          ' 0 A ' +
                          displayWidth +
                          ' ' +
                          displayWidth +
                          ' 0 0 ' +
                          sweep +
                          ' ' +
                          hingeX +
                          ' ' +
                          openY
                        }
                        fill="none"
                        stroke={
                          dragging
                            ? (
                                dragValid
                                  ? '#25865f'
                                  : '#bb4b3e'
                              )
                            : '#ac7d43'
                        }
                        strokeWidth=".015"
                      />
                    </>
                  )}
            </g>
          );
        })}

        {opening &&
          tool === 'select' && (
          <OpeningCadControls
            opening={opening}
            geometry={geometry}
            elementDrag={elementDrag}
            apply={apply}
            setSelection={setSelection}
            setError={setError}
          />
        )}

        {elementDrag.preview
          ?.shape
          ?.kind ===
          'opening' &&
          (() => {
            const draggedOpening =
              geometry.openings.find(
                item =>
                  item.id ===
                  elementDrag.preview
                    .shape.id
              );

            if (!draggedOpening) {
              return null;
            }

            const interaction =
              openingMoveInteraction(
                draggedOpening,
                elementDrag.preview
                  .point
              );

            return (
              <InteractionFeedback
                source={
                  interaction.center
                }

                end={
                  interaction.center
                }

                target={
                  interaction.center
                }

                feedback={
                  interaction.feedback
                }

                sourceRadius={
                  0.04
                }

                targetRadius={
                  0.13
                }

                showGuide={
                  false
                }

                showLabel
              />
            );
          })()}
        {tool === 'wall' &&
          wallInteraction &&
          <InteractionFeedback
            source={
              start || {
                x:
                  wallInteraction.point.x,

                z:
                  wallInteraction.point.z,
              }
            }

            end={{
              x:
                wallInteraction.point.x,

              z:
                wallInteraction.point.z,
            }}

            target={{
              x:
                wallInteraction.point.x,

              z:
                wallInteraction.point.z,
            }}

            feedback={
              wallInteraction.feedback
            }

            sourceRadius={
              start
                ? 0.1
                : 0.07
            }

            targetRadius={
              0.14
            }

            showGuide={
              Boolean(start)
            }

            showLabel
          />}

        {start &&
          cursor &&
          <text
            x={
              cursor.x +
              .15
            }
            y={
              cursor.z -
              .15
            }
            className="pe-dimension"
            pointerEvents="none"
          >
            {fmt(
              Math.hypot(
                cursor.x -
                  start.x,

                cursor.z -
                  start.z
              )
            )}{' '}
            м
          </text>}
        {(tool === 'door' ||
          tool === 'window') &&
          openingInteraction &&
          <InteractionFeedback
            source={{
              x:
                openingInteraction.point.x,

              z:
                openingInteraction.point.z,
            }}

            end={{
              x:
                openingInteraction.point.x,

              z:
                openingInteraction.point.z,
            }}

            target={{
              x:
                openingInteraction.point.x,

              z:
                openingInteraction.point.z,
            }}

            feedback={
              openingInteraction.feedback
            }

            sourceRadius={
              0.04
            }

            targetRadius={
              0.16
            }

            showGuide={
              false
            }

            showLabel
          />}

        {elementDrag.preview
          ?.shape
          ?.kind !==
          'opening' &&
          <DragPreview
            value={
              elementDrag.preview
            }
          />}
      </svg>
      <footer>{geometry.walls.length} стен · {geometry.openings.length} проёмов · Габарит {fmt(bounds.width)} × {fmt(bounds.depth)} м<span>Эскиз · конструктивные решения не проверены</span></footer>
    </div><aside className="pe-properties">
      <div className="pe-preview"><WorkspaceScene plan={plan} routes={[]} visibleSystems={{}} wallsVisible xray={false} flow={false} assemblyInspectionEnabled={false} selection={wall ? { type: 'wall', id: wall.id } : null} onSelect={next => { if (next?.type === 'wall') setSelection(next); }} view="orbit" reset={0} location="apartment" isolated onSceneReady={onSceneReady}/><span>3D · обновляется вместе с планом</span></div>
      {wall && onOpenWall3D && <WallSceneLink key={wall.id} faces={wallFinishFaces(plan,wall)} initialFaceId={selection.faceId}
        onOpen={face=>onOpenWall3D(wall,face,{...navigationSnapshot(),selection:{...selection,faceId:face?.id || ''}})}/>}
      {wall?.frameAssembly&&<button className="vw-button pe-inspection-open" data-testid="inspect-partition" onClick={()=>setPartitionInspection(true)}>Осмотреть каркас · отдельный разрез</button>}
      <div className="pe-property-scroll">
        {saveStatus==='Не сохранено'&&saveWarning&&<p className="pe-error" role="alert">{saveWarning}</p>}
        {obstruction&&<div className="pe-error" data-testid="opening-wall-obstruction">
          <div><strong>{obstruction.name}</strong>{openingObstructions.length>1&&<> · {openingObstructions.length}</>}
            <div role="status">{obstruction.message}</div>
            <button className="vw-button" type="button" onClick={()=>{
              setTool('select');setStart(null);setCursor(null);setWallInteraction(null);setOpeningInteraction(null);
              setSelection({type:'wall',id:obstruction.wallId});
            }}>Выбрать стену</button>
          </div>
        </div>}
        {selectedRoom&&onRoomRegistryChange&&<RoomNameForm key={selectedRoom.id} room={selectedRoom} onRename={applyRoomName}/>}
        {selectedRoom&&roomMessage&&<p role="status">{roomMessage} {saveStatus}</p>}
        <DrawingImport value={plan.underlay} onChange={onUnderlayChange} wallCount={geometry.walls.length} onImportWalls={walls=>{
          const same=(a,b)=>Math.hypot(a.x1-b.x1,a.z1-b.z1)<.01&&Math.hypot(a.x2-b.x2,a.z2-b.z2)<.01;
          const next=[...geometry.walls];for(const wall of walls)if(!next.some(old=>same(old,wall)||same(old,{...wall,x1:wall.x2,z1:wall.z2,x2:wall.x1,z2:wall.z1})))next.push(wall);
          if(next.length===geometry.walls.length)throw new Error('Такие стены уже есть в проекте.');
          requestGeometry({...geometry,walls:next});
        }} />
        {start && <form className="pe-form" data-testid="wall-dimensions" onSubmit={event => {
          event.preventDefault(); const data = new FormData(event.currentTarget), length = Number(data.get('length')), angle = Number(data.get('angle')) * Math.PI / 180;
          const end = { x: Number((start.x + length * Math.cos(angle)).toFixed(6)), z: Number((start.z + length * Math.sin(angle)).toFixed(6)) };
          if (apply(() => addWall(geometry, start, end, id('wall')))) { setStart(null); setCursor(null); setWallInteraction(null); }
        }}><h3>Стена по размеру</h3><NumberField label="Длина новой стены, м" name="length" value={1} min={.1} max={142} /><NumberField label="Угол от оси X, °" name="angle" value={0} min={-360} max={360} /><button className="vw-button" type="submit">Построить по размеру</button><p className="pe-hint">0° — вправо, 90° — вниз. Точный угол действует независимо от режима прямых углов.</p></form>}
        <div className="pe-form"><h3>Помещения · {displayRooms.length}</h3>{displayRooms.map(room => onRoomRegistryChange?<button className="vw-button pe-room-list-item" data-room-id={room.id} key={room.id} aria-label={`Изменить название ${room.displayName}`} onClick={()=>selectRoom(room)}><strong>{room.displayName} ✎</strong><small>{fmt(room.area)} м² · периметр {fmt(room.perimeter)} м</small></button>:<p key={room.id}>{room.displayName}: {fmt(room.area)} м² · периметр {fmt(room.perimeter)} м</p>)}<p className="pe-hint">{rooms.reason || 'Нажмите на название комнаты на плане или в этом списке, чтобы переименовать. По внутренним граням стен, без отделки и дверных порогов. Идентичность помещения сохраняется отдельно.'}</p></div>
        {error && <div className="pe-error" role="alert">{error}<button aria-label="Закрыть ошибку планировки" onClick={() => setError('')}><X size={14} /></button></div>}
        {openingWorldConflicts(geometry).length>0&&<div className="pe-error" role="alert" data-testid="opening-world-conflict">Сохранённые проёмы перекрываются на совпадающих стенах. Данные сохранены; удалите лишний проём или стену. Новое наложение не применяется.</div>}
        {wall ? <WallForm key={JSON.stringify(wall)} wall={wall} geometry={geometry} apply={apply} /> : opening ? <OpeningForm key={JSON.stringify(opening)} opening={opening} geometry={geometry} apply={apply} /> : !selectedRoom&&<div className="pe-placeholder"><PencilRuler size={27} /><h3>Постройте свою планировку</h3><p>Нарисуйте стену двумя нажатиями. Для двери или окна выберите инструмент и нажмите на стену.</p><p>Выбранный элемент можно точно настроить здесь.</p></div>}
        <form className="pe-form" key={'height-' + geometry.height} onSubmit={event => { event.preventDefault(); const height = Number(new FormData(event.currentTarget).get('height')); apply(() => ({ ...geometry, height })); }}><h3>Помещение</h3><NumberField label="Высота помещения, м" name="height" min={2} max={6} value={geometry.height} /><button className="vw-button" type="submit">Применить высоту</button></form>
        <p className="pe-hint">Разводка остаётся на прежних координатах: после изменения стен её нужно проверить. Пол в 3D пока показан прямоугольной подложкой по габаритам. Площади распознанных помещений указаны на чертеже и в ведомости.</p>
      </div>
    </aside></div>
    {partitionInspection&&wall?.frameAssembly&&<PartitionInspectionDialog plan={{...plan,floorSurfaces:displayRooms.map(room=>({...room,surfaceId:`floor:${room.id}`}))}} wall={wall} onClose={()=>setPartitionInspection(false)} onSceneReady={onSceneReady}/>}
    {geometryReview && <GeometryReview changes={geometryReview.review.changes} canOpenBinding={Boolean(onOpenWallBinding)} onCancel={()=>{
      setSelection(geometryReview.selection); setGeometryReview(null);
    }} onConfirm={bindings=>{
      try {
        if (bindings) onOpenWallBinding(bindings,geometryReview.review,navigationSnapshot());
        else onChange(geometryReview.next, geometryReview.review);
        setError('');
      }
      catch (cause) { setError(cause.message); }
      setGeometryReview(null);
    }}/>}
    {guide}
  </section>;
}
