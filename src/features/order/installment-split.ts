/**
 * Phần 8 — đợt tách đợt gốc / đợt con "phần còn lại" trên trang đơn (docs 15 BR-38, TT-10; hợp đồng API P8 §A): một dòng
 * của lịch thanh toán hợp đồng = đợt gốc + đợt con (số tiền đợt theo hợp đồng = amount(ORIGINAL) + amount(REMAINDER)).
 * Hàm thuần; server tính mọi số.
 */

import { INSTALLMENT_SPLIT_LABELS } from "@/constants/labels-payment-credit";

import type { OrderInstallmentsSummary } from "./installments-summary-api";

type Figures = OrderInstallmentsSummary["installments"][number];

/** Dòng lịch hợp đồng của một đợt: đợt con thuộc dòng của đợt gốc (`parentSeq`), còn lại theo `seq`. */
export function contractSeqOf(i: Pick<Figures, "seq" | "splitRole" | "parentSeq">): number {
  return i.splitRole === "REMAINDER" && i.parentSeq != null ? i.parentSeq : i.seq;
}

/**
 * Số theo dòng lịch hợp đồng: đợt gốc + đợt con gộp tiền (số tiền, đã thu, còn phải thu); hạn trả / quá hạn / trạng thái
 * giữ của đợt gốc (đợt con chưa có hạn tới khi giao bù). Đợt không tách giữ nguyên.
 */
export function figuresByContractSeq(installments: readonly Figures[]): Map<number, Figures> {
  const bySeq = new Map<number, Figures>();
  for (const i of installments) {
    const seq = contractSeqOf(i);
    const seen = bySeq.get(seq);
    if (!seen) {
      bySeq.set(seq, i);
      continue;
    }
    const [original, remainder] = i.splitRole === "REMAINDER" ? [seen, i] : [i, seen];
    bySeq.set(seq, {
      ...original,
      amount: original.amount + remainder.amount,
      paidAmount: original.paidAmount + remainder.paidAmount,
      outstanding:
        original.outstanding == null || remainder.outstanding == null
          ? null
          : original.outstanding + remainder.outstanding,
    });
  }
  return bySeq;
}

/** Tên đợt trong danh sách ngắn của trang đơn: "2. … — phần còn lại" mang số đợt gốc. */
export function installmentLine(
  i: Pick<Figures, "seq" | "name" | "splitRole" | "parentSeq">,
): string {
  return `${contractSeqOf(i)}. ${i.name}`;
}

/** Hạn trả trống của đợt con: chờ giao bù (TT-21); đợt đến hạn vì giữ hàng chờ khách (TT-6). */
export function installmentDueNote(
  i: Pick<Figures, "splitRole" | "dueDate" | "deliveryBatchSeq" | "dueBasis">,
): string | null {
  if (i.splitRole === "REMAINDER" && !i.dueDate)
    return INSTALLMENT_SPLIT_LABELS.remainderNoDue(i.deliveryBatchSeq ?? null);
  return i.dueBasis === "HOLD_FOR_CUSTOMER" ? INSTALLMENT_SPLIT_LABELS.holdForCustomer : null;
}
