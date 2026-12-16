// Parity guard: runs the ORIGINAL v15 prototype solver (extracted verbatim
// from prototype/index.html) and the TypeScript port on identical inputs and
// requires identical results — same result type, same vehicle ranking, same
// placements (coordinates, orientations, space assignment), same metrics.
//
// Known intentional deviation: the prototype's "larger alternatives" card
// filter ignored the max-dimension/access eligibility filters; the port
// derives alternatives from eligible vehicles only. Scenarios with those
// filters therefore compare plans/splits but not the alternatives list.
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { CargoItem, PackResult, SolverOptions } from '../domain/types';
import { VEHICLES } from '../domain/vehicles';
import { planAll } from './plan';
import { occupiedLdm } from './packing';
import { applyDefaultConstraints, loadPrototype, type ProtoPackResult, type ProtoState } from './prototype-oracle';
import { sampleCargo } from '../state/sample';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));

interface Scenario {
  name: string;
  /** Ignored when useSeed is true. */
  cargo?: CargoItem[];
  options?: Partial<SolverOptions>;
  /** Compare alternatives too (false when filters deviate by design). */
  compareAlternatives?: boolean;
  useSeed?: boolean;
}

function item(p: Partial<CargoItem> = {}): CargoItem {
  return { id: 1, name: 't', qty: 1, L: 1000, W: 800, H: 600, kg: 100, stop: 1, stack: false, stackOverride: 'default', maxStack: 1, rot: true, ...p };
}

function fullOptions(p: Partial<SolverOptions> = {}): SolverOptions {
  return { upright: true, noStack: true, access: 'any', maxVehicles: 10, maxVehicleL: null, maxVehicleW: null, maxVehicleH: null, selectedVehicleIds: VEHICLES.map((v) => v.id), ...p };
}

interface NormPlan {
  vehicle: string;
  complete: boolean;
  weight: number;
  volume: number;
  floorArea: number;
  totalVolume: number;
  placed: { unitId: string; x: number; y: number; z: number; d: number[]; spaceIndex: number; kg: number }[];
  remaining: string[];
  ldm: number;
}

function normPlan(p: ProtoPackResult | PackResult, ldm: (x: ProtoPackResult | PackResult) => number): NormPlan {
  return {
    vehicle: p.vehicle.id,
    complete: p.complete,
    weight: p.weight,
    volume: p.volume,
    floorArea: p.floorArea,
    totalVolume: p.totalVolume,
    placed: p.placed.map((pl) => ({
      unitId: pl.item.unitId,
      x: pl.x,
      y: pl.y,
      z: pl.z,
      d: pl.d,
      spaceIndex: pl.spaceIndex ?? 0,
      kg: pl.kg,
    })),
    remaining: p.remaining.map((u) => u.unitId),
    ldm: ldm(p),
  };
}

/** Run the prototype oracle for a scenario and normalise its outcome.
 *  NOTE: the prototype mutates lastResult.plans in showResults (alternatives
 *  are pushed onto it), so for 'single' the returned plans list already
 *  contains plans+alternatives interleaved in catalog order. */
function runPrototype(sc: Scenario): { type: string; combined: NormPlan[]; splits: { complete: boolean; vehicles: NormPlan[]; remaining: string[] }[] } {
  const proto: ProtoState = loadPrototype(repoRoot);
  applyDefaultConstraints(proto);
  const o = sc.options ?? {};
  proto.setElement('upright', 'checked', o.upright ?? true);
  proto.setElement('noStack', 'checked', o.noStack ?? true);
  proto.setElement('access', 'value', o.access ?? 'any');
  proto.setElement('maxVehicles', 'value', String(o.maxVehicles ?? 10));
  proto.setElement('maxVehicleL', 'value', o.maxVehicleL != null ? String(o.maxVehicleL) : '');
  proto.setElement('maxVehicleW', 'value', o.maxVehicleW != null ? String(o.maxVehicleW) : '');
  proto.setElement('maxVehicleH', 'value', o.maxVehicleH != null ? String(o.maxVehicleH) : '');
  proto.setSelected(o.selectedVehicleIds ?? VEHICLES.map((v) => v.id));
  if (sc.useSeed) proto.seed();
  else proto.setCargo(sc.cargo ?? []);
  proto.planAll();
  const res = proto.getLastResult();
  const ldm = (p: ProtoPackResult | PackResult) => occupiedLdm(p as PackResult) as number;
  const norm = (p: ProtoPackResult) => normPlan(p, ldm);
  if (!res) throw new Error('prototype produced no result');
  if (res.type === 'split') {
    const s = res.splits![0];
    return {
      type: res.type,
      combined: s.vehicles.map(norm),
      splits: [{ complete: s.complete, vehicles: s.vehicles.map(norm), remaining: (s.remaining ?? []).map((u) => u.unitId) }],
    };
  }
  return { type: res.type, combined: (res.plans ?? []).map(norm), splits: [] };
}

