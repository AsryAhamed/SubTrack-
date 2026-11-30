import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_SETTINGS } from '@/constants/defaults';
import * as storage from '@/storage';
import { STORAGE_KEYS, listRecoveryKeys } from '@/storage/jsonStore';
import { pauseSubscription } from '@/utils/subscriptionOps';

import { NOW, TODAY, subscription } from './helpers/factory';

beforeEach(() => AsyncStorage.clear());

const parsed = (text: string) => {
  const result = storage.parseBackup(text);
  if (!result.ok) throw new Error(result.error);
  return result.backup;
};

describe('subscriptions', () => {
  it('saves, reads, updates and deletes', async () => {
    const sub = subscription();
    await storage.saveSubscription(sub);
    expect(await storage.getSubscriptions()).toEqual([sub]);

    await storage.updateSubscription(sub.id, (current) => ({ ...current, price: 20 }));
    expect((await storage.getSubscriptions())[0].price).toBe(20);

    await storage.deleteSubscription(sub.id);
    expect(await storage.getSubscriptions()).toEqual([]);
  });

  it('persists to AsyncStorage under a versioned envelope', async () => {
    await storage.saveSubscription(subscription());
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.subscriptions);
    expect(JSON.parse(raw!)).toMatchObject({ version: 1, subscriptions: [{ name: 'Netflix' }] });
  });

  it('does not lose writes made at the same time', async () => {
    await Promise.all(
      ['A', 'B', 'C', 'D'].map((name) => storage.saveSubscription(subscription({ name }))),
    );
    expect(await storage.getSubscriptions()).toHaveLength(4);
  });

  it('rejects duplicates and unknown ids', async () => {
    const sub = subscription();
    await storage.saveSubscription(sub);
    await expect(storage.saveSubscription(sub)).rejects.toMatchObject({ code: 'duplicate' });
    await expect(storage.saveSubscription(subscription({ name: 'NETFLIX' }))).rejects.toMatchObject({
      code: 'duplicate',
    });
    await expect(storage.updateSubscription('nope', (s) => s)).rejects.toMatchObject({
      code: 'missing',
    });
  });

  it('blocks renaming or reactivating into a duplicate', async () => {
    const old = subscription({}, { status: 'cancelled' });
    const current = subscription();
    await storage.saveSubscription(old);
    await storage.saveSubscription(current);
    await expect(
      storage.updateSubscription(old.id, (s) => ({ ...s, status: 'active' })),
    ).rejects.toMatchObject({ code: 'duplicate' });
  });

  it('keeps working after a failed write', async () => {
    await storage.saveSubscription(subscription());
    await expect(storage.saveSubscription(subscription())).rejects.toThrow();
    await storage.saveSubscription(subscription({ name: 'Next' }));
    expect(await storage.getSubscriptions()).toHaveLength(2);
  });

  it('advances passed renewals on load and saves the result', async () => {
    await storage.saveSubscription(subscription());
    const { subscriptions } = await storage.loadSubscriptions('2027-01-02');
    expect(subscriptions[0].nextBillingDate).toBe('2027-01-30');
    expect((await storage.getSubscriptions())[0].history).toHaveLength(2);
  });

  it('removes only sample data', async () => {
    await storage.saveSubscription(subscription({ name: 'Mine' }));
    await storage.saveSubscription(subscription({ name: 'Sample' }, { isDemo: true }));
    const remaining = await storage.deleteDemoSubscriptions();
    expect(remaining.map((sub) => sub.name)).toEqual(['Mine']);
  });
});

