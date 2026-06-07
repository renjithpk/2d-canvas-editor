export interface CarSpec {
  id: string;
  label: string;

  // ── Manufacturer spec sheet ──────────────────────────────────────────────
  overallLengthM:    number;  // bumper to bumper in metres
  overallHeightIn:   number;  // ground to roof peak in inches
  wheelBaseIn:       number;  // front-to-rear wheel centre distance in inches
  wheelDiameterIn:   number;  // full tyre outer diameter in inches
  groundClearanceIn: number;  // chassis bottom to ground in inches

  // ── Wheel & arch ────────────────────────────────────────────────────────
  frontOverhangIn:    number; // bumper tip to front wheel centre
                              // rearOverhang = overallLength - wheelBase - frontOverhang
  archRadiusOffsetIn: number; // archRadius = wheelDiameter/2 + this

  // ── Front face ──────────────────────────────────────────────────────────
  frontFaceTopYIn:          number;  // hood shoulder / front face top at x=0 (mirrors rearFaceTopYIn)
  frontBumperHeightIn:      number;  // front bumper top edge at x=0 (mirrors rearBumperHeightIn)
  frontBumperBaseOffsetXIn?: number; // from front tip to bumper base corner; y = groundClearanceIn (mirrors rearBumperBaseOffsetXIn)
  hoodHeightIn:             number;  // top of front face / windshield base height

  // ── Windshield & roof ───────────────────────────────────────────────────
  windshieldBaseXIn: number;  // from front bumper tip (bottom of windshield)
  windshieldTopXIn:  number;  // from front bumper tip (top of windshield = roof start)
  roofYIn?:          number;  // height of roof ridge; defaults to overallHeightIn

  // ── Rear glass ──────────────────────────────────────────────────────────
  rearGlassTopOffsetXIn:  number; // from rear bumper tip, negative = toward front
  rearGlassTopYIn:        number; // height above ground (joins roof slope)
  rearGlassBaseOffsetXIn: number; // from rear bumper tip, negative = toward front
  rearGlassBaseYIn:       number; // height above ground
  rearBumperHeightIn:     number; // rear bumper top edge above ground

  // ── Rear face ───────────────────────────────────────────────────────────
  rearFaceTopYIn?:           number;  // trunk lid / hatch shoulder height; defaults to rearGlassBaseYIn
  rearBumperBaseOffsetXIn?:  number;  // from rear bumper tip to bumper bottom corner; y = groundClearanceIn
}
