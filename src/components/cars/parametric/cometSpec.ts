import type { CarSpec } from './types';

// Comet EV — 2.974m
// The actual front of the car is the LOW side (short face, ≈26 in).
// The tall flat face (≈62 in) is the rear.
// overallLengthIn ≈ 117.1 in
// frontOverhangIn = 19 (≈ old rear overhang), rearOverhang ≈ 18 in
// front wheel centre x = 19, rear wheel centre x = 99
export const cometSpec: CarSpec = {
  id: 'comet',
  label: 'Comet',

  // ── Overall ──────────────────────────────────────────────────────────────
  overallLengthM:    2.974,
  overallHeightIn:   63,

  // ── Wheels ───────────────────────────────────────────────────────────────
  wheelBaseIn:        80,
  wheelDiameterIn:    20,
  groundClearanceIn:  7.9,
  frontOverhangIn:    19,   // rearOverhang ≈ 18 in
  archRadiusOffsetIn:  1,   // archRadius = 11 in

  // ── Front face (low/short side) ───────────────────────────────────────────
  frontFaceTopYIn:     26,
  frontBumperHeightIn: 10,
  hoodHeightIn:        38,  // hood rises from short front toward windshield

  // ── Windshield & roof ────────────────────────────────────────────────────
  windshieldBaseXIn:   6,   // hood top at x=6 (h=38)
  windshieldTopXIn:   49,   // roof starts at x=49 (h=63)

  // ── Rear glass (flat top section, then tall rear face) ────────────────────
  rearGlassTopOffsetXIn:  -68,  // x = 49 in — flat top begins
  rearGlassTopYIn:         63,
  rearGlassBaseOffsetXIn:  -6,  // x = 111 in — just before tall rear face
  rearGlassBaseYIn:        63,

  // ── Rear face (tall/flat side) ────────────────────────────────────────────
  rearFaceTopYIn:     62,
  rearBumperHeightIn: 11,
};
