import { cargoPlate } from './cargo';
import { exportPlate } from './export';
import { glassPlate } from './glass';
import { lanesPlate } from './lanes';
import { orderPlate } from './order';
import { proofPlate } from './proof';
import { slipPlate } from './slip';
import { tidePlate } from './tide';
import type { Plate } from './types';

/** Order is the page. Add, remove or reorder a plate here. */
export const plates: readonly Plate[] = [slipPlate, glassPlate, tidePlate, lanesPlate, cargoPlate, orderPlate, proofPlate, exportPlate];

export type { Plate, PlateContext, Registry } from './types';
