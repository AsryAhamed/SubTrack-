/**
 * Persistence for subscriptions. Every mutation is an atomic read-modify-write
 * and returns the list as it now exists on disk.
 */
import type { ISODate, Subscription } from '@/types';
import { rollForward } from '@/utils/subscriptionOps';
import { duplicateMessage, findDuplicate, validateRecords } from '@/utils/validation';

import {
  STORAGE_KEYS,
  StorageError,
  keepRecoveryCopy,
  readJSON,
  removeKeys,
  withLock,
  writeJSON,
} from './jsonStore';

export const SCHEMA_VERSION = 1;

interface Envelope {
  version: number;
  subscriptions: Subscription[];
}

export interface LoadResult {
  subscriptions: Subscription[];
  /** Records that failed validation and were set aside in a recovery copy. */
  skipped: number;
}

const CORRUPT_MESSAGE = 'Your saved subscriptions are damaged and couldn’t be opened.';

/** Must run inside `withLock`. */
async function readAll(): Promise<LoadResult> {
  const result = await readJSON(STORAGE_KEYS.subscriptions);
  if (result.status === 'empty') return { subscriptions: [], skipped: 0 };
  if (result.status === 'corrupt') throw new StorageError('corrupt', CORRUPT_MESSAGE);

  const list = (result.value as Partial<Envelope> | null)?.subscriptions;
  if (!Array.isArray(list)) throw new StorageError('corrupt', CORRUPT_MESSAGE);

  const { valid, rejected } = validateRecords(list);
  if (rejected.length > 0) {
    // Preserve the original before the next write drops the bad records.
    await keepRecoveryCopy(JSON.stringify(result.value));
    await write(valid);
  }
  return { subscriptions: valid, skipped: rejected.length };
}

/** Must run inside `withLock`. */
async function write(subscriptions: Subscription[]): Promise<void> {
  const envelope: Envelope = { version: SCHEMA_VERSION, subscriptions };
  await writeJSON(STORAGE_KEYS.subscriptions, envelope);
}

function mutate(change: (current: Subscription[]) => Subscription[]): Promise<Subscription[]> {
  return withLock(async () => {
    const { subscriptions } = await readAll();
    const next = change(subscriptions);
    if (next !== subscriptions) await write(next);
    return next;
  });
}

function assertUnique(sub: Subscription, others: Subscription[]): void {
  if (sub.status !== 'cancelled' && findDuplicate(sub.name, others, sub.id)) {
    throw new StorageError('duplicate', duplicateMessage(sub.name));
  }
}

export function getSubscriptions(): Promise<Subscription[]> {
  return withLock(async () => (await readAll()).subscriptions);
}

/** Loads the list, first advancing any renewal dates that have passed. */
export function loadSubscriptions(today: ISODate): Promise<LoadResult> {
  return withLock(async () => {
    const { subscriptions, skipped } = await readAll();
    const rolled = subscriptions.map((sub) => rollForward(sub, today));
    const changed = rolled.some((sub, i) => sub !== subscriptions[i]);
    if (changed) await write(rolled);
    return { subscriptions: changed ? rolled : subscriptions, skipped };
  });
}

/** Adds a new subscription. Rejects repeated ids and duplicate live names. */
export function saveSubscription(subscription: Subscription): Promise<Subscription[]> {
  return mutate((current) => {
    if (current.some((item) => item.id === subscription.id)) {
      throw new StorageError('duplicate', 'This subscription has already been saved.');
    }
    assertUnique(subscription, current);
    return [...current, subscription];
  });
}

export function saveSubscriptions(added: Subscription[]): Promise<Subscription[]> {
  return mutate((current) => {
    const next = [...current];
    for (const sub of added) {
      if (next.some((item) => item.id === sub.id) || findDuplicate(sub.name, next)) continue;
      next.push(sub);
    }
    return next.length === current.length ? current : next;
  });
}

export function updateSubscription(
  id: string,
  change: (current: Subscription) => Subscription,
): Promise<Subscription[]> {
  return mutate((current) => {
    const existing = current.find((item) => item.id === id);
    if (!existing) throw new StorageError('missing', 'This subscription no longer exists.');
    const updated = change(existing);
    if (updated === existing) return current;
    assertUnique(updated, current);
    return current.map((item) => (item.id === id ? updated : item));
  });
}

export function deleteSubscription(id: string): Promise<Subscription[]> {
  return mutate((current) => current.filter((item) => item.id !== id));
}

export function deleteDemoSubscriptions(): Promise<Subscription[]> {
  return mutate((current) => current.filter((item) => !item.isDemo));
}

export function replaceSubscriptions(next: Subscription[]): Promise<Subscription[]> {
  return withLock(async () => {
    await write(next);
    return next;
  });
}

export function clearSubscriptions(): Promise<void> {
  return withLock(() => removeKeys([STORAGE_KEYS.subscriptions]));
}

/** Escape hatch for damaged data: keep a copy of it, then start empty. */
export function resetDamagedSubscriptions(): Promise<void> {
  return withLock(async () => {
    const result = await readJSON(STORAGE_KEYS.subscriptions);
    if (result.status !== 'empty') {
      await keepRecoveryCopy(
        result.status === 'corrupt' ? result.raw : JSON.stringify(result.value),
      );
    }
    await removeKeys([STORAGE_KEYS.subscriptions]);
  });
}
