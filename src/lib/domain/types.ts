// Canonical domain model. Units are fixed: dimensions in millimetres, mass in
// kilograms (PRD §4.1 / §7). Conversions to m/m²/m³ happen only at display
// boundaries. These types are shared by the UI, the solver and the worker;
// the solver itself must not import anything from the UI or Three.js.

/** A cargo line as entered in the shipment editor. */
export interface CargoItem {
  id: number | string;
  /** Optional description; empty is valid (PRD §10.1). */
  name: string;
  /** Required positive integer. */
  qty: number;
  /** mm, required positive. */
  L: number;
  W: number;
  H: number;
  /** kg per unit, required non-negative. */
  kg: number;
  /** Unloading order (1 = first stop). Worksheet data only — not enforced by
   *  the solver; the 3D preview colors boxes by cargo row, not by stop. */
  stop: number;
  /** Legacy stackable flag; only consulted when stackOverride is 'default'. */
  stack: boolean;
  /** Per-line stackability: 'default' follows the global noStack ban + `stack`. */
  stackOverride: 'default' | 'yes' | 'no';
  /** Max number of items in one vertical stack (advanced per-cargo option). */
  maxStack: number;
  /** Rotation explicitly allowed for this line (PRD §10.2). */
  rot: boolean;
}

/** A single physical unit expanded from a cargo line (qty > 1). */
export interface CargoUnit extends CargoItem {
  unitId: string;
  unitName: string;
}

export type AccessMode = 'rear' | 'side';

/** One independent loading space of a vehicle (mm). */
export interface LoadingSpace {
  L: number;
  W: number;
  H: number;
  label?: string;
}

/** A vehicle profile. Values are illustrative prototype assumptions, not
 *  certified specifications (PRD §10.3 / §4.3 data-quality rule). */
export interface Vehicle {
  id: string;
  name: string;
  class: string;
  /** Envelope of the single-space case (mm); ignored when `spaces` is set. */
  L: number;
  W: number;
  H: number;
  /** Maximum payload in kg. For multi-space vehicles this applies to the
   *  COMBINED load across all spaces (PRD §10.3). */
  payload: number;
  gross: number | null;
  access: AccessMode[];
  /** Cost proxy used as the ranking tie-breaker (cheaper ranks higher). */
  price: number;
  desc: string;
  /** Independent cargo spaces (Souprava). Cargo must fit wholly inside one
   *  space; it may never span the gap between them. */
  spaces?: LoadingSpace[];
}

/** Axis-aligned placement in space-local coordinates (mm). */
export interface Placement {
  x: number;
  y: number;
  z: number;
  /** Extents along x/y/z after orientation (mm). */
  d: [number, number, number];
  kg: number;
  item: CargoUnit;
  spaceIndex: number;
}

export interface PackResult {
  vehicle: Vehicle;
  placed: Placement[];
  remaining: CargoUnit[];
  complete: boolean;
  /** Sum of placed weights (kg). */
  weight: number;
  /** Sum of placed volumes (mm³). */
  volume: number;
  /** Union area of placed footprints projected onto the floor (mm²). */
  floorArea: number;
  /** Total volume of all input items (mm³). */
  totalVolume: number;
  /** True when the search hit its time budget before finishing. */
  timedOut?: boolean;
}

export interface SplitPlan {
  vehicles: PackResult[];
  complete: boolean;
  /** Unassigned units when the split is not complete. */
  remaining?: CargoUnit[];
}

export type SolverResultType = 'single' | 'split' | 'none' | 'partial';

/** 'ok' = search completed; 'timeout' = time budget exhausted. A timeout is
 *  "no solution found within the budget", never proof of infeasibility
 *  (PRD §10.4). */
export type SolverStatus = 'ok' | 'timeout';

export interface SolverResult {
  type: SolverResultType;
  /** single: ranked one-vehicle candidates (max 6); split: the chosen
   *  split's vehicles; partial: the best-effort single pack; none: empty. */
  plans: PackResult[];
  /** Larger selected vehicles that also fit the whole shipment (single only). */
  alternatives: PackResult[];
  splits: SplitPlan[];
  /** Expanded cargo units the plan was computed for (metrics + export). */
  units: CargoUnit[];
  status: SolverStatus;
  durationMs: number;
}

export type AccessFilter = 'any' | 'rear' | 'side' | 'rear-side';

/** Everything the solver needs besides the cargo list. */
export interface SolverOptions {
  upright: boolean;
  noStack: boolean;
  access: AccessFilter;
  maxVehicles: number;
  maxVehicleL: number | null;
  maxVehicleW: number | null;
  maxVehicleH: number | null;
  selectedVehicleIds: string[];
  /** Optional search budget in ms; unset = no limit (prototype behavior). */
  timeBudgetMs?: number;
}

/** Options threaded through the packing functions. */
export interface PackOptions {
  upright: boolean;
  noStack: boolean;
  /** Epoch-ms deadline; packing stops and marks `timedOut` when exceeded. */
  deadline?: number;
}
