import type { CarSpec } from './types';

// Sonet — 3.995m, subcompact SUV
// Tyre: 215/60 R16 → diameter ≈ 28.3 in
// SVG drawn with front facing RIGHT; all coords re-derived from right side as front.
export const sonetSpec: CarSpec = {
  id: 'sonet',
  label: 'Sonet',

  // ── Overall ──────────────────────────────────────────────────────────────
  overallLengthM:    3.995,      // 3995 mm
  overallHeightIn:   64.65,      // 1642 mm

  // ── Wheels ───────────────────────────────────────────────────────────────
  wheelBaseIn:        98.43,     // 2500 mm
  wheelDiameterIn:    28.3,      // 215/60 R16
  groundClearanceIn:  8.07,      // 205 mm
  frontOverhangIn:    29,        // (1314-1185)px * 0.223 ≈ 28.8 in (front wheel from right edge)
  archRadiusOffsetIn:  1.5,

  // ── Front face ───────────────────────────────────────────────────────────
  frontFaceTopYIn:          37,  // svg_7/svg_5 corner: ~4 in from front tip at 36 in
  frontBumperHeightIn:      19,  // svg_7: height at front tip
  frontBumperBaseOffsetXIn:  4,  // svg_8: 3.8 in from front tip at ground clearance
  hoodHeightIn:             46,  // svg_4/svg_6 base: 44 in from front, height 45.7 in

  // ── Windshield & roof ────────────────────────────────────────────────────
  windshieldBaseXIn:  44,        // svg_4 lower end: 44.4 in from new front
  windshieldTopXIn:   74,        // svg_4 upper end: 74.0 in from new front

  // ── Rear glass ───────────────────────────────────────────────────────────
  rearGlassTopOffsetXIn:  -22,   // svg_2 upper end: 22 in from rear at roof level
  rearGlassTopYIn:         64,   // svg_2: 63.8 in ≈ roof level
  rearGlassBaseOffsetXIn:   -3,  // svg_2 lower end: 2.6 in from rear tip
  rearGlassBaseYIn:         45,  // svg_2: 45.2 in

  // ── Rear face ────────────────────────────────────────────────────────────
  rearFaceTopYIn:           45,  // same as rearGlassBaseYIn
  rearBumperHeightIn:       17,  // svg_13: 17.5 in at rear tip
  rearBumperBaseOffsetXIn:  -7,  // svg_11: 7 in from rear at underbody step
};
