/**
 * Selector thuần cho báo giá theo thùng. Giá thật do BE tính — các hàm ở đây chỉ để XEM TRƯỚC trên
 * form và luôn ghi rõ "tạm tính"; số chốt luôn đọc lại từ `proposed` / `accepted` của BE.
 */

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

/** Phí khuôn còn chưa nhập tiền → chưa gửi được (QUOTE_PLATE_FEE_MISSING / QUOTE_NOT_PRICED). */
export function unpricedPlateFees(quote: Pick<Quote, "fees">): number {
  return quote.fees.filter((fee) => fee.kind === "PLATE_FEE" && fee.amount == null).length;
}

/**
 * Lý do chưa gửi được (BE QUOTE_PLATE_FEE_MISSING / QUOTE_NOT_PRICED / QUOTE_TAX_CLASS_MISSING / hạn đã qua) —
 * báo ngay trên nút.
 */
export function sendBlockReason(
  quote: Pick<Quote, "fees" | "priced" | "validUntil"> & {
    lines: readonly Pick<QuoteLine, "lineNo" | "sku" | "taxRate">[];
  },
): string | null {
  if (unpricedPlateFees(quote) > 0) return "Chưa nhập phí khuôn — sửa báo giá để nhập";
  if (!quote.priced) return "Còn dòng chưa có giá";
  // BE `Quote.send`: dòng / phí chưa có thuế suất → 409 QUOTE_TAX_CLASS_MISSING.
  const noTaxLine = quote.lines.find((line) => line.taxRate == null);
  if (noTaxLine)
    return `Dòng ${noTaxLine.lineNo} (${noTaxLine.sku}): sản phẩm chưa có nhóm thuế — nhờ quản lý sản phẩm khai báo trước khi gửi`;
  // Chỉ phí khuôn (gắn SKU) lấy thuế từ sản phẩm; phí vận chuyển BE không đòi.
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

/**
 * Giá tham chiếu của một dòng mà form đang biết (14 BR-10, BE `QuotePriceCheck`): `own` = bậc giá riêng của khách cho SKU,
 * `standard` = bậc giá chuẩn của quy cách. `null` = biết chắc là không có; `undefined` = chưa biết (đang tải, lỗi, không
 * được xem giá chuẩn, hoặc không cần hỏi vì đã có giá riêng).
 */
export interface PriceReferences {
  own: readonly QuoteTier[] | null | undefined;
  standard: readonly QuoteTier[] | null | undefined;
}

/**
 * Kết quả xem trước của một bậc giá: `ok` = đạt, `over` = thấp hơn tham chiếu quá ngưỡng (cần duyệt), `noReference` = không
 * có giá tham chiếu ở bậc này (cần duyệt), `unknown` = form chưa đủ dữ liệu để nói (BE kiểm khi gửi).
 */
export type TierPriceVerdict =
  | {
      kind: "ok" | "over";
      referencePrice: number;
      source: "CUSTOMER_PRICE" | "STANDARD_PRICE";
      /** Dương = thấp hơn tham chiếu, âm = cao hơn; 2 chữ số thập phân như BE. */
      discountPercent: number;
    }
  | { kind: "noReference" }
  | { kind: "unknown" };

/**
 * Xem trước luật duyệt giá cho MỘT bậc, đúng cách BE `QuotePriceCheck.of` tính: bậc đọc ở chính số thùng bắt đầu của nó;
 * tham chiếu là giá riêng của khách ở số thùng đó, không có thì giá chuẩn của quy cách; cần duyệt khi
 * (tham chiếu − giá) × 100 > ngưỡng × tham chiếu, hoặc không có tham chiếu. Giá cao hơn tham chiếu luôn đạt. Chỉ để XEM
 * TRƯỚC — BE quyết định lại lúc gửi.
 */
export function checkTierPrice(
  tier: QuoteTier,
  references: PriceReferences,
  thresholdPercent: number,
): TierPriceVerdict {
  if (references.own === undefined) return { kind: "unknown" };
  const fromOwn = references.own ? tierPrice(references.own, tier.minQuantity) : null;
  let referencePrice = fromOwn;
  let source: "CUSTOMER_PRICE" | "STANDARD_PRICE" = "CUSTOMER_PRICE";
  if (referencePrice === null) {
    // Không có giá riêng ở bậc này → BE lấy giá chuẩn; form chưa hỏi giá chuẩn thì chưa nói được.
    if (references.standard === undefined) return { kind: "unknown" };
    referencePrice = references.standard ? tierPrice(references.standard, tier.minQuantity) : null;
    source = "STANDARD_PRICE";
  }
  if (referencePrice === null || referencePrice <= 0) return { kind: "noReference" };
  const below = (referencePrice - tier.unitPrice) * 100;
  return {
    kind: below > thresholdPercent * referencePrice ? "over" : "ok",
    referencePrice,
    source,
    discountPercent: Math.round((below / referencePrice) * 100) / 100,
  };
}

/** Kết luận xem trước của một dòng báo giá trên form. */
export type LinePriceVerdict = "ok" | "needsApproval" | "unknown" | "noPrice";

/**
 * Gộp kết quả các bậc của một dòng: có bậc cần duyệt (thấp quá ngưỡng / không tham chiếu) → `needsApproval`; còn bậc chưa
 * biết → `unknown`. Dòng bỏ trống bậc giá thì BE tự lấy giá riêng / giá chuẩn (13 BR-04 / BR-05) — đạt khi có giá đó,
 * `noPrice` khi không có, `unknown` khi chưa biết.
 */
export function linePriceVerdict(
  tiers: readonly QuoteTier[],
  references: PriceReferences,
  thresholdPercent: number,
): LinePriceVerdict {
  if (tiers.length === 0) {
    if (references.own) return "ok";
    if (references.own === undefined || references.standard === undefined) return "unknown";
    return references.standard ? "ok" : "noPrice";
  }
  const verdicts = tiers.map((tier) => checkTierPrice(tier, references, thresholdPercent).kind);
  if (verdicts.some((kind) => kind === "over" || kind === "noReference")) return "needsApproval";
  return verdicts.some((kind) => kind === "unknown") ? "unknown" : "ok";
}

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
