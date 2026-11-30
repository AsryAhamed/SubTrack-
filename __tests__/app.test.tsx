/**
 * Drives the real routes, providers and storage on the iOS code path. Only the
 * native modules Node can't run are replaced.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as Notifications from 'expo-notifications';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import * as Sharing from 'expo-sharing';
import path from 'node:path';
import { ActionSheetIOS, Alert, type AlertButton } from 'react-native';

import * as storage from '@/storage';
import { STORAGE_KEYS } from '@/storage/jsonStore';
import { serializeBackup } from '@/storage/backup';
import { DEFAULT_SETTINGS } from '@/constants/defaults';

import { subscription } from './helpers/factory';

jest.mock('expo-crypto', () => {
  let id = 0;
  return { randomUUID: () => `uuid-${(id += 1)}` };
});

jest.mock('expo-haptics', () => ({
  selectionAsync: () => Promise.resolve(),
  impactAsync: () => Promise.resolve(),
  notificationAsync: () => Promise.resolve(),
  ImpactFeedbackStyle: {},
  NotificationFeedbackType: {},
}));

const mockPermission = { granted: false, canAskAgain: true };

const mockPending = new Map<string, any>();

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  clearLastNotificationResponse: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ ...mockPermission })),
  requestPermissionsAsync: jest.fn(async () => {
    mockPermission.granted = true;
    return { ...mockPermission };
  }),
  getAllScheduledNotificationsAsync: jest.fn(async () => [...mockPending.values()]),
  cancelScheduledNotificationAsync: jest.fn(async (id: string) => {
    mockPending.delete(id);
  }),
  scheduleNotificationAsync: jest.fn(async (request: any) => {
    mockPending.set(request.identifier, request);
    return request.identifier;
  }),
  useLastNotificationResponse: () => null,
  IosAuthorizationStatus: { PROVISIONAL: 3, EPHEMERAL: 4 },
  AndroidImportance: { DEFAULT: 5 },
  SchedulableTriggerInputTypes: { DATE: 'date', TIME_INTERVAL: 'timeInterval' },
}));

const mockFiles: Record<string, string> = {};

jest.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///cache' },
  File: class {
    uri: string;
    constructor(...parts: string[]) {
      this.uri = parts.join('/');
    }
    get exists() {
      return this.uri in mockFiles;
    }
    create() {
      mockFiles[this.uri] = '';
    }
    delete() {
      delete mockFiles[this.uri];
    }
    async write(contents: string) {
      mockFiles[this.uri] = contents;
    }
    async text() {
      return mockFiles[this.uri];
    }
  },
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

jest.mock('@react-native-segmented-control/segmented-control', () => {
  const { Pressable, Text, View } = require('react-native');
  return {
    __esModule: true,
    default: ({ testID, values, selectedIndex, onChange }: any) => (
      <View testID={testID}>
        {values.map((label: string, index: number) => (
          <Pressable
            key={label}
            testID={`${testID}-${label}`}
            accessibilityState={{ selected: index === selectedIndex }}
            onPress={() => onChange({ nativeEvent: { selectedSegmentIndex: index } })}
          >
            <Text>{label}</Text>
          </Pressable>
        ))}
      </View>
    ),
  };
});

jest.mock('@react-native-community/datetimepicker', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: (props: any) => <View {...props} /> };
});

const APP_DIR = path.join(__dirname, '../src/app');
const START = new Date(2026, 10, 30, 10, 0, 0);
let alert: jest.SpyInstance;
let sheet: jest.SpyInstance;

beforeEach(async () => {
  jest.useFakeTimers();
  jest.setSystemTime(START);
  await AsyncStorage.clear();
  jest.clearAllMocks();
  mockPermission.granted = false;
  mockPending.clear();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  sheet = jest
    .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
    .mockImplementation(() => undefined);
});

/* ── helpers ─────────────────────────────────────────────────────────── */

const settle = () =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(800);
  });

async function launch(url = '/') {
  const app = await renderRouter(APP_DIR, { initialUrl: url });
  await settle();
  return app;
}

/** The last matching element: pushed and modal screens come after the tabs. */
async function press(testID: string) {
  const matches = await screen.findAllByTestId(testID);
  await fireEvent.press(matches[matches.length - 1]);
  await settle();
}

async function type(testID: string, text: string) {
  await fireEvent.changeText(screen.getByTestId(testID), text);
  await settle();
}

