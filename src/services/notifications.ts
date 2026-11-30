/** Local renewal reminders. Nothing here talks to a push service. */
import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import type { PlannedReminder } from '@/utils/reminders';

export type PermissionState = 'granted' | 'denied' | 'undetermined' | 'unavailable';

const CHANNEL_ID = 'renewals';
/** Marks the notifications this scheduler owns, as built by `planReminders`. */
const RENEWAL_PREFIX = 'subtrack:';

export function configureNotifications(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

function toState(status: Notifications.NotificationPermissionsStatus): PermissionState {
  const ios = status.ios?.status;
  if (
    status.granted ||
    ios === IosAuthorizationStatus.PROVISIONAL ||
    ios === IosAuthorizationStatus.EPHEMERAL
  ) {
    return 'granted';
  }
  return status.canAskAgain ? 'undetermined' : 'denied';
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Renewal reminders',
    importance: AndroidImportance.DEFAULT,
  });
}

export async function getPermission(): Promise<PermissionState> {
  try {
    return toState(await Notifications.getPermissionsAsync());
  } catch {
    return 'unavailable';
  }
}

/** Shows the system prompt if the user hasn't decided yet. */
export async function requestPermission(): Promise<PermissionState> {
  try {
    await ensureAndroidChannel();
    const current = await Notifications.getPermissionsAsync();
    if (toState(current) !== 'undetermined') return toState(current);
    return toState(
      await Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowSound: true, allowBadge: false },
      }),
    );
  } catch {
    return 'unavailable';
  }
}

let syncQueue: Promise<unknown> = Promise.resolve();

async function cancelRenewalReminders(): Promise<void> {
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    pending
      .filter((item) => item.identifier.startsWith(RENEWAL_PREFIX))
      .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)),
  );
}

/**
 * Replaces every pending renewal reminder with the given plan, which covers new,
 * edited, paused and deleted subscriptions alike. Calls are serialised so a quick
 * second change can't interleave with the first. Resolves to the number pending.
 */
export function syncReminders(plan: PlannedReminder[]): Promise<number> {
  const run = syncQueue.then(async () => {
    await cancelRenewalReminders();
    if (plan.length === 0 || (await getPermission()) !== 'granted') return 0;
    await ensureAndroidChannel();

    let scheduled = 0;
    for (const reminder of plan) {
      // The time may have passed while earlier ones were being scheduled.
      if (reminder.fireAt.getTime() <= Date.now()) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: reminder.identifier,
        content: {
          title: reminder.title,
          body: reminder.body,
          sound: true,
          data: { subscriptionId: reminder.subscriptionId },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: reminder.fireAt,
          channelId: CHANNEL_ID,
        },
      });
      scheduled += 1;
    }
    return scheduled;
  });
  syncQueue = run.catch(() => undefined);
  return run;
}

/** Fires a sample reminder a few seconds from now. */
export async function sendTestReminder(seconds = 5): Promise<void> {
  await ensureAndroidChannel();
  await Notifications.scheduleNotificationAsync({
    identifier: 'subtrack-test',
    content: {
      title: 'SubTrack reminders are on',
      body: 'This is how a renewal reminder will look.',
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      channelId: CHANNEL_ID,
    },
  });
}

/** Calls `onOpen` when the user taps a reminder, including one that launched the app. */
export function useReminderTaps(ready: boolean, onOpen: (subscriptionId: string) => void): void {
  const response = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (!ready || !response) return;
    const { identifier, content } = response.notification.request;
    const id = content.data?.subscriptionId;
    const key = `${identifier}:${response.notification.date}`;
    if (typeof id !== 'string' || handled.current === key) return;
    handled.current = key;
    onOpen(id);
    // Otherwise a later launch could replay the same tap.
    Notifications.clearLastNotificationResponse();
  }, [ready, response, onOpen]);
}
