import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Redirect, useRouter, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { AppButton } from '@/components/ui/AppButton';
import { LoadingState } from '@/components/ui/LoadingState';
import { ProductCard } from '@/components/ProductCard';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StatCard } from '@/components/ui/StatCard';
import { useDashboard } from '@/hooks/useDashboard';
import { useSettings } from '@/hooks/settingsContext';
import { useTheme } from '@/theme/ThemeProvider';
import { formatDisplayDate } from '@/utils/dates';
import { formatMoney, formatQuantity } from '@/utils/money';

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

const ACTIVITY_ICONS: Record<string, { icon: string; color: 'success' | 'info' | 'danger' }> = {
  added: { icon: 'add-circle-outline', color: 'success' },
  consumed: { icon: 'checkmark-circle-outline', color: 'info' },
  wasted: { icon: 'trash-bin-outline', color: 'danger' },
};

export default function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { settings, loaded } = useSettings();
  const { stats, expiring, activity, loading, refreshing, error, refresh } = useDashboard();

  if (loaded && !settings.onboardingComplete) {
    return <Redirect href="/onboarding" />;
  }

  const currency = settings.currency;
  const isEmpty = !loading && !error && stats.totalItems === 0 && activity.length === 0;
  const loadFailed = !loading && !!error && stats.totalItems === 0 && activity.length === 0;

  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.colors.primary} />
      }
    >
      <Text style={[styles.greeting, { color: theme.colors.text }]}>{greeting()} 👋</Text>
      <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>Your pantry at a glance</Text>

      {loading && stats.totalItems === 0 ? <LoadingState message="Loading your pantry…" /> : null}

      {loadFailed ? (
        <ErrorState title="Couldn't load your pantry" message={error ?? 'Something went wrong.'} onRetry={refresh} />
      ) : null}

      {!loading && !loadFailed && isEmpty ? (
        <EmptyState
          icon="basket-outline"
          title="Your pantry is empty"
          message="Start by scanning a barcode or adding your first item. Everything works offline."
        >
          <AppButton title="Scan your first product" icon="barcode-outline" onPress={() => router.push('/scanner/barcode')} />
          <AppButton title="Add manually" variant="secondary" icon="create-outline" onPress={() => router.push('/product/add')} />
        </EmptyState>
      ) : (
        <>
          <View style={styles.statsGrid}>
            <StatCard label="Total Items" value={String(stats.totalItems)} icon="basket-outline" accent="primary" />
            <StatCard label="Expiring Soon" value={String(stats.expiringSoon)} icon="time-outline" accent="warning" />
          </View>
          <View style={styles.statsGrid}>
            <StatCard label="Expired" value={String(stats.expired)} icon="alert-circle-outline" accent="danger" />
            <StatCard
              label="Value at Risk"
              value={formatMoney(stats.valueAtRisk, currency)}
              icon="cash-outline"
              accent="info"
              subtitle={`Total ${formatMoney(stats.totalValue, currency)}`}
            />
          </View>

          <View style={styles.section}>
            <SectionHeader
              title="Expiring Soon"
              actionLabel="View all"
              onAction={() => router.push('/(tabs)/pantry?status=expiring-soon' as Href)}
            />
            {expiring.length === 0 ? (
              <View style={[styles.allClear, { backgroundColor: theme.colors.successSoft }]}>
                <Ionicons name="checkmark-circle" size={22} color={theme.colors.success} />
                <View style={styles.allClearText}>
                  <Text style={[styles.allClearTitle, { color: theme.colors.success }]}>You’re all clear!</Text>
                  <Text style={[styles.allClearSub, { color: theme.colors.textSecondary }]}>
                    Nothing is expiring soon.
                  </Text>
                </View>
              </View>
            ) : (
              expiring.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onPress={(id) => router.push(`/product/${id}` as Href)}
                />
              ))
            )}
          </View>

          <View style={styles.section}>
            <SectionHeader title="Quick Actions" />
            <View style={styles.actionsRow}>
              <QuickAction
                icon="barcode-outline"
                label="Scan Barcode"
                onPress={() => router.push('/scanner/barcode')}
              />
              <QuickAction
                icon="receipt-outline"
                label="Scan Receipt"
                onPress={() => router.push('/scanner/receipt')}
              />
              <QuickAction icon="add-circle-outline" label="Add Product" onPress={() => router.push('/product/add')} />
            </View>
          </View>

          {activity.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title="Recent Activity" />
              <View style={[styles.activityCard, { backgroundColor: theme.colors.surface }, theme.cardShadow]}>
                {activity.map((item, index) => {
                  const meta = ACTIVITY_ICONS[item.kind] ?? ACTIVITY_ICONS.added;
                  const accentColor =
                    meta.color === 'success'
                      ? theme.colors.success
                      : meta.color === 'info'
                        ? theme.colors.info
                        : theme.colors.danger;
                  return (
                    <View
                      key={`${item.kind}-${item.at}-${index}`}
                      style={[
                        styles.activityRow,
                        index < activity.length - 1 && { borderBottomColor: theme.colors.border, borderBottomWidth: 1 },
                      ]}
                      accessibilityLabel={`${item.name} ${item.kind}`}
                    >
                      <Ionicons name={meta.icon as never} size={20} color={accentColor} />
                      <View style={styles.activityBody}>
                        <Text style={[styles.activityName, { color: theme.colors.text }]} numberOfLines={1}>
                          {item.name}
                        </Text>
                        <Text style={[styles.activityMeta, { color: theme.colors.textMuted }]}>
                          {item.kind === 'added' ? 'Added' : item.kind === 'consumed' ? 'Consumed' : 'Wasted'}
                          {item.quantity !== null ? ` · ${formatQuantity(item.quantity)}${item.unit ? ` ${item.unit}` : ''}` : ''}
                          {' · '}
                          {formatDisplayDate(item.at.slice(0, 10))}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

function QuickAction({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.actionCard,
        { backgroundColor: theme.colors.surface, opacity: pressed ? 0.85 : 1 },
        theme.cardShadow,
      ]}
    >
      <Ionicons name={icon as never} size={26} color={theme.colors.primary} />
      <Text style={[styles.actionLabel, { color: theme.colors.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  greeting: { fontSize: 26, fontWeight: '800' },
  subtitle: { fontSize: 15, marginTop: 2, marginBottom: 18 },
  statsGrid: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  section: { marginTop: 18 },
  allClear: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, padding: 14 },
  allClearText: { flex: 1 },
  allClearTitle: { fontSize: 15, fontWeight: '800' },
  allClearSub: { fontSize: 13 },
  actionsRow: { flexDirection: 'row', gap: 10 },
  actionCard: { flex: 1, borderRadius: 16, padding: 14, alignItems: 'flex-start', gap: 8, minHeight: 96 },
  actionLabel: { fontSize: 13, fontWeight: '700' },
  activityCard: { borderRadius: 16, paddingHorizontal: 14 },
  activityRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  activityBody: { flex: 1 },
  activityName: { fontSize: 14, fontWeight: '700' },
  activityMeta: { fontSize: 12, marginTop: 1 },
});
