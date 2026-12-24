/**
 * Duyệt giá báo giá cho mock (ADR-0021; BE `QuoteFloorCheck`, `QuotePriceReviews`, `QuoteService.send / approvePrice /
 * rejectPrice / withdrawPriceReview`). Mỗi bậc giá của mỗi dòng đo với khung giá từ giá vốn của SKU ở chính điểm bắt đầu
 * của bậc (`mock-cost-store`): dưới giá sàn → phải duyệt; không có giá vốn → gửi bị từ chối. Người gửi duyệt không tự
 * duyệt / từ chối (403 QUOTE_PRICE_REVIEW_SELF). Thông báo lấy theo `messages_vi.properties` (`refusal.quote.*`).
 */

import { mockBandAt, mockNeedsApproval, mockVerdict } from "./mock-cost-store";
import { plateFeesOf } from "./mock-plate-work";
import { measureNow } from "./mock-quote-price-margins";
import { refuse, refuseInvalid } from "./mock-quote-refusal";
import { requotedFromOf } from "./mock-requote-store";
import { text } from "./mock-route-utils";

import type { PriceCheckVerdict } from "@/constants/quote-costing";
import type { MockMarginFigure } from "./mock-quote-price-margins";
import type { MockQuote } from "./mock-quote-store";

const REASON_MAX = 500;
/** BE policy `priceReviewDueHours` (seed 8): a review's deadline after its submission. */
const PRICE_REVIEW_DUE_HOURS = 8;

type Outcome = "PENDING" | "APPROVED" | "REJECTED" | "WITHDRAWN";

export interface MockPriceCheckLine {
  lineNo: number;
  sku: string;
  cartons: number;
  needsApproval: boolean;
  tiers: {
    minQuantity: number;
    unitPrice: number;
    floorUnitPrice: number | null;
    suggestedUnitPrice: number | null;
    costValidUntil: string | null;
    verdict: PriceCheckVerdict;
    needsApproval: boolean;
  }[];
}

export interface MockPriceReview {
  id: string;
  revision: number;
  outcome: Outcome;
  submittedAt: string;
  submittedBy: string;
  submittedByName: string | null;
  dueAt: string;
  decidedAt: string | null;
  decidedBy: string | null;
  decidedByName: string | null;
  note: string | null;
  lines: MockPriceCheckLine[];
  /** BE `quote_price_review.note_to_sales`: Sales read an approval's note only when true. */
  noteToSales?: boolean;
  /** Cost, floor, zone of every break at submission / approval (BE review stages SUBMITTED / APPROVED). */
  submittedFigures?: MockMarginFigure[];
  approvedFigures?: MockMarginFigure[];
}

/** BE `QuoteService` view: an approval's note reaches the quote only when the approver showed it to Sales. */
function asSalesRead(review: MockPriceReview | null) {
  if (!review) return null;
  const { noteToSales, submittedFigures, approvedFigures, ...view } = review;
  void submittedFigures;
  void approvedFigures;
  return review.outcome === "APPROVED" && !noteToSales ? { ...view, note: null } : view;
}

/** Người đang gọi API (mock: tài khoản demo đang đăng nhập; không có thì Sale demo). */
export interface MockActor {
  id: string;
  name: string | null;
}

/**
 * BE `QuoteFloorCheck` over the quote's lines (each break at its own first carton) and its plate fees. `ready` false while a
 * break has no band or a plate fee cannot be decided.
 */
export function priceCheckOf(quote: MockQuote) {
  const lines: MockPriceCheckLine[] = quote.lines.map((line) => {
    const tiers = line.tiers.map((tier) => {
      const reading = mockBandAt(line.sku, tier.minQuantity);
      const verdict = mockVerdict(reading, tier.unitPrice);
      return {
        ...tier,
        floorUnitPrice: reading.band?.floor ?? null,
        suggestedUnitPrice: reading.band?.suggested ?? null,
        costValidUntil: reading.band?.costValidUntil ?? null,
        verdict,
        needsApproval: mockNeedsApproval(verdict),
      };
    });
    return {
      lineNo: line.lineNo,
      sku: line.sku,
      cartons: line.cartons,
      needsApproval: tiers.some((t) => t.needsApproval),
      tiers,
    };
  });
  const plateFees = plateFeesOf(quote);
  return {
    needsApproval: [...lines, ...plateFees].some((checked) => checked.needsApproval),
    ready:
      lines.every((l) => l.tiers.every((t) => t.floorUnitPrice !== null)) &&
      plateFees.every((fee) => fee.decision !== "NOT_READY"),
    snapshot: false,
    lines,
    plateFees,
  };
}

