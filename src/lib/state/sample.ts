// The v15 prototype's sample shipment (prototype seed()), used for first run
// and by the "Obnovit ukázku" reset button.
import type { CargoItem } from '../domain/types';

export function sampleCargo(): CargoItem[] {
  return [
    { id: 1, name: 'Industrial motor', qty: 2, L: 1200, W: 800, H: 900, kg: 280, stop: 2, stack: false, stackOverride: 'default', maxStack: 1, rot: true },
    { id: 2, name: 'Component boxes', qty: 8, L: 600, W: 400, H: 400, kg: 32, stop: 1, stack: false, stackOverride: 'default', maxStack: 1, rot: true },
    { id: 3, name: 'Control cabinet', qty: 1, L: 1000, W: 600, H: 1800, kg: 160, stop: 1, stack: false, stackOverride: 'default', maxStack: 1, rot: false },
    { id: 4, name: 'Spare parts crate', qty: 3, L: 800, W: 600, H: 500, kg: 85, stop: 3, stack: false, stackOverride: 'default', maxStack: 1, rot: true },
    { id: 5, name: 'Palletized goods', qty: 2, L: 1200, W: 1000, H: 1100, kg: 420, stop: 2, stack: false, stackOverride: 'default', maxStack: 1, rot: true },
  ];
}
