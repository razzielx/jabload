// Independent plan validation (TASK-021 / PRD §8.3): every candidate plan is
// re-checked against the hard constraints BEFORE it is displayed. A plan that
// fails validation is dropped and reported as not-found — never shown as
// valid. This mirrors (does not replace) the packing-time checks; it exists
// as a safety net against solver regressions.
import type { PackOptions, PackResult } from '../domain/types';
import { vehicleSpaces } from '../domain/vehicles';
import { canSupportCargo, insideSpace, intersects, itemsBelow, orientations, supportDepth } from './geometry';

export type ViolationKind = 'bounds' | 'overlap' | 'support' | 'orientation' | 'payload' | 'consistency';

export interface Violation {
  kind: ViolationKind;
  message: string;
  unitId?: string;
}

export function validatePlan(result: PackResult, opts: PackOptions): Violation[] {
  const violations: Violation[] = [];
  const spaces = vehicleSpaces(result.vehicle);

  // 1. Every placement stays inside its loading space (contact with walls ok).
  for (const p of result.placed) {
    const space = spaces[p.spaceIndex || 0];
    if (!space) {
      violations.push({
        kind: 'bounds',
        message: `placement references unknown space ${p.spaceIndex}`,
        unitId: p.item.unitId,
      });
      continue;
    }
    if (!insideSpace(p, space)) {
      violations.push({ kind: 'bounds', message: `placement outside space bounds`, unitId: p.item.unitId });
    }
  }

  // 2. No two cargo volumes overlap (same 0.01 mm contact tolerance as packing).
  for (let i = 0; i < result.placed.length; i++) {
    for (let j = i + 1; j < result.placed.length; j++) {
      const a = result.placed[i];
      const b = result.placed[j];
      if ((a.spaceIndex || 0) === (b.spaceIndex || 0) && intersects(a, b)) {
        violations.push({
          kind: 'overlap',
          message: `overlapping placements ${a.item.unitId} / ${b.item.unitId}`,
          unitId: a.item.unitId,
        });
      }
    }
  }

  // 3. Support rules, mirrored exactly from packSpace.
  for (const p of result.placed) {
    const supports = itemsBelow(p, result.placed);
    const badSupport = supports.some(
      (s) =>
        !canSupportCargo(s.item, opts.noStack) ||
        supportDepth(s, result.placed) + 1 > (Number(s.item.maxStack) || 1),
    );
    const floor = p.z < 1;
    if ((!floor && (!supports.length || badSupport)) || badSupport) {
      violations.push({ kind: 'support', message: `invalid support under ${p.item.unitId}`, unitId: p.item.unitId });
    }
  }

  // 4. Only allowed orthogonal orientations (GEO-002 / §10.2).
  for (const p of result.placed) {
    const allowed = orientations(p.item, opts.upright);
    if (!allowed.some((d) => d[0] === p.d[0] && d[1] === p.d[1] && d[2] === p.d[2])) {
      violations.push({
        kind: 'orientation',
        message: `orientation of ${p.item.unitId} not in allowed set`,
        unitId: p.item.unitId,
      });
    }
  }

  // 5. Aggregate payload only — no axle/weight-distribution claims (§10.4).
  const weight = result.placed.reduce((s, p) => s + p.kg, 0);
  if (Number.isFinite(result.vehicle.payload) && weight > result.vehicle.payload) {
    violations.push({ kind: 'payload', message: `placed weight ${weight} kg exceeds payload ${result.vehicle.payload} kg` });
  }

  // 6. Reported metrics must match the placements.
  if (weight !== result.weight) {
    violations.push({ kind: 'consistency', message: `reported weight ${result.weight} != placed weight ${weight}` });
  }
  if (result.complete !== (result.remaining.length === 0)) {
    violations.push({ kind: 'consistency', message: 'complete flag disagrees with remaining list' });
  }

  return violations;
}
