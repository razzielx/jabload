import { afterEach, describe, expect, it, vi } from 'vitest';
import { ExtractFailedError, extractCargo, parseExtraction } from './extract';

/** A well-formed worker row, mirroring the test page's response shape. */
const row = (p: Record<string, unknown> = {}) => ({
  description: 'Paleta',
  quantity: 2,
  lengthMm: 1200,
  widthMm: 800,
  heightMm: 1000,
  unitWeightKg: 250,
  confidence: 'high',
  notes: '',
  ...p,
});

afterEach(() => vi.unstubAllGlobals());

describe('parseExtraction', () => {
  it('maps valid rows onto CargoItems with worksheet defaults', () => {
    const { items, skipped } = parseExtraction({ cargo: [row()] });
    expect(skipped).toBe(0);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      name: 'Paleta',
      qty: 2,
      L: 1200,
      W: 800,
      H: 1000,
      kg: 250,
      stop: 1,
      stack: false,
      stackOverride: 'default',
      maxStack: 1,
      rot: true,
    });
    expect(typeof items[0].id).toBe('string');
  });
  it('trims descriptions and tolerates missing or blank ones', () => {
    const { items } = parseExtraction({ cargo: [row({ description: '  bedna  ' }), row({ description: null })] });
    expect(items.map((i) => i.name)).toEqual(['bedna', '']);
  });
  it('skips rows with missing or invalid required fields', () => {
    const bad = [
      row({ quantity: null }),
      row({ quantity: 0 }),
      row({ quantity: -3 }),
      row({ quantity: 2.5 }),
      row({ lengthMm: 0 }),
      row({ widthMm: -5 }),
      row({ heightMm: 'abc' }),
      row({ unitWeightKg: null }),
      row({ unitWeightKg: -1 }),
      row({ quantity: undefined, lengthMm: undefined }),
    ];
    const { items, skipped } = parseExtraction({ cargo: [row(), ...bad] });
    expect(items).toHaveLength(1);
    expect(skipped).toBe(bad.length);
  });
  it('accepts zero weight and numeric strings from the model', () => {
    const { items, skipped } = parseExtraction({
      cargo: [
        row({ unitWeightKg: 0 }),
        row({ quantity: '3', lengthMm: '1200', widthMm: '800', heightMm: '600', unitWeightKg: '12.5' }),
      ],
    });
    expect(skipped).toBe(0);
    expect(items[0].kg).toBe(0);
    expect(items[1]).toMatchObject({ qty: 3, L: 1200, W: 800, H: 600, kg: 12.5 });
  });
  it('gives every loaded row a distinct id', () => {
    const { items } = parseExtraction({ cargo: [row(), row(), row()] });
    expect(new Set(items.map((i) => i.id)).size).toBe(3);
  });
  it('tolerates junk entries inside the cargo array', () => {
    const { items, skipped } = parseExtraction({ cargo: [null, 42, row(), 'x'] });
    expect(items).toHaveLength(1);
    expect(skipped).toBe(3);
  });
  it('rejects bodies without a cargo array as kind "shape"', () => {
    for (const body of [null, undefined, 42, {}, { cargo: 'nope' }]) {
      let kind: string | undefined;
      try {
        parseExtraction(body);
      } catch (e) {
        kind = e instanceof ExtractFailedError ? e.kind : 'wrong-error-type';
      }
      expect(kind).toBe('shape');
    }
  });
});

describe('extractCargo', () => {
  it('posts the order text to the worker endpoint', async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ cargo: [row()] }) }));
    vi.stubGlobal('fetch', fetchMock);
    const outcome = await extractCargo('4 palety 120×80×150');
    expect(outcome.items).toHaveLength(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://loadpilot-ai.jabload.workers.dev/extract');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({ 'Content-Type': 'application/json' });
    expect(JSON.parse(String(init.body))).toEqual({ text: '4 palety 120×80×150' });
  });
  it('surfaces the worker error detail on non-2xx responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 429, json: async () => ({ error: 'OpenRouter limit' }) })),
    );
    await expect(extractCargo('x')).rejects.toMatchObject({ kind: 'http', detail: 'OpenRouter limit', status: 429 });
  });
  it('classifies non-2xx with an unparseable body', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 500, json: async () => Promise.reject(new Error('no json')) })),
    );
    await expect(extractCargo('x')).rejects.toMatchObject({ kind: 'http', status: 500, detail: undefined });
  });
  it('classifies network failures', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
    await expect(extractCargo('x')).rejects.toMatchObject({ kind: 'network' });
  });
  it('classifies invalid success bodies', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ hello: 'world' }) })));
    await expect(extractCargo('x')).rejects.toMatchObject({ kind: 'shape' });
  });
  it('rethrows abort errors instead of classifying them', async () => {
    const controller = new AbortController();
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: RequestInit) =>
        new Promise((_, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
        }),
      ),
    );
    const promise = extractCargo('x', controller.signal);
    controller.abort();
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' });
  });
});