"use client";

import { PRODUCTION_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";

import { IN_TABLE_EMPTY_CLASS } from "@/components/backoffice/ServerTableBody";
import { CELL, EMPTY_CELL, ToneDot } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { DispatchMessage, ProductionOrderDispatch } from "@/features/production-order/types";

const L = PRODUCTION_LABELS.dispatch;
const C = L.columns;

/** BE notification `DeliveryStatus` → tông chấm (lỗi đỏ, đang gửi xanh dương, đã gửi xanh lá). */
const TONE: Readonly<Record<string, "positive" | "danger" | "info" | "muted">> = {
  SENT: "positive",
  FAILED: "danger",
  PENDING: "info",
  SKIPPED: "muted",
};

/** Why an attempt failed or was skipped, in words; a code the labels do not know keeps its code in the tooltip. */
function FailureReason({ code }: { code: string }) {
  const label = L.failure[code];
  return (
    <span className="text-ink-tertiary text-xs" title={label ? undefined : code}>
      {label ?? L.failureOther}
    </span>
  );
}

const COLUMNS: ColumnDef<DispatchMessage>[] = [
  {
    key: "attempt",
    header: C.attempt,
    className: "whitespace-nowrap",
    cell: (m) => <span className={CELL.number}>{L.attempt(m.attemptNumber, m.generation)}</span>,
  },
  {
    key: "message",
    header: C.message,
    cell: (m) => <span className="text-ink-primary">{L.message[m.message] ?? m.message}</span>,
  },
  {
    key: "recipient",
    header: C.recipient,
    cell: (m) => <span className={CELL.text}>{m.recipient ?? EMPTY_CELL}</span>,
  },
  {
    key: "at",
    header: C.at,
    className: "whitespace-nowrap",
    cell: (m) => {
      const at = m.sentAt ?? m.attemptedAt;
      return <span className={CELL.number}>{at ? formatDateTime(at) : EMPTY_CELL}</span>;
    },
  },
  {
    key: "status",
    header: C.status,
    cell: (m) => (
      <span className="flex flex-col gap-0.5">
        <ToneDot tone={TONE[m.status] ?? "muted"} label={L.deliveryStatus[m.status] ?? m.status} />
        {m.failure && <FailureReason code={m.failure} />}
      </span>
    ),
  },
];

/**
 * Lịch sử gửi mail cho đơn vị sản xuất (BE `ProductionOrderMessageAttempt`) — bảng tự có khung, không bọc card. Phân trang
 * phía BE (mới nhất trước); banner đọc `latest[]` nên không cần tải mọi trang.
 */
export function DispatchMessagesTable({
  page,
  onPageChange,
}: {
  page: ProductionOrderDispatch["messages"];
  onPageChange: (page: number) => void;
}) {
  return (
    <DataTable
      columns={COLUMNS}
      data={[...page.items]}
      pageSize={page.size}
      pageSizeOptions={[page.size]}
      serverPagination={{ ...page, onPageChange, onPageSizeChange: () => undefined }}
      rowKey={(m) => `${m.generation}-${m.attemptNumber}-${m.message}`}
      emptyState={<EmptyState title={L.messagesEmpty} className={IN_TABLE_EMPTY_CLASS} />}
    />
  );
}
