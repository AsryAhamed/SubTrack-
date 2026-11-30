/**
 * Calendar-date maths on `YYYY-MM-DD` strings.
 *
 * Renewal dates are calendar days, not instants, so all arithmetic goes through
 * UTC where every day is exactly 24 hours. Local time is only consulted to answer
 * "what day is it for the user right now?" and to build notification fire times.
 */
import type { ISODate, TimeOfDay } from '@/types';

const MS_PER_DAY = 86_400_000;
const ISO_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export interface DateParts {
  year: number;
  /** 1–12 */
  month: number;
  day: number;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Returns `null` for anything that is not a real calendar date. */
export function parseISODate(value: unknown): DateParts | null {
  if (typeof value !== 'string') return null;
  const match = ISO_PATTERN.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1970 || year > 2200 || month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

export function isISODate(value: unknown): value is ISODate {
  return parseISODate(value) !== null;
}

function partsOf(date: ISODate): DateParts {
  const parts = parseISODate(date);
  if (!parts) throw new RangeError(`Invalid date: ${date}`);
  return parts;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function toISODate(year: number, month: number, day: number): ISODate {
  return `${year}-${pad(month)}-${pad(day)}`;
}

function toDayNumber(date: ISODate): number {
  const { year, month, day } = partsOf(date);
  return Math.round(Date.UTC(year, month - 1, day) / MS_PER_DAY);
}

function fromDayNumber(dayNumber: number): ISODate {
  const d = new Date(dayNumber * MS_PER_DAY);
  return toISODate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** The user's local calendar date. */
export function todayISO(now: Date = new Date()): ISODate {
  return toISODate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function addDays(date: ISODate, amount: number): ISODate {
  return fromDayNumber(toDayNumber(date) + amount);
}

/** Adds months, clamping to the last day when the target month is shorter. */
export function addMonths(date: ISODate, amount: number): ISODate {
  const { year, month, day } = partsOf(date);
  const index = year * 12 + (month - 1) + amount;
  const nextYear = Math.floor(index / 12);
  const nextMonth = index - nextYear * 12 + 1;
  return toISODate(nextYear, nextMonth, Math.min(day, daysInMonth(nextYear, nextMonth)));
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function diffDays(from: ISODate, to: ISODate): number {
  return toDayNumber(to) - toDayNumber(from);
}

export function compareDates(a: ISODate, b: ISODate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** 0 = Sunday. */
export function weekdayOf(date: ISODate): number {
  const { year, month, day } = partsOf(date);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export type MonthKey = string; // YYYY-MM

export function monthKeyOf(date: ISODate): MonthKey {
  return date.slice(0, 7);
}

export function startOfMonth(date: ISODate): ISODate {
  return `${monthKeyOf(date)}-01`;
}

export function endOfMonth(date: ISODate): ISODate {
  const { year, month } = partsOf(date);
  return toISODate(year, month, daysInMonth(year, month));
}

/** Local `Date` at noon, safe to hand to native date pickers. */
export function isoToLocalDate(date: ISODate, time: TimeOfDay = { hour: 12, minute: 0 }): Date {
  const { year, month, day } = partsOf(date);
  return new Date(year, month - 1, day, time.hour, time.minute, 0, 0);
}

/** "30 Dec" */
export function formatDayMonth(date: ISODate): string {
  const { month, day } = partsOf(date);
  return `${day} ${MONTH_NAMES[month - 1].slice(0, 3)}`;
}

/** "30 Dec 2026" */
export function formatDate(date: ISODate): string {
  return `${formatDayMonth(date)} ${partsOf(date).year}`;
}

/** "Wed, 30 Dec", with the year appended when it differs from `today`'s. */
export function formatDateFriendly(date: ISODate, today: ISODate): string {
  const base = `${WEEKDAY_NAMES[weekdayOf(date)].slice(0, 3)}, ${formatDayMonth(date)}`;
  return date.slice(0, 4) === today.slice(0, 4) ? base : `${base} ${date.slice(0, 4)}`;
}

/** "Monday, 30 November" */
export function formatDateLong(date: ISODate): string {
  const { month, day } = partsOf(date);
  return `${WEEKDAY_NAMES[weekdayOf(date)]}, ${day} ${MONTH_NAMES[month - 1]}`;
}

/** "December 2026" */
export function formatMonthYear(date: ISODate): string {
  const { year, month } = partsOf(date);
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

/** "Today", "Tomorrow", "In 5 days", "3 days ago" */
export function relativeDayLabel(date: ISODate, today: ISODate): string {
  const days = diffDays(today, date);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  return days > 0 ? `In ${days} days` : `${-days} days ago`;
}

export function formatTime({ hour, minute }: TimeOfDay): string {
  return `${pad(hour)}:${pad(minute)}`;
}

export function greetingFor(now: Date): string {
  const hour = now.getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  return 'Good evening';
}
