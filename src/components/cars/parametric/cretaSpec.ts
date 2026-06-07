import type { CarSpec } from './types';

// Creta — 4.33m compact SUV
// overallLengthIn = 170.5 in
// Points derived from reference SVG (scale_x=0.0920, scale_y=0.0824 in/px)
export const cretaSpec: CarSpec = {
  id: 'creta',
  label: 'Creta',

  // ── Overall ──────────────────────────────────────────────────────────────
  overallLengthM:    4.33,
  overallHeightIn:   64,

  // ── Wheels ───────────────────────────────────────────────────────────────
  wheelBaseIn:        102,
  wheelDiameterIn:    27,        // 215/60R17 = 27.2 in
  groundClearanceIn:  8.0,
  frontOverhangIn:    31,        // rearOverhang = 37.5 in
  archRadiusOffsetIn:  2,        // archRadius = 15.5 in

  // ── Front face ───────────────────────────────────────────────────────────
  frontFaceTopYIn:     43,
  frontBumperHeightIn: 22,
  hoodHeightIn:        47,
  frontBumperBaseOffsetXIn: 10,

  // ── Windshield & roof ────────────────────────────────────────────────────
  windshieldBaseXIn:  47,
  windshieldTopXIn:   79,

  // ── Rear glass ───────────────────────────────────────────────────────────
  rearGlassTopOffsetXIn:  -16,
  rearGlassTopYIn:         60,
  rearGlassBaseOffsetXIn:  -1,
  rearGlassBaseYIn:         44,

  // ── Rear face ────────────────────────────────────────────────────────────
  rearBumperHeightIn:      26,
  rearBumperBaseOffsetXIn: -15,
};
