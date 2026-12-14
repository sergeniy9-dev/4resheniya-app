import {validPlanCoordinate} from './planCoordinates.js';

// Technical domain, not the depth of a slab or permission to embed a route.
// Y is metres from the same project zero used by floor datum.baseMm.
export const MIN_ROUTE_Y_M = -10;
export const validRouteElevation = (y,height) => Number.isFinite(height) && height>0 &&
  Number.isFinite(y) && y>=MIN_ROUTE_Y_M && y<=height;
export const validRoutePoint = (point,height) => Array.isArray(point) && point.length===3 &&
  point.every((v,axis)=>axis===1?validRouteElevation(v,height):validPlanCoordinate(v));

