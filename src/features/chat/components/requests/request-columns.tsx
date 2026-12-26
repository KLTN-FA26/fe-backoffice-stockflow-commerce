import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import {
  CHAT_INTERNAL_REQUEST_LABELS as L,
  CHAT_INTERNAL_REQUEST_STATUS_LABELS,
  CHAT_INTERNAL_REQUEST_TONE_KEY,
} from "@/constants/labels-chat-actions";

import { formatClock, formatDate } from "@/lib/format/date";

import { StatusDot } from "@/components/shared/StatusDot";
import { CELL } from "@/components/shared/column-helpers";

import type { ChatInternalRequestSide } from "@/constants/labels-chat-actions";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { InternalRequest } from "../../schemas";

/**
 * Columns of the internal-question list: the customer (code mono), the question (opens the request page), who asked or
 * who was asked (the other side; both on the "all" tab), when, status. Never the conversation's content (16 BR-16).
 */
export function requestColumns(side: ChatInternalRequestSide): ColumnDef<InternalRequest>[] {
  return [
    {
      key: "customer",
      header: L.columns.customer,
      className: "min-w-36 whitespace-normal",
      cell: (row) => (
        <div>
          <div className={CELL.name}>{row.customerName ?? "—"}</div>
          {row.customerCode && (
            <div className="text-ink-tertiary font-[family-name:var(--font-mono)] text-xs">
              {row.customerCode}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: L.columns.status,
      className: "min-w-28",
      cell: (row) => (
        <StatusDot
          domain="order"
          status={CHAT_INTERNAL_REQUEST_TONE_KEY[row.status]}
          label={CHAT_INTERNAL_REQUEST_STATUS_LABELS[row.status]}
        />
      ),
    },
    {
      key: "question",
      header: L.columns.question,
      // Wraps (two lines at most) so the list with both people columns fits 1440 px without a sideways scroll
      className: "max-w-[26rem] min-w-56 whitespace-normal",
      cell: (row) => (
        <Link
          href={ADMIN_ROUTES.chat.requests.detail(row.id)}
          className="text-accent-text line-clamp-2 font-medium hover:underline"
        >
          {row.question}
        </Link>
      ),
    },
    // Asked of me: who asked; asked by me: who was asked; both sides: both columns
    ...(side !== "ASKED"
      ? [
          {
            key: "askedBy",
            header: L.columns.askedBy,
            className: "min-w-28",
            cell: (row: InternalRequest) => row.askedBy.name ?? "—",
          },
        ]
      : []),
    ...(side !== "ASSIGNED"
      ? [
          {
            key: "assignee",
            header: L.columns.assignee,
            className: "min-w-28",
            cell: (row: InternalRequest) => row.assignee.name ?? "—",
          },
        ]
      : []),
    {
      key: "askedAt",
      header: L.columns.askedAt,
      cell: (row) => (
        <span className="flex flex-col">
          <span className={CELL.date}>{formatDate(row.askedAt)}</span>
          <span className={`${CELL.sub} tabular-nums`}>{formatClock(row.askedAt)}</span>
        </span>
      ),
    },
  ];
}
