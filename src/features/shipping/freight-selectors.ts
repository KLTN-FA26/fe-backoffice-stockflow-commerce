/**
 * Shipping — quy tắc vượt ngân sách chuyến trên số đang hiển thị (QUYET-DINH VC-12; HOP-DONG-API §1.10). Pure. Chỉ để báo
 * trước trên hộp đặt xe: BE kiểm lại khi đặt (409 FREIGHT_OVERRUN_APPROVAL_REQUIRED) và là bên quyết định.
 */

import { FREIGHT_BUDGET_STATUS } from "@/constants/freight";
import { FREIGHT_CHECK, FREIGHT_OVERRUN_REVIEW_STATUS } from "@/constants/statuses";

import type { FreightCheck } from "@/constants/statuses";
import type { FreightBudgetReadStatus, FreightCheckRead } from "@/lib/domain/freight";
import type { FreightBudget, FreightOverrunReview } from "./types";

/** Hệ số đổi % (2 chữ số thập phân) sang số nguyên: so sánh bằng BigInt, không lệch dấu phẩy động ở mức "bằng ngưỡng". */
const PERCENT_SCALE = 100;
const HUNDRED = 100;

type BudgetFigures = Pick<FreightBudget, "budgetStatus" | "freightBudget" | "thresholdPercent">;

const CHECK_OF_STATUS: Record<FreightBudgetReadStatus, FreightCheck> = {
  [FREIGHT_BUDGET_STATUS.FULL]: FREIGHT_CHECK.CHECKED,
  [FREIGHT_BUDGET_STATUS.PARTIAL]: FREIGHT_CHECK.SKIPPED_INCOMPLETE_BUDGET,
  [FREIGHT_BUDGET_STATUS.NONE]: FREIGHT_CHECK.SKIPPED_NO_BUDGET,
  UNKNOWN: FREIGHT_CHECK.SKIPPED_NO_BUDGET,
};

/**
 * Giá có được so với ngân sách chuyến không (§1.9 review fix 2026-12-01): BE nói ở `freightCheck`; BE cũ (vắng / mã lạ) →
 * suy từ tình trạng ngân sách theo đúng luật đó — chỉ FULL được kiểm, PARTIAL và NONE bỏ qua.
 */
export function freightCheckOf(figures: {
  budgetStatus: FreightBudgetReadStatus | null | undefined;
  freightCheck?: FreightCheckRead | null;
}): FreightCheck {
  if (figures.freightCheck && figures.freightCheck !== "UNKNOWN") return figures.freightCheck;
  return CHECK_OF_STATUS[figures.budgetStatus ?? FREIGHT_BUDGET_STATUS.NONE];
}

/**
 * §1.10 (VC-12, "từ ngưỡng trở lên"): cần duyệt ⇔ chuyến FULL ∧ P > 0 ∧ P × 100 ≥ B_L × (100 + t) — so chính xác, BẰNG
 * ngưỡng cũng cần duyệt. Review fix 2026-12-01: chỉ FULL — chuyến PARTIAL (có đơn trước khi áp dụng, thùng của chúng tính
 * 0) bỏ qua như NONE, kẻo mọi chuyến lẫn đơn cũ đều "vượt".
 */
export function needsApproval(price: number | null | undefined, budget: BudgetFigures): boolean {
  if (budget.budgetStatus !== FREIGHT_BUDGET_STATUS.FULL) return false;
  if (price == null || budget.freightBudget == null || !(price > 0)) return false;
  const scale = BigInt(HUNDRED * PERCENT_SCALE);
  const threshold = BigInt(Math.round(budget.thresholdPercent * PERCENT_SCALE));
  return (
    BigInt(Math.round(price)) * scale >=
    BigInt(Math.round(budget.freightBudget)) * (scale + threshold)
  );
}

/** % vượt = HALF_UP_2((P − B_L) × 100 / B_L); null khi chưa có giá hoặc ngân sách bằng 0 (§1.10). */
export function overrunPercent(
  price: number | null | undefined,
  budget: number | null,
): number | null {
  if (price == null || budget == null || budget === 0) return null;
  return Math.round(((price - budget) * HUNDRED * PERCENT_SCALE) / budget) / PERCENT_SCALE;
}

/**
 * Một lần duyệt cho phép lần đặt này (§1.10, §8 O-11): đã duyệt và còn dùng được, cùng hãng, ngân sách chuyến chưa đổi (hàng
 * trên xe không đổi) và giá không cao hơn giá đã duyệt.
 */
export function approvalCovers(
  review: Pick<
    FreightOverrunReview,
    "status" | "usable" | "carrierId" | "freightBudget" | "priceExclVat"
  >,
  booking: { carrierId: string; price: number; budget: number | null },
): boolean {
  return (
    review.status === FREIGHT_OVERRUN_REVIEW_STATUS.APPROVED &&
    review.usable &&
    review.carrierId === booking.carrierId &&
    booking.budget !== null &&
    review.freightBudget === booking.budget &&
    booking.price <= review.priceExclVat
  );
}

/** Trạng thái của khối "Ngân sách chuyến" trên hộp đặt xe — một nguồn cho chữ và nút. */
export type FreightPanelState =
  /** Chuyến không được kiểm (NONE / PARTIAL): đặt như trước. */
  | "skipped"
  /** Chưa có giá để so. */
  | "noPrice"
  /** Dưới ngưỡng: đặt luôn. */
  | "within"
  /** Vượt ngưỡng, đã có yêu cầu chờ duyệt. */
  | "pending"
  /** Vượt ngưỡng nhưng đã có lần duyệt cho phép. */
  | "covered"
  /** Vượt ngưỡng, cần gửi duyệt. */
  | "needsRequest";

export function freightPanelState(
  budget: FreightBudget,
  booking: { carrierId: string; price: number | null | undefined },
): FreightPanelState {
  if (freightCheckOf(budget) !== FREIGHT_CHECK.CHECKED) return "skipped";
  const price = booking.price;
  if (price == null || !(price > 0)) return "noPrice";
  if (!needsApproval(price, budget)) return "within";
  const covering = budget.approvedReviews.some((review) =>
    approvalCovers(review, { carrierId: booking.carrierId, price, budget: budget.freightBudget }),
  );
  if (covering) return "covered";
  return budget.pendingReview ? "pending" : "needsRequest";
}

/** Lần duyệt đầu tiên cho phép lần đặt này (để nêu giá đã duyệt). */
export function coveringApproval(
  budget: FreightBudget,
  booking: { carrierId: string; price: number },
): FreightOverrunReview | undefined {
  return budget.approvedReviews.find((review) =>
    approvalCovers(review, { ...booking, budget: budget.freightBudget }),
  );
}

/** Giá của ô "Giá xe đã thoả thuận" (chuỗi chữ số của `MoneyInput`) → số, rỗng → null. */
export function typedPrice(digits: string | undefined): number | null {
  return digits ? Number(digits) : null;
}