/** A sent quote's check, as frozen at the send: the mock keeps the plates only, the breaks are the quote's own. */
const snapshotOf = (quote: MockQuote) => ({
  needsApproval: false,
  ready: true,
  snapshot: true,
  lines: [],
  plateFees: plateFeesOf(quote),
});

export const latest = (quote: MockQuote): MockPriceReview | null =>
  quote.priceReviews?.at(-1) ?? null;

/** BE `QuoteResponse`: cờ chờ duyệt, lần gửi duyệt gần nhất, kiểm tra giá (bản nháp: lúc này; đã gửi: bản chụp). */
export function priceReviewView(quote: MockQuote) {
  return {
    priceReviewPending: quote.priceReviewPending ?? false,
    priceReview: asSalesRead(latest(quote)),
    priceCheck: quote.status === "DRAFT" ? priceCheckOf(quote) : snapshotOf(quote),
    requotedFrom: requotedFromOf(quote.id),
  };
}

/** BE `QuoteService.send`, nhánh 14 BR-10: nháp ở lại DRAFT, chờ duyệt, với số liệu lúc gửi. */
export function submitForPriceReview(quote: MockQuote, actor: MockActor): MockQuote {
  const check = priceCheckOf(quote);
  const submittedAt = new Date();
  quote.priceReviews = [
    ...(quote.priceReviews ?? []),
    {
      id: crypto.randomUUID(),
      revision: quote.revision,
      outcome: "PENDING",
      submittedAt: submittedAt.toISOString(),
      submittedBy: actor.id,
      submittedByName: actor.name,
      dueAt: new Date(submittedAt.getTime() + PRICE_REVIEW_DUE_HOURS * 3_600_000).toISOString(),
      decidedAt: null,
      decidedBy: null,
      decidedByName: null,
      note: null,
      lines: check.lines,
      submittedFigures: measureNow(quote) ?? [],
    },
  ];
  quote.priceReviewPending = true;
  quote.version += 1;
  return quote;
}

/** 409 QUOTE_PRICE_REVIEW_PENDING — sửa / gửi lại khi đang chờ duyệt (BE `refusal.quote.priceReviewPending`). */
export function refuseWhilePending(quote: MockQuote): void {
  if (quote.priceReviewPending)
    refuse(
      409,
      "QUOTE_PRICE_REVIEW_PENDING",
      `Báo giá ${quote.quoteNumber} đang chờ duyệt giá: rút lại trước khi sửa.`,
    );
}

/** Lần gửi duyệt đang chờ; không chờ → 409 QUOTE_PRICE_REVIEW_NOT_PENDING. */
export function pendingReview(quote: MockQuote): MockPriceReview {
  const review = latest(quote);
  if (!quote.priceReviewPending || review?.outcome !== "PENDING")
    refuse(
      409,
      "QUOTE_PRICE_REVIEW_NOT_PENDING",
      `Báo giá ${quote.quoteNumber} không ở trạng thái chờ duyệt giá.`,
    );
  return review;
}

/** Bốn mắt: người gửi duyệt không quyết (BE 403 QUOTE_PRICE_REVIEW_SELF). */
export function refuseSelfReview(quote: MockQuote, review: MockPriceReview, actor: MockActor) {
  if (review.submittedBy.toLowerCase() === actor.id.toLowerCase())
    refuse(
      403,
      "QUOTE_PRICE_REVIEW_SELF",
      `Bạn là người gửi duyệt báo giá ${quote.quoteNumber}: người khác duyệt hoặc từ chối giá.`,
    );
}

/** Đóng lần gửi duyệt đang chờ với kết quả; báo giá thôi chờ. */
export function decide(
  quote: MockQuote,
  review: MockPriceReview,
  outcome: Exclude<Outcome, "PENDING">,
  actor: MockActor,
  reason: string | null,
): void {
  review.outcome = outcome;
  review.decidedAt = new Date().toISOString();
  review.decidedBy = actor.id;
  review.decidedByName = actor.name;
  review.note = reason;
  quote.priceReviewPending = false;
}

/** Ghi chú khi duyệt (tuỳ chọn) / lý do từ chối (bắt buộc), tối đa 500 ký tự. */
export function reviewText(body: Record<string, unknown>, field: "note" | "reason"): string | null {
  const value = text(body[field]);
  if (field === "reason" && !value)
    refuseInvalid(`Nhập lý do từ chối giá, tối đa ${REASON_MAX} ký tự.`, [
      { field, message: "Cần lý do.", code: "NotBlank" },
    ]);
  if (value.length > REASON_MAX)
    refuseInvalid(`Ghi chú tối đa ${REASON_MAX} ký tự.`, [
      { field, message: `Tối đa ${REASON_MAX} ký tự.`, code: "Size" },
    ]);
  return value || null;
}
