"use client";

import { useState } from "react";
import { ScrollText } from "lucide-react";

import { PAGE_SIZE } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";

import { LOT_TRACE_LABELS } from "../labels";
import { useLotMovements } from "../queries";
import { movementTypeText, unitsText } from "../selectors";

import { LOT_TRACE_COPY } from "./copy";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { LotMovement } from "../types";

const M = LOT_TRACE_LABELS.movements;

const COLUMNS: ColumnDef<LotMovement>[] = [
  {
    key: "occurredAt",
    header: M.occurredAt,
    cell: (m) => (
      <span className="whitespace-nowrap tabular-nums">{formatDateTime(m.occurredAt)}</span>
    ),
  },
  { key: "type", header: M.type, cell: (m) => movementTypeText(m.movementType) },
  {
    key: "units",
    header: M.units,
    align: "right",
    cell: (m) => <span className="tabular-nums">{unitsText(m.units)}</span>,
  },
  {
    key: "lpn",
    header: M.lpn,
    cell: (m) => <span className="font-mono text-xs">{m.lpn ?? "—"}</span>,
  },
  {
    key: "route",
    header: M.route,
    cell: (m) => (
      <span className="font-mono text-xs whitespace-nowrap">
        {m.fromLocation ?? "—"} → {m.toLocation ?? "—"}
      </span>
    ),
  },
  { key: "reference", header: M.reference, cell: (m) => m.referenceType ?? "—" },
];

/** Tab "Sổ biến động" của lô (`GET /inventory/lots/{lotId}/movements`) — chỉ gọi khi tab đang mở. */
export function LotMovementsTab({ lotId }: { lotId: string }) {
  const [page, setPage] = useState(0);
  const [size, setSize] = useState<number>(PAGE_SIZE.md);
  const query = useLotMovements(lotId, page, size, true);
  return (
    <ServerTableBody
      query={query}
      canRead
      columns={COLUMNS}
      rowKey={(m) => m.id}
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
