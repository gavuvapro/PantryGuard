/** Edit product screen — reuses ProductForm; reschedules reminders on save. */

import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { ProductForm, type ProductFormInitial } from '@/components/forms/ProductForm';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingState } from '@/components/ui/LoadingState';
import { useDb } from '@/database/dbContext';
import * as productRepository from '@/database/repositories/productRepository';
import * as tagRepository from '@/database/repositories/tagRepository';
import { useProduct } from '@/hooks/useProduct';
import { useSettings } from '@/hooks/settingsContext';
import { useToast } from '@/hooks/useToast';
import { scheduleForProduct } from '@/services/notifications/notificationService';
import { useTheme } from '@/theme/ThemeProvider';
import type { ProductInput } from '@/types/product';

export default function EditProductScreen() {
  const theme = useTheme();
  const router = useRouter();
  const db = useDb();
  const { showToast } = useToast();
  const { settings } = useSettings();
  const params = useLocalSearchParams<{ id: string }>();
  const id = Number(params.id);
  const isValidId = Number.isInteger(id) && id > 0;

  const { product, loading, notFound } = useProduct(isValidId ? id : 0);
  const [saving, setSaving] = useState(false);

  const initial = useMemo<ProductFormInitial | null>(() => {
    if (!product) return null;
    return {
      barcode: product.barcode,
      name: product.name,
      brand: product.brand,
      imageUrl: product.imageUrl,
      categoryId: product.categoryId,
      location: product.location,
      quantity: product.quantity,
      unit: product.unit,
      purchasePrice: product.purchasePrice,
      currency: product.currency,
      purchaseDate: product.purchaseDate,
      expiryDate: product.expiryDate,
      notes: product.notes,
      tags: product.tags,
    };
  }, [product]);

  const onSubmit = async (input: ProductInput, tags: string[]) => {
    if (!product || saving) return;
    setSaving(true);
    try {
      // Editing puts an item back into circulation only if it was active; status is preserved.
      await productRepository.updateProduct(db, product.id, input);
      if (product.status === 'consumed' || product.status === 'wasted') {
        await db.runAsync("UPDATE products SET status = 'active', consumedDate = NULL WHERE id = ?", [product.id]);
      }
      await tagRepository.setTagsForProduct(db, product.id, tags);
      // Cancels previous reminders and schedules new ones from the updated expiry.
      await scheduleForProduct(db, { id: product.id, name: input.name, expiryDate: input.expiryDate }, settings);
      showToast('Product updated');
      router.back();
    } catch {
      showToast("Couldn't save changes. Please try again.", { type: 'error' });
      setSaving(false);
    }
  };

  if (notFound && !loading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <EmptyState icon="help-circle-outline" title="Product not found" message="It may have been deleted." />
      </View>
    );
  }

  if (loading || !initial) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <LoadingState message="Loading product…" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ProductForm initial={initial} submitLabel="Save changes" loading={saving} onSubmit={(i, t) => void onSubmit(i, t)} />
    </View>
  );
}
