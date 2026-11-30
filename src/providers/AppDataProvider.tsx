/**
 * Holds what's on disk, exposes the actions that change it, and keeps renewal
 * dates and pending notifications in step.
 */
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import { DEFAULT_SETTINGS } from '@/constants/defaults';
import { buildDemoSubscriptions } from '@/constants/demo';
import { createId } from '@/services/id';
import {
  getPermission,
  requestPermission,
  syncReminders,
  type PermissionState,
} from '@/services/notifications';
import * as storage from '@/storage';
import type { AppSettings, ISODate, Subscription, SubscriptionValues } from '@/types';
import { todayISO } from '@/utils/date';
import { planReminders } from '@/utils/reminders';
import {
  applyEdit,
  cancelSubscription,
  createSubscription,
  pauseSubscription,
  resumeSubscription,
  rollForward,
} from '@/utils/subscriptionOps';

export type LoadState =
  | { phase: 'loading' }
  | { phase: 'ready' }
  | { phase: 'error'; message: string; damaged: boolean };

export interface AppData {
  load: LoadState;
  subscriptions: Subscription[];
  settings: AppSettings;
  /** The user's calendar date; changes at midnight and on return to the app. */
  today: ISODate;
  now: Date;
  /** Records set aside as unreadable during the last load. */
  skippedRecords: number;
  dismissSkippedNotice(): void;

  permission: PermissionState;
  scheduledReminders: number;
  /** Asks for notification permission (if undecided) and reschedules. */
  enableReminders(): Promise<PermissionState>;

  retryLoad(): Promise<void>;
  resetDamagedData(): Promise<void>;

  addSubscription(values: SubscriptionValues): Promise<Subscription>;
  editSubscription(id: string, values: SubscriptionValues): Promise<void>;
  pause(id: string): Promise<void>;
  resume(id: string): Promise<void>;
  cancel(id: string): Promise<void>;
  remove(id: string): Promise<void>;

  /** Resolves to the number of sample subscriptions added. */
  loadDemoData(): Promise<number>;
  removeDemoData(): Promise<void>;

  updateSettings(patch: Partial<AppSettings>): Promise<void>;
  exportBackup(): Promise<string>;
  importBackup(backup: storage.ParsedBackup, mode: storage.ImportMode): Promise<storage.MergeResult>;
  clearAllData(): Promise<void>;
}

const AppDataContext = createContext<AppData | null>(null);

/** Read at the moment of an action, not at render time. */
const clock = () => ({ today: todayISO(), now: new Date().toISOString() });

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [load, setLoad] = useState<LoadState>({ phase: 'loading' });
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [now, setNow] = useState(() => new Date());
  const [skippedRecords, setSkippedRecords] = useState(0);
  const [permission, setPermission] = useState<PermissionState>('undetermined');
  const [scheduledReminders, setScheduledReminders] = useState(0);
  // Bumped to force a reschedule when nothing in the data itself changed.
  const [syncRequest, setSyncRequest] = useState(0);
  const today = todayISO(now);
  const loadedFor = useRef<ISODate | null>(null);

  const reload = useCallback(() => {
    const date = todayISO();
    return Promise.all([storage.getSettings(), storage.loadSubscriptions(date)]).then(
      ([loadedSettings, result]) => {
        loadedFor.current = date;
        setSettings(loadedSettings);
        setSubscriptions(result.subscriptions);
        if (result.skipped > 0) setSkippedRecords(result.skipped);
        setLoad({ phase: 'ready' });
      },
      (error: unknown) => {
        setLoad({
          phase: 'error',
          message: error instanceof Error ? error.message : 'Something went wrong while loading.',
          damaged: error instanceof storage.StorageError && error.code === 'corrupt',
        });
      },
    );
  }, []);

  useEffect(() => {
    reload();
    getPermission().then(setPermission);
  }, [reload]);

  // Keep the clock current while open, and catch up whenever the app returns.
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      setNow(new Date());
      // Permission may have been changed in iOS Settings; reminders may have fired.
      getPermission().then(setPermission);
      setSyncRequest((value) => value + 1);
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);

  // A new day: advance any renewals that have now passed.
  useEffect(() => {
    if (load.phase === 'ready' && loadedFor.current !== today) reload();
  }, [today, load.phase, reload]);

  useEffect(() => {
    if (load.phase !== 'ready') return;
    const timer = setTimeout(() => {
      syncReminders(planReminders(subscriptions, settings, new Date()))
        .then(setScheduledReminders)
        .catch(() => setScheduledReminders(0));
    }, 250);
    return () => clearTimeout(timer);
  }, [load.phase, subscriptions, settings, permission, syncRequest]);

  const actions = useMemo(() => {
    const change = async (id: string, update: (sub: Subscription) => Subscription) => {
      setSubscriptions(await storage.updateSubscription(id, update));
    };

    return {
      dismissSkippedNotice: () => setSkippedRecords(0),

      async enableReminders() {
        const state = await requestPermission();
        setPermission(state);
        setSyncRequest((value) => value + 1);
        return state;
      },

      async retryLoad() {
        setLoad({ phase: 'loading' });
        await reload();
      },

      async resetDamagedData() {
        setLoad({ phase: 'loading' });
        try {
          await storage.resetDamagedSubscriptions();
        } finally {
          await reload();
        }
      },

      async addSubscription(values: SubscriptionValues) {
        const created = createSubscription(values, { ...clock(), id: createId() });
        setSubscriptions(await storage.saveSubscription(created));
        return created;
      },

      editSubscription: (id: string, values: SubscriptionValues) =>
        change(id, (sub) => applyEdit(rollForward(sub, todayISO()), values, clock())),
      pause: (id: string) => change(id, (sub) => pauseSubscription(sub, clock())),
      resume: (id: string) => change(id, (sub) => resumeSubscription(sub, clock())),
      cancel: (id: string) => change(id, (sub) => cancelSubscription(sub, clock())),

      async remove(id: string) {
        setSubscriptions(await storage.deleteSubscription(id));
      },

      async loadDemoData() {
        const before = (await storage.getSubscriptions()).length;
        const demo = buildDemoSubscriptions(todayISO(), new Date(), createId);
        const next = await storage.saveSubscriptions(demo);
        setSubscriptions(next);
        return next.length - before;
      },

      async removeDemoData() {
        setSubscriptions(await storage.deleteDemoSubscriptions());
      },

      async updateSettings(patch: Partial<AppSettings>) {
        setSettings(await storage.saveSettings(patch));
      },

      exportBackup: () => storage.exportBackup(),

      async importBackup(backup: storage.ParsedBackup, mode: storage.ImportMode) {
        const result = await storage.importBackup(backup, mode, todayISO());
        await reload();
        return result;
      },

      async clearAllData() {
        await storage.clearAllData();
        setSkippedRecords(0);
        await reload();
      },
    };
  }, [reload]);

  const value: AppData = {
    ...actions,
    load,
    subscriptions,
    settings,
    today,
    now,
    skippedRecords,
    permission,
    scheduledReminders,
  };

  return <AppDataContext value={value}>{children}</AppDataContext>;
}

export function useAppData(): AppData {
  const context = use(AppDataContext);
  if (!context) throw new Error('useAppData must be used inside AppDataProvider');
  return context;
}
