import type { AppSettings } from '@/types';

export const DEFAULT_SETTINGS: AppSettings = {
  primaryCurrency: 'USD',
  theme: 'system',
  notificationsEnabled: true,
  reminderTime: { hour: 9, minute: 0 },
  defaultReminderDays: 3,
};

export const APP_NAME = 'SubTrack';
export const APP_TAGLINE = 'Every subscription. Under control.';

export const LIMITS = {
  nameLength: 60,
  notesLength: 500,
  /** Largest "every N" accepted for a custom billing cycle. */
  customCount: 365,
} as const;
