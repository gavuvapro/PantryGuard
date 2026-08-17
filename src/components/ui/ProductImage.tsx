import { memo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/theme/ThemeProvider';

interface ProductImageProps {
  uri: string | null;
  size?: number;
  rounded?: number;
}

/** expo-image with built-in disk caching, placeholder and broken-URL fallback. */
function ProductImageInner({ uri, size = 56, rounded = 12 }: ProductImageProps) {
  const theme = useTheme();
  const [failed, setFailed] = useState(false);
  const showPlaceholder = !uri || failed;
  return (
    <View
      style={[
        styles.container,
        { width: size, height: size, borderRadius: rounded, backgroundColor: theme.colors.surfaceAlt },
      ]}
    >
      {showPlaceholder ? (
        <Ionicons name="cube-outline" size={size * 0.45} color={theme.colors.textMuted} accessibilityLabel="No product image" />
      ) : (
        <Image
          source={{ uri }}
          style={{ width: size, height: size, borderRadius: rounded }}
          contentFit="cover"
          cachePolicy="disk"
          recyclingKey={uri}
          transition={150}
          onError={() => setFailed(true)}
          accessibilityIgnoresInvertColors
        />
      )}
    </View>
  );
}

export const ProductImage = memo(ProductImageInner);

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
