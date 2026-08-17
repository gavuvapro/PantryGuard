/**
 * Shared add/edit product form. Fully offline; no API calls in here.
 */

import { memo, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { Chip } from '@/components/ui/Chip';
import { DateField } from '@/components/ui/DateField';
import { LOCATIONS, UNITS } from '@/constants/taxonomy';
import { useSettings } from '@/hooks/settingsContext';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { useTheme } from '@/theme/ThemeProvider';
import type { ProductInput } from '@/types/product';
import { addDays, isValidDateString, todayString } from '@/utils/dates';
import { parseDecimal } from '@/utils/money';

export interface ProductFormPrefill {
  name?: string;
  brand?: string | null;
  barcode?: string | null;
  imageUrl?: string | null;
  categoryName?: string | null;
  expiryDate?: string | null;
}

export interface ProductFormInitial extends Partial<ProductInput> {
  tags?: string[];
}

interface ProductFormProps {
  initial: ProductFormInitial;
  submitLabel: string;
  loading?: boolean;
  onSubmit: (input: ProductInput, tags: string[]) => void;
}

const EXPIRY_SHORTCUTS: { label: string; days: number }[] = [
  { label: '+3 days', days: 3 },
  { label: '+1 week', days: 7 },
  { label: '+2 weeks', days: 14 },
  { label: '+1 month', days: 30 },
];

function ProductFormInner({ initial, submitLabel, loading = false, onSubmit }: ProductFormProps) {
  const theme = useTheme();
  const { categories } = useTaxonomy();
  const { settings } = useSettings();

  const [name, setName] = useState(initial.name ?? '');
  const [brand, setBrand] = useState(initial.brand ?? '');
  const [barcode, setBarcode] = useState(initial.barcode ?? '');
  const [categoryId, setCategoryId] = useState<number | null>(initial.categoryId ?? null);
  const [location, setLocation] = useState(initial.location ?? settings.defaultLocation);
  const [quantityText, setQuantityText] = useState(String(initial.quantity ?? 1));
  const [unit, setUnit] = useState(initial.unit ?? 'pieces');
  const [priceText, setPriceText] = useState(
    initial.purchasePrice !== null && initial.purchasePrice !== undefined ? String(initial.purchasePrice) : '',
  );
  const [purchaseDate, setPurchaseDate] = useState<string | null>(initial.purchaseDate ?? todayString());
  const [expiryDate, setExpiryDate] = useState<string | null>(initial.expiryDate ?? null);
  const [notes, setNotes] = useState(initial.notes ?? '');
  const [tags, setTags] = useState<string[]>(initial.tags ?? []);
  const [tagDraft, setTagDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const quantity = parseDecimal(quantityText) ?? 0;
  const price = parseDecimal(priceText);

  const canSubmit = useMemo(
    () => name.trim().length > 0 && quantity > 0 && (priceText.trim() === '' || price !== null),
    [name, quantity, priceText, price],
  );

  const addTag = () => {
    const tag = tagDraft.trim();
    if (tag.length === 0) return;
    if (!tags.some((t) => t.toLowerCase() === tag.toLowerCase())) setTags([...tags, tag]);
    setTagDraft('');
  };

  const submit = () => {
    if (name.trim().length === 0) {
      setError('A product name is required.');
      return;
    }
    if (quantity <= 0) {
      setError('Quantity must be greater than zero.');
      return;
    }
    if (priceText.trim() !== '' && price === null) {
      setError('Price must be a positive number.');
      return;
    }
    if (expiryDate !== null && !isValidDateString(expiryDate)) {
      setError('Expiry date looks invalid.');
      return;
    }
    setError(null);
    onSubmit(
      {
        barcode: barcode.trim().length > 0 ? barcode.trim() : null,
        name: name.trim(),
        brand: brand.trim().length > 0 ? brand.trim() : null,
        imageUrl: initial.imageUrl ?? null,
        categoryId,
        location,
        quantity,
        unit,
        purchasePrice: price,
        currency: initial.currency ?? settings.currency,
        purchaseDate,
        expiryDate,
        notes: notes.trim().length > 0 ? notes.trim() : null,
      },
      tags,
    );
  };

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {initial.imageUrl ? (
        <View style={[styles.prefillBanner, { backgroundColor: theme.colors.infoSoft }]}>
          <Text style={[styles.prefillText, { color: theme.colors.info }]}>
            Product details prefilled from Open Food Facts — review and complete the fields below.
          </Text>
        </View>
      ) : null}

      <AppInput label="Product name *" value={name} onChangeText={setName} placeholder="e.g. Whole milk 1L" autoFocus={!initial.name} />
      <AppInput label="Brand" value={brand} onChangeText={setBrand} placeholder="Optional" />
      <AppInput
        label="Barcode"
        value={barcode}
        onChangeText={setBarcode}
        placeholder="Optional"
        keyboardType="default"
        autoCapitalize="none"
      />

      <Text style={[styles.groupLabel, { color: theme.colors.textSecondary }]}>Category</Text>
      <View style={styles.chips}>
        {categories.map((category) => (
          <Chip
            key={category.id}
            label={category.name}
            icon={category.icon}
            selected={categoryId === category.id}
            onPress={() => setCategoryId(categoryId === category.id ? null : category.id)}
          />
        ))}
      </View>

      <Text style={[styles.groupLabel, { color: theme.colors.textSecondary }]}>Location</Text>
      <View style={styles.chips}>
        {LOCATIONS.map((loc) => (
          <Chip key={loc} label={loc} selected={location === loc} onPress={() => setLocation(loc)} />
        ))}
      </View>

      <View style={styles.row}>
        <View style={styles.flex}>
          <AppInput
            label="Quantity *"
            value={quantityText}
            onChangeText={setQuantityText}
            keyboardType="decimal-pad"
            placeholder="1"
          />
        </View>
        <View style={styles.flex}>
          <AppInput
            label={`Price (${settings.currency})`}
            value={priceText}
            onChangeText={setPriceText}
            keyboardType="decimal-pad"
            placeholder="Optional"
          />
        </View>
      </View>

      <Text style={[styles.groupLabel, { color: theme.colors.textSecondary }]}>Unit</Text>
      <View style={styles.chips}>
        {UNITS.map((u) => (
          <Chip key={u} label={u} selected={unit === u} onPress={() => setUnit(u)} />
        ))}
      </View>

      <DateField label="Purchase date" value={purchaseDate} onChange={setPurchaseDate} optional />

      <DateField label="Expiry date" value={expiryDate} onChange={setExpiryDate} optional placeholder="No expiry date" />
      <View style={[styles.chips, styles.shortcuts]}>
        {EXPIRY_SHORTCUTS.map((shortcut) => (
          <Chip
            key={shortcut.label}
            label={shortcut.label}
            selected={false}
            onPress={() => setExpiryDate(addDays(todayString(), shortcut.days))}
          />
        ))}
      </View>

      <Text style={[styles.groupLabel, { color: theme.colors.textSecondary }]}>Tags</Text>
      <View style={styles.tagsRow}>
        <View style={styles.flex}>
          <AppInput
            value={tagDraft}
            onChangeText={setTagDraft}
            placeholder="Add a tag (e.g. organic)"
            accessibilityLabel="New tag"
          />
        </View>
        <AppButton title="Add" variant="secondary" compact onPress={addTag} disabled={tagDraft.trim().length === 0} />
      </View>
      {tags.length > 0 ? (
        <View style={styles.chips}>
          {tags.map((tag) => (
            <Chip
              key={tag}
              label={tag}
              selected
              onPress={() => undefined}
              onRemove={() => setTags(tags.filter((t) => t !== tag))}
            />
          ))}
        </View>
      ) : null}

      <AppInput label="Notes" value={notes} onChangeText={setNotes} placeholder="Optional notes" multiline />

      {error ? (
        <Text style={[styles.error, { color: theme.colors.danger }]} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}

      <AppButton
        title={submitLabel}
        onPress={submit}
        disabled={!canSubmit}
        loading={loading}
        icon="checkmark"
        style={styles.submit}
      />
    </ScrollView>
  );
}

export const ProductForm = memo(ProductFormInner);

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 48 },
  prefillBanner: { borderRadius: 12, padding: 12, marginBottom: 14 },
  prefillText: { fontSize: 13, fontWeight: '600' },
  groupLabel: { fontSize: 13, fontWeight: '600', marginBottom: 8, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  shortcuts: { marginTop: -4 },
  row: { flexDirection: 'row', gap: 12 },
  tagsRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  error: { fontSize: 13, fontWeight: '600', marginBottom: 12 },
  submit: { marginTop: 8 },
});
