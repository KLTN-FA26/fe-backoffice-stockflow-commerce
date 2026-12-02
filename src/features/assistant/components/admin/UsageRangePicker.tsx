"use client";

import { USAGE_LABELS } from "@/constants/labels-assistant-admin";

import { DatePicker } from "@/components/shared/DatePicker";

import type { UsageState } from "./useUsageState";

const L = USAGE_LABELS;
const LABEL = "text-ink-secondary text-[0.8125rem]";
const ERROR_ID = "assistant-usage-range-error";

/**
 * Khoảng ngày của thống kê: hai ô `DatePicker`. Không chặn ở ô (để người dùng thấy lý do) — khoảng sai báo lỗi ngay
 * dưới hai ô, và trang không gọi BE cho tới khi sửa (contract §5.2: tối đa 92 ngày).
 */
export function UsageRangePicker({ s }: { s: UsageState }) {
  const invalid = s.rangeError !== null;
  return (
    <div className="mb-3 flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="assistant-usage-from" className={LABEL}>
          {L.from}
        </label>
        <DatePicker
          id="assistant-usage-from"
          value={s.from}
          onChange={s.setFrom}
          quickKind="past"
          aria-invalid={invalid}
          aria-describedby={invalid ? ERROR_ID : undefined}
          className="w-[10.5rem]"
        />
        <label htmlFor="assistant-usage-to" className={LABEL}>
          {L.to}
        </label>
        <DatePicker
          id="assistant-usage-to"
          value={s.to}
          onChange={s.setTo}
          quickKind="past"
          aria-invalid={invalid}
          aria-describedby={invalid ? ERROR_ID : undefined}
          className="w-[10.5rem]"
        />
        <span className="text-ink-tertiary text-xs">{L.rangeHint}</span>
      </div>
      {invalid && (
        <p id={ERROR_ID} role="alert" className="text-danger text-[0.8125rem]">
          {s.rangeError}
        </p>
      )}
    </div>
  );
}
