/**
 * Barcode lookup result screen.
 * Resolves a scanned/typed barcode via the Open Food Facts provider (cache-first),
 * shows the normalized product, and routes into the add flow with duplicates handled.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { DuplicateSheet } from '@/components/sheets/DuplicateSheet';
import { AppButton } from '@/components/ui/AppButton';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { OfflineBanner } from '@/components/OfflineBanner';
import { ProductImage } from '@/components/ui/ProductImage';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useDb } from '@/database/dbContext';
import { createProductCache } from '@/database/repositories/cacheRepository';
import * as productRepository from '@/database/repositories/productRepository';
import { useToast } from '@/hooks/useToast';
import { isOnline } from '@/services/network/networkService';
import { OpenFoodFactsProvider } from '@/services/openFoodFacts/provider';
import { useTheme } from '@/theme/ThemeProvider';
import type { NormalizedProduct, ProductLookupResult } from '@/types/api';
import type { PantryProduct } from '@/types/product';
import { formatDisplayDate } from '@/utils/dates';
import { formatQuantity } from '@/utils/money';

export default function LookupScreen() {
  const theme = useTheme();
  const router = useRouter();
  const db = useDb();
  const { showToast } = useToast();
  const params = useLocalSearchParams<{ barcode: string }>();
  const barcode = params.barcode ?? '';

  const provider = useMemo(
    () => new OpenFoodFactsProvider({ cache: createProductCache(db), isOnline }),
    [db],
  );

  const [result, setResult] = useState<ProductLookupResult | null>(null);
  const [duplicates, setDuplicates] = useState<PantryProduct[]>([]);
  const [duplicateSheetOpen, setDuplicateSheetOpen] = useState(false);
  const requestId = useRef(0);

  const lookup = useCallback(async () => {
    const id = ++requestId.current;
    setResult(null);
    const [existing, found] = await Promise.all([
      productRepository.findActiveByBarcode(db, barcode),
      provider.getProductByBarcode(barcode),
    ]);
    if (requestId.current !== id) return;
    setDuplicates(existing);
    setResult(found);
    if (existing.length > 0) setDuplicateSheetOpen(true);
  }, [barcode, db, provider]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lookup() awaits IO before setting state
    void lookup();
  }, [lookup]);

  const goToAdd = useCallback(
    (product: NormalizedProduct | null) => {
      const prefill = {
        barcode,
        name: product?.name ?? '',
        brand: product?.brand ?? null,
        imageUrl: product?.imageUrl ?? null,
        categoryName: product?.category ?? null,
      };
      router.push(`/product/add?prefill=${encodeURIComponent(JSON.stringify(prefill))}` as Href);
    },
    [barcode, router],
  );

  const handleAddQuantity = useCallback(
    async (productId: number) => {
      const existing = duplicates.find((d) => d.id === productId);
      await productRepository.updateQuantity(db, productId, (existing?.quantity ?? 0) + 1);
      setDuplicateSheetOpen(false);
      showToast(`Quantity updated — ${(existing?.name ?? 'product')} now has ${formatQuantity((existing?.quantity ?? 0) + 1)} ${existing?.unit ?? ''}`,
      );
      router.replace('/(tabs)/pantry' as Href);
    },
    [db, duplicates, router, showToast],
  );

  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.barcodePill, { backgroundColor: theme.colors.surfaceAlt }]}>
        <Ionicons name="barcode-outline" size={16} color={theme.colors.textSecondary} />
        <Text style={[styles.barcodeText, { color: theme.colors.textSecondary }]}>{barcode}</Text>
      </View>

      {!result ? <LoadingState message="Looking up product…" /> : null}

      {result?.kind === 'offline' ? (
        <View>
          <OfflineBanner />
          <View style={[styles.card, { backgroundColor: theme.colors.surface }, theme.cardShadow]}>
            <Text style={[styles.cardTitle, { color: theme.colors.text }]}>No cached data for this barcode</Text>
            <Text style={[styles.cardBody, { color: theme.colors.textSecondary }]}>
              You can still add this product manually — everything else works offline.
            </Text>
            <AppButton title="Add manually with this barcode" icon="create-outline" onPress={() => goToAdd(null)} style={styles.cardButton} />
          </View>
        </View>
      ) : null}

      {result?.kind === 'not-found' ? (
        <View style={[styles.card, { backgroundColor: theme.colors.surface }, theme.cardShadow]}>
          <View style={[styles.iconWrap, { backgroundColor: theme.colors.warningSoft }]}>
            <Ionicons name="search-outline" size={28} color={theme.colors.warning} />
          </View>
          <Text style={[styles.cardTitle, { color: theme.colors.text }]}>Product not found</Text>
          <Text style={[styles.cardBody, { color: theme.colors.textSecondary }]}>
            Couldn’t find that product on Open Food Facts. You can add it manually — the barcode stays attached so it
            looks up instantly next time it’s cached.
          </Text>
          <AppButton title="Add manually with this barcode" icon="create-outline" onPress={() => goToAdd(null)} style={styles.cardButton} />
        </View>
      ) : null}

      {result?.kind === 'error' ? (
        <View>
          <ErrorState title="Lookup failed" message={result.message} onRetry={() => void lookup()} />
          <AppButton title="Add manually with this barcode" variant="secondary" icon="create-outline" onPress={() => goToAdd(null)} />
        </View>
      ) : null}

      {result?.kind === 'found' ? (
        <View style={[styles.card, { backgroundColor: theme.colors.surface }, theme.cardShadow]}>
          <View style={styles.productRow}>
            <ProductImage uri={result.product.imageUrl} size={76} rounded={16} />
            <View style={styles.productBody}>
              <Text style={[styles.productName, { color: theme.colors.text }]}>{result.product.name ?? 'Unnamed product'}</Text>
              {result.product.brand ? (
                <Text style={[styles.productBrand, { color: theme.colors.textSecondary }]}>{result.product.brand}</Text>
              ) : null}
              {result.product.category ? (
                <Text style={[styles.productMeta, { color: theme.colors.textMuted }]} numberOfLines={1}>
                  {result.product.category.split(',').slice(0, 2).join(', ')}
                </Text>
              ) : null}
              {result.fromCache ? (
                <Text style={[styles.cachedNote, { color: theme.colors.info }]}>Loaded from your offline cache</Text>
              ) : null}
            </View>
          </View>

          {result.product.nutrition ? (
            <View style={[styles.nutritionRow, { borderColor: theme.colors.border }]}>
              {result.product.nutrition.energyKcal !== null ? (
                <NutritionPill label="kcal" value={String(Math.round(result.product.nutrition.energyKcal))} theme={theme} />
              ) : null}
              {result.product.nutrition.proteins !== null ? (
                <NutritionPill label="protein" value={`${result.product.nutrition.proteins}g`} theme={theme} />
              ) : null}
              {result.product.nutrition.sugars !== null ? (
                <NutritionPill label="sugar" value={`${result.product.nutrition.sugars}g`} theme={theme} />
              ) : null}
              {result.product.nutrition.salt !== null ? (
                <NutritionPill label="salt" value={`${result.product.nutrition.salt}g`} theme={theme} />
              ) : null}
            </View>
          ) : null}

          {duplicates.length > 0 ? (
            <View style={[styles.duplicateBanner, { backgroundColor: theme.colors.warningSoft }]}>
              <Ionicons name="alert-circle-outline" size={18} color={theme.colors.warning} />
              <View style={styles.flex}>
                <Text style={[styles.duplicateTitle, { color: theme.colors.text }]}>Already in your pantry</Text>
                {duplicates.slice(0, 2).map((d) => (
                  <View key={d.id} style={styles.duplicateLine}>
                    <Text style={[styles.duplicateMeta, { color: theme.colors.textSecondary }]}>
                      {formatQuantity(d.quantity)} {d.unit} · expires {d.expiryDate ? formatDisplayDate(d.expiryDate) : '—'}
                    </Text>
                    <StatusBadge status={d.statusComputed} compact />
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          <AppButton
            title={duplicates.length > 0 ? 'Choose how to add' : 'Add to pantry'}
            icon="add-circle-outline"
            onPress={() => {
              if (duplicates.length > 0) setDuplicateSheetOpen(true);
              else goToAdd(result.product);
            }}
            style={styles.cardButton}
          />
        </View>
      ) : null}

      <DuplicateSheet
        visible={duplicateSheetOpen}
        existing={duplicates}
        productName={result?.kind === 'found' ? (result.product.name ?? 'this product') : 'this barcode'}
        onClose={() => setDuplicateSheetOpen(false)}
        onAddQuantity={(id) => void handleAddQuantity(id)}
        onCreateSeparate={() => {
          setDuplicateSheetOpen(false);
          goToAdd(result?.kind === 'found' ? result.product : null);
        }}
      />
    </ScrollView>
  );
}

type Theme = ReturnType<typeof useTheme>;

function NutritionPill({ label, value, theme }: { label: string; value: string; theme: Theme }) {
  return (
    <View style={[styles.pill, { backgroundColor: theme.colors.surfaceAlt }]}>
      <Text style={[styles.pillValue, { color: theme.colors.text }]}>{value}</Text>
      <Text style={[styles.pillLabel, { color: theme.colors.textMuted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  barcodePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 16,
  },
  barcodeText: { fontSize: 13, fontWeight: '700', letterSpacing: 1 },
  card: { borderRadius: 18, padding: 18, alignItems: 'center' },
  iconWrap: { width: 60, height: 60, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  cardTitle: { fontSize: 17, fontWeight: '800', textAlign: 'center' },
  cardBody: { fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 8 },
  cardButton: { marginTop: 16, alignSelf: 'stretch' },
  productRow: { flexDirection: 'row', gap: 14, alignSelf: 'stretch' },
  productBody: { flex: 1 },
  productName: { fontSize: 17, fontWeight: '800' },
  productBrand: { fontSize: 14, marginTop: 2 },
  productMeta: { fontSize: 12, marginTop: 4 },
  cachedNote: { fontSize: 12, fontWeight: '700', marginTop: 6 },
  nutritionRow: { flexDirection: 'row', gap: 8, marginTop: 14, paddingTop: 14, borderTopWidth: 1, alignSelf: 'stretch' },
  pill: { flex: 1, borderRadius: 10, paddingVertical: 8, alignItems: 'center' },
  pillValue: { fontSize: 14, fontWeight: '800' },
  pillLabel: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', marginTop: 1 },
  duplicateBanner: { flexDirection: 'row', gap: 10, borderRadius: 12, padding: 12, marginTop: 14, alignSelf: 'stretch' },
  duplicateTitle: { fontSize: 14, fontWeight: '800', marginBottom: 4 },
  duplicateLine: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  duplicateMeta: { fontSize: 12, flex: 1 },
});
