"use client";

import Link from "next/link";

import {
  ADMIN_ROUTES,
  DESIGN_QUOTE_REQUEST_LABELS as COPY,
  DESIGN_QUOTE_REQUEST_STATUS_LABELS,
} from "@/constants";
import { QUOTE_MERGE_STATE_LABELS as M } from "@/constants/labels-quote-amendment";
import { CELL, LabelledCode } from "@/components/shared/column-helpers";
import { StatusDot } from "@/components/shared/StatusDot";

import type { ProjectQuoteRequest } from "../types";

/**
 * Yêu cầu gộp (flow audit 2026-12-03 §4): chờ gộp vào QT-…, đã gộp (vào báo giá nó nhắm tới hay báo giá bổ sung của đơn),
 * bị từ chối kèm lý do, hoặc khách rút. Link tới báo giá liên quan.
 */
export function MergeStateLine({ merge }: { merge: ProjectQuoteRequest["merge"] }) {
  if (!merge) return null;
  const absorbed = merge.state === "ABSORBED" && merge.mergedIntoQuoteId;
  const quoteId = absorbed ? merge.mergedIntoQuoteId : merge.quoteId;
  const number = (absorbed ? merge.mergedIntoQuoteNumber : merge.quoteNumber) ?? M.openQuote;
  return (
    <span className="text-ink-secondary block max-w-40 text-xs break-words">
      {quoteId ? (
        <Link href={ADMIN_ROUTES.quotes.detail(quoteId)} className={`${CELL.code} hover:underline`}>
          {M.states[merge.state](number)}
        </Link>
      ) : (
        M.states[merge.state](number)
      )}
      {merge.state === "DECLINED" && merge.declineReason && (
        <span className="text-ink-tertiary line-clamp-2 block">
          {M.declineReason(merge.declineReason)}
        </span>
      )}
    </span>
  );
}

/**
 * Trạng thái yêu cầu theo `closedOutcome`: đóng vì đã có báo giá (`QUOTED`) → "Đã báo giá QT-…" dẫn tới báo giá; Sale
 * đóng (`CLOSED_BY_STAFF`) → "Đóng không báo giá" kèm lý do; trống (khách bỏ hết dòng) → "Đã đóng".
 */
export function RequestStatus({ row }: { row: ProjectQuoteRequest }) {
  const quoted = row.status === "CLOSED" && row.closedOutcome === "QUOTED" && row.quoteId;
  return (
    // Stacked, not side by side: the quote link must not run under the pinned actions column at 1366 px.
    <span className="inline-flex flex-col items-start gap-0.5">
      <StatusDot
        domain="order"
        status={row.status === "OPEN" ? "PENDING_APPROVAL" : "CLOSED"}
        label={
          row.status === "CLOSED" && row.closedOutcome === "CLOSED_BY_STAFF"
            ? COPY.closedByStaff
            : DESIGN_QUOTE_REQUEST_STATUS_LABELS[row.status]
        }
      />
      {quoted && row.quoteId && (
        <Link
          href={ADMIN_ROUTES.quotes.detail(row.quoteId)}
          className="text-accent-text max-w-40 text-[0.8125rem] break-words hover:underline"
        >
          <LabelledCode label={COPY.quotedAs} code={row.quoteNumber ?? ""} />
        </Link>
      )}
      <MergeStateLine merge={row.merge} />
      {row.closeReason && row.closedOutcome === "CLOSED_BY_STAFF" && (
        <span className="text-ink-tertiary line-clamp-2 max-w-40 text-xs">
          {COPY.closeReason}: {row.closeReason}
        </span>
      )}
    </span>
  );
}
