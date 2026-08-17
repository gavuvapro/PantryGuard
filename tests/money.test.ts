import { formatMoney, formatMoneyCompact, formatQuantity, parseDecimal } from '@/utils/money';

describe('formatMoney', () => {
  it('formats with the given currency', () => {
    expect(formatMoney(3.2, 'USD')).toContain('3.20');
    expect(formatMoney(1500, 'RWF')).toMatch(/1,?500/);
  });

  it('falls back gracefully for unknown currency codes and nulls', () => {
    expect(formatMoney(null, 'USD')).toBe('—');
    expect(formatMoney(10, 'XXX-unknown')).toBe('10.00 XXX-unknown');
  });
});

describe('formatMoneyCompact', () => {
  it('compacts large values for chart axes', () => {
    expect(formatMoneyCompact(1500)).toBe('1.5k');
    expect(formatMoneyCompact(2_000_000)).toBe('2.0M');
    expect(formatMoneyCompact(42)).toBe('42');
  });
});

describe('formatQuantity', () => {
  it('trims trailing zeros, keeps decimals', () => {
    expect(formatQuantity(2)).toBe('2');
    expect(formatQuantity(0.5)).toBe('0.5');
    expect(formatQuantity(2.5)).toBe('2.5');
  });
});

describe('parseDecimal', () => {
  it('accepts dots and commas, rejects negatives and junk', () => {
    expect(parseDecimal('1.5')).toBe(1.5);
    expect(parseDecimal('1,5')).toBe(1.5);
    expect(parseDecimal('0')).toBe(0);
    expect(parseDecimal('')).toBeNull();
    expect(parseDecimal('-2')).toBeNull();
    expect(parseDecimal('abc')).toBeNull();
  });
});
