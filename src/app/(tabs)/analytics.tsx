import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { CategoryBars } from '@/components/charts/CategoryBars';
import { DonutGauge } from '@/components/charts/DonutGauge';
import { MonthlyBars } from '@/components/charts/MonthlyBars';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingState } from '@/components/ui/LoadingState';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StatCard } from '@/components/ui/StatCard';
import { useAnalytics } from '@/hooks/useAnalytics';
import { useSettings } from '@/hooks/settingsContext';
import { useTheme } from '@/theme/ThemeProvider';
import { formatMoney, formatQuantity } from '@/utils/money';

export default function AnalyticsScreen() {
  const theme = useTheme();
  const { settings } = useSettings();
  const { data, loading, error } = useAnalytics();
  const currency = settings.currency;

  if (loading && !data) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <LoadingState message="Crunching your pantry data…" />
      </View>
    );
  }

  if (!data || error) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <EmptyState icon="warning-outline" title="Something went wrong" message="Your pantry data is still safe." />
      </View>
    );
  }

  const hasHistory = data.summary.itemsConsumed > 0 || data.summary.itemsWasted > 0;

  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {!hasHistory ? (
        <EmptyState
          icon="analytics-outline"
          title="Not enough data yet"
          message="Track some products to see your pantry insights. Mark items as consumed or wasted and your trends will appear here."
        />
      ) : null}

      <View style={styles.statsGrid}>
        <StatCard
          label="Money Saved"
          value={formatMoney(data.summary.moneySaved, currency)}
          icon="trending-up-outline"
          accent="success"
          subtitle="Consumed value"
        />
        <StatCard
          label="Money Wasted"
          value={formatMoney(data.summary.moneyWasted, currency)}
          icon="trending-down-outline"
          accent="danger"
          subtitle="Wasted value"
        />
      </View>
      <View style={styles.statsGrid}>
        <StatCard
          label="Items Consumed"
          value={formatQuantity(data.summary.itemsConsumed)}
          icon="checkmark-circle-outline"
          accent="info"
        />
        <StatCard
          label="Items Wasted"
          value={formatQuantity(data.summary.itemsWasted)}
          icon="trash-bin-outline"
          accent="warning"
          subtitle={
            data.summary.wasteRate === null ? undefined : `Waste rate ${(data.summary.wasteRate * 100).toFixed(0)}%`
          }
        />
      </View>

      <View style={styles.section}>
        <SectionHeader title={`Monthly Trends (last ${data.monthly.length} months)`} />
        <View style={[styles.card, { backgroundColor: theme.colors.surface }, theme.cardShadow]}>
          <MonthlyBars data={data.monthly} />
        </View>
      </View>

      {data.wasteByCategory.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title="Waste by Category" />
          <View style={[styles.card, { backgroundColor: theme.colors.surface }, theme.cardShadow]}>
            <CategoryBars data={data.wasteByCategory} currency={currency} />
          </View>
        </View>
      ) : null}

      {data.mostWasted.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title="Most Wasted Products" />
          <View style={[styles.card, { backgroundColor: theme.colors.surface }, theme.cardShadow]}>
            {data.mostWasted.map((item, index) => (
              <View
                key={item.productName}
                style={[
                  styles.mostWastedRow,
                  index < data.mostWasted.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.colors.border },
                ]}
              >
                <Text style={[styles.rank, { color: theme.colors.textMuted }]}>{index + 1}</Text>
                <View style={styles.flex}>
                  <Text style={[styles.mostWastedName, { color: theme.colors.text }]} numberOfLines={1}>
                    {item.productName}
                  </Text>
                  <Text style={[styles.mostWastedMeta, { color: theme.colors.textSecondary }]}>
                    {formatQuantity(item.quantity)} wasted · {formatMoney(item.value, currency)}
                  </Text>
                </View>
                <Ionicons name="trash-bin-outline" size={16} color={theme.colors.textMuted} />
              </View>
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionHeader title="Expiry Performance" />
        <View style={[styles.card, styles.centerCard, { backgroundColor: theme.colors.surface }, theme.cardShadow]}>
          {data.expiryPerformance.consumedShare === null ? (
            <Text style={[styles.emptyPerf, { color: theme.colors.textSecondary }]}>
              Consume or waste items to see your performance.
            </Text>
          ) : (
            <DonutGauge
              fraction={data.expiryPerformance.consumedShare}
              centerValue={`${(data.expiryPerformance.consumedShare * 100).toFixed(0)}%`}
              centerLabel="used in time"
              positiveLabel={`Consumed (${formatQuantity(data.expiryPerformance.consumedItems)})`}
              negativeLabel={`Expired unused (${formatQuantity(data.expiryPerformance.expiredUnusedItems)})`}
            />
          )}
        </View>
      </View>

      <View style={[styles.explainer, { backgroundColor: theme.colors.infoSoft }]}>
        <Ionicons name="information-circle-outline" size={18} color={theme.colors.info} />
        <Text style={[styles.explainerText, { color: theme.colors.textSecondary }]}>
          How we calculate: <Text style={styles.bold}>Money saved</Text> is the estimated value of products you consumed
          based on their recorded purchase price. <Text style={styles.bold}>Money wasted</Text> is the estimated value
          of products marked as wasted. Both are estimates to help you spot trends — not exact financial records.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center' },
  content: { padding: 16, paddingBottom: 40 },
  statsGrid: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  section: { marginTop: 18 },
  card: { borderRadius: 16, padding: 14 },
  centerCard: { alignItems: 'center', paddingVertical: 20 },
  mostWastedRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  rank: { width: 20, fontSize: 14, fontWeight: '800', textAlign: 'center' },
  mostWastedName: { fontSize: 14, fontWeight: '700' },
  mostWastedMeta: { fontSize: 12, marginTop: 1 },
  emptyPerf: { fontSize: 14, textAlign: 'center', paddingVertical: 10 },
  explainer: { flexDirection: 'row', gap: 10, borderRadius: 14, padding: 14, marginTop: 20, alignItems: 'flex-start' },
  explainerText: { flex: 1, fontSize: 12, lineHeight: 18 },
  bold: { fontWeight: '800' },
});
