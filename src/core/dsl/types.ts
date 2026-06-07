export type ConfigKey = string;
export type FixedKey = string;

export type LabelPart =
  | string
  | { fmt: Expr }          // formatInches(expr)
  | { dec: [Expr, number] }; // expr.toFixed(decimals)

export type LabelText =
  | string
  | { prefix: string; expr?: Expr }
  | { parts: LabelPart[] };

export type Expr =
  | number
  | string                                 // ctx key lookup
  | { config: ConfigKey }
  | { fixed: FixedKey }
  | { leftEdge:  string }
  | { rightEdge: string }
  | { top:       string }
  | { bottom:    string }
  | { add: [Expr, Expr] }
  | { sub: [Expr, Expr] }
  | { mul: [Expr, Expr] }
  | { div: [Expr, Expr] }
  | { max: [Expr, Expr] }
  | { min: [Expr, Expr] }
  | { mid: [Expr, Expr] }
  | { round: Expr }
  | { floor: Expr }
  | { ceil:  Expr }
  | { neg:   Expr }
  | { abs:   Expr }
  | { if: [Expr, Expr, Expr] }
  | { stairTopAt:    [string, Expr] }      // y of step nose on named flight at given x
  | { stairBottomAt: [string, Expr] };     // y of soffit (nose − stairSubstrateThick) at given x

type WithWhen = { when?: Expr };

export type WallElement = WithWhen & {
  type: 'Wall';
  id: string;
  xLeft: Expr;
  yBottom: Expr;
  yTop: Expr;
  thickness?: Expr;
};

export type SlabElement = WithWhen & {
  type: 'Slab';
  id: string;
  xLeft: Expr;
  xRight: Expr;
  yBottom: Expr;
  yTop: Expr;
  fill?: string;
  stroke?: string;
};

export type CarElement = WithWhen & {
  type: 'Car';
  id: string;
  cx: Expr;
  plinthH: Expr;
  carLength: Expr;
  carHeight: Expr;
  model: Expr;
  flipped: Expr;
};

type StairFlightBase = WithWhen & {
  id: string;
  xLeft?: Expr;
  xRight?: Expr;
  startY: Expr;
  totalHeight?: Expr;
  targetRiser: Expr;
  targetTread: Expr;
  debug?: boolean;
};

export type StairFlightToRightElement = StairFlightBase & { type: 'StairFlightToRight' };
export type StairFlightToLeftElement  = StairFlightBase & { type: 'StairFlightToLeft' };
export type StairFlightElement = StairFlightToRightElement | StairFlightToLeftElement;

export type StairBoxElement = WithWhen & {
  type: 'StairBox';
  id: string;
  xLeft: Expr;
  xRight: Expr;
  yBottom: Expr;
  zFront?: Expr;
  zBack?: Expr;
  totalHeight?: Expr;
  runner: Expr;
  riser: Expr;
};

export type LabelElement = WithWhen & {
  type: 'Label';
  id: string;
  x: Expr;
  y: Expr;
  text: LabelText;
  anchor?: 'start' | 'middle' | 'end';
  fontSize?: number;
};

export type DimensionLineElement = WithWhen & (
  | {
      type: 'DimensionLine';
      id: string;
      axis?: 'v';
      x: Expr;
      yBottom: Expr;
      yTop: Expr;
      label: LabelText;
      side?: 'right' | 'left';
      threshold?: FixedKey;
      warnThreshold?: FixedKey;
    }
  | {
      type: 'DimensionLine';
      id: string;
      axis: 'h';
      y: Expr;
      xLeft: Expr;
      xRight: Expr;
      label: LabelText;
      side?: 'above' | 'below';
      threshold?: FixedKey;
      warnThreshold?: FixedKey;
    }
);

export type GroupElement = WithWhen & {
  type: 'Group';
  id: string;
  origin: { x: Expr; y: Expr };
  children: LayoutElement[];
};

export type LayoutElement =
  | WallElement
  | SlabElement
  | CarElement
  | StairFlightToRightElement
  | StairFlightToLeftElement
  | StairBoxElement
  | LabelElement
  | DimensionLineElement
  | GroupElement;

export interface View {
  name: string;
  derived?: readonly [string, Expr][];
  elements: LayoutElement[];
  maxBounds?: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  };
}

export type Config = Record<string, any>;
export type FixedConstants = Record<string, number>;

export interface ResolvedBounds {
  leftEdge:  number;
  rightEdge: number;
  top:       number;
  bottom:    number;
}

import type { StairFlightGeometry } from './stairFlightGeometry';

export interface BoundsCache extends Map<string, ResolvedBounds> {
  getFlightGeo?(id: string): StairFlightGeometry | undefined;
}

export interface DesignDocument {
  id: string;
  name: string;
  version: number;
  config: Config;
  fixed: FixedConstants;
  view: View;
  configSchema?: ConfigSchemaGroup[];
}

export type ConfigControlType = 'slider' | 'number' | 'boolean' | 'select' | 'car' | 'stair-pair';

export interface ConfigSchemaItem {
  type: ConfigControlType;
  key?: string;
  carKey?: string;
  flight?: number;
  name: string;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  options?: { label: string; value: any }[];
  default?: any;
}

export interface ConfigSchemaGroup {
  groupName: string;
  collapsed?: boolean;
  items: ConfigSchemaItem[];
}
