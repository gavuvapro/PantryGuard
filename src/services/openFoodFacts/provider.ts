/**
 * Open Food Facts provider implementation.
 *
 * Falls back to the local cache first (offline barcode support), handles
 * timeouts, HTTP errors and malformed responses without throwing, and always
 * returns the internal ProductLookupResult union — raw OFF types never escape.
 */

import { OFF_TIMEOUT_MS, OPEN_FOOD_FACTS_BASE_URL } from '@/constants/config';
import type { ProductCachePort } from '@/database/repositories/cacheRepository';
import type { ProductDataProvider, ProductLookupResult } from '@/types/api';
import { mapOffProduct } from '@/services/openFoodFacts/mapper';

export interface FetchResponseLike {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}

export type FetchLike = (url: string, init?: { signal?: unknown; headers?: Record<string, string> }) => Promise<FetchResponseLike>;

export interface ProviderDeps {
  cache: ProductCachePort;
  isOnline: () => Promise<boolean>;
  fetchFn?: FetchLike;
  baseUrl?: string;
  timeoutMs?: number;
}

export class OpenFoodFactsProvider implements ProductDataProvider {
  private readonly cache: ProductCachePort;
  private readonly isOnline: () => Promise<boolean>;
  private readonly fetchFn: FetchLike;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(deps: ProviderDeps) {
    this.cache = deps.cache;
    this.isOnline = deps.isOnline;
    this.fetchFn = deps.fetchFn ?? (fetch as unknown as FetchLike);
    this.baseUrl = deps.baseUrl ?? OPEN_FOOD_FACTS_BASE_URL;
    this.timeoutMs = deps.timeoutMs ?? OFF_TIMEOUT_MS;
  }

  async getProductByBarcode(rawBarcode: string): Promise<ProductLookupResult> {
    const barcode = rawBarcode.trim();
    if (barcode.length === 0) {
      return { kind: 'error', barcode: rawBarcode, message: 'Invalid barcode.' };
    }

    // 1. Cache first — previously scanned products work fully offline.
    try {
      const cached = await this.cache.get(barcode);
      if (cached) return { kind: 'found', product: cached, fromCache: true };
    } catch {
      // A broken cache must never break the lookup.
    }

    // 2. Offline → clear, friendly state instead of a doomed network call.
    try {
      if (!(await this.isOnline())) {
        return { kind: 'offline', barcode };
      }
    } catch {
      // If we cannot determine connectivity, try the request anyway.
    }

    // 3. Live request with timeout + defensive parsing.
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeout = setTimeout(() => controller?.abort(), this.timeoutMs);
    try {
      const url = `${this.baseUrl}/api/v2/product/${encodeURIComponent(barcode)}.json`;
      const response = await this.fetchFn(url, {
        signal: controller?.signal,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'PantryGuard/1.0 (https://pantryguard.app)',
        },
      });
      if (response.status === 404) return { kind: 'not-found', barcode };
      if (!response.ok) {
        return { kind: 'error', barcode, message: `Open Food Facts returned HTTP ${response.status}.` };
      }

      let json: unknown;
      try {
        json = await response.json();
      } catch {
        return { kind: 'error', barcode, message: 'The response was not valid JSON.' };
      }

      const product = mapOffProduct(json, barcode);
      if (!product) return { kind: 'not-found', barcode };

      try {
        await this.cache.set(barcode, product);
      } catch {
        // Cache write failure is non-fatal.
      }
      return { kind: 'found', product, fromCache: false };
    } catch (error) {
      const isAbort =
        (error instanceof Error && error.name === 'AbortError') ||
        (typeof error === 'object' && error !== null && (error as { name?: string }).name === 'AbortError');
      return {
        kind: 'error',
        barcode,
        message: isAbort
          ? 'The request timed out. Check your connection and try again.'
          : "Couldn't reach Open Food Facts. You can still add this product manually.",
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}
