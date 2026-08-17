/**
 * Receipt pipeline orchestrator:
 *   capture image → OCR provider → parser → normalized items
 * Nothing is auto-saved; results always go to the review screen.
 */

import { getDeviceOcrProvider } from '@/services/receipt/ocrProvider';
import { parseReceiptText } from '@/services/receipt/receiptParser';
import type { OcrProvider, ReceiptProcessResult } from '@/types/receipt';

export async function processReceiptImage(
  imageUri: string,
  provider: OcrProvider = getDeviceOcrProvider(),
): Promise<ReceiptProcessResult> {
  let available = false;
  try {
    available = await provider.isAvailable();
  } catch {
    available = false;
  }
  if (!available) {
    return {
      kind: 'unavailable',
      imageUri,
      reason: "On-device text recognition isn't available in this build. You can type the receipt items manually — it only takes a minute.",
    };
  }

  let rawText: string | null = null;
  try {
    rawText = await provider.extractText(imageUri);
  } catch {
    return {
      kind: 'failed',
      imageUri,
      reason: "We couldn't read the receipt. Please try again or enter the items manually.",
    };
  }
  if (!rawText) {
    return {
      kind: 'failed',
      imageUri,
      reason: "We couldn't read the receipt. Please try again or enter the items manually.",
    };
  }

  const items = parseReceiptText(rawText);
  if (items.length === 0) {
    return {
      kind: 'failed',
      imageUri,
      reason: 'No product lines were detected. Enter the items manually below.',
    };
  }
  return { kind: 'ok', parsed: { items, rawText, provider: provider.name }, imageUri };
}
