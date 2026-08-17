/** First-launch onboarding (4 slides). Notification permission is requested
 *  in context on the final slide, never silently at startup. */

import { useCallback, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, type ListRenderItemInfo } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';

import { AppButton } from '@/components/ui/AppButton';
import { useSettings } from '@/hooks/settingsContext';
import { useToast } from '@/hooks/useToast';
import { ensurePermissions } from '@/services/notifications/notificationService';
import { useTheme } from '@/theme/ThemeProvider';

interface Slide {
  icon: string;
  title: string;
  body: string;
}

const SLIDES: Slide[] = [
  {
    icon: 'basket-outline',
    title: 'Welcome to PantryGuard',
    body: "Never forget what's hiding in your pantry. Know exactly what you have and where it is.",
  },
  {
    icon: 'time-outline',
    title: 'Track expiry dates',
    body: 'Get gentle local reminders before food expires — 3 days before, 1 day before, or on the day. You choose.',
  },
  {
    icon: 'barcode-outline',
    title: 'Scan products instantly',
    body: 'Scan any barcode to fetch product details from Open Food Facts, or scan receipts to add many items at once.',
  },
  {
    icon: 'leaf-outline',
    title: 'Reduce waste, save money',
    body: 'See what you consume and waste over time, and how much money you save by using food before it expires.',
  },
];

export default function OnboardingScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { update } = useSettings();
  const { showToast } = useToast();
  const [index, setIndex] = useState(0);
  const [asking, setAsking] = useState(false);
  const listRef = useRef<FlatList<Slide>>(null);
  const [viewportWidth, setViewportWidth] = useState(0);

  const finish = useCallback(
    async (askForNotifications: boolean) => {
      if (asking) return;
      setAsking(true);
      try {
        if (askForNotifications) {
          const result = await ensurePermissions();
          if (result === 'granted') showToast('Expiry reminders enabled');
          else if (result === 'blocked') {
            showToast('Notifications are blocked — enable them later in Settings.', { type: 'info' });
          } else {
            showToast('No problem — you can enable reminders later in Settings.', { type: 'info' });
          }
        }
        await update({ onboardingComplete: true });
        router.replace('/(tabs)' as Href);
      } finally {
        setAsking(false);
      }
    },
    [asking, router, showToast, update],
  );

  const renderItem = ({ item }: ListRenderItemInfo<Slide>) => (
    <View style={[styles.slide, { width: viewportWidth }]}>
      <View style={[styles.iconWrap, { backgroundColor: theme.colors.primarySoft }]}>
        <Ionicons name={item.icon as never} size={52} color={theme.colors.primary} />
      </View>
      <Text style={[styles.title, { color: theme.colors.text }]}>{item.title}</Text>
      <Text style={[styles.body, { color: theme.colors.textSecondary }]}>{item.body}</Text>
    </View>
  );

  const isLast = index === SLIDES.length - 1;

  return (
    <View
      style={[styles.flex, { backgroundColor: theme.colors.background }]}
      onLayout={(e) => setViewportWidth(e.nativeEvent.layout.width)}
    >
      <View style={styles.skipRow}>
        {!isLast ? (
          <Pressable onPress={() => void finish(false)} accessibilityRole="button" accessibilityLabel="Skip onboarding" hitSlop={10}>
            <Text style={[styles.skip, { color: theme.colors.textMuted }]}>Skip</Text>
          </Pressable>
        ) : null}
      </View>

      {viewportWidth > 0 ? (
        <FlatList
          ref={listRef}
          data={SLIDES}
          renderItem={renderItem}
          keyExtractor={(s) => s.title}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / viewportWidth))}
          getItemLayout={(_, i) => ({ length: viewportWidth, offset: viewportWidth * i, index: i })}
        />
      ) : null}

      <View style={styles.dots}>
        {SLIDES.map((s, i) => (
          <View
            key={s.title}
            style={[styles.dot, { backgroundColor: i === index ? theme.colors.primary : theme.colors.border }]}
            accessibilityLabel={`Page ${i + 1} of ${SLIDES.length}${i === index ? ', current' : ''}`}
          />
        ))}
      </View>

      <View style={styles.footer}>
        {isLast ? (
          <>
            <AppButton
              title="Enable expiry reminders"
              icon="notifications-outline"
              onPress={() => void finish(true)}
              loading={asking}
            />
            <AppButton
              title="Get Started without reminders"
              variant="ghost"
              onPress={() => void finish(false)}
              disabled={asking}
              style={styles.footerGap}
            />
          </>
        ) : (
          <AppButton
            title="Next"
            icon="arrow-forward"
            onPress={() => {
              const next = Math.min(index + 1, SLIDES.length - 1);
              listRef.current?.scrollToIndex({ index: next, animated: true });
              setIndex(next);
            }}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  skipRow: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 20, paddingTop: 58, minHeight: 30 },
  skip: { fontSize: 15, fontWeight: '700' },
  slide: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 36 },
  iconWrap: { width: 120, height: 120, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginBottom: 28 },
  title: { fontSize: 24, fontWeight: '800', textAlign: 'center' },
  body: { fontSize: 15, lineHeight: 23, textAlign: 'center', marginTop: 14 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 20 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  footer: { paddingHorizontal: 24, paddingBottom: 44 },
  footerGap: { marginTop: 8 },
});
