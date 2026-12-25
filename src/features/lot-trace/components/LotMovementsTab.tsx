"use client";

import { useState } from "react";
import { ScrollText } from "lucide-react";

import { PAGE_SIZE } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { CELL } from "@/components/shared/column-helpers";

import { LOT_TRACE_LABELS } from "../labels";
import { useLotMovements } from "../queries";
import { movementTypeText, unitsText } from "../selectors";

import { LOT_TRACE_COPY } from "./copy";
import { OrderLink } from "./LotSections";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { LotMovement } from "../types";

const M = LOT_TRACE_LABELS.movements;

/** BE `LotTraceResponse.Movement` — không có LPN của thùng nên không có cột thùng. */
const COLUMNS: ColumnDef<LotMovement>[] = [
  {
    key: "occurredAt",
    header: M.occurredAt,
    cell: (m) => <span className={CELL.date}>{formatDateTime(m.occurredAt)}</span>,
  },
  { key: "type", header: M.type, cell: (m) => movementTypeText(m.type) },
  {
    key: "units",
    header: M.units,
    align: "right",
    cell: (m) => <span className={`${CELL.name} tabular-nums`}>{unitsText(m.quantity)}</span>,
  },
  {
    key: "route",
    header: M.route,
    cell: (m) => (
      <span className={`${CELL.ref} whitespace-nowrap`}>
        {m.fromLocation ?? "—"} → {m.toLocation ?? "—"}
      </span>
    ),
  },
  {
    key: "order",
    header: M.order,
    cell: (m) => (m.orderId ? <OrderLink orderId={m.orderId} orderNumber={m.orderNumber} /> : "—"),
  },
  { key: "reference", header: M.reference, cell: (m) => m.referenceType },
  { key: "actor", header: M.actor, cell: (m) => m.actorName ?? (m.actorId ? "—" : M.system) },
];

/**
 * Tab "Sổ biến động" của lô (`GET /inventory/lots/{lotId}/movements`) — chỉ gọi khi tab đang mở; cùng kho với phần tổng
 * quan khi trang mở theo `?warehouseId`.
 */
export function LotMovementsTab({
  lotId,
  warehouseId,
}: {
  lotId: string;
  warehouseId: string | null;
}) {
  const [page, setPage] = useState(0);
  const [size, setSize] = useState<number>(PAGE_SIZE.md);
  const query = useLotMovements(lotId, warehouseId, page, size, true);
  return (
    <ServerTableBody
      emptyInTable
      query={query}
      canRead
      columns={COLUMNS}
      rowKey={(m) => m.movementId}
      noun={M.noun}
      errorCopy={LOT_TRACE_COPY}
      hasFilters={false}
      onClearFilters={() => setPage(0)}
      empty={{
        icon: <ScrollText className="size-8" />,
        title: M.emptyTitle,
        description: M.emptyDescription,
      }}
      pageSize={size}
      onPageChange={setPage}
      onPageSizeChange={(next) => {
        setSize(next);
        setPage(0);
      }}
    />
  );
}
