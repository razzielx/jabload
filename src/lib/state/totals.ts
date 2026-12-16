// Cargo worksheet totals (prototype updateTotals()): pieces, weight, volume
// and footprint are computed from cargo LINES (qty multiplied in), displayed
// only at m/m² boundaries.
import type { CargoItem, CargoUnit } from '../domain/types';

export interface CargoTotals {
  pcs: number;
  kg: number;
  /** m³ */
  vol: number;
  /** m² of stacked footprints (sum of base areas, no stacking deduction) */
  footprint: number;
}

export function cargoTotals(cargo: CargoItem[]): CargoTotals {
  let pcs = 0,
    kgSum = 0,
    vol = 0,
    footprint = 0;
  for (const c of cargo) {
    pcs += +c.qty || 0;
    kgSum += c.qty * c.kg;
    vol += (c.qty * c.L * c.W * c.H) / 1e9;
    footprint += (c.qty * c.L * c.W) / 1e6;
  }
  return { pcs, kg: kgSum, vol, footprint };
}

/** "N ks · X kg · Y m³ · Z m² podlahy" (prototype readiness summary). */
export function summaryString(cargo: CargoItem[]): string {
  const t = cargoTotals(cargo);
  return `${t.pcs} ks · ${kgLocale(t.kg)} · ${t.vol.toFixed(2)} m³ · ${t.footprint.toFixed(2)} m² podlahy`;
}

/**
 * Totals over EXPANDED units (one entry per physical piece). Units carry the
 * originating line's qty, so qty must NOT be multiplied in here (prototype
 * showResults sums units directly).
 */
export function unitTotals(units: CargoUnit[]): CargoTotals {
  let pcs = 0,
    kgSum = 0,
    vol = 0,
    footprint = 0;
  for (const u of units) {
    pcs += 1;
    kgSum += u.kg;
    vol += (u.L * u.W * u.H) / 1e9;
    footprint += (u.L * u.W) / 1e6;
  }
  return { pcs, kg: kgSum, vol, footprint };
}

function kgLocale(n: number): string {
  return n.toLocaleString() + ' kg';
}