const lastAlert = () => alert.mock.calls.at(-1) as [string, string?, AlertButton[]?];

async function answerAlert(label: string) {
  const button = lastAlert()[2]?.find((item) => item.text === label);
  if (!button) throw new Error(`No "${label}" button in alert "${lastAlert()[0]}"`);
  await act(async () => button.onPress?.());
  await settle();
}

async function answerSheet(label: string) {
  const [options, callback] = sheet.mock.calls.at(-1);
  const index = options.options.findIndex((option: string) => option.startsWith(label));
  await act(async () => callback(index));
  await settle();
}

const saved = () => storage.getSubscriptions();

async function seed(...items: ReturnType<typeof subscription>[]) {
  for (const item of items) await storage.saveSubscription(item);
}

const rowNames = () =>
  screen
    .queryAllByTestId(/^subscription-row-/)
    .map((node) => String(node.props.testID).replace('subscription-row-', ''));

/* ── tests ───────────────────────────────────────────────────────────── */

describe('first run', () => {
  it('shows the welcome screen and adds nothing on its own', async () => {
    await launch();
    expect(screen.getByText('Every subscription. Under control.')).toBeTruthy();
    expect(await saved()).toEqual([]);
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('loads sample data on request and removes it after confirming', async () => {
    await launch();
    await press('welcome-demo');
    expect(await saved()).toHaveLength(8);
    expect(screen.getByTestId('summary-monthly')).toBeTruthy();
    expect(screen.getByTestId('summary-EUR')).toBeTruthy();
    // Loading samples never prompts for permission.
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Remove'));
    await settle();
    expect(lastAlert()[0]).toBe('Remove sample data?');
    await answerAlert('Remove');
    expect(await saved()).toEqual([]);
    expect(screen.getByTestId('welcome-demo')).toBeTruthy();
  });
});

describe('adding a subscription', () => {
  it('validates, saves, schedules reminders and survives a restart', async () => {
    const app = await launch();
    await press('welcome-add');
    expect(app.getPathname()).toBe('/subscription/new');

    await press('form-save');
    expect(screen.getByText('Enter a name for this subscription.')).toBeTruthy();
    expect(screen.getByText('Enter the price you pay each billing cycle.')).toBeTruthy();
    expect(await saved()).toEqual([]);

    await type('input-name', 'Gym Membership');
    await type('input-price', '4500');
    await press('currency-LKR');
    await press('category-Health & Fitness');
    await press('cycle-quarterly');
    await type('input-notes', 'Off-peak plan');
    expect(screen.queryByText('Enter a name for this subscription.')).toBeNull();
    await press('form-save');

    await waitFor(() => expect(app.getPathname()).toBe('/'));
    const [created] = await saved();
    expect(created).toMatchObject({
      name: 'Gym Membership',
      price: 4500,
      currency: 'LKR',
      category: 'Health & Fitness',
      billingCycle: 'quarterly',
      startDate: '2026-11-30',
      nextBillingDate: '2027-02-28',
      reminderEnabled: true,
      reminderDaysBefore: 3,
      notes: 'Off-peak plan',
      status: 'active',
    });
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        identifier: `subtrack:${created.id}:2027-02-28`,
        trigger: expect.objectContaining({ date: new Date(2027, 1, 25, 9, 0) }),
      }),
    );
    // No discard prompt after a successful save.
    expect(alert).not.toHaveBeenCalled();

    // A fresh launch reads the same subscription back from storage.
    await screen.unmount();
    await launch();
    expect(screen.getByTestId('summary-monthly')).toHaveTextContent('Rs 1,500.00');
  });

  it('fills in a popular service and supports a custom interval and a trial', async () => {
    await launch('/subscription/new');
    await press('preset-spotify');
    await type('input-price', '11.99');
    await press('cycle-custom');
    await type('input-custom-count', '6');
    await press('custom-unit-Weeks');
    await fireEvent(screen.getByTestId('switch-trial'), 'valueChange', true);
    await settle();
    await press('form-save');

    const [created] = await saved();
    expect(created).toMatchObject({
      name: 'Spotify',
      category: 'Music',
      billingCycle: 'custom',
      customInterval: { count: 6, unit: 'week' },
      trialEndDate: '2026-12-14',
      nextBillingDate: '2026-12-14',
      history: [],
    });
  });

  it('refuses a duplicate name', async () => {
    await seed(subscription({ name: 'Netflix' }));
    const app = await launch('/subscription/new');
    await type('input-name', 'netflix');
    await type('input-price', '5');
    await press('form-save');
    expect(screen.getByText(/You already track/)).toBeTruthy();
    expect(app.getPathname()).toBe('/subscription/new');
    expect(await saved()).toHaveLength(1);
  });

  it('saves only once on a double tap', async () => {
    await launch('/subscription/new');
    await type('input-name', 'Once');
    await type('input-price', '5');
    // Both save buttons, before the first save has finished.
    const first = screen.getByTestId('form-save');
    const second = screen.getByTestId('form-save-header');
    await act(async () => {
      void fireEvent.press(first);
      void fireEvent.press(second);
    });
    await settle();
    expect(await saved()).toHaveLength(1);
    // A second attempt would have raised a "couldn't save" alert.
    expect(alert).not.toHaveBeenCalled();
  });

  it('asks before discarding typed changes', async () => {
    const app = await launch();
    await press('welcome-add');
    await type('input-name', 'Half typed');
    await press('form-cancel');
    expect(lastAlert()[0]).toBe('Discard this subscription?');
    await answerAlert('Keep Editing');
    expect(app.getPathname()).toBe('/subscription/new');

    await press('form-cancel');
    await answerAlert('Discard');
    expect(app.getPathname()).toBe('/');
    expect(await saved()).toEqual([]);
  });
});

