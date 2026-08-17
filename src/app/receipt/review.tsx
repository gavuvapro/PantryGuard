/**
 * Receipt review screen: the user verifies/edits every extracted line before
 * anything is saved. Supports edit names/quantities/prices, removing rows,
 * adding rows, per-row expiry dates and locations.
 */

import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { AppButton } from '@/components/ui/AppButton';
import { Chip } from '@/components/ui/Chip';
import { DateField } from '@/components/ui/DateField';
import { LOCATIONS } from '@/constants/taxonomy';
import { useDb } from '@/database/dbContext';
import * as productRepository from '@/database/repositories/productRepository';
import { useSettings } from '@/hooks/settingsContext';
import { useToast } from '@/hooks/useToast';
import { scheduleForProduct } from '@/services/notifications/notificationService';
import { useTheme } from '@/theme/ThemeProvider';
import type { RawReceiptItem, ReceiptReviewItem } from '@/types/receipt';
import { todayString } from '@/utils/dates';
import { formatQuantity, parseDecimal } from '@/utils/money';

function toReviewItems(raw: RawReceiptItem[], defaultLocation: string): ReceiptReviewItem[] {
  return raw.map((item, index) => ({
    id: `r${index}`,
    name: item.name,
    quantity: item.quantity,
    price: item.price,
    selected: true,
    expiryDate: null,
    location: defaultLocation,
  }));
}

