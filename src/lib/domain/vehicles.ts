import type { Vehicle } from './types';

// The five configured vehicle profiles (PRD §10.3). These are illustrative
// prototype assumptions, NOT certified manufacturer specifications; actual
// usable dimensions and payload must be verified against fleet documentation
// before operational use. Dimensions in mm, payload in kg.
export const VEHICLES: Vehicle[] = [
  {
    id: '8ep',
    name: '8EP Dodávka',
    class: 'Dodávka · 8 EP',
    L: 4200,
    W: 2000,
    H: 2200,
    payload: 1200,
    gross: null,
    access: ['rear'],
    price: 1,
    desc: 'Vnitřní rozměry 4,2 × 2,0 × 2,2 m',
  },
  {
    id: '10ep',
    name: '10EP Dodávka',
    class: 'Dodávka · 10 EP',
    L: 4900,
    W: 2000,
    H: 2200,
    payload: 1200,
    gross: null,
    access: ['rear'],
    price: 2,
    desc: 'Vnitřní rozměry 4,9 × 2,0 × 2,2 m',
  },
  {
    id: 'solo',
    name: 'Sólo',
    class: 'Sólo vozidlo',
    L: 7200,
    W: 2400,
    H: 2500,
    payload: 12000,
    gross: null,
    access: ['rear', 'side'],
    price: 3,
    desc: 'Vnitřní rozměry 7,2 × 2,4 × 2,5 m',
  },
  {
    id: 'kamion',
    name: 'Kamion',
    class: 'Kamion · návěs',
    L: 13600,
    W: 2400,
    H: 2600,
    payload: 24000,
    gross: null,
    access: ['rear', 'side'],
    price: 4,
    desc: 'Vnitřní rozměry 13,6 × 2,4 × 2,6 m',
  },
  {
    id: 'souprava',
    name: 'Souprava',
    class: 'Souprava · vozidlo + přívěs',
    L: 15400,
    W: 2400,
    H: 2600,
    payload: 24000,
    gross: null,
    access: ['rear', 'side'],
    price: 5,
    desc: '2 samostatné prostory, každý 7,7 × 2,4 × 2,6 m',
    spaces: [
      { L: 7700, W: 2400, H: 2600, label: 'Vozidlo' },
      { L: 7700, W: 2400, H: 2600, label: 'Přívěs' },
    ],
  },
];

/** Independent loading spaces of a vehicle; single-space vehicles expose
 *  their envelope as one space. */
export function vehicleSpaces(v: Vehicle): { L: number; W: number; H: number; label?: string }[] {
  return v.spaces ?? [{ L: v.L, W: v.W, H: v.H, label: 'Ložný prostor' }];
}

export function vehicleLength(v: Vehicle): number {
  return vehicleSpaces(v).reduce((sum, x) => sum + x.L, 0);
}

export function vehicleFloorArea(v: Vehicle): number {
  return vehicleSpaces(v).reduce((sum, x) => sum + x.L * x.W, 0);
}

export function vehicleVolume(v: Vehicle): number {
  return vehicleSpaces(v).reduce((sum, x) => sum + x.L * x.W * x.H, 0);
}
