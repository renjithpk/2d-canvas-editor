export type { CarBody, CarDebugPoint, CarDefinition, WheelDef } from './types';
export { parametricCarRegistry as carRegistry } from './parametric';

import { parametricCarRegistry } from './parametric';
import type { CarDefinition } from './types';

export const CAR_MODELS: readonly CarDefinition[] = Object.values(parametricCarRegistry);

export type CarModelId = string;
