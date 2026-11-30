/** The add and edit screens share this form. */
import { router, Stack, usePreventRemove } from 'expo-router';
import { BellOff } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import {
  Linking,
  Pressable,
  StyleSheet,
  Switch,
  View,
  type ScrollViewInstance,
} from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { useCardStyle } from '@/components/ui/Card';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { DateField } from '@/components/ui/DateField';
import { HeaderButton } from '@/components/ui/HeaderButton';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { Screen } from '@/components/ui/Screen';
import { Segmented } from '@/components/ui/Segmented';
import {
  FieldError,
  KEYBOARD_ACCESSORY_ID,
  KeyboardDoneBar,
  TextField,
} from '@/components/ui/TextField';
import { CURRENCIES } from '@/constants/currencies';
import { LIMITS } from '@/constants/defaults';
import { CATEGORY_DEFAULT_GLYPHS } from '@/constants/services';
import { useSubscriptionForm } from '@/hooks/useSubscriptionForm';
import { useAppData } from '@/providers/AppDataProvider';
import { confirm, notify } from '@/services/dialog';
import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import {
  BILLING_CYCLES,
  CATEGORIES,
  CURRENCY_CODES,
  REMINDER_OPTIONS,
  type IntervalUnit,
  type Subscription,
  type SubscriptionValues,
} from '@/types';
import { formatDate, formatDateFriendly, formatTime, todayISO } from '@/utils/date';
import { trialFixesNextDate } from '@/utils/formModel';
import { CYCLE_NAMES, REMINDER_SHORT_LABELS } from '@/utils/labels';
import { remindersFor } from '@/utils/reminders';
import { parseCustomCount, type DraftField, type SubscriptionDraft } from '@/utils/validation';

import { ServiceIcon } from '../ServiceIcon';

import { IconPicker } from './IconPicker';
import { PresetStrip } from './PresetStrip';

type SectionKey = 'name' | 'price' | 'billing' | 'dates' | 'notes';

/** Which part of the form to scroll to for each field with an error. */
const FIELD_SECTION: Record<DraftField, SectionKey> = {
  name: 'name',
  price: 'price',
  customCount: 'billing',
  startDate: 'dates',
  trialEndDate: 'dates',
  nextBillingDate: 'dates',
  notes: 'notes',
};

const UNIT_OPTIONS: { value: IntervalUnit; label: string }[] = [
  { value: 'day', label: 'Days' },
  { value: 'week', label: 'Weeks' },
  { value: 'month', label: 'Months' },
  { value: 'year', label: 'Years' },
];

