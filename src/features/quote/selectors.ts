/**
 * Selector thuần cho báo giá theo thùng. Giá thật do BE tính — các hàm ở đây chỉ để XEM TRƯỚC trên
 * form và luôn ghi rõ "tạm tính"; số chốt luôn đọc lại từ `proposed` / `accepted` của BE.
 */

import { QUOTE_DEAL_LABELS, QUOTE_DEAL_REQUEST_STATUS } from "@/constants/labels-quote-deal";
import { PLATE_FEE_REASON_LABELS } from "@/constants/labels-quote-costing";
import { QUOTE_FORM_PRICING_LABELS } from "@/constants/labels-quote-form-pricing";
import { PRICE_CHECK_NOT_READY_VERDICTS } from "@/constants/quote-costing";

import { plateChecksWithoutFee } from "./plate-work-selectors";

import type { CustomerApiStatus } from "@/constants";
import type { Quote, QuoteLine, QuoteTier, QuoteTotals, QuoteTransition } from "./types";

/**
 * BE-14: an ACCEPTED quote may be cancelled only when a SKU on it can no longer be bought. A line counts when BE
 * sent a `purchasability` that is not `PURCHASABLE`; a missing value (old lines) does not.
 */
export function hasDiscontinuedLine(quote: Pick<Quote, "lines">): boolean {
  return quote.lines.some((line) => !!line.purchasability && line.purchasability !== "PURCHASABLE");
}

/**
 * BE `QuoteService.cancel`: an ACCEPTED quote may be cancelled when it is legacy (drafted on blanks / designs before
 * 4B-2: it can never be converted, QD-16), OR a SKU on it can no longer be bought (BE-14), OR the customer is no longer
 * ACTIVE (LC-2). `customerStatus` is null when the viewer cannot read the customer — then the customer rule is skipped.
 * UI-only, Backend phải re-check (QuoteService cancel).
 */
export function canCancelAcceptedQuote(
  quote: Pick<Quote, "lines"> & Partial<Pick<Quote, "legacy">>,
  customerStatus: CustomerApiStatus | null | undefined,
): boolean {
  return (
    !!quote.legacy ||
    hasDiscontinuedLine(quote) ||
    (!!customerStatus && customerStatus !== "ACTIVE")
  );
}

/**
 * Bậc giá theo số thùng: bậc có `minQuantity` lớn nhất ≤ số thùng. Dưới bậc thấp nhất (= MOQ) → `null`
 * (BE trả QUOTE_BELOW_MOQ, 14 BR-08).
 */
export function tierPrice(tiers: readonly QuoteTier[], cartons: number): number | null {
  const sorted = [...tiers].sort((a, b) => a.minQuantity - b.minQuantity);
  const first = sorted[0];
  if (!first || !Number.isFinite(cartons) || cartons < first.minQuantity) return null;
  return sorted.filter((tier) => tier.minQuantity <= cartons).at(-1)?.unitPrice ?? null;
}

/** MOQ = số thùng của bậc thấp nhất. */
export function moqOf(tiers: readonly QuoteTier[]): number | null {
  return tiers.length ? Math.min(...tiers.map((tier) => tier.minQuantity)) : null;
}

/** Thành tiền một dòng = thùng × cái/thùng × đơn giá (TC-F03-02). */
export function lineAmount(cartons: number, unitsPerCarton: number, unitPrice: number): number {
  return cartons * unitsPerCarton * unitPrice;
}

/** Tiền thuế làm tròn tới đồng (VND nguyên). */
export function taxOf(amount: number, ratePercent: number | null | undefined): number {
  return ratePercent ? Math.round((amount * ratePercent) / 100) : 0;
}

export interface PreviewItem {
  amount: number;
  taxRate?: number | null;
}

/** Tổng xem trước = Σ hàng + Σ phí + thuế từng khoản (BE vẫn là số chính thức). */
export function previewTotals(
  lines: readonly PreviewItem[],
  fees: readonly PreviewItem[],
): QuoteTotals {
  const subtotal = lines.reduce((sum, line) => sum + line.amount, 0);
  const feeSum = fees.reduce((sum, fee) => sum + fee.amount, 0);
  const tax = [...lines, ...fees].reduce((sum, item) => sum + taxOf(item.amount, item.taxRate), 0);
  return { subtotal, fees: feeSum, tax, total: subtotal + feeSum + tax };
}

