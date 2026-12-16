import { describe, expect, it } from 'vitest';
import type { CargoItem, CargoUnit, Placement } from '../domain/types';
import {
  canSupportCargo,
  insideSpace,
  intersects,
  itemsBelow,
  orientations,
  projectedFloorArea,
  supportDepth,
} from './geometry';

function item(p: Partial<CargoItem> = {}): CargoItem {
  return { id: 1, name: 't', qty: 1, L: 1000, W: 800, H: 600, kg: 100, stop: 1, stack: false, stackOverride: 'default', maxStack: 1, rot: true, ...p };
}
function unit(p: Partial<CargoItem> = {}): CargoUnit {
  return { ...item(p), unitId: 'u-0', unitName: 't 1' };
}
function placement(p: Partial<Placement> = {}): Placement {
  return { x: 0, y: 0, z: 0, d: [1000, 800, 600], kg: 100, item: unit(), spaceIndex: 0, ...p };
}

describe('orientations (GEO-002 / §10.2)', () => {
  it('allows both horizontal swaps when upright + rotation', () => {
    expect(orientations(item({ L: 1200, W: 800, H: 900 }), true)).toEqual([
      [1200, 800, 900],
      [800, 1200, 900],
    ]);
  });
  it('only the entered orientation without rotation permission', () => {
    expect(orientations(item({ rot: false }), true)).toEqual([[1000, 800, 600]]);
  });
  it('keeps height in the height slot when upright', () => {
    for (const o of orientations(item({ L: 500, W: 400, H: 2000 }), true)) expect(o[2]).toBe(2000);
  });
  it('all six orthogonal orientations when upright is off', () => {
    expect(orientations(item(), false)).toHaveLength(6);
  });
  it('collapses duplicate dimension tuples', () => {
    expect(orientations(item({ L: 600, W: 600, H: 600 }), false)).toEqual([[600, 600, 600]]);
    expect(orientations(item({ L: 600, W: 600, H: 400 }), false)).toHaveLength(3);
  });
});

describe('intersects (GEO-004 / §8.1 contact tolerance)', () => {
  const a = { x: 0, y: 0, z: 0, d: [100, 100, 100] as [number, number, number] };
  it('boundary contact is valid', () => {
    expect(intersects(a, { x: 100, y: 0, z: 0, d: [100, 100, 100] })).toBe(false);
    expect(intersects(a, { x: 0, y: 100, z: 0, d: [100, 100, 100] })).toBe(false);
    expect(intersects(a, { x: 0, y: 0, z: 100, d: [100, 100, 100] })).toBe(false);
  });
  it('real overlap is detected', () => {
    expect(intersects(a, { x: 50, y: 0, z: 0, d: [100, 100, 100] })).toBe(true);
    expect(intersects(a, { x: 0, y: 99, z: 0, d: [100, 100, 100] })).toBe(true);
  });
  it('single-axis separation is enough', () => {
    expect(intersects(a, { x: 200, y: 0, z: 0, d: [100, 100, 100] })).toBe(false);
  });
  it('sub-tolerance slack (≤0.01mm) does not report overlap', () => {
    expect(intersects(a, { x: 99.995, y: 0, z: 0, d: [100, 100, 100] })).toBe(false);
  });
});

describe('insideSpace (GEO-003)', () => {
  const space = { L: 1000, W: 800, H: 600 };
  it('exact fit is inside', () => {
    expect(insideSpace({ x: 0, y: 0, z: 0, d: [1000, 800, 600] }, space)).toBe(true);
  });
  it('overshoot and negatives are outside', () => {
    expect(insideSpace({ x: 1, y: 0, z: 0, d: [1000, 800, 600] }, space)).toBe(false);
    expect(insideSpace({ x: -1, y: 0, z: 0, d: [100, 100, 100] }, space)).toBe(false);
  });
});

describe('projectedFloorArea (union, not sum)', () => {
  it('sums disjoint rects', () => {
    expect(projectedFloorArea([
      { x: 0, y: 0, w: 100, h: 100 },
      { x: 200, y: 0, w: 100, h: 100 },
    ])).toBe(20000);
  });
  it('counts overlapping footprint once', () => {
    expect(projectedFloorArea([
      { x: 0, y: 0, w: 100, h: 100 },
      { x: 50, y: 0, w: 100, h: 100 },
    ])).toBe(15000);
  });
  it('stacked identical footprints count once', () => {
    expect(projectedFloorArea([
      { x: 0, y: 0, w: 100, h: 100 },
      { x: 0, y: 0, w: 100, h: 100 },
    ])).toBe(10000);
  });
});

describe('support rules (§10.2)', () => {
  it('canSupportCargo honours overrides and the global ban', () => {
    expect(canSupportCargo(item({ stackOverride: 'yes', stack: false }), true)).toBe(true);
    expect(canSupportCargo(item({ stackOverride: 'no', stack: true }), false)).toBe(false);
    expect(canSupportCargo(item({ stack: true }), false)).toBe(true);
    expect(canSupportCargo(item({ stack: true }), true)).toBe(false);
    expect(canSupportCargo(item({ stack: false }), false)).toBe(false);
  });
  it('supportDepth counts vertical chains', () => {
    const bottom = placement({ z: 0, d: [1000, 800, 600] });
    const middle = placement({ z: 600, d: [1000, 800, 600] });
    const top = placement({ z: 1200, d: [1000, 800, 600] });
    const placed = [bottom, middle, top];
    // Depth counts the chain BELOW the support: bottom has none, top has two.
    expect(supportDepth(bottom, placed)).toBe(1);
    expect(supportDepth(middle, placed)).toBe(2);
    expect(supportDepth(top, placed)).toBe(3);
  });
  it('itemsBelow finds flush supports only', () => {
    const bottom = placement({ z: 0, d: [1000, 800, 600] });
    const above = placement({ z: 600, d: [1000, 800, 600] });
    const beside = placement({ x: 1200, z: 0, d: [1000, 800, 600] });
    expect(itemsBelow(above, [bottom, above, beside]).map((p) => p.item.unitId)).toEqual(['u-0']);
  });
});
