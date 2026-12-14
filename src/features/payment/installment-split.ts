/**
 * Phần 8 — đợt tách đợt gốc / đợt con "phần còn lại" (docs 15 BR-38, TT-10, TT-21; hợp đồng API P8 §A). Hàm thuần: server
 * tính mọi số, web chỉ đọc `splitRole` / `parentInstallmentId` / `parentSeq` / `dueBasis` để hiện.
 */

import { INSTALLMENT_SPLIT_LABELS } from "@/constants/labels-payment-credit";

import type { InstallmentDueBasis, InstallmentSplitRole } from "@/constants/payment";

type SplitFacts = {
  installmentId?: string;
  seq: number;
  splitRole?: InstallmentSplitRole | null;
  parentInstallmentId?: string | null;
  parentSeq?: number | null;
};

const S = INSTALLMENT_SPLIT_LABELS;

export const isRemainder = (i: SplitFacts) => i.splitRole === "REMAINDER";

/** Số đợt người dùng đọc: đợt con mang số của đợt gốc ("Đợt 2 — phần còn lại"), không phải `seq` 40 + n của BE. */
export function displaySeq(i: SplitFacts): number {
  return isRemainder(i) && i.parentSeq != null ? i.parentSeq : i.seq;
}

/** Chip cạnh tên đợt: "Đợt gốc" / "Phần còn lại của đợt 2"; đợt chưa tách → null. */
export function splitChip(i: SplitFacts): string | null {
  if (i.splitRole === "ORIGINAL") return S.originalChip;
  if (isRemainder(i)) return S.remainderChip(displaySeq(i));
  return null;
}

/** Giải thích của chip (title / dòng phụ). */
export function splitHint(i: SplitFacts): string | null {
  if (i.splitRole === "ORIGINAL") return S.originalHint;
  if (isRemainder(i)) return S.remainderHint;
  return null;
}

/**
 * Hạn trả trống của đợt con: chờ đợt giao thành đã giao (giao bù / bớt làm hết thiếu, TT-21). Không phải đợt con, hoặc đã
 * có hạn → null (ô hạn trả theo luật cũ).
 */
export function remainderNoDueLabel(
  i: SplitFacts & { dueDate?: string | null; deliveryBatchSeq?: number | null },
): string | null {
  if (!isRemainder(i) || i.dueDate) return null;
  return S.remainderNoDue(i.deliveryBatchSeq ?? null);
}

/** BR-34, TT-6: đợt đến hạn vì Sale quyết giữ hàng chờ khách. */
export function dueBasisLabel(i: { dueBasis?: InstallmentDueBasis | null }): string | null {
  return i.dueBasis === "HOLD_FOR_CUSTOMER" ? S.holdForCustomer : null;
}

/**
 * Xếp đợt con ngay sau đợt gốc của nó (BE trả theo `seq`, đợt con mang `seq` 41–60 nên rơi cuối danh sách). Đợt con mà
 * đợt gốc không có trong danh sách (đang lọc) giữ chỗ cũ. Không đổi mảng gốc.
 */
export function withRemaindersAfterParents<T extends SplitFacts>(rows: readonly T[]): T[] {
  const ids = new Set(rows.map((row) => row.installmentId));
  const childrenOf = new Map<string, T[]>();
  for (const row of rows) {
    if (isRemainder(row) && row.parentInstallmentId && ids.has(row.parentInstallmentId)) {
      childrenOf.set(row.parentInstallmentId, [
        ...(childrenOf.get(row.parentInstallmentId) ?? []),
        row,
      ]);
    }
  }
  const placed = new Set<T>([...childrenOf.values()].flat());
  return rows.flatMap((row) =>
    placed.has(row)
      ? []
      : [row, ...(row.installmentId ? (childrenOf.get(row.installmentId) ?? []) : [])],
  );
}
