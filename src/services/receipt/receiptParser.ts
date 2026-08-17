/**
 * Receipt text parser (pure). Converts OCR'd receipt text into candidate items.
 * Tolerant of formats like:
 *   "MILK 2L ............ 3.20"
 *   "2x BREAD 1500"
 *   "Rice 5kg    5,000.00"
 * Skips totals, taxes, payment and header/footer lines.
 */

import type { RawReceiptItem } from '@/types/receipt';

const SKIP_RE =
  /(total|sub\s*total|subtotal|tax|vat\b|change|cash\b|card\b|visa|master|amex|debit|credit|balance|tender|thank|welcome|receipt|invoice|order\s*#|tel\b|phone|cashier|terminal|merchant|loyalty|points|auth|ref\b|approval|signature|pin\b|discount|saving|coupon|rounding|payment|amount\s+due|date\b|time\b|serve[rd]|address|store\s*#|branch|\*\*\*|---)/i;

const PRICE_AT_END_RE = /^(.*?)[\s.:·\-—]*?(\d{1,7}(?:[.,]\d{2}))\s*(?:[CD]R|R)?\s*$/i;
const QTY_PREFIX_RE = /^(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:x|×|pcs?|@)\s+(.+)$/i;
const TRAILING_QTY_RE = /^(.+?)\s+(?:x|×)\s*(\d{1,3})$/i;
const DATE_LINE_RE = /^\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}/;
const ALPHA_RE = /[a-zA-Z]{2,}/;

function parsePrice(raw: string): number | null {
  const normalized = raw.replace(',', '.');
  const n = Number(normalized);
  if (!Number.isFinite(n) || n <= 0 || n > 1_000_000) return null;
  return Math.round(n * 100) / 100;
}

function cleanName(raw: string): string | null {
  const name = raw
    .replace(/[#*_~|]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (name.length < 2 || name.length > 80) return null;
  if (!ALPHA_RE.test(name)) return null;
  return name;
}

export function parseReceiptText(text: string): RawReceiptItem[] {
  if (!text.trim()) return [];
  const items: RawReceiptItem[] = [];

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.length < 3) continue;
    if (SKIP_RE.test(line)) continue;
    if (DATE_LINE_RE.test(line)) continue;

    const priceMatch = line.match(PRICE_AT_END_RE);
    if (!priceMatch) continue;
    const price = parsePrice(priceMatch[2]);
    if (price === null) continue;

    let namePart = priceMatch[1];
    let quantity = 1;

    const qtyPrefix = namePart.match(QTY_PREFIX_RE);
    if (qtyPrefix) {
      quantity = parsePrice(qtyPrefix[1]) ?? 1;
      namePart = qtyPrefix[2];
    } else {
      const trailing = namePart.match(TRAILING_QTY_RE);
      if (trailing) {
        namePart = trailing[1];
        quantity = parsePrice(trailing[2]) ?? 1;
      }
    }

    const name = cleanName(namePart);
    if (!name) continue;
    items.push({ name, quantity, price });
  }

  // Merge accidental duplicate rows from multi-line OCR artifacts.
  const merged = new Map<string, RawReceiptItem>();
  for (const item of items) {
    const key = item.name.toLowerCase();
    const existing = merged.get(key);
    if (existing) {
      existing.quantity += item.quantity;
    } else {
      merged.set(key, { ...item });
    }
  }
  return [...merged.values()].slice(0, 100);
}
