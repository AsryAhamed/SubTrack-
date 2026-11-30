import { router } from 'expo-router';
import {
  Bell,
  Coins,
  Download,
  Eraser,
  FlaskConical,
  Info,
  Send,
  Settings2,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react-native';
import { Linking, StyleSheet, Switch, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Section } from '@/components/ui/Card';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { TimeField } from '@/components/ui/DateField';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { Screen } from '@/components/ui/Screen';
import { Segmented } from '@/components/ui/Segmented';
import { CURRENCIES } from '@/constants/currencies';
import { APP_VERSION } from '@/constants/version';
import { useBackup } from '@/hooks/useBackup';
import { useDemoData } from '@/hooks/useDemoData';
import { useAppData } from '@/providers/AppDataProvider';
import { notify } from '@/services/dialog';
import { sendTestReminder } from '@/services/notifications';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { REMINDER_OPTIONS, type ThemePreference } from '@/types';
import { REMINDER_SHORT_LABELS, plural } from '@/utils/labels';

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/** Aligns separators with the text beside a row icon. */
const ICON_ROW_INSET = spacing.md + 21 + spacing.sm;

export default function Settings() {
  const { settings, updateSettings, permission, scheduledReminders, enableReminders } =
    useAppData();
  const { colors } = useTheme();
  const demo = useDemoData();
  const backup = useBackup();

  const save = (patch: Parameters<typeof updateSettings>[0]) =>
    updateSettings(patch).catch((error: Error) => notify('Couldn’t save', error.message));

  const explainBlocked = () =>
    notify(
      'Notifications are blocked',
      'Allow notifications for SubTrack in iOS Settings, then come back.',
    );

  const toggleReminders = async (enabled: boolean) => {
    await save({ notificationsEnabled: enabled });
    if (enabled && (await enableReminders()) === 'denied') explainBlocked();
  };

  const test = async () => {
    const state = await enableReminders();
    if (state !== 'granted') {
      explainBlocked();
      return;
    }
    try {
      await sendTestReminder();
      notify('Test reminder scheduled', 'It arrives in about five seconds.');
    } catch (error) {
      notify('Couldn’t send a test', error instanceof Error ? error.message : undefined);
    }
  };

  const permissionLabel = {
    granted: 'Allowed',
    denied: 'Blocked',
    undetermined: 'Not asked',
    unavailable: 'Unavailable',
  }[permission];

  const reminderFooter = !settings.notificationsEnabled
    ? 'No reminders will be sent.'
    : permission === 'granted'
      ? `${plural(scheduledReminders, 'reminder')} scheduled on this iPhone. Opening SubTrack now and then keeps later ones queued.`
      : 'Allow notifications to receive renewal reminders.';

  return (
    <Screen>
      <Section
        title="Preferences"
        footer="The default currency is listed first in totals and preselected for new subscriptions. Amounts are not converted."
      >
        <ListGroup>
          <ListRow
            testID="setting-currency"
            icon={Coins}
            title="Default currency"
            value={`${settings.primaryCurrency} · ${CURRENCIES[settings.primaryCurrency].symbol.trim()}`}
            chevron
            onPress={() => router.push('/currency')}
          />
          <View style={styles.block}>
            <AppText>Appearance</AppText>
            <Segmented
              testID="setting-theme"
              options={THEMES}
              value={settings.theme}
              onChange={(theme) => save({ theme })}
            />
          </View>
        </ListGroup>
      </Section>

      <Section title="Notifications" footer={reminderFooter}>
        <ListGroup>
          <ListRow
            icon={Bell}
            title="Renewal reminders"
            accessory={
              <Switch
                testID="setting-notifications"
                accessibilityLabel="Renewal reminders"
                value={settings.notificationsEnabled}
                onValueChange={toggleReminders}
                trackColor={{ true: colors.accentFill }}
              />
            }
          />
          <TimeField
            testID="setting-time"
            label="Reminder time"
            value={settings.reminderTime}
            disabled={!settings.notificationsEnabled}
            onChange={(reminderTime) => save({ reminderTime })}
          />
          <View style={styles.block}>
            <AppText>Default for new subscriptions</AppText>
            <ChipGroup
              testID="setting-default-reminder"
              accessibilityLabel="Default reminder"
              onSurface
              options={REMINDER_OPTIONS.map((value) => ({
                value,
                label: REMINDER_SHORT_LABELS[value],
              }))}
              value={settings.defaultReminderDays}
              onChange={(defaultReminderDays) => save({ defaultReminderDays })}
            />
          </View>
          <ListRow
            testID="setting-permission"
            icon={Settings2}
            title="System permission"
            value={permissionLabel}
            chevron={permission !== 'unavailable'}
            onPress={async () => {
              if (permission === 'undetermined') await enableReminders();
              else await Linking.openSettings();
            }}
          />
          <ListRow testID="setting-test" icon={Send} title="Send a test reminder" onPress={test} />
        </ListGroup>
      </Section>

      <Section
        title="Your data"
        footer="Data is stored only on this iPhone. Export a backup before deleting the app or moving to a new phone."
      >
        <ListGroup separatorInset={ICON_ROW_INSET}>
          <ListRow
            testID="setting-export"
            icon={Upload}
            title="Export backup"
            subtitle="Save or share a JSON file"
            disabled={backup.busy !== null}
            onPress={backup.exportData}
          />
          <ListRow
            testID="setting-import"
            icon={Download}
            title="Import backup"
            subtitle="Restore from a JSON file"
            disabled={backup.busy !== null}
            onPress={backup.importData}
          />
          <ListRow
            testID="setting-demo-load"
            icon={FlaskConical}
            title="Add sample data"
            subtitle="Eight example subscriptions"
            disabled={demo.busy}
            onPress={async () => {
              await demo.load();
            }}
          />
          {demo.demoCount > 0 ? (
            <ListRow
              testID="setting-demo-remove"
              icon={Eraser}
              title="Remove sample data"
              subtitle={plural(demo.demoCount, 'sample subscription')}
              disabled={demo.busy}
              onPress={demo.remove}
            />
          ) : null}
          <ListRow
            testID="setting-clear"
            icon={Trash2}
            title="Clear all data"
            destructive
            disabled={backup.busy !== null}
            onPress={backup.clearData}
          />
        </ListGroup>
      </Section>

      <Section title="About">
        <ListGroup separatorInset={ICON_ROW_INSET}>
          <ListRow
            testID="setting-about"
            icon={Info}
            title="About SubTrack"
            chevron
            onPress={() => router.push('/about')}
          />
          <ListRow icon={Tag} title="Version" value={APP_VERSION} />
        </ListGroup>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
});
