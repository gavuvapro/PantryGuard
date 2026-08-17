import type { ProductCachePort } from '@/database/repositories/cacheRepository';
import { OpenFoodFactsProvider, type FetchLike } from '@/services/openFoodFacts/provider';
import type { NormalizedProduct } from '@/types/api';

const BARCODE = '5449000000996';

function fakeCache(initial: NormalizedProduct | null = null): ProductCachePort & {
  setCalls: number;
  stored: Map<string, NormalizedProduct>;
} {
  const stored = new Map<string, NormalizedProduct>();
  if (initial) stored.set(initial.barcode, initial);
  return {
    stored,
    setCalls: 0,
    async get(barcode: string) {
      return stored.get(barcode) ?? null;
    },
    async set(barcode: string, product: NormalizedProduct) {
      this.setCalls += 1;
      stored.set(barcode, product);
    },
  };
}

const CACHED: NormalizedProduct = {
  barcode: BARCODE,
  name: 'Cached Cola',
  brand: null,
  imageUrl: null,
  category: null,
  ingredients: null,
  servingSize: null,
  packaging: null,
  nutrition: null,
  source: 'openfoodfacts',
  fetchedAt: '2026-08-01T00:00:00.000Z',
};

function okFetch(body: unknown): FetchLike {
  return async () => ({ ok: true, status: 200, json: async () => body });
}

const FOUND_BODY = { status: 1, code: BARCODE, product: { product_name: 'Live Cola', brands: 'Coca-Cola' } };

describe('OpenFoodFactsProvider', () => {
  it('returns cached products without touching the network', async () => {
    const cache = fakeCache(CACHED);
    let fetchCalled = 0;
    const provider = new OpenFoodFactsProvider({
      cache,
      isOnline: async () => false, // even offline, cache wins
      fetchFn: (async () => {
        fetchCalled += 1;
        return { ok: true, status: 200, json: async () => FOUND_BODY };
      }) as FetchLike,
    });
    const result = await provider.getProductByBarcode(BARCODE);
    expect(result.kind).toBe('found');
    if (result.kind === 'found') {
      expect(result.fromCache).toBe(true);
      expect(result.product.name).toBe('Cached Cola');
    }
    expect(fetchCalled).toBe(0);
  });

  it('fetches, normalizes and caches a live product', async () => {
    const cache = fakeCache();
    const provider = new OpenFoodFactsProvider({
      cache,
      isOnline: async () => true,
      fetchFn: okFetch(FOUND_BODY),
    });
    const result = await provider.getProductByBarcode(BARCODE);
    expect(result.kind).toBe('found');
    if (result.kind === 'found') {
      expect(result.fromCache).toBe(false);
      expect(result.product.name).toBe('Live Cola');
    }
    expect(cache.setCalls).toBe(1);
  });

  it('reports not-found for HTTP 404', async () => {
    const provider = new OpenFoodFactsProvider({
      cache: fakeCache(),
      isOnline: async () => true,
      fetchFn: async () => ({ ok: false, status: 404, json: async () => ({}) }),
    });
    expect((await provider.getProductByBarcode(BARCODE)).kind).toBe('not-found');
  });

  it('reports not-found for OFF status 0 bodies', async () => {
    const provider = new OpenFoodFactsProvider({
      cache: fakeCache(),
      isOnline: async () => true,
      fetchFn: okFetch({ status: 0, code: BARCODE }),
    });
    expect((await provider.getProductByBarcode(BARCODE)).kind).toBe('not-found');
  });

  it('reports offline when there is no cache and no connectivity', async () => {
    const provider = new OpenFoodFactsProvider({
      cache: fakeCache(),
      isOnline: async () => false,
      fetchFn: (async () => {
        throw new Error('must not be called');
      }) as FetchLike,
    });
    expect((await provider.getProductByBarcode(BARCODE)).kind).toBe('offline');
  });

  it('converts HTTP errors into error results', async () => {
    const provider = new OpenFoodFactsProvider({
      cache: fakeCache(),
      isOnline: async () => true,
      fetchFn: async () => ({ ok: false, status: 503, json: async () => ({}) }),
    });
    const result = await provider.getProductByBarcode(BARCODE);
    expect(result.kind).toBe('error');
    if (result.kind === 'error') expect(result.message).toContain('503');
  });

  it('converts timeouts/aborts into a friendly timeout error', async () => {
    const abortError = new Error('aborted');
    abortError.name = 'AbortError';
    const provider = new OpenFoodFactsProvider({
      cache: fakeCache(),
      isOnline: async () => true,
      fetchFn: (async () => {
        throw abortError;
      }) as FetchLike,
      timeoutMs: 50,
    });
    const result = await provider.getProductByBarcode(BARCODE);
    expect(result.kind).toBe('error');
    if (result.kind === 'error') expect(result.message.toLowerCase()).toContain('timed out');
  });

  it('converts malformed JSON into a readable error', async () => {
    const provider = new OpenFoodFactsProvider({
      cache: fakeCache(),
      isOnline: async () => true,
      fetchFn: async () => ({
        ok: true,
        status: 200,
        json: async () => {
          throw new Error('invalid json');
        },
      }),
    });
    const result = await provider.getProductByBarcode(BARCODE);
    expect(result.kind).toBe('error');
    if (result.kind === 'error') expect(result.message.toLowerCase()).toContain('json');
  });

  it('rejects empty barcodes without any I/O', async () => {
    const provider = new OpenFoodFactsProvider({ cache: fakeCache(), isOnline: async () => true });
    const result = await provider.getProductByBarcode('   ');
    expect(result.kind).toBe('error');
  });
});
