import type { CarBody, CarDefinition } from '../types';
import type { CarSpec } from './types';
import { computeArchDebugPoints, computeArchGeometry, computeNormScale, computeRawBodyPoints } from './carGeometry';

export function buildCarBody(spec: CarSpec): { body: CarBody; definition: CarDefinition } {
  const { id, label, overallLengthM, overallHeightIn, wheelDiameterIn, wheelBaseIn, groundClearanceIn } = spec;

  const { overallLengthIn, sx, nx } = computeNormScale(overallLengthM);
  const arch = computeArchGeometry(spec);
  const rawPoints = computeRawBodyPoints(spec);

  const points      = rawPoints.map(p => [nx(p.xIn), p.yIn] as const);
  const debugPoints = rawPoints.map(p => ({ label: p.label, formula: p.formula }));
  const archDebugPoints = computeArchDebugPoints(spec).map(p => ({
    xIn: p.xIn, yIn: p.yIn, label: p.label, formula: p.formula,
  }));

  const body: CarBody = {
    normW: 100,
    normH: overallHeightIn,
    points,
    debugPoints,
    archDebugPoints,
    frontWheel: [nx(arch.centerXFront), arch.centerY],
    rearWheel:  [nx(arch.centerXRear),  arch.centerY],
    wheelR:     arch.radius / sx,
  };

  const definition: CarDefinition = {
    id,
    label,
    lengthM: overallLengthM,
    heightIn: overallHeightIn,
    body,
    wheelSizeIn: wheelDiameterIn,
    wheelBaseIn,
    groundClearanceIn,
  };

  // suppress unused — overallLengthIn is implicitly used via nx/sx above
  void overallLengthIn;

  return { body, definition };
}
