/** Add product screen — manual entry or prefilled from a barcode lookup. */

import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';

import { ProductForm, type ProductFormInitial, type ProductFormPrefill } from '@/components/forms/ProductForm';
import { mapOffCategoryToLocal } from '@/constants/categories';
import { useDb } from '@/database/dbContext';
import * as productRepository from '@/database/repositories/productRepository';
import * as tagRepository from '@/database/repositories/tagRepository';
import { useSettings } from '@/hooks/settingsContext';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { useToast } from '@/hooks/useToast';
import { scheduleForProduct } from '@/services/notifications/notificationService';
import { useTheme } from '@/theme/ThemeProvider';
import type { ProductInput } from '@/types/product';

export default function AddProductScreen() {
  const theme = useTheme();
  const router = useRouter();
  const db = useDb();
  const { showToast } = useToast();
  const { settings } = useSettings();
  const { categories } = useTaxonomy();
  const params = useLocalSearchParams<{ prefill?: string }>();
  const [saving, setSaving] = useState(false);

  const prefill = useMemo<ProductFormPrefill | null>(() => {
    if (!params.prefill) return null;
    try {
      const parsed: unknown = JSON.parse(params.prefill);
      return typeof parsed === 'object' && parsed !== null ? (parsed as ProductFormPrefill) : null;
    } catch {
      return null;
    }
  }, [params.prefill]);

  const initial = useMemo<ProductFormInitial>(() => {
    if (!prefill) return {};
    const localCategory = mapOffCategoryToLocal(prefill.categoryName);
    const categoryId = categories.find((c) => c.name === localCategory)?.id ?? null;
    return {
      name: prefill.name ?? '',
      brand: prefill.brand ?? null,
      barcode: prefill.barcode ?? null,
      imageUrl: prefill.imageUrl ?? null,
      categoryId,
      expiryDate: prefill.expiryDate ?? null,
      currency: settings.currency,
      location: settings.defaultLocation,
    };
  }, [prefill, categories, settings.currency, settings.defaultLocation]);

  const onSubmit = async (input: ProductInput, tags: string[]) => {
    if (saving) return;
    setSaving(true);
    try {
      const id = await productRepository.createProduct(db, input);
      if (tags.length > 0) await tagRepository.setTagsForProduct(db, id, tags);
      await scheduleForProduct(db, { id, name: input.name, expiryDate: input.expiryDate }, settings);
      showToast('Product added successfully');
      router.replace('/(tabs)/pantry' as Href);
    } catch {
      showToast("Couldn't save the product. Please try again.", { type: 'error' });
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ProductForm key={params.prefill ?? 'blank'} initial={initial} submitLabel="Save product" loading={saving} onSubmit={(i, t) => void onSubmit(i, t)} />
    </View>
  );
}
