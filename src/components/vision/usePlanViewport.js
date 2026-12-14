import {
  useEffect,
  useRef,
  useState,
} from 'react';

function validNumber(value) {
  return Number.isFinite(value);
}

function fitted(plan, routes, devices, extraPoints = []) {
  const points = [];

  for (
    const wall of
    plan.walls || []
  ) {
    points.push(
      [wall.x1, wall.z1],
      [wall.x2, wall.z2]
    );
  }

  for (
    const route of
    routes || []
  ) {
    for (
      const point of
      route.points || []
    ) {
      if (
        Array.isArray(point) &&
        validNumber(point[0]) &&
        validNumber(point[2])
      ) {
        points.push([
          point[0],
          point[2],
        ]);
      }
    }
  }

  for (
    const device of
    devices || []
  ) {
    if (
      Array.isArray(
        device.point
      ) &&
      validNumber(
        device.point[0]
      ) &&
      validNumber(
        device.point[2]
      )
    ) {
      points.push([
        device.point[0],
        device.point[2],
      ]);
    }
  }

  for (
    const point of
    extraPoints || []
  ) {
    if (
      Array.isArray(point) &&
      validNumber(point[0]) &&
      validNumber(point[1])
    ) {
      points.push([
        point[0],
        point[1],
      ]);
    }
  }

  if (
    plan.underlay?.visible
  ) {
    const underlay =
      plan.underlay;

    points.push(
      [
        underlay.x,
        underlay.z,
      ],
      [
        underlay.x +
          underlay.width,
        underlay.z +
          underlay.height,
      ]
    );
  }

  if (!points.length) {
    return {
      x: -4,
      y: -4,
      extent: 8,
    };
  }

  const xs =
    points.map(
      point => point[0]
    );

  const zs =
    points.map(
      point => point[1]
    );

  const minX =
    Math.min(...xs);

  const maxX =
    Math.max(...xs);

  const minZ =
    Math.min(...zs);

  const maxZ =
    Math.max(...zs);

  const width =
    Math.max(
      0.001,
      maxX - minX
    );

  const depth =
    Math.max(
      0.001,
      maxZ - minZ
    );

  const span =
    Math.max(
      width,
      depth
    );

  const margin =
    Math.max(
      1,
      span * 0.12
    );

  const extent =
    Math.max(
      8,
      width +
        margin * 2,
      depth +
        margin * 2
    );

  const centerX =
    (minX + maxX) / 2;

  const centerZ =
    (minZ + maxZ) / 2;

  return {
    x:
      centerX -
      extent / 2,

    y:
      centerZ -
      extent / 2,

    extent,
  };
}

