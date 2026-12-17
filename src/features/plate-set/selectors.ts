/** Chữ hiển thị của bộ khuôn — thuần, không React. */

import { formatDate, formatNumber, formatVND } from "@/lib/format";

import type { PlateSet, PlateSetHistoryEntry } from "./types";

const ARROW = " → ";
const EMPTY = "—";

/** Tên một bộ: mã hàng in bằng nó (bộ không có id đọc được — không hiện UUID). */
export const plateSetName = (set: Pick<PlateSet, "skus">): string =>
  set.skus.length > 0 ? set.skus.map((sku) => sku.sku).join(", ") : EMPTY;

const money = (value: number | null | undefined) => (value == null ? EMPTY : formatVND(value));
const day = (value: string | null | undefined) => (value ? formatDate(value) : EMPTY);
const units = (value: number | null | undefined) => (value == null ? EMPTY : formatNumber(value));

const pair = (before: string, after: string) => `${before}${ARROW}${after}`;

/** Một dòng lịch sử → "trước → sau" của thứ đã đổi (chi phí, nơi giữ, gia hạn); không đổi gì thì trống. */
export function historyChangeOf(entry: PlateSetHistoryEntry): string {
  const parts: string[] = [];
  if (entry.costBefore != null || entry.costAfter != null) {
    parts.push(pair(money(entry.costBefore), money(entry.costAfter)));
  }
  if (entry.holderBefore != null || entry.holderAfter != null) {
    parts.push(
      pair(entry.holderBeforeName ?? EMPTY, entry.holderAfterName ?? entry.holderAfter ?? EMPTY),
    );
  }
  if (entry.extendedUntilBefore != null || entry.extendedUntilAfter != null) {
    parts.push(pair(day(entry.extendedUntilBefore), day(entry.extendedUntilAfter)));
  }
  if (entry.extendedUnitsBefore != null || entry.extendedUnitsAfter != null) {
    parts.push(pair(units(entry.extendedUnitsBefore), units(entry.extendedUnitsAfter)));
  }
  return parts.join(" · ");
}

/** Chữ số cho ô tiền (`MoneyInput`) từ số tiền BE; không có → rỗng. */
export const costDigits = (value: number | null | undefined): string =>
  value == null ? "" : String(Math.round(value));