describe('damaged data', () => {
  it('refuses to overwrite unreadable data', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.subscriptions, '{oops');
    await expect(storage.getSubscriptions()).rejects.toMatchObject({ code: 'corrupt' });
    await expect(storage.saveSubscription(subscription())).rejects.toThrow();
    expect(await AsyncStorage.getItem(STORAGE_KEYS.subscriptions)).toBe('{oops');
  });

  it('keeps a recovery copy when starting fresh', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.subscriptions, '{oops');
    await storage.resetDamagedSubscriptions();
    const [key] = await listRecoveryKeys();
    expect(await AsyncStorage.getItem(key)).toBe('{oops');
    expect(await storage.getSubscriptions()).toEqual([]);
  });

  it('sets bad records aside without losing the good ones', async () => {
    const good = subscription();
    await AsyncStorage.setItem(
      STORAGE_KEYS.subscriptions,
      JSON.stringify({ version: 1, subscriptions: [good, { id: 'bad' }] }),
    );
    const result = await storage.loadSubscriptions(TODAY);
    expect(result).toMatchObject({ skipped: 1, subscriptions: [{ id: good.id }] });
    expect(await listRecoveryKeys()).toHaveLength(1);
    expect((await storage.loadSubscriptions(TODAY)).skipped).toBe(0);
  });
});

describe('settings', () => {
  it('starts with defaults and merges changes', async () => {
    expect(await storage.getSettings()).toEqual(DEFAULT_SETTINGS);
    await storage.saveSettings({ theme: 'dark' });
    await storage.saveSettings({ primaryCurrency: 'LKR' });
    expect(await storage.getSettings()).toEqual({
      ...DEFAULT_SETTINGS,
      theme: 'dark',
      primaryCurrency: 'LKR',
    });
  });

  it('falls back to defaults if settings are damaged', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.settings, 'nope');
    expect(await storage.getSettings()).toEqual(DEFAULT_SETTINGS);
  });
});

describe('backup', () => {
  async function seed() {
    await storage.saveSubscription(subscription({ name: 'Netflix' }));
    await storage.saveSubscription(
      pauseSubscription(subscription({ name: 'Spotify' }), { today: TODAY, now: NOW }),
    );
    await storage.saveSettings({ primaryCurrency: 'GBP' });
  }

  it('round-trips everything through export, clear and replace', async () => {
    await seed();
    const before = await storage.getSubscriptions();
    const json = await storage.exportBackup();

    await storage.clearAllData();
    expect(await storage.getSubscriptions()).toEqual([]);
    expect(await storage.getSettings()).toEqual(DEFAULT_SETTINGS);

    await storage.importBackup(parsed(json), 'replace', TODAY);
    expect(await storage.getSubscriptions()).toEqual(before);
    expect((await storage.getSettings()).primaryCurrency).toBe('GBP');
  });

  it('merges without duplicating, taking only newer copies', async () => {
    await seed();
    const json = await storage.exportBackup();
    const backup = parsed(json);
    const [netflix] = backup.subscriptions;
    backup.subscriptions = [
      { ...netflix, price: 99, updatedAt: '2030-01-01T00:00:00.000Z' },
      backup.subscriptions[1],
      subscription({ name: 'New One' }),
      subscription({ name: 'spotify' }),
    ];

    const result = await storage.importBackup(backup, 'merge', TODAY);
    expect(result).toMatchObject({ added: 1, updated: 1, unchanged: 2 });
    const after = await storage.getSubscriptions();
    expect(after).toHaveLength(3);
    expect(after.find((sub) => sub.name === 'Netflix')?.price).toBe(99);
  });

  it.each([
    ['not json', /valid JSON/],
    ['{"hello": 1}', /isn’t a SubTrack backup/],
    ['{"app":"SubTrack","schemaVersion":99,"subscriptions":[]}', /newer version/],
    ['{"app":"SubTrack","schemaVersion":1,"subscriptions":[{}]}', /could be read/],
  ])('rejects %s', (text, message) => {
    const result = storage.parseBackup(text);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(message);
  });

  it('reports how many records will be skipped', () => {
    const text = JSON.stringify({
      app: 'SubTrack',
      schemaVersion: 1,
      subscriptions: [subscription(), { id: 'bad' }],
    });
    expect(parsed(text)).toMatchObject({ skipped: 1, settings: null });
  });

  it('removes recovery copies when clearing all data', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.subscriptions, '{oops');
    await storage.resetDamagedSubscriptions();
    await storage.clearAllData();
    expect(await AsyncStorage.getAllKeys()).toEqual([]);
  });
});
