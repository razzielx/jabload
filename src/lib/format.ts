// Display-boundary formatting (PRD §4.1): the solver speaks mm/kg; conversions
// to m/m²/m³ and locale number formatting happen ONLY here.
import type { Vehicle } from './domain/types';

/** mm³ → m³ with the prototype's two decimals. */
export function m3(mm3: number): string {
  return (mm3 / 1e9).toFixed(2);
}

/** mm² → m² with the prototype's two decimals. */
export function m2(mm2: number): string {
  return (mm2 / 1e6).toFixed(2);
}

/** kg with locale thousands separators (prototype toLocaleString()). */
export function kg(n: number): string {
  return n.toLocaleString();
}

/** Interior dimensions label, e.g. "4,2 × 2,0 × 2,2 m" (prototype wording). */
export function vehicleDimensionsLabel(v: Vehicle): string {
  return v.spaces
    ? '2 × (7,7 × 2,4 × 2,6 m)'
    : `${(v.L / 1000).toFixed(1)} × ${(v.W / 1000).toFixed(1)} × ${(v.H / 1000).toFixed(1)} m`;
}

export function payloadLabel(v: Vehicle): string {
  return Number.isFinite(v.payload) ? `${v.payload.toLocaleString()} kg` : 'nosnost nezadána';
}
