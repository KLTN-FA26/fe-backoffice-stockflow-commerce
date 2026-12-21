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
