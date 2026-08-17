/**
 * OCR provider abstraction. The UI only talks to `OcrProvider`, so the engine
 * can be swapped (e.g. an on-device ML Kit provider in a custom dev build)
 * without touching screens.
 *
 * In Expo Go there is no bundled on-device OCR engine, so the default provider
 * reports unavailability and the receipt flow falls back to manual entry —
 * receipt capture and the review screen still work fully.
 */

import type { OcrProvider } from '@/types/receipt';

class UnavailableOcrProvider implements OcrProvider {
  readonly name = 'unavailable';

  async isAvailable(): Promise<boolean> {
    return false;
  }

  async extractText(): Promise<string | null> {
    return null;
  }
}

/**
 * Returns the best OCR provider for the current runtime.
 * A production dev-build can register an ML Kit implementation via
 * `setDeviceOcrProvider` at app start; Expo Go always gets the fallback.
 */
let activeProvider: OcrProvider = new UnavailableOcrProvider();

export function getDeviceOcrProvider(): OcrProvider {
  return activeProvider;
}

/** Register a real OCR engine (dependency-injected for dev builds / tests). */
export function setDeviceOcrProvider(provider: OcrProvider): void {
  activeProvider = provider;
}
