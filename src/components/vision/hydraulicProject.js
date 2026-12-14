import { isHydraulicWaterRoute, solveHydraulicBranch } from './hydraulicModel.js';
import {validateWaterNetworkFields,waterNetworkReport,WATER_DEMO_SUPPLY} from './waterNetwork.js';

export const HYDRAULIC_TEST_DEFAULTS = Object.freeze({ roughnessMm: .01, valveKvM3h: .8, terminalKvM3h: .45, minorLossK: 0 });
export const DEFAULT_SUPPLY = WATER_DEMO_SUPPLY;

export function validateHydraulicSettings(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error('Некорректные настройки гидравлики.');
  const supply = input.supply, valves = input.valves;
  if (!supply || !valves || typeof supply !== 'object' || typeof valves !== 'object' || Array.isArray(supply) || Array.isArray(valves)) throw Error('Некорректные настройки давления и клапанов.');
  for (const key of Object.keys(DEFAULT_SUPPLY)) {
    if (!Number.isFinite(supply[key]) || supply[key] < 0 || supply[key] > 6) throw Error('Давление должно быть от 0 до 6 бар.');
  }
  const entries = Object.entries(valves);
  if (entries.length > 1000 || entries.some(([id, value]) => !id || id.length > 120 || ['__proto__', 'constructor', 'prototype'].includes(id) || !Number.isFinite(value) || value < 0 || value > 1)) throw Error('Некорректное открытие клапана.');
  return { supply: Object.fromEntries(Object.keys(DEFAULT_SUPPLY).map(key => [key, supply[key]])), valves: Object.fromEntries(entries),...validateWaterNetworkFields(input) };
}

export function projectHydraulicStates(project) {
  const network=waterNetworkReport(project);
  return Object.fromEntries((project.routes || []).filter(isHydraulicWaterRoute).map(route => {
    if(route.sourcePort||route.destinationPort)return [route.id,network.routeStates[route.id]];
    try {
      return [route.id, {...solveHydraulicBranch(route, {
        ...HYDRAULIC_TEST_DEFAULTS,
        supplyPressureBar: project.hydraulics?.supply?.[route.kind] ?? DEFAULT_SUPPLY[route.kind],
        valveOpening: project.hydraulics?.valves?.[route.id] ?? 1,
        outletPressureBar: 0,
      }),mode:'branch-demo'}];
    } catch { return [route.id, null]; }
  }));
}

// Visual direction is topology availability, never a solved network flow rate.
export function waterRouteFlowVisible(state) {
  if(state?.mode==='network-topology')return state.status==='available';
  return state&&Number.isFinite(state.flowLMin)?state.flowLMin>1e-9:null;
}