describe('managing a subscription', () => {
  it('pauses, resumes, cancels, reactivates and deletes', async () => {
    const sub = subscription({ name: 'Netflix' });
    await seed(sub);
    const app = await launch();
    await press('recent-Netflix');
    expect(app.getPathname()).toBe(`/subscription/${sub.id}`);

    await press('action-pause');
    expect((await saved())[0].status).toBe('paused');
    expect(screen.getByTestId('detail-summary')).toHaveTextContent('Paused');

    await press('action-resume');
    expect((await saved())[0].status).toBe('active');

    await press('action-cancel');
    expect(lastAlert()[0]).toBe('Cancel Netflix?');
    await answerAlert('Keep It');
    expect((await saved())[0].status).toBe('active');
    await press('action-cancel');
    await answerAlert('Mark as Cancelled');
    expect((await saved())[0].status).toBe('cancelled');

    await press('action-resume');
    expect((await saved())[0].status).toBe('active');

    await press('action-delete');
    await answerAlert('Delete');
    expect(await saved()).toEqual([]);
    expect(app.getPathname()).toBe('/');
  });

  it('edits and reschedules reminders for the new date', async () => {
    mockPermission.granted = true;
    const sub = subscription({ name: 'Netflix' });
    await seed(sub);
    const app = await launch(`/subscription/${sub.id}`);
    await press('detail-edit');
    expect(app.getPathname()).toBe(`/subscription/edit/${sub.id}`);

    expect(mockPending.has(`subtrack:${sub.id}:2026-12-30`)).toBe(true);
    await type('input-price', '22.50');
    await fireEvent(screen.getByTestId('date-next'), 'valueChange', {}, new Date(2026, 11, 12, 12));
    await settle();
    await press('form-save');

    const [updated] = await saved();
    expect(updated).toMatchObject({
      price: 22.5,
      nextBillingDate: '2026-12-12',
      billingAnchorDate: '2026-12-12',
    });
    expect(app.getPathname()).toBe(`/subscription/${sub.id}`);
    expect(screen.getByTestId('detail-price')).toHaveTextContent('$22.50', { exact: false });
    // The old date's reminder is gone and the new one is pending.
    expect(mockPending.has(`subtrack:${sub.id}:2026-12-30`)).toBe(false);
    expect(mockPending.has(`subtrack:${sub.id}:2026-12-12`)).toBe(true);
  });

  it('removes pending reminders when paused or deleted', async () => {
    mockPermission.granted = true;
    const sub = subscription({ name: 'Netflix' });
    await seed(sub);
    await launch(`/subscription/${sub.id}`);
    expect(mockPending.size).toBeGreaterThan(0);

    await press('action-pause');
    expect(mockPending.size).toBe(0);
    await press('action-resume');
    expect(mockPending.size).toBeGreaterThan(0);

    await press('action-delete');
    await answerAlert('Delete');
    expect(mockPending.size).toBe(0);
  });

  it('shows no errors while the permission prompt follows a save', async () => {
    let answer: () => void = () => undefined;
    jest.mocked(Notifications.requestPermissionsAsync).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answer = () => resolve({ granted: true, canAskAgain: true } as never);
        }),
    );
    await launch('/subscription/new');
    await type('input-name', 'Fresh');
    await type('input-price', '5');
    await press('form-save');
    expect(await saved()).toHaveLength(1);
    expect(screen.queryByText(/You already track/)).toBeNull();
    await act(async () => answer());
    await settle();
  });

  it('advances renewal dates when the app is opened later', async () => {
    await seed(subscription({ name: 'Netflix' }));
    jest.setSystemTime(new Date(2027, 1, 2, 9));
    await launch();
    expect((await saved())[0]).toMatchObject({ nextBillingDate: '2027-02-28' });
    expect((await saved())[0].history).toHaveLength(3);
  });

  it('explains when a subscription no longer exists', async () => {
    await launch('/subscription/missing');
    expect(screen.getByText('Subscription not found')).toBeTruthy();
  });
});

