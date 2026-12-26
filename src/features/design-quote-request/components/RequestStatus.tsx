"use client";

import { cn } from "cn";

import {
  ADMIN_ROUTES,
  DESIGN_QUOTE_REQUEST_LABELS as COPY,
  PRICING_REQUEST_PERMISSIONS,
  QUOTE_PERMISSIONS,
} from "@/constants";
import { QUOTE_MERGE_STATE_LABELS as M } from "@/constants/labels-quote-amendment";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { CodeText } from "@/components/shared/CodeText";
import { CELL, ToneDot } from "@/components/shared/column-helpers";

import { drawnQuote, requestState } from "../selectors";

import type { ProjectQuoteRequest } from "../types";

const CODE_LINK = `${CELL.code} hover:underline`;

/** Number of the pricing request Sales confirmed from this one; plain text for whoever may not open it. */
export function PricingRequestLink({ row }: { row: ProjectQuoteRequest }) {
  if (!row.pricingRequest) return null;
  return (
    <PermittedLink
      permission={PRICING_REQUEST_PERMISSIONS.viewPage}
      href={ADMIN_ROUTES.pricingRequests.detail(row.pricingRequest.id)}
      className={CODE_LINK}
      plainClassName={CELL.ref}
    >
      {row.pricingRequest.requestNumber}
    </PermittedLink>
  );
}

/** Number of the quote drawn from this request. */
export function DrawnQuoteLink({ row }: { row: ProjectQuoteRequest }) {
  const quote = drawnQuote(row);
  if (!quote) return null;
  return (
    <PermittedLink
      permission={QUOTE_PERMISSIONS.viewPage}
      href={ADMIN_ROUTES.quotes.detail(quote.id)}
      className={CODE_LINK}
      plainClassName={CELL.ref}
    >
      {quote.number ?? M.openQuote}
    </PermittedLink>
  );
}

/**
 * Yêu cầu gộp (flow audit 2026-12-03 §4): chờ gộp vào QT-…, đã gộp (vào báo giá nó nhắm tới hay báo giá bổ sung của đơn),
 * bị từ chối kèm lý do, hoặc khách rút. Link tới báo giá liên quan.
 */
export function MergeStateLine({
  merge,
  className,
}: {
  merge: ProjectQuoteRequest["merge"];
  /** Width of the line: the list's column caps it, the request's own page does not. */
  className?: string;
}) {
  if (!merge) return null;
  const absorbed = merge.state === "ABSORBED" && merge.mergedIntoQuoteId;
  const quoteId = absorbed ? merge.mergedIntoQuoteId : merge.quoteId;
  const number = (absorbed ? merge.mergedIntoQuoteNumber : merge.quoteNumber) ?? M.openQuote;
  const line = <CodeText>{M.states[merge.state](number)}</CodeText>;
  return (
    <span className={cn("text-ink-secondary block text-xs break-words", className)}>
      {quoteId ? (
        <PermittedLink
          permission={QUOTE_PERMISSIONS.viewPage}
          href={ADMIN_ROUTES.quotes.detail(quoteId)}
          className="text-accent-text hover:underline"
        >
          {line}
        </PermittedLink>
      ) : (
        line
      )}
      {merge.state === "DECLINED" && merge.declineReason && (
        <span className="text-ink-tertiary line-clamp-2 block">
          {M.declineReason(merge.declineReason)}
        </span>
      )}
    </span>
  );
}

/** The state alone, for the request's own page: its documents and close reason stand in the frame there. */
export function RequestStatusDot({ row }: { row: ProjectQuoteRequest }) {
  const { tone, label } = requestState(row);
  return <ToneDot tone={tone} label={label} />;
}

/**
 * Trạng thái yêu cầu ở danh sách: đang ở đâu (`requestState`), dưới là chứng từ đang giữ việc: báo giá đã lập, chưa có thì
 * yêu cầu xin giá Sale đã chốt; Sale đóng (`CLOSED_BY_STAFF`) thì kèm lý do.
 */
export function RequestStatus({ row }: { row: ProjectQuoteRequest }) {
  return (
    // Stacked, not side by side: the number must not run under the pinned actions column at 1366 px.
    <span className="inline-flex flex-col items-start gap-0.5">
      <RequestStatusDot row={row} />
      {drawnQuote(row) ? <DrawnQuoteLink row={row} /> : <PricingRequestLink row={row} />}
      <MergeStateLine merge={row.merge} className="max-w-40" />
      {row.closeReason && row.closedOutcome === "CLOSED_BY_STAFF" && (
        <span className="text-ink-tertiary line-clamp-2 max-w-40 text-xs">
          {COPY.closeReason}: {row.closeReason}
        </span>
      )}
    </span>
  );
}
