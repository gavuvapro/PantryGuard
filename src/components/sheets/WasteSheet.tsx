/** Bottom sheet for recording waste with quantity + reason. */

import { memo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { Chip } from '@/components/ui/Chip';
import { Sheet } from '@/components/ui/Sheet';
import { WASTE_REASONS } from '@/constants/taxonomy';
import { useSettings } from '@/hooks/settingsContext';
import { useTheme } from '@/theme/ThemeProvider';
import type { PantryProduct } from '@/types/product';
import { formatMoney, formatQuantity, parseDecimal } from '@/utils/money';

interface WasteSheetProps {
  /** Sheet content is only mounted while open (keyed by product) so form state initializes from props. */
  product: PantryProduct;
  onClose: () => void;
  onConfirm: (quantity: number, reason: string) => void;
}

function unitValue(product: PantryProduct): number | null {
  if (product.unitValue !== null) return product.unitValue;
  if (product.purchasePrice === null || product.quantity <= 0) return null;
  return product.purchasePrice / product.quantity;
}

function WasteSheetInner({ product, onClose, onConfirm }: WasteSheetProps) {
  const theme = useTheme();
  const { settings } = useSettings();
  const [text, setText] = useState(() => formatQuantity(product.quantity));
  const [reason, setReason] = useState<string>(() =>
    product.statusComputed === 'expired' ? 'Expired' : WASTE_REASONS[0],
  );

  const quantity = parseDecimal(text) ?? 0;
  const clamped = Math.min(quantity, product.quantity);
  const value = unitValue(product);
  const estLoss = value === null ? null : value * clamped;
  const valid = clamped > 0;

  return (
    <Sheet visible onClose={onClose} title={`Mark ${product.name} as wasted`}>
      <Text style={[styles.meta, { color: theme.colors.textSecondary }]}>
        Current quantity: {formatQuantity(product.quantity)} {product.unit}
      </Text>
      <AppInput
        label={`Quantity wasted (${product.unit})`}
        value={text}
        onChangeText={setText}
        keyboardType="decimal-pad"
        autoFocus
      />
      <Text style={[styles.groupLabel, { color: theme.colors.textSecondary }]}>Reason</Text>
      <View style={styles.chips}>
        {WASTE_REASONS.map((r) => (
          <Chip key={r} label={r} selected={reason === r} onPress={() => setReason(r)} />
        ))}
      </View>
      {estLoss !== null ? (
        <Text style={[styles.loss, { color: theme.colors.danger }]}>
          Estimated loss: {formatMoney(estLoss, settings.currency)}
        </Text>
      ) : null}
      <AppButton title="Mark as wasted" variant="danger" onPress={() => onConfirm(clamped, reason)} disabled={!valid} />
      <Text style={[styles.note, { color: theme.colors.textMuted }]}>
        The waste record is kept for your analytics and cannot be deleted.
      </Text>
    </Sheet>
  );
}

export const WasteSheet = memo(WasteSheetInner);

const styles = StyleSheet.create({
  meta: { fontSize: 14, marginBottom: 8 },
  groupLabel: { fontSize: 13, fontWeight: '600', marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  loss: { fontSize: 15, fontWeight: '800', marginBottom: 14 },
  note: { fontSize: 12, marginTop: 12 },
});
