/**
 * Điều khoản giao thiếu / giao thất bại của hợp đồng (P7, hợp đồng API P7 §D; 14 BR-37, BR-50; GT-18, GT-19, GT-27):
 * - "Dung sai số lượng (%)" (`quantityTolerancePercent`, có sẵn) — nghĩa mới: ngưỡng thiếu nhỏ khi giao thì bắt buộc bớt;
 * - `shortfallChoiceDays` — hạn khách chọn hướng trên thẻ "Giao thiếu N thùng" (1–30, mặc định 7);
 * - `failedDeliveryFeeClause` — in điều khoản giao thất bại (phí giao lại > 0 chỉ khi có).
 * Khác giá trị chuẩn → điều khoản khác chuẩn, cần duyệt (BR-28) như dung sai hiện nay.
 */

import { CONTRACT_ESIGN_LIMITS } from "@/constants/contract-esign";

import type { SalesContract } from "./sales-contract-schemas";

type StandardTerms = SalesContract["standardTerms"];

/** Hạn chọn chuẩn: cấu hình BE trả, vắng (BE cũ) → mặc định 7 ngày (GT-19). */
export const standardShortfallChoiceDays = (standard: StandardTerms | undefined) =>
  standard?.shortfallChoiceDays ?? CONTRACT_ESIGN_LIMITS.shortfallChoiceDaysDefault;

/** Hai ô mới → body `Draft`. Trống = giá trị chuẩn; ô điều khoản chưa đụng tới = chuẩn (vắng → không gửi). */
export function shortfallTermsBody(
  values: { shortfallChoiceDays?: string; failedDeliveryFeeClause?: boolean },
  standard: StandardTerms | undefined,
) {
  const clause = values.failedDeliveryFeeClause ?? standard?.failedDeliveryFeeClause ?? undefined;
  return {
    shortfallChoiceDays: values.shortfallChoiceDays
      ? Number(values.shortfallChoiceDays)
      : standardShortfallChoiceDays(standard),
    ...(clause !== undefined ? { failedDeliveryFeeClause: clause } : {}),
  };
}

/** Hợp đồng → hai ô của form: giá trị của hợp đồng, không có thì giá trị chuẩn. */
export function shortfallTermsForm(
  contract: Pick<
    SalesContract,
    "shortfallChoiceDays" | "failedDeliveryFeeClause" | "standardTerms"
  >,
) {
  const clause =
    contract.failedDeliveryFeeClause ?? contract.standardTerms?.failedDeliveryFeeClause ?? null;
  return {
    shortfallChoiceDays: String(
      contract.shortfallChoiceDays ?? standardShortfallChoiceDays(contract.standardTerms),
    ),
    ...(clause !== null ? { failedDeliveryFeeClause: clause } : {}),
  };
}

/** Hai ô mới khác chuẩn → điều khoản khác chuẩn (BR-28). Điều khoản chỉ so khi BE trả giá trị chuẩn. */
export function shortfallTermsNonstandard(
  values: { shortfallChoiceDays?: string; failedDeliveryFeeClause?: boolean },
  standard: StandardTerms | undefined,
): boolean {
  const days = values.shortfallChoiceDays?.trim();
  if (days && Number(days) !== standardShortfallChoiceDays(standard)) return true;
  const standardClause = standard?.failedDeliveryFeeClause;
  return (
    standardClause != null &&
    values.failedDeliveryFeeClause !== undefined &&
    values.failedDeliveryFeeClause !== standardClause
  );
}
