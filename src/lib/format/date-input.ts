/**
 * Typed date / date-time input (WF4 UX R4): text boxes show dd/MM/yyyy and dd/MM/yyyy HH:mm on a 24-hour clock, while
 * forms and URLs keep `yyyy-MM-dd` and `yyyy-MM-ddTHH:mm` (Vietnam time) — the same values the native
 * `<input type="date">` / `datetime-local` held, so nothing sent to the BE changes. Pure helpers: no React, no network.
 */

import { DATE_INPUT } from "@/constants/numbers";

import { toLocalIsoDate } from "./date";

const TZ = "Asia/Ho_Chi_Minh";
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_LOCAL = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/;

/** Years a typed date may have; the field passes the calendar's own range so typing cannot reach outside it. */
export interface YearBounds {
  min: number;
  max: number;
}
const DEFAULT_YEARS: YearBounds = { min: DATE_INPUT.minYear, max: DATE_INPUT.maxYear };

function isRealDay(year: number, month: number, day: number, years: YearBounds): boolean {
  if (year < years.min || year > years.max || month < 1 || month > 12 || day < 1) return false;
  return day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Digits only, grouped as dd/MM/yyyy[ HH:mm] — what a person typing "251120260830" should see while typing. */
function mask(raw: string, withTime: boolean): string {
  const digits = raw.replace(/\D/g, "").slice(0, withTime ? 12 : 8);
  const groups = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)];
  let out = groups.filter(Boolean).join("/");
  if (withTime && digits.length > 8) {
    const time = [digits.slice(8, 10), digits.slice(10, 12)].filter(Boolean).join(":");
    out += ` ${time}`;
  }
  return out;
}

/** How many digits of `text` come before index `end` (where the caret was). */
export function digitsBefore(text: string, end: number): number {
  return text.slice(0, end).replace(/\D/g, "").length;
}

/** Caret index in a masked text that sits right after its `count`-th digit (0 → start). */
export function caretAfterDigits(masked: string, count: number): number {
  if (count <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < masked.length; i++) {
    if (/\d/.test(masked.charAt(i)) && ++seen === count) return i + 1;
  }
  return masked.length;
}

/** Typed text → "25/11/2026" shape, slashes added as digits arrive. */
export function maskDateInput(raw: string): string {
  return mask(raw, false);
}

/** Typed text → "25/11/2026 08:30" shape, slash / colon added as digits arrive. */
export function maskDateTimeInput(raw: string): string {
  return mask(raw, true);
}

/** Typed time → "08:30" shape. */
export function maskTimeInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 4);
  return [digits.slice(0, 2), digits.slice(2, 4)].filter(Boolean).join(":");
}

/** "25/11/2026" → `2026-11-25`; incomplete or not a real calendar day → null. */
export function parseDateInput(text: string, years: YearBounds = DEFAULT_YEARS): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.trim());
  if (!match) return null;
  const [, d, m, y] = match;
  if (!isRealDay(Number(y), Number(m), Number(d), years)) return null;
  return `${y}-${m}-${d}`;
}

/** "08:30" → "08:30"; 24-hour clock, incomplete or out of range → null. */
export function parseTimeInput(text: string): string | null {
  const match = /^(\d{2}):(\d{2})$/.exec(text.trim());
  if (!match) return null;
  const [, h, m] = match;
  if (Number(h) > 23 || Number(m) > 59) return null;
  return `${h}:${m}`;
}

/** "25/11/2026 08:30" → `2026-11-25T08:30`; incomplete or invalid → null. */
export function parseDateTimeInput(text: string, years: YearBounds = DEFAULT_YEARS): string | null {
  const match = /^(\d{2}\/\d{2}\/\d{4})\s+(\d{2}:\d{2})$/.exec(text.trim());
  if (!match) return null;
  const [, date, time] = match;
  const day = parseDateInput(date ?? "", years);
  const clock = parseTimeInput(time ?? "");
  return day && clock ? `${day}T${clock}` : null;
}

/** `2026-11-25` → "25/11/2026"; empty / invalid → "". */
export function isoToDateText(iso: string | undefined): string {
  const match = iso ? ISO_DAY.exec(iso) : null;
  if (!match) return "";
  const [, y, m, d] = match;
  return isRealDay(Number(y), Number(m), Number(d), { min: 1, max: DATE_INPUT.maxYear })
    ? `${d}/${m}/${y}`
    : "";
}

/** `2026-11-25T08:30` → "25/11/2026 08:30"; empty / invalid → "". */
export function localToDateTimeText(local: string | undefined): string {
  const match = local ? ISO_LOCAL.exec(local) : null;
  if (!match) return "";
  const [, day, h, m] = match;
  const date = isoToDateText(day);
  return date && parseTimeInput(`${h}:${m}`) ? `${date} ${h}:${m}` : "";
}

/** Day part of `yyyy-MM-ddTHH:mm` (or "" when not that shape). */
export function dayOfLocal(local: string | undefined): string {
  return (local && ISO_LOCAL.exec(local)?.[1]) || "";
}

/** Time part ("HH:mm") of `yyyy-MM-ddTHH:mm` (or "" when not that shape). */
export function timeOfLocal(local: string | undefined): string {
  const match = local ? ISO_LOCAL.exec(local) : null;
  return match ? `${match[2]}:${match[3]}` : "";
}

/** Today's calendar day in Vietnam, `yyyy-MM-dd`. */
export function todayIso(now: Date = new Date()): string {
  return toLocalIsoDate(now.toISOString());
}

/** `yyyy-MM-dd` plus a whole number of days (negative = earlier). */
export function addDaysIso(iso: string, days: number): string {
  const match = ISO_DAY.exec(iso);
  if (!match) return iso;
  const at = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days));
  return at.toISOString().slice(0, 10);
}

/** An instant as `yyyy-MM-ddTHH:mm` in Vietnam time (the value a date-time field holds). */
export function toLocalDateTime(at: Date | string = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(at));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** Today in Vietnam at a fixed clock time, e.g. `todayAt("08:30")` → `2026-11-26T08:30`. */
export function todayAt(time: string, now: Date = new Date()): string {
  return `${todayIso(now)}T${time}`;
}

/**
 * A Vietnam local `yyyy-MM-ddTHH:mm` (a date-time field's value) as an ISO instant for the BE. Vietnam keeps UTC+7 all
 * year (no DST), so the offset is fixed. Not a local date-time → the text unchanged (the caller's zod check refuses it).
 */
export function vietnamLocalToInstant(local: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return local;
  const at = new Date(`${local}:00+07:00`);
  return Number.isNaN(at.getTime()) ? local : at.toISOString();
}
