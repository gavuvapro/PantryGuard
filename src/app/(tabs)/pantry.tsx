import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { EmptyState } from '@/components/ui/EmptyState';
import { AppButton } from '@/components/ui/AppButton';
import { Chip } from '@/components/ui/Chip';
import { LoadingState } from '@/components/ui/LoadingState';
import { ProductCard } from '@/components/ProductCard';
import { SearchBar } from '@/components/ui/SearchBar';
import { Sheet } from '@/components/ui/Sheet';
import { LOCATIONS } from '@/constants/taxonomy';
import { PANTRY_PAGE_SIZE } from '@/constants/config';
import { useProducts } from '@/hooks/useProducts';
import { useTaxonomy } from '@/hooks/useTaxonomy';
import { useTheme } from '@/theme/ThemeProvider';
import type { PantryProduct, ProductFilter, ProductStatus, SortOption } from '@/types/product';
import { DEFAULT_FILTER } from '@/types/product';
import { STATUS_LABELS } from '@/utils/status';

const STATUS_OPTIONS: (ProductStatus | null)[] = [null, 'fresh', 'expiring-soon', 'expired', 'consumed', 'wasted'];
const SORT_OPTIONS: { key: SortOption; label: string }[] = [
  { key: 'expiry', label: 'Expiry date' },
  { key: 'recent', label: 'Recently added' },
  { key: 'name', label: 'Name' },
  { key: 'price', label: 'Price' },
];

