import {
  DEFAULT_SNAP_MM,
  eventToPlan,
  planDelta,
} from './planCoordinates.js';

import {
  useEffect,
  useRef,
  useState,
} from 'react';
import { isUndoShortcut } from './editorKeyboard.js';

export function useElementDrag(
  svg,
  options = {}
) {
  const active =
    useRef(null);

  const blocked =
    useRef(false);

  const [preview, setPreview] =
    useState(null);

  const snapMm =
    Math.max(
      1,
      Number(
        options.snapMm ??
        DEFAULT_SNAP_MM
      ) || DEFAULT_SNAP_MM
    );

  function cancel() {
    active.current = null;

    svg.current?.removeAttribute(
      'data-element-dragging'
    );

    setPreview(null);
  }

  useEffect(() => {
    const element =
      svg.current;

    const key = event => {
      if (
        isUndoShortcut(event) &&
        active.current
      ) {
        cancel();
        return;
      }

      if (
        event.key ===
          'Escape' &&
        active.current
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
        cancel();
      }
    };

    const blur = () =>
      cancel();

    document.addEventListener(
      'keydown',
      key,
      true
    );

    window.addEventListener(
      'blur',
      blur
    );

    return () => {
      document.removeEventListener(
        'keydown',
        key,
        true
      );

      window.removeEventListener(
        'blur',
        blur
      );
    };
  }, [svg]);

  const coordinates =
    event =>
      eventToPlan(
        svg.current,
        event,
        {
          snapMm,
        }
      );

  function start(
    event,
    origin,
    commit,
    shape
  ) {
    if (
      event.button !== 0 ||
      active.current
    ) {
      return;
    }

    event.stopPropagation();

    blocked.current = false;

    svg.current.setAttribute(
      'data-element-dragging',
      'true'
    );

    active.current = {
      id: event.pointerId,

      pointer:
        coordinates(event),

      client: [
        event.clientX,
        event.clientY,
      ],

      origin: {
        x: origin.x,
        z: origin.z,
      },

      commit,
      shape,

      moved: false,
      next: null,
    };
  }

  function move(event) {
    const drag =
      active.current;

    if (
      !drag ||
      drag.id !==
        event.pointerId
    ) {
      return;
    }

    if (
      Math.hypot(
        event.clientX -
          drag.client[0],
        event.clientY -
          drag.client[1]
      ) < 4 &&
      !drag.moved
    ) {
      return;
    }

    event.stopPropagation();
    event.preventDefault();

    if (!drag.moved) {
      svg.current.setPointerCapture(
        event.pointerId
      );
    }

    drag.moved = true;

    blocked.current = true;

    const point =
      coordinates(event);

    const next =
      planDelta(
        drag.origin,
        drag.pointer,
        point,
        {
          snapMm:
            event.altKey
              ? 1
              : snapMm,

          orthogonal:
            event.shiftKey,
        }
      );

    const transformed =
      typeof drag.shape
        ?.transform ===
        'function'
        ? drag.shape.transform(
            {
              x:
                next.x,

              z:
                next.z,
            },
            event
          )
        : null;

    const transformedPoint =
      transformed?.point;

    drag.next = {
      x:
        Number.isFinite(
          transformedPoint?.x
        )
          ? transformedPoint.x
          : next.x,

      z:
        Number.isFinite(
          transformedPoint?.z
        )
          ? transformedPoint.z
          : next.z,
    };

    const finalDx =
      drag.next.x -
      drag.origin.x;

    const finalDz =
      drag.next.z -
      drag.origin.z;

    setPreview({
      point:
        drag.next,

      dx:
        finalDx,

      dz:
        finalDz,

      dxMm:
        Math.round(
          finalDx *
          1000
        ),

      dzMm:
        Math.round(
          finalDz *
          1000
        ),

      shape:
        drag.shape,

      snap:
        transformed?.snap ??
        null,
    });
  }

  function finish(event) {
    const drag =
      active.current;

    if (
      !drag ||
      drag.id !==
        event.pointerId
    ) {
      return;
    }

    move(event);

    const next =
      drag.next;

    const origin =
      drag.origin;

    const moved =
      drag.moved;

    const commit =
      drag.commit;

    cancel();

    if (
      svg.current.hasPointerCapture(
        event.pointerId
      )
    ) {
      svg.current.releasePointerCapture(
        event.pointerId
      );
    }

    if (!moved) {
      return;
    }

    event.stopPropagation();
    event.preventDefault();

    if (
      next &&
      (
        Math.abs(
          next.x -
          origin.x
        ) >= 0.001 ||
        Math.abs(
          next.z -
          origin.z
        ) >= 0.001
      )
    ) {
      commit(next);
    }
  }

  return {
    preview,
    start,
    cancel,

    handlers: {
      onPointerMove:
        move,

      onPointerUp:
        finish,

      onPointerCancel:
        cancel,

      onLostPointerCapture:
        event => {
          if (
            event.target ===
            svg.current
          ) {
            cancel();
          }
        },

      onClickCapture:
        event => {
          if (
            blocked.current
          ) {
            event.preventDefault();
            event.stopPropagation();
            blocked.current =
              false;
          }
        },

      onPointerDownCapture:
        () => {
          blocked.current =
            false;
        },
    },
  };
}
