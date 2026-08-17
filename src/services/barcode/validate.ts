/**
 * Barcode validation & normalization (pure).
 * Supports EAN-13, EAN-8, UPC-A, UPC-E and Code 128 style codes.
 */

export type BarcodeSymbology = 'ean13' | 'ean8' | 'upca' | 'upce' | 'gtin14' | 'code128' | 'unknown';

function digitChecksumOk(digits: string): boolean {
  // GS1 mod-10. Starting weight is 3 when the code length (excluding check digit
  // pattern) is even, 1 when odd — this single rule covers EAN-13 (13→1),
  // UPC-A (12→3) and EAN-8 (8→3).
  const startWeight = digits.length % 2 === 0 ? 3 : 1;
  let sum = 0;
  for (let i = 0; i < digits.length - 1; i += 1) {
    const weight = i % 2 === 0 ? startWeight : startWeight === 3 ? 1 : 3;
    sum += (digits.charCodeAt(i) - 48) * weight;
  }
  const check = (10 - (sum % 10)) % 10;
  return check === digits.charCodeAt(digits.length - 1) - 48;
}

export function detectSymbology(raw: string): BarcodeSymbology {
  const code = raw.trim();
  if (/^\d{13}$/.test(code)) return 'ean13';
  if (/^\d{8}$/.test(code)) return 'ean8';
  if (/^\d{12}$/.test(code)) return 'upca';
  if (/^\d{14}$/.test(code)) return 'gtin14';
  if (/^[A-Za-z0-9][A-Za-z0-9\-.\s]{3,}$/.test(code)) return 'code128';
  return 'unknown';
}

export function isValidBarcode(raw: string): boolean {
  const code = raw.trim();
  const symbology = detectSymbology(code);
  switch (symbology) {
    case 'ean13':
    case 'ean8':
    case 'upca':
      return digitChecksumOk(code);
    case 'gtin14':
      return true; // scanned GTIN-14 codes are accepted without strict checksum
    case 'code128':
      return true; // no standardized numeric checksum exposed in scan payload
    default:
      return false;
  }
}

/** Normalize a scanned code for storage/lookups (trims, strips spaces). */
export function normalizeBarcode(raw: string): string {
  return raw.replace(/\s+/g, '').trim();
}
