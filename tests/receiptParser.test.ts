import { parseReceiptText } from '@/services/receipt/receiptParser';

const SAMPLE = `
FRESH MART STORE #42
123 Market Street
Tel: 555-0100
15/08/2026 14:32

WHOLE MILK 2L          3.20
BREAD WHITE            1.50
2x BANANAS             2.40
RICE 5KG              12,50
CHICKEN BREAST         7.99
YOGURT GREEK x2        5.00

SUBTOTAL              32.59
TAX 5%                 1.63
TOTAL                 34.22
VISA                  34.22
CHANGE                 0.00
THANK YOU FOR SHOPPING
`;

describe('parseReceiptText', () => {
  it('extracts product lines with prices', () => {
    const items = parseReceiptText(SAMPLE);
    const names = items.map((i) => i.name);
    expect(names).toContain('WHOLE MILK 2L');
    expect(names).toContain('BREAD WHITE');
    expect(names).toContain('RICE 5KG');
    expect(names).toContain('CHICKEN BREAST');
  });

  it('skips totals, tax, payment and header/footer lines', () => {
    const items = parseReceiptText(SAMPLE);
    const names = items.map((i) => i.name.toLowerCase()).join('|');
    expect(names).not.toContain('subtotal');
    expect(names).not.toContain('total');
    expect(names).not.toContain('tax');
    expect(names).not.toContain('visa');
    expect(names).not.toContain('tel');
  });

  it('detects leading and trailing quantities', () => {
    const items = parseReceiptText(SAMPLE);
    expect(items.find((i) => i.name === 'BANANAS')?.quantity).toBe(2);
    expect(items.find((i) => i.name === 'YOGURT GREEK')?.quantity).toBe(2);
  });

  it('parses both decimal separators', () => {
    const items = parseReceiptText(SAMPLE);
    expect(items.find((i) => i.name === 'RICE 5KG')?.price).toBe(12.5);
    expect(items.find((i) => i.name === 'WHOLE MILK 2L')?.price).toBe(3.2);
  });

  it('handles empty and unreadable text safely', () => {
    expect(parseReceiptText('')).toEqual([]);
    expect(parseReceiptText('!!!\n###\n')).toEqual([]);
  });

  it('merges duplicate OCR artifact lines', () => {
    const items = parseReceiptText('MILK   3.20\nMILK   3.20\n');
    expect(items).toHaveLength(1);
    expect(items[0].quantity).toBe(2);
  });
});