/**
 * Tổng hiển thị: đã chấp nhận → `accepted`; còn lại → `proposed`. Thiếu tạm tính / phí / thuế / tổng (còn khoản chưa giá, BE bỏ
 * trường null) → null: màn hình báo "chưa đủ giá" thay vì in số thiếu.
 */
export function displayTotals(quote: Pick<Quote, "accepted" | "proposed">): QuoteTotals | null {
  const totals = quote.accepted ?? quote.proposed;
  if (
    !totals ||
    totals.subtotal == null ||
    totals.fees == null ||
    totals.tax == null ||
    totals.total == null
  )
    return null;
  return { subtotal: totals.subtotal, fees: totals.fees, tax: totals.tax, total: totals.total };
}

export function isExpired(validUntil: string, now = Date.now()): boolean {
  return new Date(validUntil).getTime() <= now;
}

/**
 * Phí khuôn còn chưa nhập tiền → chưa gửi được (QUOTE_PLATE_FEE_MISSING / QUOTE_NOT_PRICED): a fee line with no amount,
 * or plates the live check says must be charged and the draft has no line for (decided or priced since it was saved).
 */
export function unpricedPlateFees(
  quote: Pick<Quote, "fees"> & Partial<Pick<Quote, "priceCheck">>,
): number {
  const check = liveCheck(quote.priceCheck);
  const lineless = check
    ? plateChecksWithoutFee({ fees: quote.fees, priceCheck: check }).filter(
        (fee) => fee.decision === "REQUIRED",
      )
    : [];
  return (
    quote.fees.filter((fee) => fee.kind === "PLATE_FEE" && fee.amount == null).length +
    lineless.length
  );
}

type PriceCheck = NonNullable<Quote["priceCheck"]>;

/** The live price check of a draft, or null (none, or frozen: sent, or a review waiting). */
const liveCheck = (check: Quote["priceCheck"] | null | undefined): PriceCheck | null =>
  check && !check.snapshot ? check : null;

const PLATE_REASONS: Readonly<Record<string, string>> = PLATE_FEE_REASON_LABELS;

/** A plate fee's reason in words; one this screen does not know (UNKNOWN) reads as "not enough cost to send". */
export const plateFeeReasonLabel = (reason: string | null | undefined): string =>
  (reason ? PLATE_REASONS[reason] : undefined) ?? QUOTE_FORM_PRICING_LABELS.send.blockNotReadyOther;

/** Plate fees the BE cannot decide on the live check (`decision` NOT_READY): no remake decided, no price, no set. */
export function notReadyPlateFees(check: Quote["priceCheck"] | null | undefined) {
  return (liveCheck(check)?.plateFees ?? []).filter((fee) => fee.decision === "NOT_READY");
}

/** Lines with a break that has no band to price it from (NO_COST / COST_EXPIRED / BELOW_LOWEST_BREAK). */
export function linesWithoutCost(check: Quote["priceCheck"] | null | undefined): number {
  const notReady: readonly string[] = PRICE_CHECK_NOT_READY_VERDICTS;
  return (liveCheck(check)?.lines ?? []).filter((line) =>
    line.tiers.some((tier) => notReady.includes(tier.verdict)),
  ).length;
}

/**
 * Why a draft's live check is not ready (BE `requirePricingReady`, 409 QUOTE_PRICING_NOT_READY), telling the two causes
 * apart: lines with no cost, and plate fees that cannot be decided (each with its reason). Null when ready or frozen.
 */