export function usePlanViewport(
  svg,
  plan,
  routes = [],
  devices = [],
  extraPoints = [],
  initialView = null
) {
  const [view, setView] =
    useState(
      () =>
        initialView || fitted(plan, routes, devices, extraPoints)
    );

  const [hand, setHand] =
    useState(false);

  const [space, setSpace] =
    useState(false);

  const drag =
    useRef(null);

  const suppress =
    useRef(false);

  const zoom = (
    factor,
    anchor
  ) =>
    setView(old => {
      const extent =
        Math.max(
          0.25,
          Math.min(
            500,
            old.extent *
              factor
          )
        );

      const point =
        anchor || {
          x:
            old.x +
            old.extent / 2,
          y:
            old.y +
            old.extent / 2,
        };

      const ratio =
        extent /
        old.extent;

      return {
        x:
          point.x -
          (
            point.x -
            old.x
          ) *
            ratio,

        y:
          point.y -
          (
            point.y -
            old.y
          ) *
            ratio,

        extent,
      };
    });

  useEffect(() => {
    const element =
      svg.current;

    if (!element) {
      return undefined;
    }

    const wheel = event => {
      event.preventDefault();

      if (
        drag.current ||
        element.dataset
          .elementDragging ===
          'true'
      ) {
        return;
      }

      const point =
        element.createSVGPoint();

      point.x =
        event.clientX;

      point.y =
        event.clientY;

      const matrix =
        element.getScreenCTM();

      if (!matrix) {
        return;
      }

      const anchor =
        point.matrixTransform(
          matrix.inverse()
        );

      zoom(
        Math.exp(
          Math.max(
            -200,
            Math.min(
              200,
              event.deltaY
            )
          ) * 0.002
        ),
        anchor
      );
    };

    const keydown =
      event => {
        if (
          event.code !==
          'Space' ||
          event.target.closest(
            'input,select,textarea,[contenteditable="true"],button'
          )
        ) {
          return;
        }

        event.preventDefault();
        setSpace(true);
      };

    const keyup =
      event => {
        if (
          event.code ===
          'Space'
        ) {
          setSpace(false);
        }
      };

    const release = () => {
      setSpace(false);
      drag.current = null;
    };

    element.addEventListener(
      'wheel',
      wheel,
      {
        passive: false,
      }
    );

    document.addEventListener(
      'keydown',
      keydown
    );

    document.addEventListener(
      'keyup',
      keyup
    );

    window.addEventListener(
      'blur',
      release
    );

    return () => {
      element.removeEventListener(
        'wheel',
        wheel
      );

      document.removeEventListener(
        'keydown',
        keydown
      );

      document.removeEventListener(
        'keyup',
        keyup
      );

      window.removeEventListener(
        'blur',
        release
      );
    };
  }, [svg]);

  const stop = event => {
    event.preventDefault();
    event.stopPropagation();
  };

  const end = event => {
    if (
      drag.current?.id !==
      event.pointerId
    ) {
      return;
    }

    stop(event);

    drag.current = null;

    if (
      svg.current.hasPointerCapture(
        event.pointerId
      )
    ) {
      svg.current.releasePointerCapture(
        event.pointerId
      );
    }
  };

  return {
    view,
    hand,
    setHand,
    zoom,
    focusAt:(x,z,extent)=>setView({x:x-extent/2,y:z-extent/2,extent}),

    fit: () =>
      setView(
        fitted(plan, routes, devices, extraPoints)
      ),

    svgProps: {
      tabIndex: 0,

      viewBox: [
        view.x,
        view.y,
        view.extent,
        view.extent,
      ].join(' '),

      style:
        hand || space
          ? {
              cursor:
                drag.current
                  ? 'grabbing'
                  : 'grab',
            }
          : undefined,

      onPointerDownCapture:
        event => {
          if (drag.current) {
            stop(event);
            return;
          }

          svg.current.focus({
            preventScroll: true,
          });

          suppress.current =
            false;

          const middle =
            event.button === 1;

          const handDrag =
            event.button === 0 &&
            (hand || space);

          if (
            !middle &&
            !handDrag
          ) {
            return;
          }

          stop(event);

          suppress.current =
            true;

          const matrix =
            svg.current
              .getScreenCTM();

          if (!matrix) {
            return;
          }

          drag.current = {
            id:
              event.pointerId,

            x:
              event.clientX,

            y:
              event.clientY,

            view,

            matrix:
              matrix.inverse(),
          };

          svg.current.setPointerCapture(
            event.pointerId
          );
        },

      onPointerMoveCapture:
        event => {
          const start =
            drag.current;

          if (
            !start ||
            start.id !==
              event.pointerId
          ) {
            return;
          }

          stop(event);

          const dx =
            event.clientX -
            start.x;

          const dy =
            event.clientY -
            start.y;

          setView({
            ...start.view,

            x:
              start.view.x -
              dx *
                start.matrix.a -
              dy *
                start.matrix.c,

            y:
              start.view.y -
              dx *
                start.matrix.b -
              dy *
                start.matrix.d,
          });
        },

      onPointerUpCapture:
        end,

      onPointerCancelCapture:
        end,

      onLostPointerCapture:
        () => {
          drag.current =
            null;
        },

      onClickCapture:
        event => {
          if (
            suppress.current ||
            hand ||
            space
          ) {
            stop(event);
          }
        },

      onAuxClick:
        event => {
          if (
            event.button === 1
          ) {
            stop(event);
          }
        },
    },

    gridProps: {
      x:
        view.x -
        view.extent * 4,

      y:
        view.y -
        view.extent * 4,

      width:
        view.extent * 9,

      height:
        view.extent * 9,
    },
  };
}
