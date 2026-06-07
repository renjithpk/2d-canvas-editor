export interface WheelDef {
  cx: number;
  cy: number;
  r: number;
}

export interface CarDebugPoint {
  label: string;
  formula: string;
}

export interface CarBody {
  normW: number;
  normH: number;
  points: readonly (readonly [number, number])[];
  frontWheel: readonly [number, number];
  rearWheel: readonly [number, number];
  wheelR: number;
  debugPoints: readonly CarDebugPoint[];
  /** Arch/wheel reference points — not part of the body polyline. */
  archDebugPoints: readonly (CarDebugPoint & { xIn: number; yIn: number })[];
}

export interface CarDefinition {
  id: string;
  label: string;
  lengthM: number;
  heightIn: number;
  body: CarBody;
  wheelSizeIn: number;
  wheelBaseIn: number;
  groundClearanceIn: number;
}
