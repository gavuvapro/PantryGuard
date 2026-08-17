import { detectSymbology, isValidBarcode, normalizeBarcode } from '@/services/barcode/validate';

describe('isValidBarcode', () => {
  it('accepts valid EAN-13 (checksum verified)', () => {
    expect(isValidBarcode('5449000000996')).toBe(true); // Coca-Cola 330ml
    expect(isValidBarcode('3017620422003')).toBe(true); // Nutella
  });

  it('rejects EAN-13 with a bad checksum', () => {
    expect(isValidBarcode('5449000000997')).toBe(false);
  });

  it('accepts valid EAN-8 and UPC-A', () => {
    expect(isValidBarcode('96385074')).toBe(true); // valid EAN-8
    expect(isValidBarcode('036000291452')).toBe(true); // classic UPC-A
  });

  it('rejects truncated/garbage numeric codes', () => {
    expect(isValidBarcode('123')).toBe(false);
    expect(isValidBarcode('1234567890123')).toBe(false); // right length, bad checksum
  });

  it('accepts Code 128 style codes', () => {
    expect(isValidBarcode('ABC-12345')).toBe(true);
  });

  it('rejects empty input', () => {
    expect(isValidBarcode('')).toBe(false);
    expect(isValidBarcode('   ')).toBe(false);
  });
});

describe('detectSymbology', () => {
  it('classifies known formats', () => {
    expect(detectSymbology('5449000000996')).toBe('ean13');
    expect(detectSymbology('96385074')).toBe('ean8');
    expect(detectSymbology('036000291452')).toBe('upca');
    expect(detectSymbology('ABC-12345')).toBe('code128');
    expect(detectSymbology('x')).toBe('unknown');
  });
});

describe('normalizeBarcode', () => {
  it('strips whitespace', () => {
    expect(normalizeBarcode('  5449000000996 ')).toBe('5449000000996');
  });
});