export default function PantryScreen() {
  const theme = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ status?: string }>();
  const { categories } = useTaxonomy();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProductStatus | null>(
    params.status && params.status in STATUS_LABELS ? (params.status as ProductStatus) : null,
  );
  const [locationFilter, setLocationFilter] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<number | null>(null);
  const [sort, setSort] = useState<SortOption>('expiry');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const filter = useMemo<ProductFilter>(
    () => ({ ...DEFAULT_FILTER, search, status: statusFilter, location: locationFilter, categoryId: categoryFilter, sort }),
    [search, statusFilter, locationFilter, categoryFilter, sort],
  );

  const { items, total, loading, loadingMore, refreshing, error, loadMore, refresh } = useProducts(filter, PANTRY_PAGE_SIZE);

  // Keep the status filter in sync with navigation params (e.g. Home → "View all"
  // expiring soon). Params are only read once by the initializer above, so a later
  // navigation to the same tab with a new status would otherwise be ignored.
  useEffect(() => {
    if (params.status && params.status in STATUS_LABELS) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional param → state sync (no IO)
      setStatusFilter(params.status as ProductStatus);
    }
  }, [params.status]);

  const onOpenProduct = useCallback((id: number) => router.push(`/product/${id}` as Href), [router]);

  const activeFilterCount =
    (locationFilter ? 1 : 0) + (categoryFilter !== null ? 1 : 0) + (statusFilter ? 1 : 0) + (sort !== 'expiry' ? 1 : 0);

  const renderItem = useCallback(
    ({ item }: { item: PantryProduct }) => <ProductCard product={item} onPress={onOpenProduct} />,
    [onOpenProduct],
  );

  return (
    <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
      <View style={styles.header}>
        <View style={styles.searchRow}>
          <View style={styles.flex}>
            <SearchBar value={search} onChangeText={setSearch} />
          </View>
          <Pressable
            onPress={() => setFiltersOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`Filters${activeFilterCount > 0 ? `, ${activeFilterCount} active` : ''}`}
            style={[styles.filterButton, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
          >
            <Ionicons name="options-outline" size={20} color={theme.colors.primary} />
            {activeFilterCount > 0 ? (
              <View style={[styles.filterDot, { backgroundColor: theme.colors.primary }]}>
                <Text style={styles.filterDotText}>{activeFilterCount}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>

        <FlatList
          horizontal
          data={STATUS_OPTIONS}
          keyExtractor={(s) => s ?? 'all'}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.statusChips}
          renderItem={({ item }) => (
            <Chip
              label={item === null ? 'All' : STATUS_LABELS[item]}
              selected={statusFilter === item}
              onPress={() => setStatusFilter(item)}
            />
          )}
        />
      </View>

      {loading && items.length === 0 ? (
        <LoadingState message="Loading pantry…" />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          onEndReachedThreshold={0.4}
          onEndReached={loadMore}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.colors.primary} />}
          ListEmptyComponent={
            error ? (
              <EmptyState icon="warning-outline" title="Couldn't load pantry" message={error}>
                <AppButton title="Try again" variant="secondary" onPress={refresh} />
              </EmptyState>
            ) : search || activeFilterCount > 0 ? (
              <EmptyState
                icon="search-outline"
                title="No matching products"
                message="Try a different search or adjust your filters."
              >
                <AppButton
                  title="Clear filters"
                  variant="secondary"
                  onPress={() => {
                    setSearch('');
                    setStatusFilter(null);
                    setLocationFilter(null);
                    setCategoryFilter(null);
                    setSort('expiry');
                  }}
                />
              </EmptyState>
            ) : (
              <EmptyState
                icon="basket-outline"
                title="Your pantry is empty"
                message="Start by scanning a barcode or adding your first item."
              >
                <AppButton title="Scan Product" icon="barcode-outline" onPress={() => router.push('/scanner/barcode')} />
                <AppButton title="Add Manually" variant="secondary" onPress={() => router.push('/product/add')} />
              </EmptyState>
            )
          }
          ListFooterComponent={
            loadingMore ? (
              <ActivityIndicator color={theme.colors.primary} style={styles.footerSpinner} />
            ) : items.length > 0 ? (
              <Text style={[styles.countLabel, { color: theme.colors.textMuted }]}>
                Showing {items.length} of {total}
              </Text>
            ) : null
          }
        />
      )}

      <Sheet visible={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filters & Sorting" subtitle="Refine what you see in your pantry">
        <FlatList
          data={[0]}
          renderItem={() => (
            <View>
              <Text style={[styles.groupLabel, { color: theme.colors.textSecondary }]}>Location</Text>
              <View style={styles.chips}>
                <Chip label="All locations" selected={locationFilter === null} onPress={() => setLocationFilter(null)} />
                {LOCATIONS.map((loc) => (
                  <Chip key={loc} label={loc} selected={locationFilter === loc} onPress={() => setLocationFilter(loc)} />
                ))}
              </View>

              <Text style={[styles.groupLabel, { color: theme.colors.textSecondary }]}>Category</Text>
              <View style={styles.chips}>
                <Chip label="All categories" selected={categoryFilter === null} onPress={() => setCategoryFilter(null)} />
                {categories.map((category) => (
                  <Chip
                    key={category.id}
                    label={category.name}
                    selected={categoryFilter === category.id}
                    onPress={() => setCategoryFilter(category.id)}
                  />
                ))}
              </View>

              <Text style={[styles.groupLabel, { color: theme.colors.textSecondary }]}>Sort by</Text>
              <View style={styles.chips}>
                {SORT_OPTIONS.map((option) => (
                  <Chip
                    key={option.key}
                    label={option.label}
                    selected={sort === option.key}
                    onPress={() => setSort(option.key)}
                  />
                ))}
              </View>

              <AppButton title="Apply" onPress={() => setFiltersOpen(false)} style={styles.applyButton} />
            </View>
          )}
          keyExtractor={() => 'filters'}
          showsVerticalScrollIndicator={false}
        />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { paddingHorizontal: 16, paddingTop: 12 },
  searchRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  filterButton: {
    width: 46,
    height: 46,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterDot: {
    position: 'absolute',
    top: -5,
    right: -5,
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  filterDotText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  statusChips: { gap: 8, paddingVertical: 12 },
  list: { paddingHorizontal: 16, paddingBottom: 24, flexGrow: 1 },
  footerSpinner: { marginVertical: 16 },
  countLabel: { textAlign: 'center', fontSize: 12, marginVertical: 12 },
  groupLabel: { fontSize: 13, fontWeight: '600', marginBottom: 8, marginTop: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  applyButton: { marginTop: 8 },
});
