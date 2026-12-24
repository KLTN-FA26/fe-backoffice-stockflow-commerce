"use client";

import { COST_SHEET_DETAIL_LABELS } from "@/constants/labels-cost-sheet";
import { formatDateTime } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { CELL } from "@/components/shared/column-helpers";
import { IN_TABLE_EMPTY_CLASS } from "@/components/backoffice/ServerTableBody";

import { historyPairText } from "../../selectors";
import { DASH } from "../shared";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { CostSheetHistoryEntry } from "../../types";

const L = COST_SHEET_DETAIL_LABELS;
const C = L.historyCol;

const detailOf = (e: CostSheetHistoryEntry) => {
  const scope =
    e.kind === "BAND"
      ? e.minCartons == null
        ? L.allBreaks
        : `Từ ${formatNumber(e.minCartons)} thùng`
      : "";
  return [scope, historyPairText(e), e.note].filter(Boolean).join(" · ") || DASH;
};

const COLUMNS: ColumnDef<CostSheetHistoryEntry>[] = [
  {
    key: "at",
    header: C.at,
    cell: (e) => <span className={CELL.date}>{formatDateTime(e.at)}</span>,
  },
  { key: "what", header: C.what, cell: (e) => <span>{L.historyAction[e.action] ?? DASH}</span> },
  {
    key: "by",
    header: C.by,
    cell: (e) => <span className="text-ink-secondary">{e.byName ?? L.system}</span>,
  },
  {
    key: "detail",
    header: C.detail,
    cell: (e) => <span className="text-ink-secondary">{detailOf(e)}</span>,
  },
];

/** The sheet's cost history and its band changes, newest first as the BE sends them. */
export function CostSheetHistory({ history }: { history: readonly CostSheetHistoryEntry[] }) {
  return (
    <DataTable
      data={[...history]}
      columns={COLUMNS}
      rowKey={(e) => `${e.kind}|${e.action}|${e.at}|${e.minCartons ?? ""}`}
      label={L.historyTitle}
      emptyState={<EmptyState className={IN_TABLE_EMPTY_CLASS} title={L.historyEmpty} />}
    />
  );
}
