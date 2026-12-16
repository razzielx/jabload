// Shipment-level planning: unit expansion, eligibility filtering, single-
// vehicle ranking, multi-vehicle fallback and partial reporting. Mirrors the
// v15 prototype's planAll() exactly (PRD §10.4); additions are limited to the
// P0 items: independent validation of every candidate, an optional time
// budget and run metadata (status/duration).
import type {
  CargoItem,
  CargoUnit,
  PackOptions,
  PackResult,
  SolverOptions,
  SolverResult,
  SplitPlan,
  Vehicle,
} from '../domain/types';
import { vehicleVolume, vehicleSpaces } from '../domain/vehicles';
import { pack } from './packing';
import { validatePlan } from './validate';

/** Quantity cap per cargo line when expanding units (prototype behaviour). */
export const MAX_UNITS_PER_LINE = 100;

/** Expand cargo lines into individual physical units. */
export function expandUnits(cargo: CargoItem[]): CargoUnit[] {
  const out: CargoUnit[] = [];
  for (const c of cargo) {
    const n = Math.max(0, Math.min(MAX_UNITS_PER_LINE, +c.qty || 0));
    for (let i = 0; i < n; i++) {
      out.push({ ...c, unitId: `${c.id}-${i}`, unitName: `${c.name} ${i + 1}` });
    }
  }
  return out;
}

/**
 * Cargo-row validation, identical to the prototype's find-button check:
 * positive finite qty/L/W/H and non-negative finite kg. Description may be
 * blank. Returns true when every row is valid.
 */
export function validateCargo(cargo: CargoItem[]): boolean {
  if (!cargo.length) return false;
  return !cargo.some(
    (c) =>
      [c.qty, c.L, c.W, c.H].some((n) => !Number.isFinite(+n) || +n <= 0) ||
      !Number.isFinite(+c.kg) ||
      (c.kg as number) < 0,
  );
}

/** Vehicles passing the selected-type, max-dimension and access filters. */
export function eligibleVehicles(options: SolverOptions, vehicles: Vehicle[]): Vehicle[] {
  const { access, maxVehicleL: maxL, maxVehicleW: maxW, maxVehicleH: maxH, selectedVehicleIds } = options;
  const selected = new Set(selectedVehicleIds);
  return vehicles.filter(
    (v) =>
      selected.has(v.id) &&
      vehicleSpaces(v).every(
        (space) => (!maxL || space.L <= maxL) && (!maxW || space.W <= maxW) && (!maxH || space.H <= maxH),
      ) &&
      (access === 'any' ||
        (access === 'rear'
          ? v.access.includes('rear')
          : access === 'side'
            ? v.access.includes('side')
            : v.access.includes('rear') && v.access.includes('side'))),
  );
}

/**
 * Run the full recommendation. Result semantics (PRD §1 / §10.4):
 * - single: complete one-vehicle plans exist (ranked by price, max 6) plus up
 *   to two larger selected vehicles that also fit (alternatives).
 * - split:  no single vehicle works; a greedy multi-vehicle allocation was
 *   found (complete, or partial with `remaining`).
 * - none:   no eligible vehicle passed the filters.
 * - partial: only a subset could be placed; every omitted item is explained.
 * A timeout is reported via `status: 'timeout'` — never as infeasibility.
 */
