/**
 * Date formatting — Asia/Ho_Chi_Minh, vi-VN.
 *
 * Always explicit timezone to prevent date drift.
 */

const TZ = "Asia/Ho_Chi_Minh";

type Part = "day" | "month" | "year" | "hour" | "minute";

/**
 * Date parts in Vietnam time. `Intl` throws a RangeError for an invalid date — callers rely on that
 * (a hand-edited URL date is shown as raw text instead).
 */
function partsOf(date: Date, withTime: boolean): Record<Part, string> {
  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23" as const } : {}),
    timeZone: TZ,
  }).formatToParts(date);
  const value = (type: Part) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    day: value("day"),
    month: value("month"),
    year: value("year"),
    hour: value("hour"),
    minute: value("minute"),
  };
}

/**
 * House format (WF4 UX R4): dates are dd/MM/yyyy and date-times dd/MM/yyyy HH:mm on a 24-hour clock, in
 * Vietnam time. ICU's vi-VN `dateStyle` gives "15 thg 3, 2026" (and puts the time first), so the parts are
 * assembled here instead of trusting a locale style. Same output as the storefront's `formatDate`.
 */
/** e.g. "15/03/2026". A plain `YYYY-MM-DD` is that calendar day; an instant is its day in Vietnam. */
export function formatDate(iso: string): string {
  const { day, month, year } = partsOf(new Date(iso), false);
  return `${day}/${month}/${year}`;
}

/** e.g. "15/03": a day of the current period where the year adds nothing (short status labels). */
export function formatDayMonth(iso: string): string {
  const { day, month } = partsOf(new Date(iso), false);
  return `${day}/${month}`;
}

/** e.g. "15/03/2026 14:30" (24-hour clock). */
export function formatDateTime(iso: string): string {
  const { day, month, year, hour, minute } = partsOf(new Date(iso), true);
  return `${day}/${month}/${year} ${hour}:${minute}`;
}

/** e.g. "14:30:05" */
export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("vi-VN", {
    timeStyle: "medium",
    timeZone: TZ,
  }).format(new Date(iso));
}

/**
 * Calendar date (YYYY-MM-DD) of an instant as seen in Asia/Ho_Chi_Minh.
 * `iso.slice(0, 10)` would take the UTC date — off by one day before 07:00 VN time.
 */
export function toLocalIsoDate(iso: string): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(iso));
}

/** True if the date is in the past (for overdue warnings — BR-06 module 02). */
export function isOverdue(iso: string): boolean {
  return new Date(iso) < new Date();
}

/** True if the date is today. */
export function isToday(iso: string): boolean {
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

/** Relative time: "2 ngày trước", "trong 3 giờ". */
export function formatRelative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const rtf = new Intl.RelativeTimeFormat("vi", { numeric: "auto" });

  const absDiff = Math.abs(diff);
  const sign = diff > 0 ? -1 : 1; // past = negative in RTF

  if (absDiff < 60_000) return rtf.format(sign * Math.round(absDiff / 1000), "second");
  if (absDiff < 3_600_000) return rtf.format(sign * Math.round(absDiff / 60_000), "minute");
  if (absDiff < 86_400_000) return rtf.format(sign * Math.round(absDiff / 3_600_000), "hour");
  if (absDiff < 30 * 86_400_000) return rtf.format(sign * Math.round(absDiff / 86_400_000), "day");
  return formatDate(iso);
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/**
 * A waiting time in the largest whole unit: "vừa xong", "12 phút", "2 giờ", "5 ngày" (CHAT-HOP-DONG D12.1 waiting
 * badge "chờ 2 giờ"). Negative durations read as "vừa xong".
 */
export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < MINUTE_MS) return "vừa xong";
  if (ms < HOUR_MS) return `${Math.floor(ms / MINUTE_MS)} phút`;
  if (ms < DAY_MS) return `${Math.floor(ms / HOUR_MS)} giờ`;
  return `${Math.floor(ms / DAY_MS)} ngày`;
}

/** e.g. "Thứ Sáu, 27 tháng 11, 2026" — a day heading of a timeline, in Vietnam time. */
export function formatDayHeading(iso: string): string {
  return new Intl.DateTimeFormat("vi-VN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: TZ,
  }).format(new Date(iso));
}

/** e.g. "09:50" — the clock time of an instant in Vietnam time (24-hour). */
export function formatClock(iso: string): string {
  return formatDateTime(iso).slice(11);
}
