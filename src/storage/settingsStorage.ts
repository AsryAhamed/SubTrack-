import { DEFAULT_SETTINGS } from '@/constants/defaults';
import type { AppSettings } from '@/types';
import { sanitizeSettings } from '@/utils/validation';

import { STORAGE_KEYS, readJSON, removeKeys, withLock, writeJSON } from './jsonStore';

async function read(): Promise<AppSettings> {
  const result = await readJSON(STORAGE_KEYS.settings);
  return result.status === 'ok' ? sanitizeSettings(result.value) : DEFAULT_SETTINGS;
}

export function getSettings(): Promise<AppSettings> {
  return withLock(read);
}

export function saveSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  return withLock(async () => {
    const next = sanitizeSettings({ ...(await read()), ...patch });
    await writeJSON(STORAGE_KEYS.settings, next);
    return next;
  });
}

export function clearSettings(): Promise<void> {
  return withLock(() => removeKeys([STORAGE_KEYS.settings]));
}
