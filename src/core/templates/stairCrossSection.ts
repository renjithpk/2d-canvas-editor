import type { DesignDocument } from '../dsl/types';

export const stairCrossSectionTemplate: DesignDocument = {
  id: 'stair-cross-section',
  name: 'Stair Cross Section',
  version: 1,
  config: {
    mezzClear: 7.5,
    gfClear: 11.0,
    ffClear: 10.0,
    slabThick: 6,
    gfFrontEdgeToMainDoorWall: 20.4,
    landingDepth: 24,
    gfFrontEdgeToBathroomWall: 27.6666,
    gfBathroomW: 59.04,
    ffLandingSize: 42,
    stair1TargetRiser: 6.5,
    stair1TargetTread: 11,
    stair1XOffset: -17,
    stair2TargetRiser: 6.5,
    stair2TargetTread: 11,
    stair2XOffset: -16,
    bathroomW: 60,
    bedroomW: 132,
    mezzBalconyWallOffset: 4,
    mezzFloorWallOffset: 54,
    car1: {
      enabled: true,
      positionFromWall: 137,
      model: 'innova',
      flipped: true
    },
    car2: {
      enabled: true,
      positionFromWall: 10,
      model: 'comet',
      flipped: true
    }
  },
  fixed: {
    plinth: 1.5,
    extWallThick: 6,
    intWallThick: 4,
    plotWidth: 50,
    rearSetback: 3,
    entrySteps: 3,
    entryStepRise: 6,
    entryStepTread: 11,
    carHeight: 55,
    headroomMin: 84,
    headroomTarget: 96,
    gfBathroomOuterWallThick: 6,
    stairSubstrateThick: 12,
    treadThick: 1.5,
    landingMin: 39.37,
    landingWarnMin: 42,
    bathroomWidthMin: 58,
    bedroomWidthMin: 132,
    entryHeightMin: 84,
    compoundWallH: 48,
    compoundSetback: 36
  },
  configSchema: [
    {
      groupName: 'Floor Heights',
      collapsed: false,
      items: [
        { type: 'number', key: 'mezzClear', name: 'Mezzanine Clear', unit: 'ft', min: 3, max: 18, step: 0.5 },
        { type: 'number', key: 'gfClear', name: 'Ground Floor Clear', unit: 'ft', min: 3, max: 18, step: 0.5 },
        { type: 'number', key: 'ffClear', name: 'First Floor Clear', unit: 'ft', min: 3, max: 18, step: 0.5 },
        { type: 'number', key: 'slabThick', name: 'Slab Thickness', unit: 'in', min: 3, max: 24, step: 1 }
      ]
    },
    {
      groupName: 'Ground Floor Layout',
      collapsed: false,
      items: [
        { type: 'number', key: 'gfFrontEdgeToMainDoorWall', name: 'Distance to Main Door', unit: 'ft', min: 8, max: 40, step: 0.5 },
        { type: 'number', key: 'landingDepth', name: 'Landing Depth', unit: 'in', min: 12, max: 60, step: 1 },
        { type: 'number', key: 'gfFrontEdgeToBathroomWall', name: 'Distance to Bathroom Wall', unit: 'ft', min: 10, max: 50, step: 0.1 },
        { type: 'number', key: 'gfBathroomW', name: 'GF Bathroom Width', unit: 'ft', min: 2, max: 200, step: 0.5 }
      ]
    },
    {
      groupName: 'First Floor Layout',
      collapsed: true,
      items: [
        { type: 'number', key: 'ffLandingSize', name: 'FF Landing Size', unit: 'in', min: 30, max: 120, step: 1 },
        { type: 'number', key: 'bedroomW', name: 'Bedroom Width', unit: 'in', min: 60, max: 300, step: 1 },
        { type: 'number', key: 'bathroomW', name: 'Bathroom Width', unit: 'in', min: 30, max: 200, step: 1 }
      ]
    },
    {
      groupName: 'Mezzanine Walls',
      collapsed: true,
      items: [
        { type: 'number', key: 'mezzBalconyWallOffset', name: 'Balcony Wall Offset', unit: 'in', min: 0, max: 120, step: 1 },
        { type: 'number', key: 'mezzFloorWallOffset', name: 'Floor Wall Offset', unit: 'ft', min: 1, max: 200, step: 0.5 }
      ]
    },
    {
      groupName: 'Stairs Configuration',
      collapsed: false,
      items: [
        { type: 'stair-pair', flight: 1, name: 'GF Stairs (Flt 1)' },
        { type: 'stair-pair', flight: 2, name: 'Mezz Stairs (Flt 2)' }
      ]
    },
    {
      groupName: 'Vehicle Envelope',
      collapsed: true,
      items: [
        { type: 'car', carKey: 'car1', name: 'Parking Space 1' },
        { type: 'car', carKey: 'car2', name: 'Parking Space 2' }
      ]
    }
  ],
  view: {
    name: 'stair-crossection',
    maxBounds: {
      minX: -120, // -20 ft (ample margin to pan to the left of the compound wall)
      maxX: 720, // +90 ft (ample margin for plot widths up to 60 ft + setbacks)
      minY: -180, // -15 ft (below ground level / plinth)
      maxY: 540   // +45 ft (above first/second floor)
    },
    derived: [
      ['plinthH', { mul: [{ fixed: 'plinth' }, 12] }],
      ['mezzClearIn', { mul: [{ config: 'mezzClear' }, 12] }],
      ['mezzTop', { add: ['mezzClearIn', { config: 'slabThick' }] }],
      ['ffTop', { add: [{ mul: [{ config: 'gfClear' }, 12] }, { config: 'slabThick' }] }],
      ['ffWallTop', { add: ['ffTop', { mul: [{ config: 'ffClear' }, 12] }] }],
      ['mezzToFFIn', { sub: ['ffTop', 'mezzTop'] }],
      ['negPlinthH', { neg: 'plinthH' }],

      ['compoundWallFrontX', 0],
      ['compoundWallBackX', { sub: [{ mul: [{ fixed: 'plotWidth' }, 12] }, { fixed: 'intWallThick' }] }],
      ['outerBackWallX', { sub: [{ sub: [{ add: ['compoundWallBackX', { fixed: 'intWallThick' }] }, { fixed: 'compoundSetback' }] }, { fixed: 'extWallThick' }] }],

      ['buildingFrontX', { add: [{ fixed: 'intWallThick' }, { mul: [{ config: 'gfFrontEdgeToMainDoorWall' }, 12] }] }],
      ['buildingInnerFrontX', { add: ['buildingFrontX', { fixed: 'extWallThick' }] }],
      ['stair1X', { add: ['buildingInnerFrontX', { config: 'stair1XOffset' }] }],

      ['entryEndX', 'buildingFrontX'],
      ['entryStartX', { sub: ['entryEndX', { add: [{ config: 'landingDepth' }, { mul: [{ sub: [{ fixed: 'entrySteps' }, 1] }, { fixed: 'entryStepTread' }] }] }] }],

      ['steps1', { max: [1, { round: { div: ['mezzTop', { config: 'stair1TargetRiser' }] } }] }],
      ['actualRiser1', { div: ['mezzTop', 'steps1'] }],
      ['L1', { mul: [{ sub: ['steps1', 1] }, { config: 'stair1TargetTread' }] }],

      ['steps2', { max: [1, { round: { div: ['mezzToFFIn', { config: 'stair2TargetRiser' }] } }] }],
      ['actualRiser2', { div: ['mezzToFFIn', 'steps2'] }],
      ['L2', { mul: [{ sub: ['steps2', 1] }, { config: 'stair2TargetTread' }] }],
      ['stair2StartX', { sub: [{ sub: ['outerBackWallX', { config: 'ffLandingSize' }] }, 'L2'] }],

      ['car1X', { add: ['compoundWallFrontX', 'car1PositionFromWall'] }],
      ['car2X', { add: ['compoundWallFrontX', 'car2PositionFromWall'] }],

      ['_xEdge', { add: ['stair2StartX', 'L2'] }],
      ['_stair1EndX', { add: ['stair1X', 'L1'] }],
      ['_inRange', { if: [{ sub: ['_stair1EndX', '_xEdge'] }, { if: [{ sub: ['_xEdge', 'stair1X'] }, 1, 0] }, 0] }],
      ['_noseSteps', { ceil: { div: [{ sub: ['_xEdge', 'stair1X'] }, { config: 'stair1TargetTread' }] } }],
      ['_headroomY1Approx', { if: ['_inRange', { sub: [{ mul: ['_noseSteps', 'actualRiser1'] }, { fixed: 'stairSubstrateThick' }] }, 0] }],
      ['headroomY2Derived', { if: ['_inRange', { sub: ['ffTop', { config: 'slabThick' }] }, 0] }],
      ['headroom', { sub: ['headroomY2Derived', '_headroomY1Approx'] }],

      ['soilBottom', { sub: ['negPlinthH', 24] }],
      ['soilRight', { add: ['compoundWallFrontX', 600] }]
    ],
    elements: [
      {
        type: 'Wall',
        id: 'compound-wall-front',
        xLeft: 'compoundWallFrontX',
        yBottom: 'negPlinthH',
        yTop: { add: ['negPlinthH', { fixed: 'compoundWallH' }] },
        thickness: 4
      },
      {
        type: 'Wall',
        id: 'compound-wall-back',
        xLeft: { add: ['compoundWallFrontX', { sub: [{ mul: [{ fixed: 'plotWidth' }, 12] }, { fixed: 'intWallThick' }] }] },
        yBottom: 'negPlinthH',
        yTop: { add: ['negPlinthH', { fixed: 'compoundWallH' }] },
        thickness: 4
      },
      {
        type: 'Slab',
        id: 'soil',
        xLeft: 'compoundWallFrontX',
        xRight: 'soilRight',
        yBottom: 'soilBottom',
        yTop: 'negPlinthH',
        fill: '#c4956a',
        stroke: 'none'
      },
      {
        type: 'Slab',
        id: 'plinth',
        xLeft: { sub: ['entryEndX', { config: 'landingDepth' }] },
        xRight: { add: [{ sub: [{ rightEdge: 'compound-wall-back' }, { mul: [{ fixed: 'rearSetback' }, 12] }] }, 2] },
        yBottom: 'negPlinthH',
        yTop: 0,
        fill: '#e2e8f0',
        stroke: '#8b5e3c'
      },
      {
        type: 'StairFlightToRight',
        id: 'entry-steps',
        xLeft: 'entryStartX',
        startY: 'negPlinthH',
        totalHeight: 'plinthH',
        targetRiser: { fixed: 'entryStepRise' },
        targetTread: { fixed: 'entryStepTread' }
      },
      {
        type: 'Wall',
        id: 'outer-back-wall',
        xLeft: { sub: [{ sub: [{ rightEdge: 'compound-wall-back' }, { fixed: 'compoundSetback' }] }, { fixed: 'extWallThick' }] },
        yBottom: 0,
        yTop: 'ffWallTop'
      },
      {
        type: 'StairFlightToLeft',
        id: 'stair-flight-1',
        xLeft: 'stair1X',
        startY: 0,
        totalHeight: 'mezzTop',
        targetRiser: { config: 'stair1TargetRiser' },
        targetTread: { config: 'stair1TargetTread' }
      },
      {
        type: 'StairFlightToRight',
        id: 'stair-flight-2',
        xRight: { leftEdge: 'ff-slab-landing' },
        startY: 'mezzTop',
        totalHeight: { sub: ['ffTop', 'mezzTop'] },
        targetRiser: { config: 'stair2TargetRiser' },
        targetTread: { config: 'stair2TargetTread' }
      },
      {
        type: 'StairFlightToLeft',
        id: 'stair-flight-3',
        xLeft: { add: [{ rightEdge: 'terrace-headroom-wall' }, { config: 'ffLandingSize' }] },
        xRight: { leftEdge: 'ff-slab-landing' },
        startY: 'ffTop',
        targetRiser: { config: 'stair2TargetRiser' },
        targetTread: { config: 'stair2TargetTread' }
      },
      {
        type: 'Slab',
        id: 'mezzanine-slab',
        xLeft: { add: [{ rightEdge: 'compound-wall-front' }, { config: 'mezzBalconyWallOffset' }] },
        xRight: { rightEdge: 'main-door-wall' },
        yBottom: 'mezzClearIn',
        yTop: 'mezzTop'
      },
      {
        type: 'Slab',
        id: 'ff-slab-landing',
        xLeft: { sub: [{ leftEdge: 'ff-bathroom-wall' }, { config: 'ffLandingSize' }] },
        xRight: { leftEdge: 'ff-bathroom-wall' },
        yBottom: { sub: ['ffTop', { config: 'slabThick' }] },
        yTop: 'ffTop'
      },
      {
        type: 'Slab',
        id: 'ff-landing-3',
        xLeft: { rightEdge: 'terrace-headroom-wall' },
        xRight: { add: [{ rightEdge: 'terrace-headroom-wall' }, { config: 'ffLandingSize' }] },
        yBottom: { sub: [{ top: 'stair-flight-3' }, { config: 'slabThick' }] },
        yTop: { top: 'stair-flight-3' }
      },
      {
        type: 'StairBox',
        id: 'stair-box-4',
        xLeft: { leftEdge: 'ff-landing-3' },
        xRight: { rightEdge: 'ff-landing-3' },
        yBottom: { top: 'ff-landing-3' },
        zFront: { config: 'ffLandingSize' },
        zBack: { sub: [148, { config: 'ffLandingSize' }] },
        runner: { config: 'stair2TargetTread' },
        riser: { config: 'stair2TargetRiser' }
      },
      {
        type: 'Slab',
        id: 'landing-4',
        xLeft: { leftEdge: 'stair-box-4' },
        xRight: { rightEdge: 'stair-box-4' },
        yBottom: { sub: [{ top: 'stair-box-4' }, { config: 'slabThick' }] },
        yTop: { top: 'stair-box-4' }
      },
      {
        type: 'StairFlightToRight',
        id: 'stair-flight-5',
        xLeft: { rightEdge: 'landing-4' },
        startY: { top: 'landing-4' },
        totalHeight: { sub: [{ top: 'ff-slab-top-right' }, { top: 'landing-4' }] },
        targetRiser: 6,
        targetTread: { config: 'stair2TargetTread' }
      },
      {
        type: 'Slab',
        id: 'landing-5',
        xLeft: { rightEdge: 'stair-flight-5' },
        xRight: { leftEdge: 'ff-slab-top-right' },
        yBottom: { bottom: 'ff-slab-top-right' },
        yTop: { top: 'ff-slab-top-right' }
      },
      {
        type: 'Slab',
        id: 'ff-slab-rear',
        xLeft: { rightEdge: 'ff-bathroom-wall' },
        xRight: { rightEdge: 'outer-back-wall' },
        yTop: 'ffTop',
        yBottom: { sub: ['ffTop', { config: 'slabThick' }] }
      },
      {
        type: 'Slab',
        id: 'ff-slab-top-left',
        xLeft: { add: [{ rightEdge: 'compound-wall-front' }, { config: 'mezzBalconyWallOffset' }] },
        xRight: { add: ['compoundWallFrontX', 186] },
        yBottom: 'ffWallTop',
        yTop: { add: ['ffWallTop', { config: 'slabThick' }] }
      },
      {
        type: 'Slab',
        id: 'ff-slab-top-right',
        xLeft: { add: ['compoundWallFrontX', 352] },
        xRight: { rightEdge: 'outer-back-wall' },
        yBottom: 'ffWallTop',
        yTop: { add: ['ffWallTop', { config: 'slabThick' }] }
      },
      {
        type: 'Wall',
        id: 'mezz-balcony-wall',
        xLeft: { add: [{ rightEdge: 'compound-wall-front' }, { config: 'mezzBalconyWallOffset' }] },
        yBottom: 'mezzTop',
        yTop: { add: ['mezzTop', 48] }
      },
      {
        type: 'Wall',
        id: 'mezz-floor-wall',
        xLeft: { add: [{ rightEdge: 'mezz-balcony-wall' }, { config: 'mezzFloorWallOffset' }] },
        yBottom: 'mezzTop',
        yTop: 'ffWallTop'
      },
      {
        type: 'Wall',
        id: 'main-door-wall',
        xLeft: 'buildingFrontX',
        yBottom: 0,
        yTop: 'mezzClearIn'
      },
      {
        type: 'Wall',
        id: 'ff-bedroom-wall',
        xLeft: { sub: [{ leftEdge: 'outer-back-wall' }, { add: [{ fixed: 'intWallThick' }, { config: 'bedroomW' }] }] },
        yBottom: 'ffTop',
        yTop: 'ffWallTop',
        thickness: { fixed: 'intWallThick' }
      },
      {
        type: 'Wall',
        id: 'ff-bathroom-wall',
        xLeft: { sub: [{ leftEdge: 'ff-bedroom-wall' }, { add: [{ fixed: 'intWallThick' }, { config: 'bathroomW' }] }] },
        yBottom: 'ffTop',
        yTop: 'ffWallTop',
        thickness: { fixed: 'intWallThick' }
      },
      {
        type: 'Wall',
        id: 'gf-bathroom-wall',
        xLeft: { add: ['compoundWallFrontX', { mul: [{ config: 'gfFrontEdgeToBathroomWall' }, 12] }] },
        yBottom: 0,
        yTop: { sub: ['ffTop', { config: 'slabThick' }] },
        thickness: { fixed: 'gfBathroomOuterWallThick' }
      },
      {
        type: 'Wall',
        id: 'gf-dining-wall',
        xLeft: { add: [{ rightEdge: 'gf-bathroom-wall' }, { config: 'gfBathroomW' }] },
        yBottom: 0,
        yTop: { sub: ['ffTop', { config: 'slabThick' }] },
        thickness: { fixed: 'intWallThick' }
      },
      {
        type: 'Car',
        id: 'car1',
        cx: 'car1X',
        plinthH: 'plinthH',
        carLength: 'car1LengthIn',
        carHeight: 'car1HeightIn',
        model: 'car1Model',
        flipped: 'car1Flipped',
        when: 'car1Enabled'
      },
      {
        type: 'Car',
        id: 'car2',
        cx: 'car2X',
        plinthH: 'plinthH',
        carLength: 'car2LengthIn',
        carHeight: 'car2HeightIn',
        model: 'car2Model',
        flipped: 'car2Flipped',
        when: 'car2Enabled'
      },
      {
        type: 'DimensionLine',
        id: 'headroom-mezz',
        x: { add: [{ leftEdge: 'landing-5' }, 24] },
        yBottom: { stairTopAt: ['stair-flight-3', { add: [{ leftEdge: 'landing-5' }, 24] }] },
        yTop: { bottom: 'landing-5' },
        label: { prefix: 'Headroom: ' },
        side: 'left',
        threshold: 'headroomTarget',
        warnThreshold: 'headroomMin'
      },
      {
        type: 'DimensionLine',
        id: 'headroom2',
        x: { leftEdge: 'ff-slab-landing' },
        yBottom: { stairTopAt: ['stair-flight-1', { leftEdge: 'ff-slab-landing' }] },
        yTop: { bottom: 'ff-slab-landing' },
        label: { prefix: 'Headroom: ' },
        side: 'left',
        threshold: 'headroomTarget',
        warnThreshold: 'headroomMin',
        when: '_inRange'
      },
      {
        type: 'Label',
        id: 'label-stair-1-steps',
        x: { add: ['stair1X', { mul: ['L1', 0.5] }] },
        y: { add: [{ mul: ['mezzTop', 0.5] }, 12] },
        text: { parts: [{ dec: ['steps1', 0] }, ' steps @ ', { dec: ['actualRiser1', 1] }, '″'] },
        anchor: 'middle',
        fontSize: 11
      },
      {
        type: 'Label',
        id: 'label-stair-2-steps',
        x: { add: ['stair2StartX', { mul: ['L2', 0.5] }] },
        y: { add: [{ add: ['mezzTop', { mul: ['mezzToFFIn', 0.5] }] }, 12] },
        text: { parts: [{ dec: ['steps2', 0] }, ' steps @ ', { dec: ['actualRiser2', 1] }, '″'] },
        anchor: 'middle',
        fontSize: 11
      },
      {
        type: 'Label',
        id: 'label-mezz-floor',
        x: { sub: ['buildingInnerFrontX', 180] },
        y: { add: ['mezzTop', 15] },
        text: 'MEZZANINE FLOOR'
      },
      {
        type: 'Label',
        id: 'label-first-floor',
        x: { add: [{ rightEdge: 'stair-flight-2' }, 20] },
        y: { add: ['ffTop', 15] },
        text: 'FIRST FLOOR'
      },
      {
        type: 'Label',
        id: 'label-gf-bathroom',
        x: { mid: [{ rightEdge: 'gf-bathroom-wall' }, { leftEdge: 'gf-dining-wall' }] },
        y: { mul: [{ sub: ['ffTop', { config: 'slabThick' }] }, 0.5] },
        text: 'BATHROOM',
        anchor: 'middle',
        fontSize: 10
      },
      {
        type: 'Label',
        id: 'label-gf-bathroom-note',
        x: { mid: [{ rightEdge: 'gf-bathroom-wall' }, { leftEdge: 'gf-dining-wall' }] },
        y: { add: [{ mul: [{ sub: ['ffTop', { config: 'slabThick' }] }, 0.5] }, 14] },
        text: '(ext. door)',
        anchor: 'middle',
        fontSize: 9
      },
      {
        type: 'Label',
        id: 'label-gf-dining',
        x: { mid: [{ rightEdge: 'gf-dining-wall' }, { leftEdge: 'outer-back-wall' }] },
        y: { mul: [{ sub: ['ffTop', { config: 'slabThick' }] }, 0.5] },
        text: 'DINING AREA',
        anchor: 'middle',
        fontSize: 10
      },
      {
        type: 'DimensionLine',
        id: 'dim-parking-height',
        x: { sub: ['compoundWallFrontX', 12] },
        yBottom: 'negPlinthH',
        yTop: 'mezzClearIn',
        label: { prefix: 'Parking ht: ' },
        side: 'left'
      },
      {
        type: 'DimensionLine',
        id: 'dim-entry-height',
        x: { sub: ['buildingFrontX', 12] },
        yBottom: 0,
        yTop: 'mezzClearIn',
        label: { prefix: 'Entry ht: ' },
        side: 'left',
        threshold: 'entryHeightMin'
      },
      {
        type: 'DimensionLine',
        id: 'dim-gf-clear-height',
        x: { add: [{ rightEdge: 'stair-flight-1' }, 48] },
        yBottom: 0,
        yTop: { sub: ['ffTop', { config: 'slabThick' }] },
        label: { prefix: 'GF clear ht: ' },
        side: 'right'
      },
      {
        type: 'DimensionLine',
        id: 'dim-mezz-to-ff',
        x: { sub: ['buildingFrontX', 12] },
        yBottom: 'mezzTop',
        yTop: 'ffTop',
        label: { prefix: 'Mezz→FF: ' },
        side: 'left'
      },
      {
        type: 'DimensionLine',
        id: 'dim-gf-bathroom-width',
        axis: 'h',
        y: -18,
        xLeft: { rightEdge: 'gf-bathroom-wall' },
        xRight: { leftEdge: 'gf-dining-wall' },
        label: { prefix: 'GF Bath: ' }
      },
      {
        type: 'DimensionLine',
        id: 'dim-gf-dining-width',
        axis: 'h',
        y: -18,
        xLeft: { rightEdge: 'gf-dining-wall' },
        xRight: { leftEdge: 'outer-back-wall' },
        label: { prefix: 'Dining: ' }
      },
      {
        type: 'DimensionLine',
        id: 'dim-parking-depth',
        axis: 'h',
        y: { sub: ['negPlinthH', 18] },
        xLeft: { rightEdge: 'compound-wall-front' },
        xRight: 'entryStartX',
        label: { prefix: 'Parking: ' }
      },
      {
        type: 'DimensionLine',
        id: 'dim-entrance-depth',
        axis: 'h',
        y: { sub: ['negPlinthH', 18] },
        xLeft: 'entryStartX',
        xRight: { leftEdge: 'main-door-wall' },
        label: { prefix: 'Entrance: ' }
      },
      {
        type: 'DimensionLine',
        id: 'dim-to-bathroom-wall',
        axis: 'h',
        y: { sub: ['negPlinthH', 36] },
        xLeft: 'compoundWallFrontX',
        xRight: { leftEdge: 'gf-bathroom-wall' },
        label: { prefix: 'To bathroom wall: ' }
      },
      {
        type: 'DimensionLine',
        id: 'dim-flight1-run',
        axis: 'h',
        y: -6,
        xLeft: 'stair1X',
        xRight: { rightEdge: 'stair-flight-1' },
        label: { prefix: 'Flt1: ' }
      },
      {
        type: 'DimensionLine',
        id: 'dim-back-setback',
        axis: 'h',
        y: { add: [{ add: ['negPlinthH', { fixed: 'compoundWallH' }] }, 6] },
        xLeft: { rightEdge: 'outer-back-wall' },
        xRight: { add: [{ leftEdge: 'compound-wall-back' }, 4] },
        label: { prefix: 'Back setback: ' },
        side: 'above'
      },
      {
        type: 'DimensionLine',
        id: 'dim-ff-landing',
        axis: 'h',
        y: { add: ['ffTop', 44] },
        xLeft: { rightEdge: 'stair-flight-2' },
        xRight: { leftEdge: 'ff-bathroom-wall' },
        label: { prefix: 'Landing: ' },
        side: 'above',
        threshold: 'landingMin',
        warnThreshold: 'landingWarnMin'
      },
      {
        type: 'DimensionLine',
        id: 'dim-ff-bathroom',
        axis: 'h',
        y: { add: ['ffTop', 44] },
        xLeft: { rightEdge: 'ff-bathroom-wall' },
        xRight: { leftEdge: 'ff-bedroom-wall' },
        label: { prefix: 'Bath: ' },
        side: 'above',
        threshold: 'bathroomWidthMin'
      },
      {
        type: 'DimensionLine',
        id: 'dim-ff-bedroom',
        axis: 'h',
        y: { add: ['ffTop', 44] },
        xLeft: { rightEdge: 'ff-bedroom-wall' },
        xRight: { leftEdge: 'outer-back-wall' },
        label: { prefix: 'Bed: ' },
        side: 'above',
        threshold: 'bedroomWidthMin'
      },
      {
        type: 'Group',
        id: 'terrace-headroom',
        origin: { x: { add: ['compoundWallFrontX', 180] }, y: { add: ['ffWallTop', { config: 'slabThick' }] } },
        children: [
          { type: 'Wall', id: 'terrace-headroom-wall', xLeft: 0, yBottom: 0, yTop: 120, thickness: { fixed: 'extWallThick' } },
          { type: 'Wall', id: 'terrace-second-wall', xLeft: 172, yBottom: 0, yTop: 120, thickness: { fixed: 'extWallThick' } },
          { type: 'Label', id: 'label-headroom-wall', x: 8, y: 50, text: 'Headroom wall', fontSize: 9 },
          { type: 'Label', id: 'label-terrace-wall', x: 180, y: 50, text: 'Terrace wall', fontSize: 9 },
          { type: 'DimensionLine', id: 'dim-headroom-width', axis: 'h', y: 42, xLeft: 6, xRight: 172, label: "13'10\"", side: 'above' }
        ]
      }
    ]
  }
};
