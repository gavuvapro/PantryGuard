/** Receipt scanning domain types. */

export interface RawReceiptItem {
  name: string;
  quantity: number;
  price: number | null;
}

export interface ParsedReceipt {
  items: RawReceiptItem[];
  rawText: string | null;
  provider: string; // which OCR provider produced the text
}

/** An editable row on the receipt review screen. */
export interface ReceiptReviewItem {
  id: string;
  name: string;
  quantity: number;
  price: number | null;
  selected: boolean;
  expiryDate: string | null; // 'YYYY-MM-DD'
  location: string;
}

export interface OcrProvider {
  readonly name: string;
  /** Whether OCR can run in this build/environment. */
  isAvailable(): Promise<boolean>;
  /** Extract raw text from an image file. Returns null when nothing could be read. */
  extractText(imageUri: string): Promise<string | null>;
}

export type ReceiptProcessResult =
  | { kind: 'ok'; parsed: ParsedReceipt; imageUri: string }
  | { kind: 'unavailable'; imageUri: string; reason: string }
  | { kind: 'failed'; imageUri: string; reason: string };
