// Solver Web Worker (TASK-029): packing runs off the UI thread so the page
// stays responsive. Plain-data in/out only — the solver must stay serializable.
import type { CargoItem, SolverOptions } from '../domain/types';
import { planAll } from './plan';
import { VEHICLES } from '../domain/vehicles';

interface WorkerRequest {
  cargo: CargoItem[];
  options: SolverOptions;
}

const ctx = self as unknown as {
  onmessage: ((ev: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (message: unknown) => void;
};

ctx.onmessage = (ev) => {
  const { cargo, options } = ev.data;
  const result = planAll(cargo, options, VEHICLES);
  ctx.postMessage(result);
};
