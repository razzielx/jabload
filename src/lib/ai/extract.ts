// AI cargo extraction client: POSTs the order text to the JabLoad Cloudflare
// Worker (the OpenRouter key stays server-side) and maps the returned rows to
// CargoItem lines. Response contract mirrors
// open-router-worker/loadpilot-ai-extraction-test-worker.html: dimensions
// already arrive in mm and weight in kg; missing values arrive as null and the
// model never guesses them. Extra response fields (deliveryLocation,
// generalNotes, confidence, notes) have no place in the cargo model and are
// discarded by design.
import type { CargoItem } from '../domain/types';

export const AI_EXTRACT_ENDPOINT = 'https://loadpilot-ai.jabload.workers.dev/extract';

/** Failure kinds; the UI maps each to a Czech message. */
export type ExtractFailureKind = 'network' | 'http' | 'shape';

export class ExtractFailedError extends Error {
  constructor(
    readonly kind: ExtractFailureKind,
    message: string,
    /** Worker-provided `{ error }` detail, when present. */
    readonly detail?: string,
    /** HTTP status, for the 'http' kind. */
    readonly status?: number,
  ) {
    super(message);
  }
}

export interface ExtractOutcome {
  /** Valid rows, ready to load into the worksheet. */
  items: CargoItem[];
  /** Rows dropped for missing/invalid required fields. */
  skipped: number;
}

/** Loose worker row: every field may be missing, null or junk. */
type AiRow = Record<string, unknown>;

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/** A row is loadable only with positive integer qty, positive L/W/H and
 *  non-negative kg — the same validity the worksheet itself demands, so loaded
 *  rows never immediately fail the find-button check. */
function toCargoItem(raw: AiRow, id: string): CargoItem | null {
  const qty = num(raw.quantity);
  const L = num(raw.lengthMm);
  const W = num(raw.widthMm);
  const H = num(raw.heightMm);
  const kg = num(raw.unitWeightKg);
  if (qty === null || !Number.isInteger(qty) || qty < 1) return null;
  if (L === null || L <= 0 || W === null || W <= 0 || H === null || H <= 0) return null;
  if (kg === null || kg < 0) return null;
  return {
    id,
    name: typeof raw.description === 'string' ? raw.description.trim() : '',
    qty,
    L,
    W,
    H,
    kg,
    // Worksheet defaults, same as QuickAdd: the extraction carries no
    // stop/stack/rotation information.
    stop: 1,
    stack: false,
    stackOverride: 'default',
    maxStack: 1,
    rot: true,
  };
}

/** Map + validate the worker's `cargo` array. Throws ExtractFailedError with
 *  kind 'shape' when the body is not the expected object. */
export function parseExtraction(body: unknown): ExtractOutcome {
  if (typeof body !== 'object' || body === null || !Array.isArray((body as AiRow).cargo)) {
    throw new ExtractFailedError('shape', 'Worker returned an invalid response.');
  }
  const rows = (body as AiRow).cargo as unknown[];
  const base = Date.now();
  const items: CargoItem[] = [];
  let skipped = 0;
  rows.forEach((raw, i) => {
    const item = typeof raw === 'object' && raw !== null ? toCargoItem(raw as AiRow, `ai-${base}-${i}`) : null;
    if (item) items.push(item);
    else skipped++;
  });
  return { items, skipped };
}

/** POST the order text; rejects with ExtractFailedError on network/HTTP/shape
 *  failures, or rethrows the caller's abort error when `signal` fires. */
export async function extractCargo(text: string, signal?: AbortSignal): Promise<ExtractOutcome> {
  let res: Response;
  try {
    res = await fetch(AI_EXTRACT_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
      signal,
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new ExtractFailedError('network', 'Extraction request failed.');
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const detail =
      typeof body === 'object' && body !== null && typeof (body as AiRow).error === 'string'
        ? ((body as AiRow).error as string)
        : undefined;
    throw new ExtractFailedError('http', `Extraction request failed with HTTP ${res.status}.`, detail, res.status);
  }
  return parseExtraction(body);
}