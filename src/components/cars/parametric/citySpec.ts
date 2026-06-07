import type { CarSpec } from './types';

// City (Honda City) — 4.3m, 3-box notchback
// overallLengthIn = 169.3 in
// archCenterXFront = 36,  archRadius = 14.5  → front arch inner (bumper side) = 21.5
// archCenterXRear  = 138, rear arch inner = 123.5
// archCenterY = 6.7 + 12.5 = 19.2 in
export const citySpec: CarSpec = {
  id: 'city',
  label: 'City',

  // ── Overall ──────────────────────────────────────────────────────────────
  overallLengthM:    4.3,
  overallHeightIn:   55,

  // ── Wheels ───────────────────────────────────────────────────────────────
  wheelBaseIn:        102,
  wheelDiameterIn:    25,
  groundClearanceIn:  6.7,
  frontOverhangIn:    36,   // rearOverhang = 31.3 in
  archRadiusOffsetIn:  2,   // archRadius = 14.5 in

  // ── Front face ───────────────────────────────────────────────────────────
  frontFaceTopYIn:     10,
  frontBumperHeightIn: 10,
  hoodHeightIn:        32,

  // ── Windshield & roof ────────────────────────────────────────────────────
  windshieldBaseXIn:  52,   // behind front arch rear edge (36+14.5=50.5)
  windshieldTopXIn:   70,   // A-pillar top

  // ── Rear glass ───────────────────────────────────────────────────────────
  rearGlassTopOffsetXIn:  -60,  // 60in from rear bumper = X 109.3
  rearGlassTopYIn:         55,  // joins roof
  rearGlassBaseOffsetXIn: -25,  // 25in from rear bumper = X 144.3
  rearGlassBaseYIn:         30,  // trunk lid height

  // ── Rear face ────────────────────────────────────────────────────────────
  rearBumperHeightIn: 10,
};
