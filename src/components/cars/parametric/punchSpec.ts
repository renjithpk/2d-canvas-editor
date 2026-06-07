import type { CarSpec } from './types';

// Punch — 3.876m, compact SUV
// Tyre: 195/60 R16 → diameter = 16in rim + 2×(195×0.60mm) = 640mm = 25.2in
export const punchSpec: CarSpec = {
  id: 'punch',
  label: 'Punch',

  // ── Overall ──────────────────────────────────────────────────────────────
  overallLengthM:    3.876,      // 3876 mm
  overallHeightIn:   63.6,       // 1615 mm

  // ── Wheels ───────────────────────────────────────────────────────────────
  wheelBaseIn:        96.3,      // 2445 mm
  wheelDiameterIn:    25.2,      // 195/60 R16 = 640 mm
  groundClearanceIn:  7.6,       // 193 mm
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
  rearBumperBaseOffsetXIn: -7,
};
