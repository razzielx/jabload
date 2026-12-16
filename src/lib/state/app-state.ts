// Application state (IO-001): one Solid store for the cargo worksheet, solver
// options and result, persisted to localStorage. All writes go through draft
// setters (`setStore(s => { ... })`); long-lived effects (persistence, theme)
// live under a dedicated root. Units are mm/kg throughout (PRD §4.1).
// (Re-transform trigger comment — Vite served a stale import list once.)
import { createRoot, createEffect, createSignal, createStore, deep, reconcile, snapshot } from 'solid-js';
import type { CargoItem, PackResult, SolverOptions, SolverResult } from '../domain/types';
import { VEHICLES } from '../domain/vehicles';
import { validateCargo } from '../solver/plan';
import { solve, cancelSolve, isSolveCancelled } from '../solver/client';
import { sampleCargo } from './sample';

export type ThemeMode = 'system' | 'light' | 'dark';

/** Search budget for one solve run (TASK-027). Exhausting it reports
 *  `status: 'timeout'` — never infeasibility (PRD §10.4). */
export const TIME_BUDGET_MS = 10_000;

const STORAGE_KEY = 'loadpilot.workspace.v1';

export interface AppState {
  cargo: CargoItem[];
  options: SolverOptions;
  result: SolverResult | null;
  /** Index into the displayed plan cards (plans + alternatives / split vehicles). */
  selectedPlan: number;
  /** Inline form error under the worksheet (prototype #cargoError). */
  error: string | null;
  constraintsOpen: boolean;
  theme: ThemeMode;
}

function defaultOptions(): SolverOptions {
  return {
    upright: true,
    noStack: true,
    access: 'any',
    maxVehicles: 10,
    maxVehicleL: null,
    maxVehicleW: null,
    maxVehicleH: null,
    selectedVehicleIds: VEHICLES.map((v) => v.id),
  };
}

function loadState(): AppState {
  const base: AppState = {
    // First run starts from an empty worksheet; the sample shipment is only
    // loaded on demand via "Obnovit ukázku".
    cargo: [],
    options: defaultOptions(),
    result: null,
    selectedPlan: 0,
    error: null,
    constraintsOpen: false,
    theme: 'system',
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw) as Partial<AppState>;
    if (Array.isArray(saved.cargo)) base.cargo = saved.cargo as CargoItem[];
    if (saved.options && typeof saved.options === 'object') {
      base.options = { ...defaultOptions(), ...(saved.options as Partial<SolverOptions>) };
      // Keep the id list a real array even if storage was hand-edited.
      if (!Array.isArray(base.options.selectedVehicleIds)) base.options.selectedVehicleIds = VEHICLES.map((v) => v.id);
    }
    if (saved.theme === 'system' || saved.theme === 'light' || saved.theme === 'dark') base.theme = saved.theme;
  } catch {
    // Corrupt or unavailable storage → clean defaults (sample shipment).
  }
  return base;
}

const [state, setStore] = createStore<AppState>(loadState());

// --- Toast (prototype #toast): short-lived status message.
// The message text persists (the prototype never clears textContent, so the
// CSS fade-out keeps its content); a separate `visible` flag drives the fade.
// Both are read straight from source by <Toast>, so there is no lagging relay.
const [toastMessage, setToastMessage] = createSignal('');
const [toastVisible, setToastVisible] = createSignal(false);
let toastTimer: ReturnType<typeof setTimeout> | undefined;

export function showToast(message: string): void {
  setToastMessage(message);
  setToastVisible(true);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => setToastVisible(false), 2200);
}

// --- Computing flag: written by the run/cancel handlers (process affordance).
const [computing, setComputing] = createSignal(false);

// --- Long-lived effects: persistence + theme, under one app-lifetime root.
createRoot(() => {
  // deep() (not snapshot()): the compute must TRACK every nested cargo/options
  // change so the write re-runs; it also hands the apply phase plain data.
  createEffect(
    () => ({
      cargo: deep(state.cargo),
      options: deep(state.options),
      theme: state.theme,
    }),
    (snap) => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(snap));
      } catch {
        // Storage full/blocked: the worksheet keeps working in memory.
      }
    },
  );

  createEffect(
    () => state.theme,
    (theme) => {
      const root = document.documentElement;
      if (theme === 'system') root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', theme);
    },
  );
});

// The theme effect above runs immediately on creation, so the first paint
// already carries the stored data-theme attribute.

export { state, setStore, toastMessage, toastVisible, computing };

// --- Cargo worksheet actions.

export function updateCargoField(index: number, key: keyof CargoItem, value: unknown): void {
  setStore((s) => {
    const item = s.cargo[index];
    if (!item) return;
    // Draft write: name/stackOverride are strings, rot a boolean, the rest numbers.
    (item as unknown as Record<string, unknown>)[key] = value;
  });
}

export function addCargoItem(item: CargoItem): void {
  setStore((s) => {
    s.cargo.push(item);
  });
}

export function removeCargoItem(index: number): void {
  setStore((s) => {
    s.cargo.splice(index, 1);
  });
}

