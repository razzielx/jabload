import { describe, expect, it } from 'vitest';
import type { CargoItem, CargoUnit, PackOptions, SolverOptions } from '../domain/types';
import { VEHICLES, vehicleVolume } from '../domain/vehicles';
import { expandUnits, validateCargo, eligibleVehicles } from './plan';
import { occupiedLdm, pack, packSpace } from './packing';

function item(p: Partial<CargoItem> = {}): CargoItem {
  return { id: 1, name: 't', qty: 1, L: 1000, W: 800, H: 600, kg: 100, stop: 1, stack: false, stackOverride: 'default', maxStack: 1, rot: true, ...p };
}
function units(p: Partial<CargoItem>[] = [{}]): CargoUnit[] {
  return p.flatMap((partial, i) => {
    const c = { ...item(partial), id: i + 1 };
    return Array.from({ length: c.qty }, (_, n) => ({ ...c, unitId: `${c.id}-${n}`, unitName: `${c.name} ${n + 1}` }));
  });
}
const van = VEHICLES[0]; // 8EP: 4200×2000×2200, payload 1200
const souprava = VEHICLES[4];
const opts: PackOptions = { upright: true, noStack: true };

function baseOptions(p: Partial<SolverOptions> = {}): SolverOptions {
  return { upright: true, noStack: true, access: 'any', maxVehicles: 10, maxVehicleL: null, maxVehicleW: null, maxVehicleH: null, selectedVehicleIds: VEHICLES.map((v) => v.id), ...p };
}

describe('expandUnits (SHP-004)', () => {
  it('expands quantity into units with stable ids', () => {
    const u = expandUnits([item({ qty: 3 })]);
    expect(u).toHaveLength(3);
    expect(u.map((x) => x.unitId)).toEqual(['1-0', '1-1', '1-2']);
    expect(u[2].unitName).toBe('t 3');
  });
  it('caps a line at 100 units and tolerates junk quantities', () => {
    expect(expandUnits([item({ qty: 150 })])).toHaveLength(100);
    expect(expandUnits([item({ qty: 0 })])).toHaveLength(0);
    expect(expandUnits([item({ qty: NaN })])).toHaveLength(0);
  });
});

describe('validateCargo (SHP-003 / §10.2)', () => {
  it('accepts valid rows, including blank descriptions', () => {
    expect(validateCargo([item({ name: '' }), item({ id: 2, kg: 0 })])).toBe(true);
  });
  it('rejects empty list, non-positive dims/qty and negative weight', () => {
    expect(validateCargo([])).toBe(false);
    expect(validateCargo([item({ qty: 0 })])).toBe(false);
    expect(validateCargo([item({ L: -1 })])).toBe(false);
    expect(validateCargo([item({ kg: -0.5 })])).toBe(false);
  });
});

describe('eligibleVehicles (VEH-005 / CON-001)', () => {
  it('filters by selected types', () => {
    const e = eligibleVehicles(baseOptions({ selectedVehicleIds: ['8ep', 'solo'] }), VEHICLES);
    expect(e.map((v) => v.id)).toEqual(['8ep', 'solo']);
  });
  it('filters by max vehicle dimensions (per space)', () => {
    const e = eligibleVehicles(baseOptions({ maxVehicleL: 5000 }), VEHICLES);
    expect(e.map((v) => v.id)).toEqual(['8ep', '10ep']);
  });
  it('filters by access mode', () => {
    expect(eligibleVehicles(baseOptions({ access: 'side' }), VEHICLES).map((v) => v.id)).toEqual(['solo', 'kamion', 'souprava']);
    expect(eligibleVehicles(baseOptions({ access: 'rear' }), VEHICLES)).toHaveLength(5);
  });
});