export default function ReceiptReviewScreen() {
  const theme = useTheme();
  const router = useRouter();
  const db = useDb();
  const { settings } = useSettings();
  const { showToast } = useToast();
  const params = useLocalSearchParams<{ imageUri?: string; status?: string; reason?: string; items?: string }>();

  const parsedItems = useMemo<RawReceiptItem[]>(() => {
    try {
      const raw: unknown = JSON.parse(params.items ?? '[]');
      if (!Array.isArray(raw)) return [];
      return raw
        .filter((e): e is Record<string, unknown> => typeof e === 'object' && e !== null)
        .map((e) => ({
          name: typeof e.name === 'string' ? e.name : '',
          quantity: typeof e.quantity === 'number' && e.quantity > 0 ? e.quantity : 1,
          price: typeof e.price === 'number' ? e.price : null,
        }))
        .filter((e) => e.name.length > 0);
    } catch {
      return [];
    }
  }, [params.items]);

  const [items, setItems] = useState<ReceiptReviewItem[]>(() => toReviewItems(parsedItems, settings.defaultLocation));
  const counter = useRef(parsedItems.length);
  const [saving, setSaving] = useState(false);

  const selectedCount = items.filter((i) => i.selected).length;
  const ocrFailed = params.status === 'unavailable' || params.status === 'failed';

  const updateItem = useCallback((id: string, patch: Partial<ReceiptReviewItem>) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const addRow = useCallback(() => {
    counter.current += 1;
    setItems((prev) => [
      ...prev,
      {
        id: `m${counter.current}`,
        name: '',
        quantity: 1,
        price: null,
        selected: true,
        expiryDate: null,
        location: settings.defaultLocation,
      },
    ]);
  }, [settings.defaultLocation]);

  const save = useCallback(async () => {
    if (saving) return;
    const valid = items.filter((i) => i.selected && i.name.trim().length > 0 && i.quantity > 0);
    if (valid.length === 0) {
      showToast('Select at least one item with a name and quantity.', { type: 'error' });
      return;
    }
    setSaving(true);
    try {
      for (const item of valid) {
        const id = await productRepository.createProduct(db, {
          barcode: null,
          name: item.name.trim(),
          brand: null,
          imageUrl: null,
          categoryId: null,
          location: item.location,
          quantity: item.quantity,
          unit: 'pieces',
          purchasePrice: item.price,
          currency: settings.currency,
          purchaseDate: todayString(),
          expiryDate: item.expiryDate,
          notes: null,
        });
        if (item.expiryDate) {
          await scheduleForProduct(db, { id, name: item.name.trim(), expiryDate: item.expiryDate }, settings);
        }
      }
      showToast(`${valid.length} ${valid.length === 1 ? 'item' : 'items'} added to your pantry`);
      router.replace('/(tabs)/pantry' as Href);
    } catch {
      showToast("Couldn't save the receipt items. Please try again.", { type: 'error' });
      setSaving(false);
    }
  }, [db, items, router, saving, settings, showToast]);

  return (
    <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
      {ocrFailed ? (
        <View style={[styles.infoBanner, { backgroundColor: theme.colors.infoSoft }]}>
          <Ionicons name="information-circle-outline" size={18} color={theme.colors.info} />
          <Text style={[styles.infoText, { color: theme.colors.textSecondary }]}>
            {params.reason ?? 'Enter the receipt items manually below.'}
          </Text>
        </View>
      ) : null}

      {params.imageUri ? (
        <View style={styles.thumbRow}>
          <Image source={{ uri: params.imageUri }} style={styles.thumb} contentFit="cover" accessibilityLabel="Captured receipt" />
          <Text style={[styles.thumbCaption, { color: theme.colors.textMuted }]}>
            Review against your receipt — nothing is saved until you confirm.
          </Text>
        </View>
      ) : null}

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item, index }) => (
          <View
            style={[
              styles.row,
              { backgroundColor: theme.colors.surface, opacity: item.selected ? 1 : 0.55 },
              theme.cardShadow,
            ]}
          >
            <View style={styles.rowHeader}>
              <Pressable
                onPress={() => updateItem(item.id, { selected: !item.selected })}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: item.selected }}
                accessibilityLabel={`Include ${item.name || `row ${index + 1}`}`}
                hitSlop={8}
              >
                <Ionicons
                  name={item.selected ? 'checkbox' : 'square-outline'}
                  size={24}
                  color={item.selected ? theme.colors.primary : theme.colors.textMuted}
                />
              </Pressable>
              <TextInput
                value={item.name}
                onChangeText={(text) => updateItem(item.id, { name: text })}
                placeholder="Product name"
                placeholderTextColor={theme.colors.textMuted}
                style={[styles.nameInput, { color: theme.colors.text, borderColor: theme.colors.border }]}
                accessibilityLabel={`Product name row ${index + 1}`}
              />
              <Pressable
                onPress={() => removeItem(item.id)}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${item.name || `row ${index + 1}`}`}
                hitSlop={8}
              >
                <Ionicons name="trash-outline" size={18} color={theme.colors.danger} />
              </Pressable>
            </View>
            <View style={styles.rowFields}>
              <View style={styles.field}>
                <Text style={[styles.fieldLabel, { color: theme.colors.textMuted }]}>Qty</Text>
                <TextInput
                  value={String(item.quantity)}
                  onChangeText={(text) => updateItem(item.id, { quantity: parseDecimal(text) ?? item.quantity })}
                  keyboardType="decimal-pad"
                  style={[styles.smallInput, { color: theme.colors.text, borderColor: theme.colors.border }]}
                  accessibilityLabel={`Quantity row ${index + 1}`}
                />
              </View>
              <View style={styles.field}>
                <Text style={[styles.fieldLabel, { color: theme.colors.textMuted }]}>Price ({settings.currency})</Text>
                <TextInput
                  value={item.price === null ? '' : String(item.price)}
                  onChangeText={(text) => updateItem(item.id, { price: parseDecimal(text) })}
                  keyboardType="decimal-pad"
                  placeholder="—"
                  placeholderTextColor={theme.colors.textMuted}
                  style={[styles.smallInput, { color: theme.colors.text, borderColor: theme.colors.border }]}
                  accessibilityLabel={`Price row ${index + 1}`}
                />
              </View>
            </View>
            <View style={styles.chipsRow}>
              {LOCATIONS.map((loc) => (
                <Chip key={loc} label={loc} selected={item.location === loc} onPress={() => updateItem(item.id, { location: loc })} />
              ))}
            </View>
            <DateField
              label="Expiry date (optional)"
              value={item.expiryDate}
              onChange={(value) => updateItem(item.id, { expiryDate: value })}
              optional
              placeholder="No expiry"
            />
          </View>
        )}
        ListFooterComponent={
          <View style={styles.footer}>
            <AppButton title="Add a row" variant="outline" icon="add" onPress={addRow} />
            <Text style={[styles.summary, { color: theme.colors.textSecondary }]}>
              {selectedCount} of {items.length} rows selected · quantities like {formatQuantity(0.5)} are supported
            </Text>
            <AppButton
              title={`Save ${selectedCount} ${selectedCount === 1 ? 'item' : 'items'} to pantry`}
              icon="checkmark"
              onPress={() => void save()}
              disabled={selectedCount === 0}
              loading={saving}
            />
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  infoBanner: { flexDirection: 'row', gap: 8, margin: 16, marginBottom: 4, padding: 12, borderRadius: 12, alignItems: 'flex-start' },
  infoText: { flex: 1, fontSize: 13, lineHeight: 18 },
  thumbRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, marginTop: 10 },
  thumb: { width: 56, height: 72, borderRadius: 10 },
  thumbCaption: { flex: 1, fontSize: 12, lineHeight: 17 },
  list: { padding: 16, paddingBottom: 40 },
  row: { borderRadius: 14, padding: 12, marginBottom: 12 },
  rowHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  nameInput: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 15,
    fontWeight: '600',
  },
  rowFields: { flexDirection: 'row', gap: 10, marginTop: 10 },
  field: { flex: 1 },
  fieldLabel: { fontSize: 11, fontWeight: '700', marginBottom: 4 },
  smallInput: { borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontSize: 15 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  footer: { gap: 10, marginTop: 6 },
  summary: { fontSize: 12, textAlign: 'center' },
});