export function planAll(cargo: CargoItem[], options: SolverOptions, vehicles: Vehicle[]): SolverResult {
  const startedAt = Date.now();
  const units = expandUnits(cargo);
  const deadline = options.timeBudgetMs !== undefined ? startedAt + options.timeBudgetMs : undefined;
  const packOpts: PackOptions = {
    upright: options.upright,
    noStack: options.noStack,
    ...(deadline !== undefined ? { deadline } : {}),
  };
  const budgetExceeded = () => deadline !== undefined && Date.now() > deadline;

  const finish = (
    type: SolverResult['type'],
    plans: PackResult[],
    splits: SplitPlan[],
    alternatives: PackResult[] = [],
    timedOut = false,
  ): SolverResult => ({
    type,
    plans,
    alternatives,
    splits,
    units,
    status: timedOut ? 'timeout' : 'ok',
    durationMs: Date.now() - startedAt,
  });

  if (!units.length) {
    // Unreachable from the UI (cargo is validated before solving); defensive.
    return finish('none', [], []);
  }

  let timedOut = false;
  // Independent validator gate (TASK-021): a candidate that fails validation
  // is dropped and logged, never displayed as valid.
  const accept = (p: PackResult): boolean => {
    const violations = validatePlan(p, packOpts);
    if (violations.length) {
      console.warn('[solver] plan rejected by validator:', p.vehicle.id, violations);
      return false;
    }
    return true;
  };

  const eligible = eligibleVehicles(options, vehicles);
  if (!eligible.length) return finish('none', [], []);

  // --- Single-vehicle candidates: complete packs within payload, price-ranked.
  const single: PackResult[] = [];
  for (const v of eligible) {
    if (budgetExceeded()) {
      timedOut = true;
      break;
    }
    const p = pack(units, v, packOpts);
    if (p.timedOut) timedOut = true;
    if (p.complete && (!Number.isFinite(v.payload) || p.weight <= v.payload) && accept(p)) {
      single.push(p);
    }
  }
  single.sort((a, b) => a.vehicle.price - b.vehicle.price);
  const plans = single.slice(0, 6);

  // --- Multi-vehicle fallback (greedy, bounded by maxVehicles).
  const splits: SplitPlan[] = [];
  if (!plans.length) {
    let remaining = [...units];
    const chosen: PackResult[] = [];
    const max = options.maxVehicles;
    while (remaining.length && chosen.length < max && !budgetExceeded()) {
      const candidates: (PackResult & { assignedIds: Set<string> })[] = [];
      for (const v of eligible) {
        // Build a payload-feasible candidate subset, trying several item orders.
        const orders = [
          [...remaining].sort((a, b) => b.L * b.W * b.H - a.L * a.W * a.H),
          [...remaining].sort((a, b) => a.kg - b.kg),
          [...remaining].sort((a, b) => b.kg - a.kg),
        ];
        for (const order of orders) {
          const subset: CargoUnit[] = [];
          let weight = 0;
          for (const item of order) {
            if (!Number.isFinite(v.payload) || (item.kg <= v.payload && weight + item.kg <= v.payload)) {
              subset.push(item);
              weight += item.kg;
            }
          }
          if (!subset.length) continue;
          const packed = pack(subset, v, packOpts);
          if (packed.timedOut) timedOut = true;
          if (!packed.placed.length) continue;
          const ids = new Set(packed.placed.map((x) => x.item.unitId));
          const actual = packed.placed.reduce((sum, x) => sum + x.kg, 0);
          if (Number.isFinite(v.payload) && actual > v.payload) continue;
          if (!accept(packed)) continue;
          candidates.push({ ...packed, weight: actual, assignedIds: ids });
        }
      }
      if (!candidates.length) break;
      candidates.sort(
        (a, b) => b.placed.length - a.placed.length || b.volume - a.volume || a.vehicle.price - b.vehicle.price,
      );
      const best = candidates[0];
      chosen.push(best);
      remaining = remaining.filter((item) => !best.assignedIds.has(item.unitId));
    }
    if (!remaining.length && chosen.length) splits.push({ vehicles: chosen, complete: true });
    else if (chosen.length) splits.push({ vehicles: chosen, complete: false, remaining });
  }

  if (plans.length) {
    // Alternatives (prototype showResults behaviour, moved into the solver so
    // ALL packing runs off the UI thread): larger selected vehicles that also
    // fit the whole shipment, up to two.
    const totalKg = units.reduce((s, c) => s + c.kg, 0);
    const recommended = plans[0];
    const altVehicles = eligible
      .filter(
        (v) =>
          v.id !== recommended.vehicle.id &&
          vehicleVolume(v) >= vehicleVolume(recommended.vehicle) &&
          (!Number.isFinite(v.payload) || v.payload >= totalKg),
      )
      .slice(0, 2);
    const alternatives: PackResult[] = [];
    for (const v of altVehicles) {
      if (budgetExceeded()) {
        timedOut = true;
        break;
      }
      const q = pack(units, v, packOpts);
      if (q.timedOut) timedOut = true;
      if (q.complete && (!Number.isFinite(v.payload) || q.weight <= v.payload) && accept(q)) {
        alternatives.push(q);
      }
    }
    return finish('single', plans, [], alternatives, timedOut);
  }

  if (splits.length) {
    return finish('split', splits[0].vehicles, splits, [], timedOut);
  }

  // --- Partial: best-effort pack across eligible vehicles; the UI must keep
  // every unassigned item visible (PRD §10.4).
  const partials: PackResult[] = [];
  for (const v of eligible) {
    if (budgetExceeded()) {
      timedOut = true;
      break;
    }
    const p = pack(units, v, packOpts);
    if (p.timedOut) timedOut = true;
    partials.push(p);
  }
  partials.sort((a, b) => b.placed.length - a.placed.length);
  const best = partials[0];
  return finish('partial', best && accept(best) ? [best] : [], [], [], timedOut);
}
