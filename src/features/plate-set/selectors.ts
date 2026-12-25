/** Chữ hiển thị của bộ khuôn — thuần, không React. */

import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";
import { formatDate, formatNumber, formatVND } from "@/lib/format";

import type { PlatePriceFacts } from "@/lib/domain/plate-work";
import type { PlateSet, PlateSetHistoryEntry } from "./types";

const ARROW = " → ";
const EMPTY = "—";

/** Tên một bộ: mã hàng in bằng nó (bộ không có id đọc được — không hiện UUID). */
export const plateSetName = (set: Pick<PlateSet, "skus">): string =>
  set.skus.length > 0 ? set.skus.map((sku) => sku.sku).join(", ") : EMPTY;

/** Nơi giữ: xưởng và kho của xưởng ("Xưởng 1 · Kho Hà Nội"); chưa ai giữ → null. */
export const holderLabelOf = (
  set: Pick<PlateSet, "holderWorkshopName" | "holderWarehouseName">,
): string | null =>
  [set.holderWorkshopName, set.holderWarehouseName].filter(Boolean).join(" · ") || null;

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
    parts.push(pair(entry.holderBeforeName ?? EMPTY, entry.holderAfterName ?? EMPTY));
  }
  if (entry.extendedUntilBefore != null || entry.extendedUntilAfter != null) {
    parts.push(pair(day(entry.extendedUntilBefore), day(entry.extendedUntilAfter)));
  }
  if (entry.extendedUnitsBefore != null || entry.extendedUnitsAfter != null) {
    parts.push(pair(units(entry.extendedUnitsBefore), units(entry.extendedUnitsAfter)));
  }
  return parts.join(" · ");
}

/** Note the BE writes when a set takes the listed price (`PlateSetService.takePrice`), said in Vietnamese. */
const LIST_PRICE_NOTE = /^Plate price list: (\d+) x (\d+)$/;

/** Ghi chú của một dòng lịch sử: chữ người nhập giữ nguyên, câu hệ thống ghi khi bộ nhận giá thì đọc bằng tiếng Việt. */
export function historyNoteOf(entry: Pick<PlateSetHistoryEntry, "note">): string | null {
  const listed = entry.note?.match(LIST_PRICE_NOTE);
  if (!listed) return entry.note ?? null;
  return PLATE_SET_LABELS.listPriceNote(Number(listed[1]), money(Number(listed[2])));
}

/** Chữ số cho ô tiền (`MoneyInput`) từ số tiền BE; không có → rỗng. */
export const costDigits = (value: number | null | undefined): string =>
  value == null ? "" : String(Math.round(value));

/** Tiền của lần làm lại / làm đủ bộ sắp quyết (`PlatePriceLine`); BE trước bảng giá không trả thì coi là chưa có giá. */
export const remakePriceOf = (set: Pick<PlateSet, "remakePrice">): PlatePriceFacts => ({
  plateCount: set.remakePrice?.plateCount ?? null,
  unitPrice: set.remakePrice?.unitPrice ?? null,
});
