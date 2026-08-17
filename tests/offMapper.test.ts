import { mapOffProduct } from '@/services/openFoodFacts/mapper';

const BARCODE = '5449000000996';

describe('mapOffProduct', () => {
  it('normalizes a full Open Food Facts response', () => {
    const json = {
      status: 1,
      code: BARCODE,
      product: {
        product_name: 'Cola',
        brands: 'Coca-Cola',
        image_url: 'https://images.example/cola.jpg',
        categories: 'Beverages, Carbonated drinks',
        ingredients_text: 'Water, sugar',
        serving_size: '330ml',
        packaging: 'Can',
        nutriments: {
          'energy-kcal_100g': 42,
          proteins_100g: 0,
          carbohydrates_100g: 10.6,
          fat_100g: 0,
          sugars_100g: 10.6,
          salt_100g: 0,
        },
      },
    };
    const product = mapOffProduct(json, BARCODE);
    expect(product).not.toBeNull();
    expect(product!.name).toBe('Cola');
    expect(product!.brand).toBe('Coca-Cola');
    expect(product!.imageUrl).toBe('https://images.example/cola.jpg');
    expect(product!.nutrition!.energyKcal).toBe(42);
    expect(product!.nutrition!.sugars).toBe(10.6);
    expect(product!.nutrition!.per).toBe('100g');
    expect(product!.source).toBe('openfoodfacts');
    expect(product!.barcode).toBe(BARCODE);
  });

  it('returns null when status is 0 (product not found)', () => {
    expect(mapOffProduct({ status: 0, code: BARCODE, product: {} }, BARCODE)).toBeNull();
  });

  it('returns null for malformed payloads instead of crashing', () => {
    expect(mapOffProduct(null, BARCODE)).toBeNull();
    expect(mapOffProduct('oops', BARCODE)).toBeNull();
    expect(mapOffProduct(42, BARCODE)).toBeNull();
    expect(mapOffProduct({ status: 1 }, BARCODE)).toBeNull();
    expect(mapOffProduct({ status: 1, product: 'not-an-object' }, BARCODE)).toBeNull();
    expect(mapOffProduct({ status: 1, product: {} }, BARCODE)).toBeNull(); // no name AND no brand
  });

  it('tolerates products with missing optional fields', () => {
    const product = mapOffProduct({ status: 1, product: { product_name: 'Milk' } }, BARCODE);
    expect(product).not.toBeNull();
    expect(product!.name).toBe('Milk');
    expect(product!.brand).toBeNull();
    expect(product!.imageUrl).toBeNull();
    expect(product!.nutrition).toBeNull();
  });

  it('keeps a brand-only product searchable', () => {
    const product = mapOffProduct({ status: 1, product: { brands: 'Acme' } }, BARCODE);
    expect(product).not.toBeNull();
    expect(product!.brand).toBe('Acme');
  });

  it('parses string-typed nutrition values defensively', () => {
    const product = mapOffProduct(
      { status: 1, product: { product_name: 'X', nutriments: { sugars_100g: '12.4', fat_100g: 'bad' } } },
      BARCODE,
    );
    expect(product!.nutrition!.sugars).toBe(12.4);
    expect(product!.nutrition!.fat).toBeNull();
  });
});