export function SubscriptionFormScreen({ existing }: { existing?: Subscription }) {
  const { addSubscription, editSubscription, enableReminders, settings, permission, today } =
    useAppData();
  const { colors } = useTheme();
  const card = useCardStyle();
  const form = useSubscriptionForm(existing);
  const { draft, update } = form;

  const [pickingIcon, setPickingIcon] = useState(false);
  const [saving, setSaving] = useState(false);
  // Once saved, the new record would otherwise be flagged as its own duplicate.
  const errors = saving ? {} : form.errors;
  const [saved, setSaved] = useState(false);
  const [discarded, setDiscarded] = useState(false);
  const submitting = useRef(false);
  const scroll = useRef<ScrollViewInstance>(null);
  const offsets = useRef<Partial<Record<SectionKey, number>>>({});

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  // Guards Cancel and the sheet's swipe-down alike.
  usePreventRemove(form.isDirty && !saved && !discarded, ({ repeat }) => {
    confirm({
      title: existing ? 'Discard changes?' : 'Discard this subscription?',
      message: 'What you’ve entered won’t be saved.',
      confirmLabel: 'Discard',
      cancelLabel: 'Keep Editing',
      destructive: true,
    }).then((discard) => {
      if (!discard) return;
      setDiscarded(true);
      repeat();
    });
  });

  // Close only after the guard above has been released by `saved`.
  useEffect(() => {
    if (saved) close();
  }, [saved]);

  const remindAfterSaving = async (values: SubscriptionValues) => {
    if (!values.reminderEnabled || !settings.notificationsEnabled) return;
    const wasBlocked = permission === 'denied';
    const state = await enableReminders();
    if (state === 'denied' && !wasBlocked) {
      notify(
        'Reminders are blocked',
        'Your subscription is saved. To be reminded, allow notifications for SubTrack in iOS Settings.',
      );
    }
  };

  const save = async () => {
    // A ref, so a fast double tap can't save twice before state updates.
    if (submitting.current) return;
    const result = form.submit();
    if (!result.ok) {
      haptics.error();
      const first = Object.keys(result.errors)[0] as DraftField;
      const y = offsets.current[FIELD_SECTION[first]] ?? 0;
      scroll.current?.scrollTo({ y: Math.max(0, y - spacing.md), animated: true });
      return;
    }

    submitting.current = true;
    setSaving(true);
    try {
      if (existing) await editSubscription(existing.id, result.values);
      else await addSubscription(result.values);
      haptics.success();
      await remindAfterSaving(result.values);
      setSaved(true);
    } catch (error) {
      haptics.error();
      notify('Couldn’t save', error instanceof Error ? error.message : undefined);
      submitting.current = false;
      setSaving(false);
    }
  };

  const trialLocksDate = trialFixesNextDate(draft, today);
  const saveLabel = existing ? 'Save Changes' : 'Add Subscription';
  const errorCount = Object.keys(errors).length;

  return (
    <>
      <Stack.Screen
        options={{
          title: existing ? 'Edit Subscription' : 'New Subscription',
          headerLeft: () => <HeaderButton testID="form-cancel" label="Cancel" onPress={close} />,
          headerRight: () => (
            <HeaderButton
              testID="form-save-header"
              label="Save"
              emphasized
              disabled={saving}
              onPress={save}
            />
          ),
        }}
      />
      <Screen
        ref={scroll}
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="interactive"
      >
        {!existing ? (
          <PresetStrip selectedName={draft.name} onSelect={form.applyPreset} />
        ) : null}

        <View
          style={styles.group}
          onLayout={(event) => {
            offsets.current.name = event.nativeEvent.layout.y;
          }}
        >
          <TextField
            testID="input-name"
            label="Name"
            placeholder="e.g. Netflix or Gym Membership"
            value={draft.name}
            onChangeText={(name) => update({ name })}
            maxLength={LIMITS.nameLength}
            autoCapitalize="words"
            returnKeyType="done"
            error={errors.name}
          />
          <View style={card}>
            <Pressable
              testID="toggle-icon-picker"
              accessibilityRole="button"
              accessibilityState={{ expanded: pickingIcon }}
              onPress={() => setPickingIcon((open) => !open)}
              style={({ pressed }) => [styles.iconRow, pressed && styles.pressed]}
            >
              <ServiceIcon icon={draft.icon} name={draft.name || 'A'} />
              <AppText style={styles.grow}>Icon</AppText>
              <AppText tone="accent">{pickingIcon ? 'Done' : 'Change'}</AppText>
            </Pressable>
            {pickingIcon ? (
              <View style={styles.pickerBody}>
                <IconPicker value={draft.icon} name={draft.name} onChange={(icon) => update({ icon })} />
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.group}>
          <AppText variant="title3" accessibilityRole="header">
            Category
          </AppText>
          <ChipGroup
            testID="category"
            accessibilityLabel="Category"
            options={CATEGORIES.map((value) => ({ value, label: value }))}
            value={draft.category}
            onChange={(category) => {
              // Follow the category only if the icon was never customised.
              const untouched =
                draft.icon.glyph === 'monogram' ||
                draft.icon.glyph === CATEGORY_DEFAULT_GLYPHS[draft.category];
              update({
                category,
                icon:
                  untouched && draft.icon.glyph !== 'monogram'
                    ? { ...draft.icon, glyph: CATEGORY_DEFAULT_GLYPHS[category] }
                    : draft.icon,
              });
            }}
          />
        </View>

        <View
          style={styles.group}
          onLayout={(event) => {
            offsets.current.price = event.nativeEvent.layout.y;
          }}
        >
          <TextField
            testID="input-price"
            label="Price per billing cycle"
            placeholder="0.00"
            prefix={CURRENCIES[draft.currency].symbol}
            value={draft.price}
            onChangeText={(price) => update({ price })}
            keyboardType="decimal-pad"
            inputAccessoryViewID={KEYBOARD_ACCESSORY_ID}
            maxLength={14}
            error={errors.price}
          />
          <ChipGroup
            testID="currency"
            accessibilityLabel="Currency"
            scroll
            options={CURRENCY_CODES.map((value) => ({ value, label: value }))}
            value={draft.currency}
            onChange={(currency) => update({ currency })}
          />
        </View>

        <View
          style={styles.group}
          onLayout={(event) => {
            offsets.current.billing = event.nativeEvent.layout.y;
          }}
        >
          <AppText variant="title3" accessibilityRole="header">
            Billing cycle
          </AppText>
          <ChipGroup
            testID="cycle"
            accessibilityLabel="Billing cycle"
            options={BILLING_CYCLES.map((value) => ({ value, label: CYCLE_NAMES[value] }))}
            value={draft.billingCycle}
            onChange={(billingCycle) => update({ billingCycle })}
          />
          {draft.billingCycle === 'custom' ? (
            <View style={styles.group}>
              <TextField
                testID="input-custom-count"
                label="Repeats every"
                value={draft.customCount}
                onChangeText={(customCount) => update({ customCount })}
                keyboardType="number-pad"
                inputAccessoryViewID={KEYBOARD_ACCESSORY_ID}
                maxLength={3}
                error={errors.customCount}
              />
              <Segmented
                testID="custom-unit"
                options={UNIT_OPTIONS}
                value={draft.customUnit}
                onChange={(customUnit) => update({ customUnit })}
              />
            </View>
          ) : null}
        </View>

        <View
          style={styles.group}
          onLayout={(event) => {
            offsets.current.dates = event.nativeEvent.layout.y;
          }}
        >
          <AppText variant="title3" accessibilityRole="header">
            Dates
          </AppText>
          <ListGroup>
            <DateField
              testID="date-start"
              label="Start date"
              value={draft.startDate}
              onChange={(startDate) => update({ startDate })}
            />
            <ListRow
              title="Free trial"
              accessory={
                <Switch
                  testID="switch-trial"
                  accessibilityLabel="Free trial"
                  value={draft.hasTrial}
                  onValueChange={(hasTrial) => update({ hasTrial })}
                  trackColor={{ true: colors.accentFill }}
                />
              }
            />
            {draft.hasTrial ? (
              <DateField
                testID="date-trial"
                label="Trial ends"
                caption="First charge is on this day"
                value={draft.trialEndDate}
                minimum={draft.startDate}
                onChange={(trialEndDate) => update({ trialEndDate })}
              />
            ) : null}
            <DateField
              testID="date-next"
              label="Next renewal"
              caption={
                trialLocksDate
                  ? 'Same day the trial ends'
                  : form.suggestion
                    ? 'Set by you'
                    : 'Worked out from your dates'
              }
              value={draft.nextBillingDate}
              minimum={existing && existing.status !== 'active' ? draft.startDate : todayISO()}
              disabled={trialLocksDate}
              onChange={(nextBillingDate) => update({ nextBillingDate })}
            />
          </ListGroup>
          <FieldError
            message={errors.startDate ?? errors.trialEndDate ?? errors.nextBillingDate}
          />
          {form.suggestion && !trialLocksDate ? (
            <Button
              compact
              variant="plain"
              label={`Use automatic date: ${formatDate(form.suggestion)}`}
              onPress={form.useSuggestedDate}
            />
          ) : null}
        </View>

        <View style={styles.group}>
          <AppText variant="title3" accessibilityRole="header">
            Reminder
          </AppText>
          <ListGroup>
            <ListRow
              title="Remind me before renewal"
              accessory={
                <Switch
                  testID="switch-reminder"
                  accessibilityLabel="Remind me before renewal"
                  value={draft.reminderEnabled}
                  onValueChange={(reminderEnabled) => update({ reminderEnabled })}
                  trackColor={{ true: colors.accentFill }}
                />
              }
            />
          </ListGroup>
          {draft.reminderEnabled ? (
            <>
              <Segmented
                testID="reminder-days"
                options={REMINDER_OPTIONS.map((value) => ({
                  value,
                  label: REMINDER_SHORT_LABELS[value],
                }))}
                value={draft.reminderDaysBefore}
                onChange={(reminderDaysBefore) => update({ reminderDaysBefore })}
              />
              {!settings.notificationsEnabled ? (
                <Banner
                  icon={BellOff}
                  tone="warning"
                  message="Renewal reminders are turned off in Settings."
                />
              ) : permission === 'denied' ? (
                <Banner
                  icon={BellOff}
                  tone="warning"
                  message="Notifications are blocked for SubTrack."
                  actionLabel="Open Settings"
                  onAction={() => Linking.openSettings()}
                />
              ) : (
                <ReminderPreview draft={draft} />
              )}
            </>
          ) : null}
        </View>

        <View
          style={styles.group}
          onLayout={(event) => {
            offsets.current.notes = event.nativeEvent.layout.y;
          }}
        >
          <TextField
            testID="input-notes"
            label="Notes"
            placeholder="Plan, shared members, how to cancel…"
            value={draft.notes}
            onChangeText={(notes) => update({ notes })}
            multiline
            maxLength={LIMITS.notesLength}
            inputAccessoryViewID={KEYBOARD_ACCESSORY_ID}
            error={errors.notes}
          />
        </View>

        <View style={styles.group}>
          {errorCount > 0 ? (
            <FieldError
              message={
                errorCount === 1
                  ? 'Fix the highlighted field to save.'
                  : `Fix the ${errorCount} highlighted fields to save.`
              }
            />
          ) : null}
          <Button testID="form-save" label={saveLabel} loading={saving} onPress={save} />
        </View>
      </Screen>
      <KeyboardDoneBar />
    </>
  );
}

function ReminderPreview({ draft }: { draft: SubscriptionDraft }) {
  const { settings, now, today } = useAppData();
  const count = parseCustomCount(draft.customCount);
  if (draft.billingCycle === 'custom' && count === null) return null;

  const [reminder] = remindersFor(
    {
      id: 'preview',
      name: draft.name,
      price: 0,
      currency: draft.currency,
      billingCycle: draft.billingCycle,
      customInterval:
        draft.billingCycle === 'custom'
          ? { count: count as number, unit: draft.customUnit }
          : null,
      billingAnchorDate: draft.nextBillingDate,
      nextBillingDate: draft.nextBillingDate,
      trialEndDate: null,
      status: 'active',
      reminderEnabled: true,
      reminderDaysBefore: draft.reminderDaysBefore,
    },
    settings.reminderTime,
    now,
    1,
  );
  if (!reminder) return null;

  return (
    <AppText variant="footnote" tone="secondary">
      Next reminder: {formatDateFriendly(todayISO(reminder.fireAt), today)} at{' '}
      {formatTime(settings.reminderTime)}
    </AppText>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  grow: { flex: 1 },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    paddingRight: spacing.md,
  },
  pickerBody: { paddingHorizontal: spacing.sm, paddingBottom: spacing.md },
  pressed: { opacity: 0.6 },
});
