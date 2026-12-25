"use client";

import { ADMIN_ROUTES, ORDER_PERMISSIONS, QUOTE_PERMISSIONS } from "@/constants";
import { REQUOTE_LABELS } from "@/constants/labels-requote";
import { useCan } from "@/lib/auth/components/Can";
import { formatDate } from "@/lib/format/date";
import { useOrderNumber } from "@/lib/references/requote";
import { QUOTE_PRICE_REVIEW_LABELS } from "@/constants/labels-quote-price-review";
import { useQuote } from "@/features/quote/queries";
import {
  displayedPriceCheck,
  pricingNotReadyReason,
  unpricedPlateFees,
} from "@/features/quote/selectors";
import { QUOTE_FORM_PRICING_LABELS } from "@/constants/labels-quote-form-pricing";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { PermittedLink } from "@/components/backoffice/PermittedLink";

import { MONO } from "../copy";
import { LinePriceVerdictChip } from "../form/LinePriceVerdict";

import type { ReactNode } from "react";
import type { Quote } from "@/features/quote/types";

function Fact({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-baseline gap-1.5">
      {label && <span className="text-ink-secondary">{label}</span>}
      <span className="text-ink-primary font-medium">{children}</span>
    </span>
  );
}

/**
 * Kiểm giá của bản đang xem (`displayedPriceCheck`): chưa đủ giá vốn, đã duyệt, cần duyệt, đạt, hoặc không có gì để báo.
 * A draft whose live check is not ready (a line with no cost, or a plate fee that cannot be decided) cannot be sent, so it
 * never reads "Đạt" nor "Đã duyệt", whatever its lines' tiers say. Nor does a quote with a plate fee it needs and has
 * not entered (owner 21/12): "Chưa đủ dữ liệu"; a plate fee below its plates' cost needs approval as a line does. Display only — what may be sent is `sendBlockReason`'s, unchanged.
 */
function priceVerdict(
  quote: Quote,
): "notReady" | "plateFeeMissing" | "approved" | "ok" | "needsApproval" | null {
  if (quote.status === "DRAFT" && pricingNotReadyReason(quote.priceCheck)) return "notReady";
  if (unpricedPlateFees(quote) > 0) return "plateFeeMissing";
  const { approved, lines } = displayedPriceCheck(quote);
  if (approved) return "approved";
  const plateFees = quote.status === "DRAFT" ? (quote.priceCheck?.plateFees ?? []) : [];
  if ([...lines, ...plateFees].some((priced) => priced.needsApproval)) return "needsApproval";
  return lines.length ? "ok" : null;
}

const LINK = "text-accent-text hover:underline";

/**
 * B3.1 (BE `Quotes.RequotedFromView`): "Báo giá lại từ <số>" linking back to the source. The view carries only ids, so
 * the number is read from the source (`GET /quotes/{id}`, or `GET /orders/{id}` with `sales-orders:READ`); until then, or
 * without that right, the fact names the kind of source.
 */
function RequotedFromFact({ from }: { from: NonNullable<Quote["requotedFrom"]> }) {
  const canReadOrder = useCan(ORDER_PERMISSIONS.read);
  const source = useQuote(from.quoteId);
  const order = useOrderNumber(from.orderId, canReadOrder);
  const target = from.quoteId
    ? {
        permission: QUOTE_PERMISSIONS.viewPage,
        href: ADMIN_ROUTES.quotes.detail(from.quoteId),
        label: source.data?.quoteNumber ?? REQUOTE_LABELS.sourceQuote,
      }
    : from.orderId
      ? {
          permission: ORDER_PERMISSIONS.viewPage,
          href: ADMIN_ROUTES.orders.detail(from.orderId),
          label: order.data ?? REQUOTE_LABELS.sourceOrder,
        }
      : null;
  if (!target) return null;
  return (
    <Fact label={REQUOTE_LABELS.fact}>
      <PermittedLink permission={target.permission} href={target.href} className={LINK}>
        <span className={MONO}>{target.label}</span>
      </PermittedLink>
    </Fact>
  );
}

/**
 * The header's meta line, as the order detail's (status · customer · date): customer, the day it was drawn up, the price
 * verdict (none while the header's status reads "Chờ duyệt giá") and where it was requoted from. Validity, delivery and the request stay in the
 * profile frame below; the totals in "Phí & tổng" - the header does not repeat them.
 */
export function QuoteHeaderFacts({ quote }: { quote: Quote }) {
  // While the prices wait for approval the header's status already says so: no second "Cần duyệt" beside it
  const verdict = quote.status === "DRAFT" && quote.priceReviewPending ? null : priceVerdict(quote);
  return (
    <>
      <span>
        {/* #286: tên / mã khách BE kèm sẵn → không tra `GET /customers/{id}` khi đã có tên */}
        <CustomerName
          id={quote.customerId}
          name={quote.customerName}
          className="text-ink-secondary"
        />
        {" · "}
        <span className="tabular-nums">{formatDate(quote.createdAt)}</span>
      </span>
      {verdict && (
        <Fact label="Giá">
          {verdict === "notReady" ? (
            <span title={pricingNotReadyReason(quote.priceCheck) ?? undefined}>
              <LinePriceVerdictChip
                verdict="noPrice"
                label={QUOTE_FORM_PRICING_LABELS.headerNotReady}
              />
            </span>
          ) : verdict === "plateFeeMissing" ? (
            <span title={QUOTE_FORM_PRICING_LABELS.headerPlateFeeMissingTitle}>
              <LinePriceVerdictChip
                verdict="noPrice"
                label={QUOTE_FORM_PRICING_LABELS.headerPlateFeeMissing}
              />
            </span>
          ) : verdict === "approved" ? (
            <span className="text-positive-ink text-xs font-medium">
              {QUOTE_PRICE_REVIEW_LABELS.section.approved}
            </span>
          ) : (
            <LinePriceVerdictChip verdict={verdict} />
          )}
        </Fact>
      )}
      {quote.requotedFrom && <RequotedFromFact from={quote.requotedFrom} />}
    </>
  );
}
