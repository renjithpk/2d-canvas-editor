import type { CarSpec } from './types';

export interface ArchGeometry {
  centerXFront: number;   // front wheel centre x, in inches from front tip
  centerXRear: number;    // rear wheel centre x, in inches from front tip
  centerY: number;        // wheel axis height above ground, in inches
  radius: number;         // arch cutout radius, in inches
}

export interface NormScale {
  /** Overall length in inches (converted from metres) */
  overallLengthIn: number;
  /** Scale factor: inches → normalised [0, 100] space */
  sx: number;
  /** Convert an x-value in inches to normalised units */
  nx: (xIn: number) => number;
}

/** Convert overall length from metres to inches. */
export function metresToInches(metres: number): number {
  return metres / 0.0254;
}

/** Derive arch geometry from spec. */
export function computeArchGeometry(spec: CarSpec): ArchGeometry {
  return {
    centerXFront: spec.frontOverhangIn,
    centerXRear:  spec.frontOverhangIn + spec.wheelBaseIn,
    centerY:      spec.wheelDiameterIn / 2,
    radius:       spec.wheelDiameterIn / 2 + spec.archRadiusOffsetIn,
  };
}

/** Build the normalisation scale for a given overall length in metres. */
export function computeNormScale(overallLengthM: number): NormScale {
  const overallLengthIn = metresToInches(overallLengthM);
  const sx = overallLengthIn / 100;
  return {
    overallLengthIn,
    sx,
    nx: (xIn: number) => xIn / sx,
  };
}

/** Rear overhang derived from spec (not stored directly). */
export function rearOverhangIn(spec: CarSpec): number {
  return metresToInches(spec.overallLengthM) - spec.wheelBaseIn - spec.frontOverhangIn;
}

export interface RawBodyPoint {
  xIn: number;
  yIn: number;
  label: string;
  formula: string;
}

/** Derived arch/wheel debug points not part of the body polyline. */
export function computeArchDebugPoints(spec: CarSpec): RawBodyPoint[] {
  const arch = computeArchGeometry(spec);
  const { frontOverhangIn, wheelBaseIn, groundClearanceIn, wheelDiameterIn } = spec;
  const fmtN = (n: number) => n.toFixed(2);

  const wheelRadius = wheelDiameterIn / 2;

  return [
    {
      xIn: arch.centerXFront + arch.radius,
      yIn: groundClearanceIn,
      label: 'front arch - trailing edge',
      formula: `x = frontOverhangIn(${frontOverhangIn}) + archRadius(${fmtN(arch.radius)})\ny = groundClearanceIn(${groundClearanceIn})`,
    },
    {
      xIn: arch.centerXFront,
      yIn: arch.centerY,
      label: 'front wheel centre',
      formula: `x = frontOverhangIn(${frontOverhangIn})\ny = wheelRadius(${fmtN(wheelRadius)}) = ${fmtN(arch.centerY)}`,
    },
    {
      xIn: arch.centerXRear,
      yIn: arch.centerY,
      label: 'rear wheel centre',
      formula: `x = frontOverhangIn(${frontOverhangIn}) + wheelBaseIn(${wheelBaseIn}) = ${fmtN(arch.centerXRear)}\ny = wheelRadius(${fmtN(wheelRadius)}) = ${fmtN(arch.centerY)}`,
    },
    {
      xIn: arch.centerXRear - arch.radius,
      yIn: groundClearanceIn,
      label: 'rear arch - leading edge',
      formula: `x = frontOverhangIn(${frontOverhangIn}) + wheelBaseIn(${wheelBaseIn}) - archRadius(${fmtN(arch.radius)}) = ${fmtN(arch.centerXRear - arch.radius)}\ny = groundClearanceIn(${groundClearanceIn})`,
    },
  ];
}

