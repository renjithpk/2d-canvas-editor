import type { CarSpec } from './types';

// Innova Crysta — 4.755m MPV
// overallLengthIn = 187.2 in
// SVG derived: scale_x ≈ 0.282 in/px, scale_y ≈ 0.289 in/px (wheel radius calibrated)
// frontOverhang ~35 in, rearOverhang ~40 in
export const innovaSpec: CarSpec = {
  id: 'innova',
  label: 'Innova',

  // ── Overall ──────────────────────────────────────────────────────────────
  overallLengthM:    4.755,
  overallHeightIn:   70.47,

  // ── Wheels ───────────────────────────────────────────────────────────────
  wheelBaseIn:        112.20,
  wheelDiameterIn:    28.6,
  groundClearanceIn:  7.28,
  frontOverhangIn:    35,         // rearOverhang ≈ 40 in
  archRadiusOffsetIn:  2,         // archRadius = 16.3 in

  // ── Front face ───────────────────────────────────────────────────────────
  frontFaceTopYIn:          41,
  frontBumperHeightIn:      17,
  frontBumperBaseOffsetXIn:  4,
  hoodHeightIn:             50,

  // ── Windshield & roof ────────────────────────────────────────────────────
  windshieldBaseXIn:  42,   // hood rises to here before windshield
  windshieldTopXIn:   77,   // A-pillar top / flat roof start

  // ── Rear glass ───────────────────────────────────────────────────────────
  rearGlassTopOffsetXIn:  -17,  // x ≈ 170 in — rear glass begins
  rearGlassTopYIn:         67,
  rearGlassBaseOffsetXIn:  -1,  // nearly at rear tip
  rearGlassBaseYIn:        41,

  // ── Rear face ────────────────────────────────────────────────────────────
  rearFaceTopYIn:          41,
  rearBumperHeightIn:      17,
  rearBumperBaseOffsetXIn: -17,
};