describe('packSpace / pack', () => {
  it('places a single fitting item at the origin', () => {
    // Square footprint: the orientation choice cannot shift the occupied end.
    const r = packSpace(units([{ L: 1000, W: 1000, H: 600 }]), van, 0, opts);
    expect(r.complete).toBe(true);
    expect(r.placed[0]).toMatchObject({ x: 0, y: 0, z: 0, d: [1000, 1000, 600] });
  });
  it('leaves items that do not fit the space unplaced', () => {
    const r = packSpace(units([{ L: 5000, W: 2500, H: 2500 }]), van, 0, opts);
    expect(r.complete).toBe(false);
    expect(r.remaining).toHaveLength(1);
    expect(r.placed).toHaveLength(0);
  });
  it('stacks on stackable items and respects maxStack', () => {
    // 2500×2000 cells in an 8EP (4200×2000 floor): a neighbour placement can
    // never fit, so the only valid placement for a second item is on top.
    const cell = { L: 2500, W: 2000, H: 600 };
    const r = packSpace(
      units([
        { ...cell, id: 1, stackOverride: 'yes', maxStack: 2 },
        { ...cell, id: 2 },
        { ...cell, id: 3 },
      ]),
      van,
      0,
      opts,
    );
    const tops = r.placed.filter((p) => p.z > 0);
    expect(tops).toHaveLength(1);
    expect(tops[0].z).toBe(600);
    // Third item cannot join: the item below it (default, non-stackable) fails.
    expect(r.remaining).toHaveLength(1);
    // maxStack 3 lets the whole column fit.
    const r2 = packSpace(
      units([
        { ...cell, id: 1, stackOverride: 'yes', maxStack: 3 },
        { ...cell, id: 2, stackOverride: 'yes', maxStack: 3 },
        { ...cell, id: 3 },
      ]),
      van,
      0,
      opts,
    );
    expect(r2.complete).toBe(true);
    expect(r2.placed.filter((p) => p.z > 0)).toHaveLength(2);
  });
  it('never stacks on non-stackable cargo (default off)', () => {
    const r = packSpace(units([{ id: 1, L: 1000, W: 800, H: 600 }, { id: 2, L: 1000, W: 800, H: 600 }]), van, 0, opts);
    expect(r.placed.every((p) => p.z === 0)).toBe(true);
    expect(r.complete).toBe(true);
  });
  it('keeps upright orientation when upright is on', () => {
    const r = packSpace(units([{ L: 2000, W: 1000, H: 2100 }]), van, 0, opts);
    expect(r.placed[0].d[2]).toBe(2100);
  });
  it('fills multi-space vehicles sequentially without spanning spaces', () => {
    const big = units([{ id: 1, L: 3000, W: 2000, H: 2500 }, { id: 2, L: 3000, W: 2000, H: 2500 }, { id: 3, L: 3000, W: 2000, H: 2500 }]);
    const r = pack(big, souprava, opts);
    expect(r.complete).toBe(true);
    expect(r.placed.filter((p) => p.spaceIndex === 0)).toHaveLength(2);
    expect(r.placed.filter((p) => p.spaceIndex === 1)).toHaveLength(1);
    for (const p of r.placed) {
      const space = souprava.spaces![p.spaceIndex];
      expect(p.x + p.d[0]).toBeLessThanOrEqual(space.L);
      expect(p.y + p.d[1]).toBeLessThanOrEqual(space.W);
      expect(p.z + p.d[2]).toBeLessThanOrEqual(space.H);
    }
  });
  it('sums placed weight for the payload check (CON-002)', () => {
    const r = pack(units([{ kg: 300 }, { id: 2, kg: 400 }]), van, opts);
    expect(r.weight).toBe(700);
  });
});

describe('occupiedLdm (§10.5)', () => {
  it('measures from the cabin wall, not item lengths', () => {
    const r = pack(units([{ L: 1000, W: 1000 }]), van, opts);
    expect(occupiedLdm(r)).toBe(1);
  });
  it('sums both Souprava spaces and ignores the gap', () => {
    const r = pack(units([
      { id: 1, L: 2000, W: 2000, H: 2500 },
      { id: 2, L: 3000, W: 2000, H: 2500 },
      { id: 3, L: 1000, W: 2000, H: 2500 },
    ]), souprava, opts);
    // space0: 2000+3000=5000 → 5.0 ldm; space1: 1000 → 1.0 ldm
    expect(occupiedLdm(r)).toBe(6);
  });
});

describe('vehicle catalogue (§10.3)', () => {
  it('matches the confirmed profile table', () => {
    const expected: [string, number, number, number, number, number | null][] = [
      ['8ep', 4200, 2000, 2200, 1200, 1200],
      ['10ep', 4900, 2000, 2200, 1200, 1200],
      ['solo', 7200, 2400, 2500, 12000, 12000],
      ['kamion', 13600, 2400, 2600, 24000, 24000],
      ['souprava', 15400, 2400, 2600, 24000, 24000],
    ];
    for (const [id, L, W, H, payload, _p] of expected) {
      const v = VEHICLES.find((x) => x.id === id)!;
      expect([v.L, v.W, v.H, v.payload]).toEqual([L, W, H, payload]);
    }
    expect(VEHICLES[4].spaces).toHaveLength(2);
    expect(vehicleVolume(VEHICLES[4])).toBe(2 * 7700 * 2400 * 2600);
  });
});