/** Compute the 10 raw body-outline points (in inches) with debug metadata. */
export function computeRawBodyPoints(spec: CarSpec): RawBodyPoint[] {
  const { overallLengthIn } = computeNormScale(spec.overallLengthM);
  const arch = computeArchGeometry(spec);
  const {
    frontFaceTopYIn, frontBumperHeightIn, rearBumperHeightIn, hoodHeightIn, overallHeightIn,
    windshieldBaseXIn, windshieldTopXIn, roofYIn,
    rearGlassTopOffsetXIn, rearGlassTopYIn,
    rearGlassBaseOffsetXIn, rearGlassBaseYIn,
    frontOverhangIn, wheelBaseIn, groundClearanceIn,
  } = spec;

  const rearFaceTopYIn = spec.rearFaceTopYIn ?? rearGlassBaseYIn;

  const fmtN = (n: number) => n.toFixed(2);

  return [
    {
      xIn: arch.centerXFront - arch.radius,
      yIn: groundClearanceIn,
      label: 'front arch - leading edge',
      formula: `x = frontOverhangIn(${frontOverhangIn}) - archRadius(${fmtN(arch.radius)})\ny = groundClearanceIn(${groundClearanceIn})`,
    },
    ...(spec.frontBumperBaseOffsetXIn != null ? [{
      xIn: spec.frontBumperBaseOffsetXIn,
      yIn: groundClearanceIn,
      label: 'front bumper base corner',
      formula: `x = frontBumperBaseOffsetXIn(${spec.frontBumperBaseOffsetXIn})\ny = groundClearanceIn(${groundClearanceIn})`,
    }] : []),
    {
      xIn: 0,
      yIn: frontBumperHeightIn,
      label: 'front bumper top',
      formula: `x = 0 (front tip)\ny = frontBumperHeightIn(${frontBumperHeightIn})`,
    },
    {
      xIn: 0,
      yIn: frontFaceTopYIn,
      label: 'front face top',
      formula: `x = 0 (front tip)\ny = frontFaceTopYIn(${frontFaceTopYIn})`,
    },
    {
      xIn: windshieldBaseXIn,
      yIn: hoodHeightIn,
      label: 'hood top / windshield base',
      formula: `x = windshieldBaseXIn(${windshieldBaseXIn})\ny = hoodHeightIn(${hoodHeightIn})`,
    },
    {
      xIn: windshieldTopXIn,
      yIn: roofYIn ?? overallHeightIn,
      label: 'A-pillar top / roof start',
      formula: `x = windshieldTopXIn(${windshieldTopXIn})\ny = ${roofYIn != null ? `roofYIn(${roofYIn})` : `overallHeightIn(${overallHeightIn})`}`,
    },
    {
      xIn: overallLengthIn + rearGlassTopOffsetXIn,
      yIn: rearGlassTopYIn,
      label: 'rear glass top',
      formula: `x = overallLength(${fmtN(overallLengthIn)}) + rearGlassTopOffsetXIn(${rearGlassTopOffsetXIn})\ny = rearGlassTopYIn(${rearGlassTopYIn})`,
    },
    {
      xIn: overallLengthIn + rearGlassBaseOffsetXIn,
      yIn: rearGlassBaseYIn,
      label: 'rear glass base',
      formula: `x = overallLength(${fmtN(overallLengthIn)}) + rearGlassBaseOffsetXIn(${rearGlassBaseOffsetXIn})\ny = rearGlassBaseYIn(${rearGlassBaseYIn})`,
    },
    {
      xIn: overallLengthIn,
      yIn: rearFaceTopYIn,
      label: 'rear face top',
      formula: `x = overallLengthIn(${fmtN(overallLengthIn)})\ny = rearFaceTopYIn(${rearFaceTopYIn})`,
    },
    {
      xIn: overallLengthIn,
      yIn: rearBumperHeightIn,
      label: 'rear bumper top',
      formula: `x = overallLengthIn(${fmtN(overallLengthIn)})\ny = rearBumperHeightIn(${rearBumperHeightIn})`,
    },
    ...(spec.rearBumperBaseOffsetXIn != null ? [{
      xIn: overallLengthIn + spec.rearBumperBaseOffsetXIn,
      yIn: groundClearanceIn,
      label: 'rear bumper base corner',
      formula: `x = overallLengthIn(${fmtN(overallLengthIn)}) + rearBumperBaseOffsetXIn(${spec.rearBumperBaseOffsetXIn})\ny = groundClearanceIn(${groundClearanceIn})`,
    }] : []),
    {
      xIn: arch.centerXRear + arch.radius,
      yIn: groundClearanceIn,
      label: 'rear arch - trailing edge',
      formula: `x = frontOverhangIn(${frontOverhangIn}) + wheelBaseIn(${wheelBaseIn}) + archRadius(${fmtN(arch.radius)}) = ${fmtN(arch.centerXRear + arch.radius)}\ny = groundClearanceIn(${groundClearanceIn})`,
    },
  ];
}