export function resetSample(): void {
  setStore((s) => {
    // Keyed reconcile, not `s.cargo = sampleCargo()`: records the sample and
    // the worksheet share by id keep their identity (rows are not rebuilt),
    // user-added items are dropped, and edited fields revert to the sample.
    reconcile(sampleCargo(), 'id')(s.cargo);
    s.result = null;
    s.selectedPlan = 0;
    s.error = null;
  });
  showToast('Ukázková poptávka obnovena');
}

/** Replace the whole worksheet (AI extraction apply mode: the extracted order
 *  IS the shipment). Clears the stale result like resetSample does. */
export function replaceCargo(items: CargoItem[]): void {
  setStore((s) => {
    s.cargo = items;
    s.result = null;
    s.selectedPlan = 0;
    s.error = null;
  });
}

/** "Nová zakázka": wipe everything back to a fresh, empty order — cargo
 *  lines, solver options and result all reset. The theme is a personal
 *  preference, not order data, so it is kept. */
export function newOrder(): void {
  setStore((s) => {
    s.cargo = [];
    // Reset option fields in place: replacing the selectedVehicleIds array
    // with a fresh one trips IMMUTABLE_UPDATE_IN_STORE, so splice instead.
    const d = defaultOptions();
    s.options.upright = d.upright;
    s.options.noStack = d.noStack;
    s.options.access = d.access;
    s.options.maxVehicles = d.maxVehicles;
    s.options.maxVehicleL = d.maxVehicleL;
    s.options.maxVehicleW = d.maxVehicleW;
    s.options.maxVehicleH = d.maxVehicleH;
    s.options.selectedVehicleIds.splice(0, s.options.selectedVehicleIds.length, ...d.selectedVehicleIds);
    s.result = null;
    s.selectedPlan = 0;
    s.error = null;
    s.constraintsOpen = false;
  });
  showToast('Nová zakázka — tabulka je prázdná.');
}

export function toggleConstraints(): void {
  setStore((s) => {
    s.constraintsOpen = !s.constraintsOpen;
  });
}

export function toggleVehicleFilter(id: string): void {
  const ids = state.options.selectedVehicleIds;
  if (ids.includes(id) && ids.length === 1) {
    showToast('Vyberte alespoň jeden typ vozidla.');
    return;
  }
  setStore((s) => {
    const at = s.options.selectedVehicleIds.indexOf(id);
    if (at >= 0) s.options.selectedVehicleIds.splice(at, 1);
    else s.options.selectedVehicleIds.push(id);
  });
}

export function setOptions(patch: Partial<SolverOptions>): void {
  setStore((s) => {
    Object.assign(s.options, patch);
  });
}

export function selectPlan(index: number): void {
  setStore((s) => {
    s.selectedPlan = index;
  });
}

/**
 * The plan cards shown for a result, in display order: for 'single' the ranked
 * plans followed by the larger alternatives (prototype showResults pushed
 * alternatives onto the plans list); for 'split' the split's vehicles; for
 * 'partial' the best-effort pack; for 'none' nothing.
 */
export function displayedPlans(r: SolverResult | null): PackResult[] {
  if (!r) return [];
  if (r.type === 'single') return [...r.plans, ...r.alternatives];
  if (r.type === 'split') return r.splits[0]?.vehicles ?? [];
  return r.plans;
}

// --- Solve orchestration (TASK-029 worker, TASK-027 budget, TASK-030 cancel).

export async function findVehicle(): Promise<void> {
  const cargoSnap = snapshot(state.cargo);
  const optionsSnap = snapshot(state.options);
  if (!cargoSnap.length) {
    setStore((s) => {
      s.error = 'Přidejte alespoň jednu položku nákladu.';
    });
    return;
  }
  if (!validateCargo(cargoSnap)) {
    setStore((s) => {
      s.error = 'Zkontrolujte kladné množství a rozměry a platnou hmotnost u každé položky.';
    });
    return;
  }
  setStore((s) => {
    s.error = null;
  });
  setComputing(true);
  try {
    const result = await solve(cargoSnap, { ...optionsSnap, timeBudgetMs: TIME_BUDGET_MS });
    setStore((s) => {
      s.result = result;
      s.selectedPlan = 0;
    });
  } catch (err) {
    if (isSolveCancelled(err)) {
      showToast('Výpočet byl zrušen.');
    } else {
      console.error('[jabload] solve failed:', err);
      showToast('Výpočet selhal. Zkuste to prosím znovu.');
    }
  } finally {
    setComputing(false);
  }
}

export function cancelCompute(): void {
  cancelSolve();
}

export function cycleTheme(): void {
  setStore((s) => {
    s.theme = s.theme === 'system' ? 'light' : s.theme === 'light' ? 'dark' : 'system';
  });
}

/** Count of active (non-default) constraints, for the panel summary. */
export function activeConstraintCount(): number {
  const o = state.options;
  let count = 0;
  if (o.selectedVehicleIds.length !== VEHICLES.length) count++;
  if (o.access !== 'any') count++;
  if (o.maxVehicleL != null) count++;
  if (o.maxVehicleW != null) count++;
  if (o.maxVehicleH != null) count++;
  if (o.upright) count++;
  if (o.noStack) count++;
  return count;
}
