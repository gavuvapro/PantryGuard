/** Shown when scanning a barcode that already exists in the pantry. */

import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { Sheet } from '@/components/ui/Sheet';
import { useTheme } from '@/theme/ThemeProvider';
import type { PantryProduct } from '@/types/product';
import { formatDisplayDate } from '@/utils/dates';
import { formatQuantity } from '@/utils/money';

interface DuplicateSheetProps {
  visible: boolean;
  existing: PantryProduct[];
  productName: string;
  onClose: () => void;
  onAddQuantity: (productId: number) => void;
  onCreateSeparate: () => void;
}

function DuplicateSheetInner({ visible, existing, productName, onClose, onAddQuantity, onCreateSeparate }: DuplicateSheetProps) {
  const theme = useTheme();
  if (existing.length === 0) return null;
  const first = existing[0];

  return (
    <Sheet visible={visible} onClose={onClose} title="This product is already in your pantry">
      <View style={[styles.summary, { backgroundColor: theme.colors.surfaceAlt }]}>
        <Text style={[styles.name, { color: theme.colors.text }]} numberOfLines={1}>
          {first.name}
        </Text>
        <Text style={[styles.meta, { color: theme.colors.textSecondary }]}>
          Existing quantity: {formatQuantity(first.quantity)} {first.unit}
        </Text>
        <Text style={[styles.meta, { color: theme.colors.textSecondary }]}>
          Expiry: {first.expiryDate ? formatDisplayDate(first.expiryDate) : '—'}
        </Text>
        {existing.length > 1 ? (
          <Text style={[styles.meta, { color: theme.colors.textMuted }]}>
            + {existing.length - 1} more {existing.length - 1 === 1 ? 'entry' : 'entries'} of {productName}
          </Text>
        ) : null}
      </View>
      <Text style={[styles.question, { color: theme.colors.textSecondary }]}>What would you like to do?</Text>
      <View style={styles.actions}>
        <AppButton
          title={`Add another quantity to existing (+1 ${first.unit})`}
          icon="add"
          onPress={() => onAddQuantity(first.id)}
        />
        <AppButton title="Create separate item" variant="secondary" icon="copy-outline" onPress={onCreateSeparate} />
        <AppButton title="Cancel" variant="ghost" onPress={onClose} />
      </View>
    </Sheet>
  );
}

export const DuplicateSheet = memo(DuplicateSheetInner);

const styles = StyleSheet.create({
  summary: { borderRadius: 14, padding: 14, marginBottom: 14, gap: 2 },
  name: { fontSize: 16, fontWeight: '800', marginBottom: 4 },
  meta: { fontSize: 13 },
  question: { fontSize: 14, fontWeight: '600', marginBottom: 12 },
  actions: { gap: 10 },
});
