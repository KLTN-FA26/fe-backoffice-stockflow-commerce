/**
 * D8 snooze presets → the Vietnam local time they mean (`yyyy-MM-ddTHH:mm`, a date-time field's value). Pure; `now`
 * injected. "Sáng mai" / "Sáng thứ Hai tới" open at the business-hours opening (`CHAT_WORKSPACE_LIMITS`).
 */

import { CHAT_WORKSPACE_LIMITS } from "@/constants/numbers";
import { addDaysIso, todayIso, toLocalDateTime } from "@/lib/format/date-input";

import type { ChatSnoozePreset } from "@/constants/labels-chat-actions";

const HOUR = 3_600_000;
const MONDAY = 1;

/** Days from `today` (VN `yyyy-MM-dd`) to the next Monday, 1–7 (a Monday goes to the one after). */
function daysToNextMonday(today: string): number {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  return (MONDAY - weekday + 7) % 7 || 7;
}

/** The local time a preset means; `CUSTOM` has none (the field holds it). */
export function snoozePresetTime(preset: ChatSnoozePreset, now: Date): string | null {
  const opening = CHAT_WORKSPACE_LIMITS.businessOpening;
  const today = todayIso(now);
  switch (preset) {
    case "IN_1H":
      return toLocalDateTime(new Date(now.getTime() + HOUR));
    case "IN_3H":
      return toLocalDateTime(new Date(now.getTime() + 3 * HOUR));
    case "TOMORROW":
      return `${addDaysIso(today, 1)}T${opening}`;
    case "NEXT_MONDAY":
      return `${addDaysIso(today, daysToNextMonday(today))}T${opening}`;
    case "CUSTOM":
      return null;
  }
}