function runPort(sc: Scenario) {
  const cargo = sc.useSeed ? sampleCargo() : (sc.cargo ?? []);
  const r = planAll(cargo, fullOptions(sc.options ?? {}), VEHICLES);
  const norm = (p: PackResult) => normPlan(p, (x) => occupiedLdm(x as PackResult));
  return {
    type: r.type,
    // The port keeps plans and alternatives separate; the prototype's single
    // list is plans followed by alternatives, so compare the concatenation.
    combined: [...r.plans, ...r.alternatives].map(norm),
    plansCount: r.plans.length,
    splits: r.splits.map((s) => ({ complete: s.complete, vehicles: s.vehicles.map(norm), remaining: (s.remaining ?? []).map((u) => u.unitId) })),
  };
}

const scenarios: Scenario[] = [
  { name: 'seed shipment, prototype defaults', useSeed: true, compareAlternatives: true },
  { name: 'upright off (all orientations)', useSeed: true, options: { upright: false }, compareAlternatives: true },
  {
    name: 'stackable cargo, stacking allowed',
    cargo: [
      item({ id: 1, L: 1200, W: 800, H: 600, kg: 200, stackOverride: 'yes', maxStack: 3, qty: 4 }),
      item({ id: 2, L: 800, W: 600, H: 400, kg: 50, stackOverride: 'yes', maxStack: 2, qty: 4 }),
    ],
    options: { noStack: false },
    compareAlternatives: true,
  },
  {
    name: 'no rotation allowed, tall items',
    cargo: [item({ id: 1, L: 2400, W: 1200, H: 2100, kg: 400, rot: false, qty: 2 }), item({ id: 2, L: 1000, W: 800, H: 1900, kg: 250, rot: false, qty: 2 })],
    compareAlternatives: true,
  },
  {
    name: 'split required (five 3.5 m units)',
    cargo: Array.from({ length: 5 }, (_, i) => item({ id: i + 1, L: 3500, W: 2000, H: 2200, kg: 100 })),
    compareAlternatives: false,
  },
  {
    name: 'incomplete split (maxVehicles 1)',
    cargo: Array.from({ length: 5 }, (_, i) => item({ id: i + 1, L: 3500, W: 2000, H: 2200, kg: 100 })),
    options: { maxVehicles: 1 },
    compareAlternatives: false,
  },
  {
    name: 'side access only',
    cargo: [item({ qty: 6, L: 1200, W: 800, H: 900, kg: 150 })],
    options: { access: 'side' },
    compareAlternatives: false,
  },
  {
    name: 'max dimension filter (vans only)',
    cargo: [item({ qty: 4, L: 1000, W: 800, H: 900, kg: 90 })],
    options: { maxVehicleL: 5000 },
    compareAlternatives: false,
  },
  {
    name: 'payload overflow on the only selected van',
    cargo: [item({ qty: 10, L: 900, W: 700, H: 500, kg: 160 })],
    options: { selectedVehicleIds: ['8ep'] },
    compareAlternatives: false,
  },
  {
    name: 'partial (cargo bigger than every space)',
    cargo: [item({ L: 8000, W: 2500, H: 2700, kg: 10 })],
    compareAlternatives: false,
  },
  {
    name: 'souprava two-space packing',
    cargo: [
      item({ id: 1, L: 3000, W: 2000, H: 2500, kg: 300, qty: 2 }),
      item({ id: 2, L: 2500, W: 2000, H: 2500, kg: 250, qty: 2 }),
    ],
    options: { selectedVehicleIds: ['souprava'] },
    compareAlternatives: false,
  },
];

describe('prototype parity (v15 oracle)', () => {
  for (const sc of scenarios) {
    it(`matches the prototype: ${sc.name}`, () => {
      const proto = runPrototype(sc);
      const port = runPort(sc);
      expect(port.type).toBe(proto.type);
      // Scenarios flagged compareAlternatives:false may deviate in the
      // alternatives tail (the prototype's alt filter ignored eligibility
      // filters); there only the plans portion must match.
      const limit = sc.compareAlternatives === false ? port.plansCount : undefined;
      expect(port.combined.slice(0, limit)).toEqual(proto.combined.slice(0, limit));
      if (proto.splits.length) expect(port.splits).toEqual(proto.splits);
    });
  }
});
