import { CURRENCIES } from '@/constants/currencies';
import type { CurrencyCode } from '@/types';

export const MAX_PRICE = 10_000_000;

function groupDigits(digits: string, grouping: 'western' | 'indian'): string {
  if (digits.length <= 3) return digits;
  const tail = digits.slice(-3);
  const head = digits.slice(0, -3);
  const size = grouping === 'indian' ? 2 : 3;
  const groups: string[] = [];
  for (let end = head.length; end > 0; end -= size) {
    groups.unshift(head.slice(Math.max(0, end - size), end));
  }
  return `${groups.join(',')},${tail}`;
}

/** "$1,234.50". Deterministic on every platform, with no locale surprises. */
export function formatMoney(amount: number, currency: CurrencyCode): string {
  const { symbol, grouping } = CURRENCIES[currency];
  // The epsilon corrects binary representation, so 1.005 rounds up.
  const cents = Math.round((Math.abs(amount) + Number.EPSILON) * 100);
  const whole = groupDigits(String(Math.floor(cents / 100)), grouping);
  const fraction = String(cents % 100).padStart(2, '0');
  return `${amount < 0 && cents > 0 ? '-' : ''}${symbol}${whole}.${fraction}`;
}

/** Short form for chart axes: 0, 850, 1.2K, 3M. */
export function formatCompact(amount: number): string {
  const trim = (n: number) => String(Math.round(n * 10) / 10);
  if (amount >= 1_000_000) return `${trim(amount / 1_000_000)}M`;
  if (amount >= 1_000) return `${trim(amount / 1_000)}K`;
  return trim(amount);
}

/**
 * Parses typed prices. Accepts "15.99", "15,99" (decimal comma) and
 * "1,500.00" (thousands separators). Returns `null` if it is not a clean amount
 * with at most two decimals.
 */
export function parsePrice(input: string): number | null {
  let text = input.replace(/\s/g, '');
  if (/^\d+,\d{1,2}$/.test(text)) {
    text = text.replace(',', '.');
  } else if (/^\d{1,3}(,\d{2,3})*,\d{3}(\.\d*)?$/.test(text)) {
    text = text.replace(/,/g, '');
  }
  if (!/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(text)) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}