export function pricingNotReadyReason(
  check: Quote["priceCheck"] | null | undefined,
): string | null {
  const live = liveCheck(check);
  if (!live || live.ready) return null;
  const L = QUOTE_FORM_PRICING_LABELS.send;
  const parts = [
    linesWithoutCost(live) > 0 ? L.blockNotReady : null,
    ...notReadyPlateFees(live).map((fee) =>
      L.blockPlateNotReady(fee.sku, plateFeeReasonLabel(fee.reason)),
    ),
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(" · ") : L.blockNotReadyOther;
}

/**
 * Lý do chưa gửi được (BE QUOTE_PLATE_FEE_MISSING / QUOTE_NOT_PRICED / QUOTE_TAX_CLASS_MISSING / hạn đã qua) —
 * báo ngay trên nút.
 */
export function sendBlockReason(
  quote: Pick<Quote, "fees" | "priced" | "validUntil"> &
    Partial<Pick<Quote, "priceCheck" | "pricingRequest">> & {
      lines: readonly Pick<QuoteLine, "lineNo" | "sku" | "taxRate">[];
    },
): string | null {
  // HOP-DONG-API 2026-12-18 §6.4 (409 QUOTE_PRICING_REQUEST_SUPERSEDED): the request was revised — rebase first.
  if (quote.pricingRequest?.status === QUOTE_DEAL_REQUEST_STATUS.SUPERSEDED)
    return QUOTE_DEAL_LABELS.supersededSend;
  if (unpricedPlateFees(quote) > 0) return "Chưa nhập phí khuôn — sửa báo giá để nhập";
  // ADR-0021 (BE `requirePricingReady`, 409 QUOTE_PRICING_NOT_READY): a break or a plate fee with no cost to price it.
  // Lines with no cost and plate fees that cannot be decided are told apart (a retired set not made again is not
  // "a line without a cost").
  const notReady = pricingNotReadyReason(quote.priceCheck);
  if (notReady) return notReady;
  if (!quote.priced) return "Còn dòng chưa có giá";
  // BE `Quote.send`: dòng / phí chưa có thuế suất → 409 QUOTE_TAX_CLASS_MISSING.
  const noTaxLine = quote.lines.find((line) => line.taxRate == null);
  if (noTaxLine)
    return `Dòng ${noTaxLine.lineNo} (${noTaxLine.sku}): sản phẩm chưa có nhóm thuế — nhờ quản lý sản phẩm khai báo trước khi gửi`;
  // Chỉ phí khuôn (gắn SKU) lấy thuế từ sản phẩm.
  const noTaxFee = quote.fees.find((fee) => fee.kind === "PLATE_FEE" && fee.taxRate == null);
  if (noTaxFee)
    return `Phí khuôn ${noTaxFee.sku ?? ""}: sản phẩm chưa có nhóm thuế`.replace("  ", " ");
  if (isExpired(quote.validUntil)) return "Hạn hiệu lực đã qua — sửa ngày hết hiệu lực";
  return null;
}

/**
 * Yêu cầu sửa gần nhất của khách: dòng lịch sử cuối có `toStatus === CHANGES_REQUESTED` (BE xoá `customerFeedback`
 * khi mở bản sửa nên ý khách chỉ còn ở đây). Lịch sử xếp cũ nhất trước.
 */
export function lastChangeRequest(
  history: readonly Pick<QuoteTransition, "revision" | "toStatus" | "reason" | "changedAt">[],
): { feedback: string | null; at: string; revision: number } | null {
  const row = history.findLast((entry) => entry.toStatus === "CHANGES_REQUESTED");
  return row ? { feedback: row.reason, at: row.changedAt, revision: row.revision } : null;
}

/**
 * 14 BR-10 (bốn mắt): người đang xem có phải người đã gửi duyệt giá của lần đang chờ không — người đó không duyệt / từ
 * chối được (BE 403 QUOTE_PRICE_REVIEW_SELF). UI-only, Backend phải re-check.
 */
export function isPriceReviewSubmitter(
  quote: Pick<Quote, "priceReviewPending" | "priceReview">,
  userId: string | null,
): boolean {
  const review = quote.priceReview;
  if (!quote.priceReviewPending || !userId || review?.outcome !== "PENDING") return false;
  return !!review.submittedBy && review.submittedBy.toLowerCase() === userId.toLowerCase();
}

/** Kết luận xem trước của một dòng báo giá trên form (từ kiểm giá của BE, `verdictOfCheck`). */
export type LinePriceVerdict = "ok" | "needsApproval" | "unknown" | "noPrice";

/**
 * Kiểm giá hiển thị cho bản đang xem (14 BR-10; soát luồng VPS 03/12, lỗi 11) — một chỗ cho header, bảng dòng và khung
 * duyệt giá:
 * - lượt duyệt ĐƯỢC CHẤP THUẬN của chính bản này → `approved` (mọi trạng thái);
 * - nháp: lượt duyệt của bản này (đang chờ / bị từ chối / rút lại), không có thì kiểm tra lúc này (`priceCheck`);
 * - đã gửi mà không có lượt được chấp thuận: BE chỉ cho gửi thẳng khi giá đạt, nên không còn gì để báo (`lines` rỗng).
 */
export function displayedPriceCheck(quote: Quote) {
  const current = quote.priceReview?.revision === quote.revision ? quote.priceReview : null;
  const approved = current?.outcome === "APPROVED" ? current : null;
  const draft = quote.status === "DRAFT";
  const lines =
    approved?.lines ?? (draft ? (current?.lines ?? quote.priceCheck?.lines) : null) ?? [];
  return { approved, lines };
}
