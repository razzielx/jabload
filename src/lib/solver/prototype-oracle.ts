// Test-only harness: executes the ORIGINAL prototype solver code from
// prototype/index.html inside a stubbed DOM so parity tests can compare the
// v15 behaviour against the TypeScript port. The script text is evaluated
// verbatim — no transcription, so a mismatch is a real behavioural drift.
import { readFileSync } from 'node:fs';

export interface ProtoPlacement {
  x: number;
  y: number;
  z: number;
  d: number[];
  kg: number;
  spaceIndex: number;
  item: { unitId: string; name: string };
}

export interface ProtoPackResult {
  vehicle: { id: string };
  placed: ProtoPlacement[];
  remaining: { unitId: string }[];
  complete: boolean;
  weight: number;
  volume: number;
  floorArea: number;
  totalVolume: number;
}

export interface ProtoState {
  planAll: () => void;
  seed: () => void;
  occupiedLdm: (plan: ProtoPackResult) => number;
  packSpace: (items: unknown[], vehicle: unknown, spaceIndex: number, opts: { upright: boolean; noStack: boolean }) => ProtoPackResult;
  getCargo: () => unknown[];
  setCargo: (cargo: unknown[]) => void;
  setSelected: (ids: string[]) => void;
  getPlans: () => ProtoPackResult[];
  getLastResult: () => { type: string; plans?: ProtoPackResult[]; splits?: { vehicles: ProtoPackResult[]; complete: boolean; remaining?: { unitId: string }[] }[] } | null;
  setElement: (id: string, prop: 'value' | 'checked', val: string | boolean) => void;
}

function makeEl(id: string): Record<string, unknown> {
  const el: Record<string, unknown> = {
    id,
    value: '',
    checked: false,
    textContent: '',
    innerHTML: '',
    title: '',
    open: false,
    disabled: false,
    dataset: {},
    style: {},
    children: { length: 0 },
    classList: { toggle() {}, add() {}, remove() {}, contains: () => false },
    setAttribute() {},
    addEventListener() {},
    appendChild() {},
    remove() {},
    focus() {},
    querySelector: () => makeEl('child'),
    querySelectorAll: () => [],
    onclick: null,
    onkeydown: null,
  };
  el.parentElement = el;
  return el;
}

const SCRIPT_RE = /<script>([\s\S]*?)<\/script>\s*<\/body>/;

/** Evaluate the prototype script once; return a control handle. */
export function loadPrototype(repoRoot: string): ProtoState {
  const html = readFileSync(`${repoRoot}/prototype/index.html`, 'utf8');
  const match = html.match(SCRIPT_RE);
  if (!match) throw new Error('prototype script not found');
  const script = match[1];

  const els = new Map<string, Record<string, unknown>>();
  const getEl = (id: string) => {
    let el = els.get(id);
    if (!el) {
      el = makeEl(id);
      els.set(id, el);
    }
    return el;
  };

  const documentStub = {
    getElementById: getEl,
    createElement: () => makeEl('created'),
    querySelectorAll: () => [],
    documentElement: { dataset: {}, setAttribute() {}, removeAttribute() {} },
    addEventListener() {},
  };
  const windowStub = {
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    addEventListener() {},
    requestAnimationFrame: () => 0,
    devicePixelRatio: 1,
    THREE: undefined,
    ResizeObserver: undefined,
  };

  const factory = new Function(
    'document',
    'window',
    'requestAnimationFrame',
    'setTimeout',
    `${script}
    return {
      planAll,
      seed,
      occupiedLdm,
      packSpace,
      getCargo: () => cargo,
      setCargo: (c) => { cargo = c; },
      setSelected: (ids) => { selectedVehicleIds.clear(); for (const id of ids) selectedVehicleIds.add(id); },
      getPlans: () => plans,
      getLastResult: () => lastResult,
    };`,
  );

  const api = factory(
    documentStub,
    windowStub,
    () => 0,
    (fn: unknown) => fn,
  ) as {
    planAll: () => void;
    seed: () => void;
    occupiedLdm: (plan: ProtoPackResult) => number;
    packSpace: (items: unknown[], vehicle: unknown, spaceIndex: number, opts: { upright: boolean; noStack: boolean }) => ProtoPackResult;
    getCargo: () => unknown[];
    setCargo: (cargo: unknown[]) => void;
    setSelected: (ids: string[]) => void;
    getPlans: () => ProtoPackResult[];
    getLastResult: () => { type: string; plans?: ProtoPackResult[]; splits?: { vehicles: ProtoPackResult[]; complete: boolean; remaining?: { unitId: string }[] }[] } | null;
    setElement: (id: string, prop: 'value' | 'checked', val: string | boolean) => void;
  };

  return {
    planAll: () => api.planAll(),
    seed: () => api.seed(),
    occupiedLdm: (plan) => api.occupiedLdm(plan),
    packSpace: (items, vehicle, spaceIndex, opts) => api.packSpace(items, vehicle, spaceIndex, opts),
    getCargo: () => api.getCargo(),
    setCargo: (cargo) => api.setCargo(cargo),
    setSelected: (ids) => api.setSelected(ids),
    getPlans: () => api.getPlans(),
    getLastResult: () => api.getLastResult(),
    setElement: (id, prop, val) => {
      getEl(id)[prop] = val;
    },
  };
}

/** Prototype default constraints (checkboxes as shipped): upright + noStack on. */
export function applyDefaultConstraints(proto: ProtoState): void {
  proto.setElement('upright', 'checked', true);
  proto.setElement('noStack', 'checked', true);
  proto.setElement('access', 'value', 'any');
  proto.setElement('maxVehicles', 'value', '10');
  proto.setElement('maxVehicleL', 'value', '');
  proto.setElement('maxVehicleW', 'value', '');
  proto.setElement('maxVehicleH', 'value', '');
}
