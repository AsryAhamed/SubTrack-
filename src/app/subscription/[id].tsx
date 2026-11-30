import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Ban, Pause, Play, RotateCcw, SearchX, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ServiceIcon } from '@/components/subscriptions/ServiceIcon';
import { StatusBadge } from '@/components/subscriptions/StatusBadge';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card, Section } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { HeaderButton } from '@/components/ui/HeaderButton';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { Screen } from '@/components/ui/Screen';
import { useSubscriptionActions } from '@/hooks/useSubscriptionActions';
import { useAppData } from '@/providers/AppDataProvider';
import { spacing } from '@/theme/tokens';
import type { ISODate, Subscription } from '@/types';
import { isInTrial, monthlyCost, yearlyCost } from '@/utils/analytics';
import { upcomingDates } from '@/utils/billing';
import {
  addDays,
  formatDate,
  formatDateFriendly,
  relativeDayLabel,
  todayISO,
} from '@/utils/date';
import { cycleLabel, cycleSuffix, plural, REMINDER_LABELS } from '@/utils/labels';
import { formatMoney } from '@/utils/money';
import { remindersFor } from '@/utils/reminders';

const HISTORY_PREVIEW = 6;

export default function SubscriptionDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { subscriptions } = useAppData();
  const subscription = subscriptions.find((sub) => sub.id === id);

  if (!subscription) {
    return (
      <Screen>
        <Stack.Screen options={{ title: '' }} />
        <EmptyState
          icon={SearchX}
          title="Subscription not found"
          message="It may have been deleted."
          action={{ label: 'Go to Home', onPress: () => router.dismissTo('/') }}
        />
      </Screen>
    );
  }
  return <Details subscription={subscription} />;
}

function statusSummary(sub: Subscription, today: ISODate): { title: string; detail: string } {
  const amount = formatMoney(sub.price, sub.currency);
  if (sub.status === 'paused') {
    return {
      title: 'Paused',
      detail: `${sub.statusChangedDate ? `Since ${formatDate(sub.statusChangedDate)}. ` : ''}No payments or reminders until you resume.`,
    };
  }
  if (sub.status === 'cancelled') {
    return {
      title: 'Cancelled',
      detail: `${sub.statusChangedDate ? `Marked cancelled on ${formatDate(sub.statusChangedDate)}. ` : ''}No further payments are tracked.`,
    };
  }
  const when = relativeDayLabel(sub.nextBillingDate, today);
  const date = formatDateFriendly(sub.nextBillingDate, today);
  if (isInTrial(sub, today)) {
    return {
      title: `Trial ends ${when.toLowerCase()}`,
      detail: `First charge of ${amount} on ${date}.`,
    };
  }
  return { title: `Next payment ${when.toLowerCase()}`, detail: `${amount} on ${date}.` };
}

