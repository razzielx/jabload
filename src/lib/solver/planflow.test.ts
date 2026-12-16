import { describe, expect, it } from 'vitest';
import type { CargoItem, SolverOptions } from '../domain/types';
import { VEHICLES } from '../domain/vehicles';
import { planAll } from './plan';

function item(p: Partial<CargoItem> = {}): CargoItem {
  return { id: 1, name: 't', qty: 1, L: 1000, W: 800, H: 600, kg: 100, stop: 1, stack: false, stackOverride: 'default', maxStack: 1, rot: true, ...p };
}
function options(p: Partial<SolverOptions> = {}): SolverOptions {
  return { upright: true, noStack: true, access: 'any', maxVehicles: 10, maxVehicleL: null, maxVehicleW: null, maxVehicleH: null, selectedVehicleIds: VEHICLES.map((v) => v.id), ...p };
}

describe('planAll — single vehicle (RES-001 / OPT-005)', () => {
  it('finds a complete one-vehicle plan and ranks by price', () => {
    // Small shipment fits every van; cheapest (8EP, price 1) must win.
    const r = planAll([item({ qty: 4 })], options(), VEHICLES);
    expect(r.type).toBe('single');
    expect(r.status).toBe('ok');
    expect(r.plans[0].vehicle.id).toBe('8ep');
    expect(r.plans.every((p) => p.complete)).toBe(true);
    expect(r.plans.length).toBeLessThanOrEqual(6);
  });
  it('rejects vehicles whose payload is exceeded (CON-002)', () => {
    // 1500 kg fits dimensionally in an 8EP but exceeds its 1200 kg payload.
    const r = planAll([item({ qty: 15, kg: 100 })], options(), VEHICLES);
    expect(r.type).toBe('single');
    expect(r.plans.some((p) => p.vehicle.id === '8ep')).toBe(false);
    expect(r.plans[0].vehicle.id).toBe('solo'); // cheapest payload-feasible
  });
  it('rejects vehicles whose dimensions cannot contain the cargo (VEH-005)', () => {
    const r = planAll([item({ L: 6000, W: 2000, H: 2200, kg: 500 })], options(), VEHICLES);
    expect(r.type).toBe('single');
    expect(r.plans[0].vehicle.id).toBe('solo');
  });
  it('lists larger fitting vehicles as alternatives, not as the recommendation', () => {
    const r = planAll([item({ qty: 2, L: 1600, W: 1200, H: 1400, kg: 300 })], options(), VEHICLES);
    expect(r.type).toBe('single');
    expect(r.plans[0].vehicle.id).toBe('8ep');
    expect(r.alternatives.length).toBeGreaterThan(0);
    expect(r.alternatives.every((a) => a.complete)).toBe(true);
    for (const a of r.alternatives) expect(a.vehicle.price).toBeGreaterThan(r.plans[0].vehicle.price);
  });
});

describe('planAll — multi-vehicle split (OPT-006 / §2.2)', () => {
  // 3500×2000×2200 units: each fits a van alone, two never fit one van,
  // Solo holds 2, Kamion 3, Souprava 4 (2+2). Five units ⇒ split required.
  const five = Array.from({ length: 5 }, (_, i) => item({ id: i + 1, L: 3500, W: 2000, H: 2200, kg: 100 }));
  it('splits across vehicles when no single vehicle works', () => {
    const r = planAll(five, options(), VEHICLES);
    expect(r.type).toBe('split');
    expect(r.splits[0].complete).toBe(true);
    expect(r.plans.map((p) => p.vehicle.id)).toEqual(['souprava', '8ep']);
    expect(r.plans[0].placed).toHaveLength(4);
    expect(r.plans[1].placed).toHaveLength(1);
  });
  it('reports an incomplete split with remaining cargo when the budget runs out', () => {
    const r = planAll(five, options({ maxVehicles: 1 }), VEHICLES);
    expect(r.type).toBe('split');
    expect(r.splits[0].complete).toBe(false);
    expect(r.splits[0].remaining).toHaveLength(1);
  });
});

describe('planAll — none / partial semantics (OPT-008 / OPT-009 / §10.4)', () => {
  it('reports none when no vehicle passes the filters', () => {
    const r = planAll([item()], options({ selectedVehicleIds: [] }), VEHICLES);
    expect(r.type).toBe('none');
    expect(r.plans).toHaveLength(0);
  });
  it('reports partial placement and keeps every unassigned item visible', () => {
    // Bigger than every space in every vehicle (W 2500 > 2400 everywhere).
    const r = planAll([item({ L: 8000, W: 2500, H: 2700, kg: 10 })], options(), VEHICLES);
    expect(r.type).toBe('partial');
    expect(r.plans[0].placed).toHaveLength(0);
    expect(r.plans[0].remaining).toHaveLength(1);
  });
  it('reports an exhausted budget as timeout, never as infeasibility', () => {
    // A negative budget guarantees the deadline is already past on entry.
    const r = planAll([item({ qty: 3 })], options({ timeBudgetMs: -1 }), VEHICLES);
    expect(r.status).toBe('timeout');
  });
  it('is deterministic: identical input yields identical output', () => {
    const cargo = [item({ id: 1, qty: 2, L: 1200, W: 800, H: 900, kg: 280 }), item({ id: 2, qty: 3, L: 600, W: 400, H: 400, kg: 32 })];
    const a = planAll(cargo, options(), VEHICLES);
    const b = planAll(cargo, options(), VEHICLES);
    expect(JSON.stringify(a.plans.map((p) => [p.vehicle.id, p.placed.map((x) => [x.item.unitId, x.x, x.y, x.z, x.d])]))).toBe(
      JSON.stringify(b.plans.map((p) => [p.vehicle.id, p.placed.map((x) => [x.item.unitId, x.x, x.y, x.z, x.d])])),
    );
  });
});
