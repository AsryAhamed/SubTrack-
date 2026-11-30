/** JSON backup: build, inspect, and apply. */
import type { AppSettings, BackupFile, ISODate, Subscription } from '@/types';
import { rollForward } from '@/utils/subscriptionOps';
import { findDuplicate, sanitizeSettings, validateRecords } from '@/utils/validation';

import { listRecoveryKeys, removeKeys } from './jsonStore';
import { clearSettings, getSettings, saveSettings } from './settingsStorage';
import {
  SCHEMA_VERSION,
  clearSubscriptions,
  getSubscriptions,
  replaceSubscriptions,
} from './subscriptionStorage';

export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;

export function backupFileName(today: ISODate): string {
  return `subtrack-backup-${today}.json`;
}

export function serializeBackup(
  subscriptions: Subscription[],
  settings: AppSettings,
  exportedAt: string,
): string {
  const file: BackupFile = {
    app: 'SubTrack',
    schemaVersion: SCHEMA_VERSION,
    exportedAt,
    settings,
    subscriptions,
  };
  return JSON.stringify(file, null, 2);
}

export async function exportBackup(now: Date = new Date()): Promise<string> {
  const [subscriptions, settings] = await Promise.all([getSubscriptions(), getSettings()]);
  return serializeBackup(subscriptions, settings, now.toISOString());
}

export interface ParsedBackup {
  subscriptions: Subscription[];
  /** `null` when the file carries none. */
  settings: AppSettings | null;
  /** Records in the file that were invalid or duplicated. */
  skipped: number;
}

export type ParseResult = { ok: true; backup: ParsedBackup } | { ok: false; error: string };

/** Reads a backup without changing anything, so the user can confirm first. */
export function parseBackup(text: string): ParseResult {
  const fail = (error: string) => ({ ok: false as const, error });
  if (text.length > MAX_BACKUP_BYTES) return fail('That file is too large to be a SubTrack backup.');

  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^﻿/, ''));
  } catch {
    return fail('That file isn’t valid JSON.');
  }

  const file = (typeof data === 'object' && data !== null ? data : {}) as Partial<BackupFile>;
  if (file.app !== 'SubTrack' || !Array.isArray(file.subscriptions)) {
    return fail('That file isn’t a SubTrack backup.');
  }
  if (typeof file.schemaVersion !== 'number' || file.schemaVersion > SCHEMA_VERSION) {
    return fail('This backup was made by a newer version of SubTrack. Update the app first.');
  }

  const { valid, rejected } = validateRecords(file.subscriptions);
  if (valid.length === 0 && rejected.length > 0) {
    return fail('None of the subscriptions in that file could be read.');
  }
  return {
    ok: true,
    backup: {
      subscriptions: valid,
      settings: file.settings ? sanitizeSettings(file.settings) : null,
      skipped: rejected.length,
    },
  };
}

export interface MergeResult {
  subscriptions: Subscription[];
  added: number;
  updated: number;
  unchanged: number;
}

/**
 * Combines a backup with current data. A matching id is replaced only if the
 * backup copy is newer; a different id with an already-used name is left out.
 */
export function mergeSubscriptions(
  current: readonly Subscription[],
  incoming: readonly Subscription[],
): MergeResult {
  const result = [...current];
  let added = 0;
  let updated = 0;
  let unchanged = 0;

  for (const sub of incoming) {
    const index = result.findIndex((item) => item.id === sub.id);
    const clash = sub.status !== 'cancelled' && findDuplicate(sub.name, result, sub.id);
    if (clash || (index >= 0 && sub.updatedAt <= result[index].updatedAt)) {
      unchanged += 1;
    } else if (index >= 0) {
      result[index] = sub;
      updated += 1;
    } else {
      result.push(sub);
      added += 1;
    }
  }
  return { subscriptions: result, added, updated, unchanged };
}

export type ImportMode = 'merge' | 'replace';

/**
 * Applies a parsed backup. "Replace" restores subscriptions and settings;
 * "merge" only adds and updates subscriptions.
 */
export async function importBackup(
  backup: ParsedBackup,
  mode: ImportMode,
  today: ISODate,
): Promise<MergeResult> {
  const current = mode === 'merge' ? await getSubscriptions() : [];
  const merged = mergeSubscriptions(current, backup.subscriptions);
  merged.subscriptions = merged.subscriptions.map((sub) => rollForward(sub, today));

  await replaceSubscriptions(merged.subscriptions);
  if (mode === 'replace' && backup.settings) await saveSettings(backup.settings);
  return merged;
}

/** Removes subscriptions, settings and any recovery copies. */
export async function clearAllData(): Promise<void> {
  await clearSubscriptions();
  await clearSettings();
  await removeKeys(await listRecoveryKeys());
}
