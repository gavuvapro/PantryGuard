/** Money / quantity formatting helpers (pure). */

export function formatMoney(amount: number | null | undefined, currency: string): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—';
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    // Unknown/unsupported currency code — fall back to plain number + code.
    return `${amount.toFixed(2)} ${currency}`;
  }
}

/** Compact form for chart axes: 1500 -> "1.5k" */
export function formatMoneyCompact(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) return `${(amount / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${(amount / 1_000).toFixed(1)}k`;
  return amount.toFixed(0);
}

/** Trim trailing zeros on quantity: 2.50 -> "2.5", 3.00 -> "3" */
export function formatQuantity(qty: number): string {
  if (!Number.isFinite(qty)) return '0';
  return (Math.round(qty * 100) / 100).toString();
}

/** Parse user-entered quantity/price text ('1,5' or '1.5') to number or null. */
export function parseDecimal(text: string): number | null {
  const normalized = text.replace(',', '.').trim();
  if (normalized === '') return null;
  const n = Number(normalized);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
