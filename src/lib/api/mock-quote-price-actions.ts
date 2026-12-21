/**
 * Ba bước duyệt giá của mock (14 BR-10; BE `QuoteService.approvePrice / rejectPrice / withdrawPriceReview`), mỗi bước
 * kiểm hết rồi mới đổi báo giá: body → báo giá → version → đang chờ duyệt → (duyệt / từ chối) không phải người gửi duyệt.
 * Duyệt: báo giá gửi khách ngay (SENT). Từ chối: lý do bắt buộc, về nháp sửa được. Rút lại: về nháp.
 */

import { supplementOf } from "./mock-quote-amendment-store";
import { mergeAsksWaitingOn } from "./mock-quote-amendment-store";
import { viDateTime } from "./mock-quote-money";
import { anyBelowCost, measureNow } from "./mock-quote-price-margins";
import { decide, pendingReview, refuseSelfReview, reviewText } from "./mock-quote-price-review";
import { refuse, refuseInvalid } from "./mock-quote-refusal";
import { markSent, quoteGuards } from "./mock-quote-rules";
import { WF02_USERS } from "./mock-quote-seed";
import { findMockQuote } from "./mock-quote-store";

import type { MockActor } from "./mock-quote-price-review";
import type { MockFieldError } from "./mock-quote-refusal";
import type { MockQuote } from "./mock-quote-store";

const { find, requireVersion, readVersion, requireNoErrors } = quoteGuards;

/** Tài khoản demo đang đăng nhập (như `/identity/me`); không có thì Sale demo của seed BE. */
export async function mockActor(): Promise<MockActor> {
  const { useAuthStore } = await import("@/lib/auth/auth-store");
  const user = useAuthStore.getState().user;
  return user ? { id: user.userId, name: user.fullName } : { id: WF02_USERS.sales, name: null };
}

function pendingQuote(id: string, body: Record<string, unknown>) {
  const errors: MockFieldError[] = [];
  const version = readVersion(body, errors);
  requireNoErrors(errors);
  const quote = find(id);
  requireVersion(quote, version);
  return { quote, review: pendingReview(quote) };
}

/** `POST /quotes/{id}/price-approval` — duyệt giá: báo giá được gửi khách ngay. */
export function approveQuotePrice(
  id: string,
  body: Record<string, unknown>,
  actor: MockActor,
): MockQuote {
  const note = reviewText(body, "note");
  const { quote, review } = pendingQuote(id, body);
  refuseSelfReview(quote, review, actor);
  // Owner decision 2026-12-04 (Q7; BE `requireNoMergeAskWaiting(quote, true)`): approving sends the quote — not without
  // the goods a waiting merge ask adds (on the quote, or on a supplement's base quote). Rejecting / withdrawing stay open.
  const pendingMergeAsks = mergeAsksWaitingOn(quote.id);
  if (pendingMergeAsks > 0)
    refuse(
      409,
      "QUOTE_MERGE_ASK_PENDING",
      `Báo giá ${quote.quoteNumber} đang có yêu cầu gộp của khách chờ xử lý: Sale thêm vào báo giá hoặc từ chối kèm lý do trước khi duyệt giá.`,
      [],
      {
        pendingMergeAsks,
        ...(supplementOf(quote.id)
          ? {
              baseQuoteId: supplementOf(quote.id)?.baseQuoteId,
              baseQuoteNumber: findMockQuote(supplementOf(quote.id)?.baseQuoteId ?? "")
                ?.quoteNumber,
            }
          : {}),
      },
    );
  if (Date.parse(quote.validUntil) <= Date.now())
    refuseInvalid(
      `Báo giá ${quote.quoteNumber} có hiệu lực đến ${viDateTime(quote.validUntil)}, đã qua: đặt hạn hiệu lực mới trước khi gửi.`,
    );
  // D1 (BE `approvePrice`): measured again on the approval day — a break with no cost now refuses it; one under its cost
  // needs the note as its reason (BR-Q15).
  const figures = measureNow(quote);
  if (!figures)
    refuse(
      409,
      "QUOTE_PRICING_NOT_READY",
      `Báo giá ${quote.quoteNumber} có bậc giá chưa có giá vốn còn hiệu lực.`,
    );
  if (anyBelowCost(figures) && !note)
    refuse(400, "QUOTE_BELOW_COST_REASON_REQUIRED", "Duyệt giá dưới giá vốn phải ghi lý do.", [
      {
        field: "note",
        message: "Say why a price below cost is approved",
        code: "QUOTE_BELOW_COST_REASON_REQUIRED",
      },
    ]);
  decide(quote, review, "APPROVED", actor, note);
  review.noteToSales = body.noteToSales === true && note !== null;
  review.approvedFigures = figures;
  // Khách thấy báo giá như Sale đã gửi: người gửi là người gửi duyệt (BE `Quote.send` lúc duyệt)
  return markSent(quote, review.submittedBy);
}

/** `POST /quotes/{id}/price-rejection` — từ chối giá, lý do bắt buộc: báo giá về nháp sửa được. */
export function rejectQuotePrice(
  id: string,
  body: Record<string, unknown>,
  actor: MockActor,
): MockQuote {
  const reason = reviewText(body, "reason");
  const { quote, review } = pendingQuote(id, body);
  refuseSelfReview(quote, review, actor);
  decide(quote, review, "REJECTED", actor, reason);
  quote.version += 1;
  return quote;
}

/** `POST /quotes/{id}/price-review-withdrawal` — Sales rút lại yêu cầu duyệt giá để sửa. */
export function withdrawQuotePriceReview(
  id: string,
  body: Record<string, unknown>,
  actor: MockActor,
): MockQuote {
  const { quote, review } = pendingQuote(id, body);
  decide(quote, review, "WITHDRAWN", actor, null);
  quote.version += 1;
  return quote;
}
