import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter, type Href } from 'expo-router';

import { ConsumeSheet } from '@/components/sheets/ConsumeSheet';
import { WasteSheet } from '@/components/sheets/WasteSheet';
import { AppButton } from '@/components/ui/AppButton';
import { Chip } from '@/components/ui/Chip';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ExpiryIndicator } from '@/components/ui/ExpiryIndicator';
import { LoadingState } from '@/components/ui/LoadingState';
import { ProductImage } from '@/components/ui/ProductImage';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useDb } from '@/database/dbContext';
import { createProductCache } from '@/database/repositories/cacheRepository';
import * as productRepository from '@/database/repositories/productRepository';
import * as notificationRepository from '@/database/repositories/notificationRepository';
import * as tagRepository from '@/database/repositories/tagRepository';
import { useProduct } from '@/hooks/useProduct';
import { useSettings } from '@/hooks/settingsContext';
import { useToast } from '@/hooks/useToast';
import { cancelForProduct, scheduleForProduct } from '@/services/notifications/notificationService';
import { useTheme } from '@/theme/ThemeProvider';
import type { NormalizedProduct } from '@/types/api';
import { formatDisplayDate } from '@/utils/dates';
import { formatMoney, formatQuantity } from '@/utils/money';

export default function ProductDetailsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const db = useDb();
  const { showToast } = useToast();
  const { settings } = useSettings();
  const params = useLocalSearchParams<{ id: string }>();
  const id = Number(params.id);
  const isValidId = Number.isInteger(id) && id > 0;

  const { product, loading, notFound } = useProduct(isValidId ? id : 0);
  const [cached, setCached] = useState<NormalizedProduct | null>(null);
  const [consumeOpen, setConsumeOpen] = useState(false);
  const [wasteOpen, setWasteOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [scheduledCount, setScheduledCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (product?.barcode) {
        const hit = await createProductCache(db).get(product.barcode);
        if (!cancelled) setCached(hit);
      } else if (!cancelled) {
        setCached(null);
      }
      if (!cancelled && product) {
        const count = await notificationRepository.countScheduledForProduct(db, product.id);
        setScheduledCount(count);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [db, product]);

  const handleConsume = useCallback(
    async (quantity: number) => {
      if (!product) return;
      const result = await productRepository.consumeProduct(db, product.id, quantity);
      setConsumeOpen(false);
      if (result.kind !== 'ok') return;
      if (result.fullyConsumed) {
        await cancelForProduct(db, product.id);
        showToast('Marked as consumed');
      } else {
        showToast(`Consumed ${formatQuantity(result.consumed)} — ${formatQuantity(result.remaining)} ${product.unit} left`);
      }
    },
    [db, product, showToast],
  );

  const handleWaste = useCallback(
    async (quantity: number, reason: string) => {
      if (!product) return;
      const result = await productRepository.wasteProduct(db, product.id, quantity, reason);
      setWasteOpen(false);
      if (result.kind !== 'ok') return;
      if (result.fullyConsumed) {
        await cancelForProduct(db, product.id);
        showToast('Marked as wasted', { type: 'info' });
      } else {
        showToast(`${formatQuantity(result.consumed)} ${product.unit} recorded as waste (${reason})`, { type: 'info' });
      }
    },
    [db, product, showToast],
  );

  const handleDelete = useCallback(async () => {
    if (!product) return;
    const snapshot = await productRepository.getRawRow(db, product.id);
    const tagIds = await tagRepository.getTagIdsForProduct(db, product.id);
    await cancelForProduct(db, product.id);
    await productRepository.deleteProduct(db, product.id);
    setDeleteOpen(false);
    showToast('Product deleted', {
      type: 'info',
      actionLabel: 'Undo',
      onAction: () => {
        void (async () => {
          if (!snapshot) return;
          await productRepository.reinsertProduct(db, snapshot);
          await tagRepository.linkTags(db, snapshot.id, tagIds);
          if (snapshot.status === 'active' && snapshot.expiryDate) {
            await scheduleForProduct(db, { id: snapshot.id, name: snapshot.name, expiryDate: snapshot.expiryDate }, settings);
          }
        })();
      },
    });
    router.back();
  }, [db, product, router, settings, showToast]);

  if (!isValidId || (notFound && !loading)) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <EmptyState icon="help-circle-outline" title="Product not found" message="It may have been deleted.">
          <AppButton title="Back to pantry" variant="secondary" onPress={() => router.replace('/(tabs)/pantry' as Href)} />
        </EmptyState>
      </View>
    );
  }

  if (loading || !product) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <LoadingState message="Loading product…" />
      </View>
    );
  }

  const currency = product.currency || settings.currency;
  const isActive = product.status === 'active';

  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Stack.Screen options={{ title: product.name }} />

      <View style={[styles.headerCard, { backgroundColor: theme.colors.surface }, theme.cardShadow]}>
        <ProductImage uri={product.imageUrl} size={88} rounded={18} />
        <View style={styles.headerBody}>
          <Text style={[styles.name, { color: theme.colors.text }]}>{product.name}</Text>
          {product.brand ? <Text style={[styles.brand, { color: theme.colors.textSecondary }]}>{product.brand}</Text> : null}
          <Text style={[styles.headerMeta, { color: theme.colors.textMuted }]}>
            {formatQuantity(product.quantity)} {product.unit} · {product.location}
          </Text>
        </View>
      </View>

      <View style={styles.section}>
        <ExpiryIndicator status={product.statusComputed} days={product.daysUntilExpiry} large />
        {scheduledCount > 0 && isActive ? (
          <Text style={[styles.reminderNote, { color: theme.colors.textMuted }]}>
            🔔 {scheduledCount} reminder{scheduledCount === 1 ? '' : 's'} scheduled
          </Text>
        ) : null}
      </View>

      <View style={[styles.card, { backgroundColor: theme.colors.surface }, theme.cardShadow]}>
        <DetailRow label="Barcode" value={product.barcode ?? '—'} theme={theme} />
        <DetailRow label="Category" value={product.categoryName ?? '—'} theme={theme} />
        <DetailRow label="Location" value={product.location} theme={theme} />
        <DetailRow label="Quantity" value={`${formatQuantity(product.quantity)} ${product.unit}`} theme={theme} />
        <DetailRow
          label="Purchase price"
          value={product.purchasePrice === null ? '—' : formatMoney(product.purchasePrice, currency)}
          theme={theme}
        />
        <DetailRow label="Purchased" value={product.purchaseDate ? formatDisplayDate(product.purchaseDate) : '—'} theme={theme} />
        <DetailRow label="Expires" value={product.expiryDate ? formatDisplayDate(product.expiryDate) : '—'} theme={theme} />
        <DetailRow label="Added" value={formatDisplayDate(product.createdAt.slice(0, 10))} theme={theme} last />
      </View>

      {product.tags.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title="Tags" />
          <View style={styles.chips}>
            {product.tags.map((tag) => (
              <Chip key={tag} label={tag} selected={false} onPress={() => undefined} />
            ))}
          </View>
        </View>
      ) : null}

      {product.notes ? (
        <View style={styles.section}>
          <SectionHeader title="Notes" />
          <View style={[styles.card, { backgroundColor: theme.colors.surface }, theme.cardShadow]}>
            <Text style={[styles.notes, { color: theme.colors.text }]}>{product.notes}</Text>
          </View>
        </View>
      ) : null}

      {cached?.nutrition ? (
        <View style={styles.section}>
          <SectionHeader title={`Nutrition (per ${cached.nutrition.per})`} />
          <View style={[styles.card, { backgroundColor: theme.colors.surface }, theme.cardShadow]}>
            <NutritionRow label="Calories" value={cached.nutrition.energyKcal} unit="kcal" theme={theme} />
            <NutritionRow label="Protein" value={cached.nutrition.proteins} unit="g" theme={theme} />
            <NutritionRow label="Carbohydrates" value={cached.nutrition.carbohydrates} unit="g" theme={theme} />
            <NutritionRow label="Fat" value={cached.nutrition.fat} unit="g" theme={theme} />
            <NutritionRow label="Sugar" value={cached.nutrition.sugars} unit="g" theme={theme} />
            <NutritionRow label="Salt" value={cached.nutrition.salt} unit="g" theme={theme} last />
            <Text style={[styles.attribution, { color: theme.colors.textMuted }]}>Source: Open Food Facts</Text>
          </View>
        </View>
      ) : null}

      {cached?.ingredients ? (
        <View style={styles.section}>
          <SectionHeader title="Ingredients" />
          <View style={[styles.card, { backgroundColor: theme.colors.surface }, theme.cardShadow]}>
            <Text style={[styles.notes, { color: theme.colors.textSecondary }]}>{cached.ingredients}</Text>
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionHeader title="Actions" />
        {isActive ? (
          <>
            <View style={styles.actionRow}>
              <AppButton title="Consume" icon="checkmark-circle-outline" variant="secondary" onPress={() => setConsumeOpen(true)} style={styles.flex} />
              <AppButton title="Mark wasted" icon="trash-bin-outline" variant="outline" onPress={() => setWasteOpen(true)} style={styles.flex} />
            </View>
            <View style={[styles.actionRow, styles.actionRowSpaced]}>
              <AppButton title="Edit" icon="create-outline" variant="secondary" onPress={() => router.push(`/product/edit?id=${product.id}` as Href)} style={styles.flex} />
              <AppButton title="Delete" icon="trash-outline" variant="danger" onPress={() => setDeleteOpen(true)} style={styles.flex} />
            </View>
          </>
        ) : (
          <View style={styles.actionRow}>
            <AppButton title="Edit" icon="create-outline" variant="secondary" onPress={() => router.push(`/product/edit?id=${product.id}` as Href)} style={styles.flex} />
            <AppButton title="Delete" icon="trash-outline" variant="danger" onPress={() => setDeleteOpen(true)} style={styles.flex} />
          </View>
        )}
      </View>

      {consumeOpen ? (
        <ConsumeSheet
          key={`consume-${product.id}-${product.quantity}`}
          product={product}
          onClose={() => setConsumeOpen(false)}
          onConfirm={(q) => void handleConsume(q)}
        />
      ) : null}
      {wasteOpen ? (
        <WasteSheet
          key={`waste-${product.id}-${product.quantity}`}
          product={product}
          onClose={() => setWasteOpen(false)}
          onConfirm={(q, r) => void handleWaste(q, r)}
        />
      ) : null}
      <ConfirmDialog
        visible={deleteOpen}
        title={`Delete ${product.name}?`}
        message="This removes the product and cancels its reminders. Consumption and waste history are kept. You can undo right after."
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => void handleDelete()}
      />
    </ScrollView>
  );
}

