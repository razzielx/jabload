// Main-thread solver client: spawns the worker per run. Cancel semantics are
// terminate-and-recreate (one solve at a time); cancelling rejects the pending
// promise with SolveCancelledError so the caller can report "zrušeno" instead
// of hanging on a promise whose worker was terminated (TASK-030).
import type { CargoItem, SolverOptions, SolverResult } from '../domain/types';

/** Sentinel rejection raised by cancelSolve(); never a solver failure. */
export class SolveCancelledError extends Error {
  constructor() {
    super('Solve cancelled');
    this.name = 'SolveCancelledError';
  }
}

export function isSolveCancelled(err: unknown): boolean {
  return err instanceof SolveCancelledError;
}

let active: { worker: Worker; reject: (err: unknown) => void } | null = null;

export function solve(cargo: CargoItem[], options: SolverOptions): Promise<SolverResult> {
  cancelSolve();
  return new Promise<SolverResult>((resolve, reject) => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    const cleanup = () => {
      worker.terminate();
      if (active?.worker === worker) active = null;
    };
    worker.onmessage = (ev: MessageEvent<SolverResult>) => {
      cleanup();
      resolve(ev.data);
    };
    worker.onerror = (err) => {
      cleanup();
      reject(err);
    };
    active = { worker, reject };
    worker.postMessage({ cargo, options });
  });
}

/** Terminate the in-flight solve, if any, and reject its promise. */
export function cancelSolve(): void {
  if (!active) return;
  const { worker, reject } = active;
  active = null;
  worker.terminate();
  reject(new SolveCancelledError());
}
