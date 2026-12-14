import {
  INTERACTION_STATUS,
  interactionClass,
  normalizeInteraction,
} from './interactionCore.js';

import './InteractionFeedback.css';

function point(value) {
  if (!value) {
    return null;
  }

  if (Array.isArray(value)) {
    return {
      x: value[0],
      z:
        value.length >= 3
          ? value[2]
          : value[1],
    };
  }

  return {
    x: value.x,
    z: value.z,
  };
}

export default function InteractionFeedback({
  source,
  end,
  target,
  feedback,
  sourceRadius = 0.16,
  targetRadius = 0.19,
  showGuide = true,
  showLabel = true,
}) {
  const from =
    point(source);

  const to =
    point(target) ||
    point(end);

  if (!from || !to) {
    return null;
  }

  const result =
    normalizeInteraction(
      feedback
    );

  const className = [
    'vi-interaction-feedback',
    interactionClass(result),
  ].join(' ');

  const text =
    result.label ||
    result.reason;

  return (
    <g
      className={className}
      pointerEvents="none"
      aria-hidden="true"
    >
      {showGuide &&
        <line
          className="vi-interaction-feedback__guide"
          x1={from.x}
          y1={from.z}
          x2={to.x}
          y2={to.z}
        />}

      <circle
        className="vi-interaction-feedback__source"
        cx={from.x}
        cy={from.z}
        r={sourceRadius}
      />

      {target &&
        <circle
          className="vi-interaction-feedback__target"
          cx={to.x}
          cy={to.z}
          r={targetRadius}
        />}

      {target &&
        result.status ===
          INTERACTION_STATUS.INVALID &&
        <>
          <line
            className="vi-interaction-feedback__invalid-cross"
            x1={
              to.x -
              targetRadius *
                0.55
            }
            y1={
              to.z -
              targetRadius *
                0.55
            }
            x2={
              to.x +
              targetRadius *
                0.55
            }
            y2={
              to.z +
              targetRadius *
                0.55
            }
          />

          <line
            className="vi-interaction-feedback__invalid-cross"
            x1={
              to.x +
              targetRadius *
                0.55
            }
            y1={
              to.z -
              targetRadius *
                0.55
            }
            x2={
              to.x -
              targetRadius *
                0.55
            }
            y2={
              to.z +
              targetRadius *
                0.55
            }
          />
        </>}

      {target &&
        result.status ===
          INTERACTION_STATUS.WARNING &&
        <text
          className="vi-interaction-feedback__warning"
          x={to.x}
          y={
            to.z -
            targetRadius *
              1.35
          }
          textAnchor="middle"
        >
          !
        </text>}

      {showLabel &&
        target &&
        text &&
        <text
          className="vi-interaction-feedback__label"
          x={
            to.x +
            targetRadius *
              1.15
          }
          y={
            to.z -
            targetRadius *
              1.15
          }
        >
          {text}
        </text>}
    </g>
  );
}