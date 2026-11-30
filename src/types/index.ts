/** A calendar date with no time or timezone, formatted `YYYY-MM-DD`. */
export type ISODate = string;

export const CURRENCY_CODES = ['USD', 'LKR', 'GBP', 'EUR', 'INR', 'AUD', 'CAD', 'AED'] as const;
export type CurrencyCode = (typeof CURRENCY_CODES)[number];

export const BILLING_CYCLES = [
  'weekly',
  'monthly',
  'quarterly',
  'semiannual',
  'yearly',
  'custom',
] as const;
export type BillingCycle = (typeof BILLING_CYCLES)[number];

export const INTERVAL_UNITS = ['day', 'week', 'month', 'year'] as const;
export type IntervalUnit = (typeof INTERVAL_UNITS)[number];

export interface CustomInterval {
  count: number;
  unit: IntervalUnit;
}

export const SUBSCRIPTION_STATUSES = ['active', 'paused', 'cancelled'] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const CATEGORIES = [
  'Entertainment',
  'Music',
  'Productivity',
  'Cloud Storage',
  'AI Tools',
  'Developer',
  'News & Reading',
  'Health & Fitness',
  'Education',
  'Gaming',
  'Utilities',
  'Finance',
  'Other',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const REMINDER_OPTIONS = [0, 1, 3, 7] as const;
export type ReminderDays = (typeof REMINDER_OPTIONS)[number];

export interface ServiceIconSpec {
  /** Key into the icon registry, or `monogram` to show the first letter of the name. */
  glyph: string;
  /** Tile background colour, `#RRGGBB`. */
  color: string;
}

export interface PaymentRecord {
  date: ISODate;
  amount: number;
  currency: CurrencyCode;
  /**
   * `true` when the entry was inferred from the start date at the time the
   * subscription was added; `false` when the app saw the renewal date pass.
   */
  estimated: boolean;
}

export interface Subscription {
  id: string;
  name: string;
  category: Category;
  icon: ServiceIconSpec;
  price: number;
  currency: CurrencyCode;
  billingCycle: BillingCycle;
  /** Set only when `billingCycle` is `custom`. */
  customInterval: CustomInterval | null;
  startDate: ISODate;
  nextBillingDate: ISODate;
  /**
   * The date every renewal is counted from. Keeping it separate from
   * `nextBillingDate` stops month-end schedules drifting (31 Jan → 28 Feb → 31 Mar).
   */
  billingAnchorDate: ISODate;
  /** Day the free trial ends, which is also the day of the first charge. */
  trialEndDate: ISODate | null;
  status: SubscriptionStatus;
  /** Day the subscription was last paused, resumed or cancelled. */
  statusChangedDate: ISODate | null;
  reminderEnabled: boolean;
  reminderDaysBefore: ReminderDays;
  notes: string;
  /** Past payments, oldest first. */
  history: PaymentRecord[];
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Validated user input, ready to become (or update) a subscription. */
export type SubscriptionValues = Pick<
  Subscription,
  | 'name'
  | 'category'
  | 'icon'
  | 'price'
  | 'currency'
  | 'billingCycle'
  | 'customInterval'
  | 'startDate'
  | 'nextBillingDate'
  | 'trialEndDate'
  | 'reminderEnabled'
  | 'reminderDaysBefore'
  | 'notes'
>;

export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export interface TimeOfDay {
  hour: number;
  minute: number;
}

export interface AppSettings {
  primaryCurrency: CurrencyCode;
  theme: ThemePreference;
  notificationsEnabled: boolean;
  reminderTime: TimeOfDay;
  defaultReminderDays: ReminderDays;
}

export interface BackupFile {
  app: 'SubTrack';
  schemaVersion: number;
  exportedAt: string;
  settings: AppSettings;
  subscriptions: Subscription[];
}
