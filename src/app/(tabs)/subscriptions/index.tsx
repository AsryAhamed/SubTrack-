import { router, Stack } from 'expo-router';
import { ArrowUpDown, Inbox, Plus, SearchX } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { SubscriptionRow } from '@/components/subscriptions/SubscriptionRow';
import { AppText } from '@/components/ui/AppText';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { EmptyState } from '@/components/ui/EmptyState';
import { HeaderButton } from '@/components/ui/HeaderButton';
import { Segmented } from '@/components/ui/Segmented';
import { SearchField } from '@/components/ui/TextField';
import { useDemoData } from '@/hooks/useDemoData';
import { useAppData } from '@/providers/AppDataProvider';
import { choose } from '@/services/dialog';
import { useTheme } from '@/theme/ThemeProvider';
import { CONTENT_MAX_WIDTH, TOUCH_TARGET, spacing } from '@/theme/tokens';
import { CATEGORIES, type Category } from '@/types';
import { DEFAULT_QUERY, SORT_OPTIONS, filterAndSort, type SortKey } from '@/utils/filters';
import { plural } from '@/utils/labels';

const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
  { value: 'cancelled', label: 'Cancelled' },
] as const;

export default function Subscriptions() {
  const { subscriptions, settings, today } = useAppData();
  const { colors } = useTheme();
  const demo = useDemoData();
  const [query, setQuery] = useState(DEFAULT_QUERY);

  const add = () => router.push('/subscription/new');
  const used = CATEGORIES.filter((category) =>
    subscriptions.some((sub) => sub.category === category),
  );
  // A category can disappear when its last subscription is deleted.
  const category: Category | 'all' =
    query.category !== 'all' && !used.includes(query.category) ? 'all' : query.category;
  const results = filterAndSort(subscriptions, { ...query, category }, settings.primaryCurrency);
  const filtering = query.search.trim() !== '' || query.status !== 'all' || category !== 'all';
  const clearFilters = () => setQuery((q) => ({ ...DEFAULT_QUERY, sort: q.sort }));

  const pickSort = async () => {
    const sort = await choose<SortKey>({
      title: 'Sort by',
      message: query.sort.startsWith('price')
        ? 'Price sorts rank by monthly cost within each currency.'
        : undefined,
      choices: (Object.keys(SORT_OPTIONS) as SortKey[]).map((value) => ({
        value,
        label: value === query.sort ? `${SORT_OPTIONS[value]} ✓` : SORT_OPTIONS[value],
      })),
    });
    if (sort) setQuery((q) => ({ ...q, sort }));
  };

  const controls = (
    <View style={styles.controls}>
      <SearchField
        value={query.search}
        onChangeText={(search) => setQuery((q) => ({ ...q, search }))}
        placeholder="Search name, category or notes"
      />
      <Segmented
        testID="status-filter"
        options={[...STATUS_FILTERS]}
        value={query.status}
        onChange={(status) => setQuery((q) => ({ ...q, status }))}
      />
      {used.length > 1 ? (
        <ChipGroup
          testID="filter-category"
          accessibilityLabel="Filter by category"
          scroll
          options={[
            { value: 'all' as const, label: 'All categories' },
            ...used.map((value) => ({ value, label: value })),
          ]}
          value={category}
          onChange={(next) => setQuery((q) => ({ ...q, category: next }))}
        />
      ) : null}
      <View style={styles.summary}>
        <AppText variant="footnote" tone="secondary" testID="result-count">
          {filtering
            ? `${results.length} of ${plural(subscriptions.length, 'subscription')}`
            : plural(subscriptions.length, 'subscription')}
        </AppText>
        <Pressable
          testID="sort-button"
          accessibilityRole="button"
          accessibilityLabel={`Sort by ${SORT_OPTIONS[query.sort]}. Change sort order`}
          onPress={() => {
            pickSort();
          }}
          style={({ pressed }) => [styles.sort, pressed && styles.pressed]}
        >
          <ArrowUpDown size={15} color={colors.accent} />
          <AppText variant="subheadline" tone="accent" weight="600">
            {SORT_OPTIONS[query.sort]}
          </AppText>
        </Pressable>
      </View>
    </View>
  );

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <HeaderButton testID="list-add" label="Add subscription" icon={Plus} onPress={add} />
          ),
        }}
      />
      <Animated.FlatList
        testID="subscription-list"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        itemLayoutAnimation={LinearTransition.duration(220)}
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={styles.content}
        data={results}
        keyExtractor={(item) => item.id}
        initialNumToRender={12}
        ListHeaderComponent={subscriptions.length > 0 ? controls : undefined}
        renderItem={({ item }) => (
          <SubscriptionRow
            subscription={item}
            today={today}
            onPress={() =>
              router.push({ pathname: '/subscription/[id]', params: { id: item.id } })
            }
          />
        )}
        ListEmptyComponent={
          subscriptions.length === 0 ? (
            <EmptyState
              icon={Inbox}
              title="No subscriptions yet"
              message="Add your first one to start tracking costs and renewal dates."
              action={{ label: 'Add Subscription', icon: Plus, onPress: add }}
              secondaryAction={{ label: 'Explore with Sample Data', onPress: demo.load }}
            />
          ) : (
            <EmptyState
              icon={SearchX}
              title="No matches"
              message="Nothing fits this search and filter."
              action={{ label: 'Clear Filters', onPress: clearFilters, testID: 'clear-filters' }}
            />
          )
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  controls: { gap: spacing.sm },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xxs,
  },
  sort: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: TOUCH_TARGET },
  pressed: { opacity: 0.5 },
});
