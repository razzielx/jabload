// Pure geometry primitives. No DOM, no framework, no Three.js imports —
// the solver is the source of truth for placement (PRD §4.8 / TASK-003).
// All values are millimetres.
import type { CargoItem, CargoUnit, PackOptions, Placement } from '../domain/types';

/** Axis-aligned box used by the collision tests. */
export interface Box {
  x: number;
  y: number;
  z: number;
  d: [number, number, number];
}

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

const PERMS: [number, number, number][] = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];

/**
 * Allowed orthogonal orientations for an item, as [L, W, H] extent tuples.
 * - `upright` (global) keeps the entered height in the height slot.
 * - `item.rot` gates rotation: without explicit permission only the entered
 *   orientation is allowed (PRD §10.2).
 * Duplicate dimension tuples are collapsed.
 */
export function orientations(item: CargoItem, upright: boolean): [number, number, number][] {
  const base = [item.L, item.W, item.H];
  const opts: number[][] = [];
  for (const p of PERMS) {
    const d = p.map((i) => base[i]);
    if (upright && p[2] !== 2) continue;
    if (!item.rot && p.join('') !== '012') continue;
    if (!opts.some((o) => o.join(',') === d.join(','))) opts.push(d);
  }
  return opts as [number, number, number][];
}

/**
 * Volumetric overlap test. The 0.01 mm slack makes boundary CONTACT valid
 * while any real overlap is detected (PRD §8.1). Do not "fix" the tolerance.
 */
export function intersects(a: Box, b: Box): boolean {
  return (
    a.x < b.x + b.d[0] - 0.01 &&
    a.x + a.d[0] > b.x + 0.01 &&
    a.y < b.y + b.d[1] - 0.01 &&
    a.y + a.d[1] > b.y + 0.01 &&
    a.z < b.z + b.d[2] - 0.01 &&
    a.z + a.d[2] > b.z + 0.01
  );
}

/** True when `box` stays inside the space envelope (contact with walls ok). */
export function insideSpace(box: Box, space: { L: number; W: number; H: number }): boolean {
  return (
    box.x >= 0 &&
    box.y >= 0 &&
    box.z >= 0 &&
    box.x + box.d[0] <= space.L &&
    box.y + box.d[1] <= space.W &&
    box.z + box.d[2] <= space.H
  );
}

/**
 * Area of the union of all placed cargo footprints projected onto the
 * vehicle floor (sweep over x-slabs, interval union over y). This avoids
 * double-counting floor area beneath stacked cargo — unlike the naive
 * per-line "plocha podlahy" totals shown in the cargo table.
 */
export function projectedFloorArea(rects: { x: number; y: number; w: number; h: number }[]): number {
  const xs = [...new Set(rects.flatMap((r) => [r.x, r.x + r.w]))].sort((a, b) => a - b);
  let area = 0;
  for (let i = 0; i < xs.length - 1; i++) {
    const x1 = xs[i];
    const x2 = xs[i + 1];
    if (x2 <= x1) continue;
    const intervals = rects
      .filter((r) => r.x < x2 && r.x + r.w > x1)
      .map((r) => [r.y, r.y + r.h] as [number, number])
      .sort((a, b) => a[0] - b[0]);
    let covered = 0;
    let start: number | null = null;
    let end: number | null = null;
    for (const [a, b] of intervals) {
      if (start === null || end === null) {
        start = a;
        end = b;
      } else if (a <= end) {
        end = Math.max(end, b);
      } else {
        covered += end - start;
        start = a;
        end = b;
      }
    }
    if (start !== null && end !== null) covered += end - start;
    area += (x2 - x1) * covered;
  }
  return area;
}

/**
 * Items directly beneath a placement/support: their top face is flush with
 * the reference's bottom (z tolerance 1 mm) and their footprints overlap.
 * Used both by the stack-depth recursion and by the independent validator.
 */
export function itemsBelow(support: Placement, placed: Placement[]): Placement[] {
  return placed.filter(
    (p) =>
      p !== support &&
      Math.abs(p.z + p.d[2] - support.z) < 1 &&
      p.x < support.x + support.d[0] &&
      p.x + p.d[0] > support.x &&
      p.y < support.y + support.d[1] &&
      p.y + p.d[1] > support.y,
  );
}

/**
 * Vertical stack depth ending at `support`: 1 + the deepest chain of items
 * stacked below it. Compared against maxStack during packing.
 */
export function supportDepth(support: Placement, placed: Placement[]): number {
  let depth = 1;
  const below = placed.filter(
    (p) =>
      p !== support &&
      Math.abs(p.z + p.d[2] - support.z) < 1 &&
      p.x < support.x + support.d[0] &&
      p.x + p.d[0] > support.x &&
      p.y < support.y + support.d[1] &&
      p.y + p.d[1] > support.y,
  );
  if (below.length) depth += Math.max(...below.map((p) => supportDepth(p, placed)));
  return depth;
}

/** Whether cargo may be stacked upon, per PRD §10.2 rules. */
export function canSupportCargo(item: CargoItem, noStack: boolean): boolean {
  const mode = item.stackOverride || 'default';
  if (mode === 'yes') return true;
  if (mode === 'no') return false;
  return !!item.stack && !noStack;
}

export type { CargoUnit, PackOptions, Placement };
