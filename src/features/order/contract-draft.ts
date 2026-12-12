/**
 * Soạn hợp đồng (kế hoạch 2, 04/12) — phần thuần, test thẳng:
 * - ngày "giao chậm nhất" gợi ý cho đợt còn trống (đợt i lấy ngày khách gợi ý thứ i);
 * - nhắc do FE tự tính (lịch thanh toán đủ bao nhiêu %, số thùng các đợt so với đơn) — CHỈ để nhắc, không khoá nút Gửi;
 * - ô form ứng với một đường dẫn `field` của BE (chọn phần soạn chứa ô đó để cuộn tới khi ô không nhận focus).
 */

import type { ContractFormValues } from "./sales-contract-form";
import type { CartonGap } from "./sales-contract-rules";

export type ContractDraftSection = "schedule" | "payment" | "terms" | "signers";

/**
 * Đợt còn trống ngày → ngày khách gợi ý cùng thứ tự (`windowStart = windowEnd = X`). Trả lịch mới và các đợt vừa điền
 * (để đánh dấu "gợi ý, kiểm lại"). Đợt đã có ngày giữ nguyên.
 */
export function prefillDeadlines(
  schedule: ContractFormValues["deliverySchedule"],
  suggested: readonly string[],
): { schedule: ContractFormValues["deliverySchedule"]; filled: number[] } {
  const filled: number[] = [];
  const next = schedule.map((batch, index) => {
    const day = suggested[index];
    if (batch.windowStart || batch.windowEnd || !day) return batch;
    filled.push(index);
    return { ...batch, windowStart: day, windowEnd: day };
  });
  return { schedule: next, filled };
}

export interface PlanCoverage {
  /** Tổng các đợt / tổng đơn có thuế, %, một số lẻ. */
  percent: number;
  /** Tổng các đợt − tổng đơn: âm = còn thiếu, dương = dư. */
  diff: number;
}

/** "Lịch thanh toán mới đủ 80%, còn thiếu 20% (… đ)" — null khi đã khớp hoặc tổng đơn là 0. */
export function planCoverage(sum: number, totalWithTax: number): PlanCoverage | null {
  if (totalWithTax <= 0 || sum === totalWithTax) return null;
  return { percent: Math.round((sum / totalWithTax) * 1000) / 10, diff: sum - totalWithTax };
}

/** Dòng đơn mà các đợt chưa chia đủ (hoặc chia dư) số thùng. */
export function cartonMismatches(gaps: readonly CartonGap[]): CartonGap[] {
  return gaps.filter((gap) => gap.diff !== 0);
}

/** Phần soạn chứa ô `path` của form (đường dẫn RHF, đã đổi từ BE qua `contractFieldPath`). */
export function sectionOfPath(path: string): ContractDraftSection {
  if (path.startsWith("deliverySchedule")) return "schedule";
  if (path.startsWith("paymentPlan")) return "payment";
  if (/^(sellerSigner|buyerSigner|authorizationRef)/.test(path)) return "signers";
  return "terms";
}

/** id DOM của một phần soạn — đích cuộn khi ô không nhận focus (lỗi cả danh sách, ô lạ). */
export const draftSectionId = (section: ContractDraftSection) => `contract-draft-${section}`;

/** Ô của phần Điều khoản / Người ký — để biết phần đó còn là giá trị điền sẵn (chưa ai sửa). */
export const TERM_FIELDS = [
  "specialTerms",
  "penaltyPercent",
  "quantityTolerancePercent",
  "warrantyMonths",
  // P7 (hợp đồng API P7 §D): hạn chọn hướng giao thiếu, điều khoản giao thất bại
  "shortfallChoiceDays",
  "failedDeliveryFeeClause",
  "freeSampleRounds",
  "returnWindowDays",
] as const;
export const SIGNER_FIELDS = [
  "sellerSignerName",
  "sellerSignerTitle",
  "authorizationRef",
  "buyerSignerName",
  "buyerSignerTitle",
] as const;
