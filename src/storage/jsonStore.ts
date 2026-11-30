/** Thin JSON layer over AsyncStorage, with serialised writes and recovery copies. */
import AsyncStorage from '@react-native-async-storage/async-storage';

export const STORAGE_KEYS = {
  subscriptions: 'subtrack/subscriptions',
  settings: 'subtrack/settings',
  recoveryPrefix: 'subtrack/recovery/',
} as const;

export type StorageErrorCode = 'read' | 'write' | 'corrupt' | 'duplicate' | 'missing';

export class StorageError extends Error {
  constructor(
    readonly code: StorageErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'StorageError';
  }
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * Runs storage tasks one at a time, so two quick actions can't both read the old
 * list and overwrite each other. Do not call `withLock` from inside a task.
 */
export function withLock<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task);
  queue = run.catch(() => undefined);
  return run;
}

export type ReadResult =
  { status: 'empty' } | { status: 'ok'; value: unknown } | { status: 'corrupt'; raw: string };

export async function readJSON(key: string): Promise<ReadResult> {
  let raw: string | null;
  try {
    raw = await AsyncStorage.getItem(key);
  } catch {
    throw new StorageError('read', 'Your saved data couldn’t be read.');
  }
  if (raw === null) return { status: 'empty' };
  try {
    return { status: 'ok', value: JSON.parse(raw) };
  } catch {
    return { status: 'corrupt', raw };
  }
}

export async function writeJSON(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    throw new StorageError('write', 'Your changes couldn’t be saved. Check free space and retry.');
  }
}

/** Keeps the untouched text of unreadable data so nothing is silently lost. */
export async function keepRecoveryCopy(raw: string): Promise<void> {
  try {
    await AsyncStorage.setItem(`${STORAGE_KEYS.recoveryPrefix}${Date.now()}`, raw);
  } catch {
    throw new StorageError('write', 'A recovery copy couldn’t be saved.');
  }
}

export async function removeKeys(keys: string[]): Promise<void> {
  try {
    for (const key of keys) await AsyncStorage.removeItem(key);
  } catch {
    throw new StorageError('write', 'Your data couldn’t be removed.');
  }
}

export async function listRecoveryKeys(): Promise<string[]> {
  const keys = await AsyncStorage.getAllKeys();
  return keys.filter((key) => key.startsWith(STORAGE_KEYS.recoveryPrefix));
}
