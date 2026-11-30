import { CURRENCY_CODES, type CurrencyCode } from '@/types';

export interface CurrencyInfo {
  code: CurrencyCode;
  name: string;
  /** Prefix written before the amount. */
  symbol: string;
  /** `indian` groups as 12,34,567; everything else as 1,234,567. */
  grouping: 'western' | 'indian';
}

export const CURRENCIES: Record<CurrencyCode, CurrencyInfo> = {
  USD: { code: 'USD', name: 'US Dollar', symbol: '$', grouping: 'western' },
  LKR: { code: 'LKR', name: 'Sri Lankan Rupee', symbol: 'Rs ', grouping: 'western' },
  GBP: { code: 'GBP', name: 'British Pound', symbol: '£', grouping: 'western' },
  EUR: { code: 'EUR', name: 'Euro', symbol: '€', grouping: 'western' },
  INR: { code: 'INR', name: 'Indian Rupee', symbol: '₹', grouping: 'indian' },
  AUD: { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', grouping: 'western' },
  CAD: { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', grouping: 'western' },
  AED: { code: 'AED', name: 'UAE Dirham', symbol: 'AED ', grouping: 'western' },
};

/** All codes with the user's primary currency first. */
export function currenciesWithPrimaryFirst(primary: CurrencyCode): CurrencyCode[] {
  return [primary, ...CURRENCY_CODES.filter((code) => code !== primary)];
}
