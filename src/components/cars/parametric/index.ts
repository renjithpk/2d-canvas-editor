import type { CarDefinition } from '../types';
import { buildCarBody } from './buildCarBody';
import { citySpec } from './citySpec';
import { cretaSpec } from './cretaSpec';
import { punchSpec } from './punchSpec';
import { cometSpec } from './cometSpec';
import { innovaSpec } from './innovaSpec';
import { sonetSpec } from './sonetSpec';

export type { CarSpec } from './types';
export { buildCarBody } from './buildCarBody';

const SPECS = [citySpec, cretaSpec, punchSpec, cometSpec, innovaSpec, sonetSpec];

export const parametricCarRegistry: Record<string, CarDefinition> =
  Object.fromEntries(
    SPECS.map(spec => {
      const { definition } = buildCarBody(spec);
      return [definition.id, definition];
    })
  );
