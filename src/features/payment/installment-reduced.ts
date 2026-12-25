/**
 * Phần đã trừ khỏi các đợt (P8, docs 15 BR-37 bớt phần giao thiếu; BR-16 đóng phần còn lại): tổng của đơn, và có đợt nào
 * bị trừ không — màn một đơn chỉ hiện cột "Đã giảm" khi có, để bảng không thêm một cột toàn "—".
 */
export function reducedTotal(installments: readonly { reducedAmount: number }[]): number {
  return installments.reduce((sum, row) => sum + row.reducedAmount, 0);
}

export function anyReduced(installments: readonly { reducedAmount: number }[]): boolean {
  return installments.some((row) => row.reducedAmount > 0);
}

/**
 * The summary row of an order's installments. The BE's total / paid / outstanding leave cancelled installments out, so the
 * reductions here do too: amount − reduced − paid is what is outstanding, column by column. `null` when every installment is
 * cancelled: a total of 0 would say nothing, the reader is told what the customer paid instead.
 */
export function installmentTotals(plan: {
  total: number;
  paid: number;
  outstanding: number;
  installments: readonly { status: string; reducedAmount: number }[];
}): {
  amount: number;
  reduced: number;
  paid: number;
  outstanding: number;
  partial: boolean;
} | null {
  const live = plan.installments.filter((row) => row.status !== "CANCELLED");
  if (live.length === 0) return null;
  const reduced = reducedTotal(live);
  return {
    amount: plan.total + reduced,
    reduced,
    paid: plan.paid,
    outstanding: plan.outstanding,
    partial: live.length < plan.installments.length,
  };
}
