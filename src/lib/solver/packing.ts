// Deterministic 3D orthogonal bin-packing heuristic (PRD §4.6 approach,
// §10.4 objective). Behaviour must stay bit-for-bit compatible with the v15
// prototype: same sort orders, same candidate points, same score tuple.
import type {
  CargoUnit,
  PackOptions,
  PackResult,
  Placement,
  Vehicle,
} from '../domain/types';
import { vehicleSpaces } from '../domain/vehicles';
import {
  canSupportCargo,
  intersects,
  orientations,
  projectedFloorArea,
  supportDepth,
  type Box,
  type Point3,
} from './geometry';

/**
 * Ložné metery (LDM, PRD §10.5): per loading space, the furthest occupied
 * longitudinal coordinate measured from the cabin/front wall, in metres;
 * summed across independent spaces. The physical gap between spaces is NOT
 * usable loading length. This is not the sum of item lengths and not a floor
 * area ratio.
 */
export function occupiedLdm(plan: PackResult): number {
  return vehicleSpaces(plan.vehicle).reduce((sum, _space, index) => {
    const end = plan.placed
      .filter((p) => (p.spaceIndex || 0) === index)
      .reduce((max, p) => Math.max(max, p.x + p.d[0]), 0);
    return sum + end / 1000;
  }, 0);
}

/**
 * Pack `items` into one loading space of vehicle `v`.
 *
 * Objective (PRD §10.4): minimize the occupied longitudinal envelope from
 * the cabin — the lexicographic score is
 *   [furthest end x, x, z, y, depth d0, -(footprint area)]
 * NOT volume utilization. Do not replace it with a utilization score.
 */
export function packSpace(
  items: CargoUnit[],
  v: Vehicle,
  spaceIndex = 0,
  opts: PackOptions,
): PackResult {
  const placed: Placement[] = [];
  const remaining: CargoUnit[] = [];
  // The bounding envelope of THIS space (single-space vehicles expose their
  // envelope as one space; Souprava has two independent ones).
  const space = vehicleSpaces(v)[spaceIndex] ?? { L: v.L, W: v.W, H: v.H };
  // Largest volume first, then heaviest first (prototype order).
  const sorted = [...items].sort((a, b) => {
    const va = a.L * a.W * a.H;
    const vb = b.L * b.W * b.H;
    return vb - va || b.kg - a.kg;
  });
  let points: Point3[] = [{ x: 0, y: 0, z: 0 }];
  let timedOut = false;

  for (const it of sorted) {
    if (opts.deadline !== undefined && Date.now() > opts.deadline) {
      timedOut = true;
      // Everything not yet placed stays unassigned; the caller reports
      // "no solution found within budget", never infeasibility.
      remaining.push(it);
      continue;
    }
    // Shallowest first, then largest footprint cross-section.
    const orientationOpts = orientations(it, opts.upright).sort(
      (a, b) => a[0] - b[0] || b[1] * b[2] - a[1] * a[2],
    );
    let best: Placement | null = null;
    let bestScore: number[] | null = null;
    const orderedPoints = [...points].sort((a, b) => a.x - b.x || a.z - b.z || a.y - b.y);

    for (const pt of orderedPoints) {
      for (const d of orientationOpts) {
        if (pt.x + d[0] > space.L || pt.y + d[1] > space.W || pt.z + d[2] > space.H) continue;
        const cand: Placement = { x: pt.x, y: pt.y, z: pt.z, d, kg: it.kg, item: it, spaceIndex };
        if (placed.some((p) => intersects(cand, p))) continue;
        const floor = pt.z < 1;
        const supports = placed.filter(
          (p) =>
            Math.abs(p.z + p.d[2] - pt.z) < 1 &&
            p.x < cand.x + cand.d[0] &&
            p.x + p.d[0] > cand.x &&
            p.y < cand.y + cand.d[1] &&
            p.y + p.d[1] > cand.y,
        );
        // Support rules (PRD §10.2): off-floor placements need valid
        // supports; no support may be non-stackable or over its max stack.
        const badSupport = supports.some(
          (s) =>
            !canSupportCargo(s.item, opts.noStack) ||
            supportDepth(s, placed) + 1 > (Number(s.item.maxStack) || 1),
        );
        if ((!floor && (!supports.length || badSupport)) || badSupport) continue;

        const end = Math.max(cand.x + cand.d[0], ...placed.map((p) => p.x + p.d[0]));
        const score = [end, cand.x, cand.z, cand.y, d[0], -(d[1] * d[2])];
        // Lexicographic minimum: first differing index decides.
        const current = bestScore;
        if (
          !current ||
          score.some(
            (value, i) =>
              value !== current[i] &&
              score.slice(0, i).every((prev, j) => prev === current[j]) &&
              value < current[i],
          )
        ) {
          best = cand;
          bestScore = score;
        }
      }
    }

    if (best) {
      placed.push(best);
      // Extreme points: beyond the placed box along each axis.
      points.push(
        { x: best.x + best.d[0], y: best.y, z: best.z },
        { x: best.x, y: best.y + best.d[1], z: best.z },
        { x: best.x, y: best.y, z: best.z + best.d[2] },
      );
      points = points.filter(
        (p, i, a) =>
          p.x <= space.L &&
          p.y <= space.W &&
          p.z <= space.H &&
          a.findIndex((q) => q.x === p.x && q.y === p.y && q.z === p.z) === i,
      );
    } else {
      remaining.push(it);
    }
  }

  const floorArea = projectedFloorArea(placed.map((p) => ({ x: p.x, y: p.y, w: p.d[0], h: p.d[1] })));
  return {
    vehicle: v,
    placed,
    remaining,
    complete: remaining.length === 0,
    weight: placed.reduce((s, p) => s + p.kg, 0),
    volume: placed.reduce((s, p) => s + p.d[0] * p.d[1] * p.d[2], 0),
    floorArea,
    totalVolume: items.reduce((s, p) => s + p.L * p.W * p.H, 0),
    ...(timedOut ? { timedOut: true } : {}),
  };
}

/**
 * Pack into a (possibly multi-space) vehicle. Spaces are filled SEQUENTIALLY:
 * whatever the previous space could not take flows into the next one. An item
 * always lives wholly inside one space (Souprava rule, PRD §10.3).
 */
export function pack(items: CargoUnit[], v: Vehicle, opts: PackOptions): PackResult {
  const spaces = vehicleSpaces(v);
  if (spaces.length === 1) return packSpace(items, v, 0, opts);

  let remaining = [...items];
  let placed: Placement[] = [];
  let floorArea = 0;
  let volume = 0;
  let weight = 0;
  let timedOut = false;
  spaces.forEach((_space, index) => {
    const result = packSpace(remaining, v, index, opts);
    placed.push(...result.placed);
    remaining = result.remaining;
    floorArea += result.floorArea;
    volume += result.volume;
    weight += result.weight;
    if (result.timedOut) timedOut = true;
  });
  return {
    vehicle: v,
    placed,
    remaining,
    complete: remaining.length === 0,
    weight,
    volume,
    floorArea,
    totalVolume: items.reduce((sum, item) => sum + item.L * item.W * item.H, 0),
    ...(timedOut ? { timedOut: true } : {}),
  };
}

export type { Box };