describe('subscription list', () => {
  beforeEach(async () => {
    await seed(
      subscription({ name: 'Netflix', price: 15 }),
      subscription({
        name: 'Spotify',
        category: 'Music',
        price: 25,
        nextBillingDate: '2026-12-05',
      }),
    );
    await storage.saveSubscription(
      subscription({ name: 'Old Plan', category: 'Other' }, { status: 'cancelled' }),
    );
  });

  it('searches, filters and sorts', async () => {
    await launch('/subscriptions');
    expect(rowNames()).toEqual(['Spotify', 'Netflix', 'Old Plan']);

    await type('search-input', 'spot');
    expect(rowNames()).toEqual(['Spotify']);
    await type('search-input', 'nothing');
    expect(screen.getByText('No matches')).toBeTruthy();
    await press('clear-filters');
    expect(rowNames()).toHaveLength(3);

    await press('status-filter-Cancelled');
    expect(rowNames()).toEqual(['Old Plan']);
    await press('status-filter-All');

    await press('filter-category-Music');
    expect(rowNames()).toEqual(['Spotify']);
    await press('filter-category-all');

    await press('sort-button');
    await answerSheet('Name');
    expect(rowNames()).toEqual(['Netflix', 'Old Plan', 'Spotify']);
    await press('sort-button');
    await answerSheet('Price: high to low');
    expect(rowNames()[0]).toBe('Spotify');
  });

  it('opens details from a row', async () => {
    const app = await launch('/subscriptions');
    await press('subscription-row-Netflix');
    expect(app.getPathname()).toMatch(/^\/subscription\/sub-/);
    expect(screen.getByTestId('detail-name')).toHaveTextContent('Netflix');
  });
});

describe('upcoming and analytics', () => {
  beforeEach(async () => {
    await seed(
      subscription({
        name: 'Today Co',
        price: 5,
        startDate: '2026-10-30',
        nextBillingDate: '2026-11-30',
      }),
      subscription({ name: 'Soon', price: 7, nextBillingDate: '2026-12-04' }),
      subscription({ name: 'Later', price: 100, currency: 'GBP', nextBillingDate: '2026-12-20' }),
    );
  });

  it('switches between today, week, month and calendar', async () => {
    await launch('/upcoming');
    expect(screen.getByTestId('total-USD')).toHaveTextContent('$12.00');
    expect(screen.queryByTestId('total-GBP')).toBeNull();

    await press('upcoming-range-Today');
    expect(screen.getByTestId('total-USD')).toHaveTextContent('$5.00');

    await press('upcoming-range-30 days');
    expect(screen.getByTestId('total-GBP')).toHaveTextContent('£100.00');

    await press('upcoming-range-Calendar');
    expect(screen.getByTestId('calendar-month')).toHaveTextContent('November 2026');
    await press('calendar-next');
    expect(screen.getByTestId('calendar-month')).toHaveTextContent('December 2026');
    await press('calendar-day-2026-12-04');
    expect(screen.getByText('Friday, 4 December')).toBeTruthy();
    // The dashboard tab lists the same renewal, so there can be more than one.
    expect(screen.getAllByTestId('payment-row-Soon').length).toBeGreaterThan(0);
    await press('calendar-previous');
    expect(screen.getByTestId('calendar-month')).toHaveTextContent('November 2026');
  });

  it('charts each currency separately', async () => {
    await launch('/analytics');
    expect(screen.getByTestId('analytics-monthly')).toHaveTextContent('$12.00');
    expect(screen.getByTestId('analytics-yearly')).toHaveTextContent('$144.00');
    await fireEvent(screen.getByTestId('analytics-currency-GBP'), 'press');
    await settle();
    expect(screen.getByTestId('analytics-monthly')).toHaveTextContent('£100.00');
    expect(screen.getByTestId('expensive-Later')).toBeTruthy();
  });
});

