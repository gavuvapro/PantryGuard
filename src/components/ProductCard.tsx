import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ProductImage } from '@/components/ui/ProductImage';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useTheme } from '@/theme/ThemeProvider';
import type { PantryProduct } from '@/types/product';
import { formatDisplayDate } from '@/utils/dates';
import { formatQuantity } from '@/utils/money';

interface ProductCardProps {
  product: PantryProduct;
  onPress: (id: number) => void;
}

function ProductCardInner({ product, onPress }: ProductCardProps) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={() => onPress(product.id)}
      accessibilityRole="button"
      accessibilityLabel={`${product.name}, ${formatQuantity(product.quantity)} ${product.unit}, ${product.location}`}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.colors.surface, opacity: pressed ? 0.92 : 1 },
        theme.cardShadow,
      ]}
    >
      <ProductImage uri={product.imageUrl} size={56} />
      <View style={styles.body}>
        <Text style={[styles.name, { color: theme.colors.text }]} numberOfLines={1}>
          {product.name}
        </Text>
        <Text style={[styles.meta, { color: theme.colors.textSecondary }]} numberOfLines={1}>
          {formatQuantity(product.quantity)} {product.unit} · {product.location}
          {product.categoryName ? ` · ${product.categoryName}` : ''}
        </Text>
        <Text style={[styles.meta, { color: theme.colors.textMuted }]} numberOfLines={1}>
          {product.expiryDate ? `Expires ${formatDisplayDate(product.expiryDate)}` : 'No expiry date'}
        </Text>
      </View>
      <StatusBadge status={product.statusComputed} compact />
    </Pressable>
  );
}

export const ProductCard = memo(
  ProductCardInner,
  (prev, next) =>
    prev.product === next.product && prev.onPress === next.onPress,
);

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    padding: 12,
    marginBottom: 10,
  },
  body: { flex: 1, gap: 2 },
  name: { fontSize: 15, fontWeight: '700' },
  meta: { fontSize: 12 },
});