function Details({ subscription: sub }: { subscription: Subscription }) {
  const { settings, today, now } = useAppData();
  const actions = useSubscriptionActions();
  const [showAll, setShowAll] = useState(false);

  const summary = statusSummary(sub, today);
  const history = [...sub.history].reverse();
  const shown = showAll ? history : history.slice(0, HISTORY_PREVIEW);
  const later =
    sub.status === 'active'
      ? upcomingDates(sub, addDays(sub.nextBillingDate, 1), addDays(today, 1900), 3)
      : [];
  const reminder = settings.notificationsEnabled
    ? remindersFor(sub, settings.reminderTime, now, 1)[0]
    : undefined;

  // Totals stay per currency, since a plan's currency can be changed.
  const paid = new Map<string, number>();
  for (const record of sub.history) {
    paid.set(record.currency, (paid.get(record.currency) ?? 0) + record.amount);
  }
  const paidText = [...paid]
    .map(([currency, amount]) => formatMoney(amount, currency as Subscription['currency']))
    .join(' + ');
  const estimates = sub.history.some((record) => record.estimated);

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <HeaderButton
              testID="detail-edit"
              label="Edit"
              onPress={() =>
                router.push({ pathname: '/subscription/edit/[id]', params: { id: sub.id } })
              }
            />
          ),
        }}
      />
      <Screen>
        <View style={styles.hero}>
          <ServiceIcon icon={sub.icon} name={sub.name} size={84} />
          <View style={styles.heroText}>
            <AppText variant="title1" align="center" accessibilityRole="header" testID="detail-name">
              {sub.name}
            </AppText>
            <AppText variant="subheadline" tone="secondary">
              {sub.category}
            </AppText>
          </View>
          <AppText variant="display" tabular testID="detail-price">
            {formatMoney(sub.price, sub.currency)}
            <AppText variant="body" tone="secondary">
              {' '}
              {cycleSuffix(sub)}
            </AppText>
          </AppText>
          <View style={styles.badge}>
            <StatusBadge subscription={sub} today={today} />
          </View>
        </View>

        <Card style={styles.summary}>
          <AppText variant="headline" testID="detail-summary">
            {summary.title}
          </AppText>
          <AppText variant="subheadline" tone="secondary">
            {summary.detail}
          </AppText>
          {reminder ? (
            <AppText variant="footnote" tone="accent">
              Reminder on {formatDateFriendly(todayISO(reminder.fireAt), today)}
            </AppText>
          ) : null}
        </Card>

        <View style={styles.actions}>
          {sub.status === 'active' ? (
            <Button
              testID="action-pause"
              variant="neutral"
              icon={Pause}
              label="Pause"
              disabled={actions.busy}
              onPress={() => actions.pause(sub)}
              style={styles.action}
            />
          ) : (
            <Button
              testID="action-resume"
              icon={sub.status === 'paused' ? Play : RotateCcw}
              label={sub.status === 'paused' ? 'Resume' : 'Reactivate'}
              disabled={actions.busy}
              onPress={() => actions.resume(sub)}
              style={styles.action}
            />
          )}
          {sub.status !== 'cancelled' ? (
            <Button
              testID="action-cancel"
              variant="neutral"
              icon={Ban}
              label="Cancel Plan"
              disabled={actions.busy}
              onPress={() => actions.cancel(sub)}
              style={styles.action}
            />
          ) : null}
        </View>

        <Section title="Details">
          <ListGroup>
            <ListRow title="Billing" value={cycleLabel(sub)} />
            <ListRow title="Currency" value={sub.currency} />
            <ListRow title="Monthly cost" value={formatMoney(monthlyCost(sub), sub.currency)} />
            <ListRow title="Yearly cost" value={formatMoney(yearlyCost(sub), sub.currency)} />
            <ListRow title="Start date" value={formatDate(sub.startDate)} />
            {sub.status === 'active' ? (
              <ListRow title="Next renewal" value={formatDate(sub.nextBillingDate)} />
            ) : null}
            <ListRow
              title="Free trial"
              value={
                sub.trialEndDate
                  ? `${isInTrial(sub, today) ? 'Ends' : 'Ended'} ${formatDate(sub.trialEndDate)}`
                  : 'None'
              }
            />
            <ListRow
              title="Reminder"
              value={sub.reminderEnabled ? REMINDER_LABELS[sub.reminderDaysBefore] : 'Off'}
            />
          </ListGroup>
        </Section>

        {sub.notes ? (
          <Section title="Notes">
            <Card>
              <AppText testID="detail-notes" selectable>
                {sub.notes}
              </AppText>
            </Card>
          </Section>
        ) : null}

        {later.length > 0 ? (
          <Section title="After that">
            <ListGroup>
              {later.map((date) => (
                <ListRow
                  key={date}
                  title={formatDateFriendly(date, today)}
                  value={formatMoney(sub.price, sub.currency)}
                />
              ))}
            </ListGroup>
          </Section>
        ) : null}

        <Section
          title="Billing history"
          actionLabel={
            history.length > HISTORY_PREVIEW ? (showAll ? 'Show less' : 'Show all') : undefined
          }
          onAction={() => setShowAll((value) => !value)}
          footer={
            estimates
              ? '“Estimated” payments were worked out from your start date at the price entered when added.'
              : undefined
          }
        >
          {history.length > 0 ? (
            <ListGroup>
              <ListRow
                title={`Total of ${plural(history.length, 'payment')}`}
                value={paidText}
                testID="history-total"
              />
              {shown.map((record) => (
                <ListRow
                  key={record.date}
                  title={formatDate(record.date)}
                  subtitle={record.estimated ? 'Estimated' : 'Recorded'}
                  value={formatMoney(record.amount, record.currency)}
                />
              ))}
            </ListGroup>
          ) : (
            <Card>
              <AppText tone="secondary">
                No payments yet. Each renewal is logged here once its date passes.
              </AppText>
            </Card>
          )}
        </Section>

        <Button
          testID="action-delete"
          variant="destructive"
          icon={Trash2}
          label="Delete Subscription"
          disabled={actions.busy}
          onPress={() => actions.remove(sub)}
        />
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: spacing.sm },
  heroText: { alignItems: 'center', gap: 2 },
  badge: { flexDirection: 'row' },
  summary: { gap: spacing.xxs },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: -spacing.sm },
  action: { flex: 1 },
});