describe('settings', () => {
  it('saves preferences', async () => {
    const app = await launch('/settings');
    await press('setting-theme-Dark');
    await press('setting-default-reminder-7');
    await press('setting-currency');
    expect(app.getPathname()).toBe('/currency');
    await press('currency-option-LKR');
    expect(await storage.getSettings()).toMatchObject({
      theme: 'dark',
      defaultReminderDays: 7,
      primaryCurrency: 'LKR',
    });
    expect(app.getPathname()).toBe('/settings');
    await press('setting-about');
    expect(app.getPathname()).toBe('/about');
  });

  it('controls notifications', async () => {
    mockPermission.granted = true;
    await seed(subscription());
    await launch('/settings');
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalled();

    await fireEvent(screen.getByTestId('setting-time'), 'valueChange', {}, new Date(2026, 0, 1, 18, 30));
    await settle();
    expect((await storage.getSettings()).reminderTime).toEqual({ hour: 18, minute: 30 });

    await press('setting-test');
    expect(lastAlert()[0]).toBe('Test reminder scheduled');
    // Rescheduling renewals must not cancel the test before it fires.
    expect(mockPending.has('subtrack-test')).toBe(true);

    await fireEvent(screen.getByTestId('setting-notifications'), 'valueChange', false);
    await settle();
    expect([...mockPending.keys()]).toEqual(['subtrack-test']);
  });

  it('exports a backup through the share sheet', async () => {
    await seed(subscription({ name: 'Netflix' }));
    await launch('/settings');
    await press('setting-export');
    const uri = 'file:///cache/subtrack-backup-2026-11-30.json';
    expect(Sharing.shareAsync).toHaveBeenCalledWith(uri, expect.anything());
    expect(JSON.parse(mockFiles[uri]).subscriptions[0].name).toBe('Netflix');
  });

  it('imports a backup after asking how', async () => {
    await seed(subscription({ name: 'Existing' }));
    mockFiles['file:///picked.json'] = serializeBackup(
      [subscription({ name: 'Imported' })],
      DEFAULT_SETTINGS,
      new Date().toISOString(),
    );
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///picked.json', name: 'picked.json', lastModified: 0 }],
    });
    await launch('/settings');

    await press('setting-import');
    await answerSheet('Merge');
    expect((await saved()).map((sub) => sub.name)).toEqual(['Existing', 'Imported']);

    await press('setting-import');
    await answerSheet('Replace');
    await answerAlert('Replace');
    expect((await saved()).map((sub) => sub.name)).toEqual(['Imported']);
  });

  it('reports a bad backup without touching data', async () => {
    await seed(subscription({ name: 'Existing' }));
    mockFiles['file:///bad.json'] = 'garbage';
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///bad.json', name: 'bad.json', lastModified: 0 }],
    });
    await launch('/settings');
    await press('setting-import');
    expect(lastAlert()[0]).toBe('Import failed');
    expect(await saved()).toHaveLength(1);
  });

  it('adds and removes sample data', async () => {
    await launch('/settings');
    await press('setting-demo-load');
    expect(await saved()).toHaveLength(8);
    await press('setting-demo-remove');
    await answerAlert('Remove');
    expect(await saved()).toEqual([]);
  });

  it('clears everything only after confirmation', async () => {
    await seed(subscription());
    await storage.saveSettings({ theme: 'dark' });
    await launch('/settings');

    await press('setting-clear');
    await answerAlert('Cancel');
    expect(await saved()).toHaveLength(1);

    await press('setting-clear');
    await answerAlert('Clear Everything');
    expect(await saved()).toEqual([]);
    expect(await storage.getSettings()).toEqual(DEFAULT_SETTINGS);
  });
});

describe('damaged storage', () => {
  it('shows an error and can start fresh', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.subscriptions, '{broken');
    await launch();
    expect(screen.getByText('Couldn’t open your data')).toBeTruthy();
    await press('error-retry');
    await press('error-reset');
    await answerAlert('Start Fresh');
    expect(screen.queryByText('Couldn’t open your data')).toBeNull();
    expect(await saved()).toEqual([]);
  });
});
