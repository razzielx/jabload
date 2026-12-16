import { describe, expect, it } from 'vitest';
import type { CargoItem, PackOptions } from '../domain/types';
import { VEHICLES } from '../domain/vehicles';
import { expandUnits } from './plan';
import { pack } from './packing';
import { validatePlan } from './validate';

function item(p: Partial<CargoItem> = {}): CargoItem {
  return { id: 1, name: 't', qty: 1, L: 1000, W: 800, H: 600, kg: 100, stop: 1, stack: false, stackOverride: 'default', maxStack: 1, rot: true, ...p };
}
const opts: PackOptions = { upright: true, noStack: true };

describe('validatePlan (TASK-021)', () => {
  it('passes a cleanly packed plan', () => {
    const units = expandUnits([item({ qty: 3 })]);
    const r = pack(units, VEHICLES[0], opts);
    expect(validatePlan(r, opts)).toEqual([]);
  });

  it('catches out-of-bounds placements', () => {
    const r = pack(expandUnits([item()]), VEHICLES[0], opts);
    r.placed[0].x = 3500; // 3500 + 1000 = 4500 > 4200 (8EP length)
    expect(validatePlan(r, opts).some((v) => v.kind === 'bounds')).toBe(true);
  });

  it('catches overlapping placements', () => {
    const r = pack(expandUnits([item({ qty: 2 })]), VEHICLES[2], opts); // Sólo
    expect(r.placed).toHaveLength(2);
    // Force a full overlap of the second unit onto the first.
    r.placed[1].x = r.placed[0].x;
    r.placed[1].y = r.placed[0].y;
    expect(validatePlan(r, opts).some((v) => v.kind === 'overlap')).toBe(true);
  });

  it('catches placement on non-stackable cargo', () => {
    const r = pack(expandUnits([item({ qty: 2, stackOverride: 'no' })]), VEHICLES[0], opts);
    // Teleport the second item on top of the first (support is non-stackable).
    r.placed[1].z = r.placed[0].d[2];
    r.placed[1].x = 0;
    r.placed[1].y = 0;
    expect(validatePlan(r, opts).some((v) => v.kind === 'support')).toBe(true);
  });

  it('catches illegal orientations', () => {
    const r = pack(expandUnits([item({ rot: false, L: 1200, W: 800, H: 600 })]), VEHICLES[0], opts);
    r.placed[0].d = [800, 1200, 600]; // rotated although rotation is not allowed
    expect(validatePlan(r, opts).some((v) => v.kind === 'orientation')).toBe(true);
  });

  it('catches payload violations', () => {
    const r = pack(expandUnits([item()]), VEHICLES[0], opts);
    r.placed[0].kg = 1500; // 8EP payload is 1200
    r.weight = 1500; // keep the consistency check quiet
    expect(validatePlan(r, opts).some((v) => v.kind === 'payload')).toBe(true);
  });

  it('catches inconsistent completeness flags', () => {
    const r = pack(expandUnits([item()]), VEHICLES[0], opts);
    r.complete = false; // nothing remains but the flag says incomplete
    expect(validatePlan(r, opts).some((v) => v.kind === 'consistency')).toBe(true);
  });
});
