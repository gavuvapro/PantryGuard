/** Bottom sheet for recording consumption (all or partial). */

import { memo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { Sheet } from '@/components/ui/Sheet';
import { useSettings } from '@/hooks/settingsContext';
import { useTheme } from '@/theme/ThemeProvider';
import type { PantryProduct } from '@/types/product';
import { formatMoney, formatQuantity, parseDecimal } from '@/utils/money';

interface ConsumeSheetProps {
  /** Sheet content is only mounted while open (keyed by product) so form state initializes from props. */
  product: PantryProduct;
  onClose: () => void;
  onConfirm: (quantity: number) => void;
}

function unitValue(product: PantryProduct): number | null {
  if (product.unitValue !== null) return product.unitValue;
  if (product.purchasePrice === null || product.quantity <= 0) return null;
  return product.purchasePrice / product.quantity;
}

function ConsumeSheetInner({ product, onClose, onConfirm }: ConsumeSheetProps) {
  const theme = useTheme();
  const { settings } = useSettings();
  const [text, setText] = useState(() => formatQuantity(product.quantity));

  const quantity = parseDecimal(text) ?? 0;
  const clamped = Math.min(quantity, product.quantity);
  const remaining = Math.max(0, product.quantity - clamped);
  const value = unitValue(product);
  const estValue = value === null ? null : value * clamped;
  const valid = clamped > 0;

  return (
    <Sheet visible onClose={onClose} title={`Consume ${product.name}`}>
      <Text style={[styles.meta, { color: theme.colors.textSecondary }]}>
        Current quantity: {formatQuantity(product.quantity)} {product.unit}
      </Text>
      <View style={styles.inputRow}>
        <View style={styles.flex}>
          <AppInput
            label={`Amount to consume (${product.unit})`}
            value={text}
            onChangeText={setText}
            keyboardType="decimal-pad"
            autoFocus
          />
        </View>
      </View>
      <Text style={[styles.meta, { color: theme.colors.textSecondary }]}>
        Remaining after: {formatQuantity(remaining)} {product.unit}
      </Text>
      {estValue !== null ? (
        <Text style={[styles.meta, { color: theme.colors.textSecondary }]}>
          Value consumed: {formatMoney(estValue, settings.currency)} (counted as money saved)
        </Text>
      ) : null}
      <View style={styles.actions}>
        <AppButton
          title={`Consume all (${formatQuantity(product.quantity)})`}
          variant="secondary"
          onPress={() => onConfirm(product.quantity)}
          style={styles.flex}
        />
        <AppButton title="Consume" onPress={() => onConfirm(clamped)} disabled={!valid} style={styles.flex} />
      </View>
    </Sheet>
  );
}

export const ConsumeSheet = memo(ConsumeSheetInner);

const styles = StyleSheet.create({
  meta: { fontSize: 14, marginBottom: 8 },
  inputRow: { flexDirection: 'row' },
  flex: { flex: 1 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
});