type Theme = ReturnType<typeof useTheme>;

function DetailRow({ label, value, theme, last = false }: { label: string; value: string; theme: Theme; last?: boolean }) {
  return (
    <View style={[styles.detailRow, !last && { borderBottomWidth: 1, borderBottomColor: theme.colors.border }]}>
      <Text style={[styles.detailLabel, { color: theme.colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.detailValue, { color: theme.colors.text }]} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

function NutritionRow({
  label,
  value,
  unit,
  theme,
  last = false,
}: {
  label: string;
  value: number | null;
  unit: string;
  theme: Theme;
  last?: boolean;
}) {
  if (value === null) return null;
  return (
    <View style={[styles.detailRow, !last && { borderBottomWidth: 1, borderBottomColor: theme.colors.border }]}>
      <Text style={[styles.detailLabel, { color: theme.colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.detailValue, { color: theme.colors.text }]}>
        {value} {unit}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center' },
  content: { padding: 16, paddingBottom: 40 },
  headerCard: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 18, padding: 16 },
  headerBody: { flex: 1 },
  name: { fontSize: 19, fontWeight: '800' },
  brand: { fontSize: 14, marginTop: 2 },
  headerMeta: { fontSize: 13, marginTop: 6 },
  section: { marginTop: 18 },
  reminderNote: { fontSize: 12, marginTop: 8, marginLeft: 4 },
  card: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 4 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, gap: 16 },
  detailLabel: { fontSize: 13, fontWeight: '600' },
  detailValue: { fontSize: 14, fontWeight: '700', textAlign: 'right', flexShrink: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  notes: { fontSize: 14, lineHeight: 20, paddingVertical: 10 },
  attribution: { fontSize: 11, marginTop: 4, marginBottom: 8 },
  actionRow: { flexDirection: 'row', gap: 10 },
  actionRowSpaced: { marginTop: 10 },
});
