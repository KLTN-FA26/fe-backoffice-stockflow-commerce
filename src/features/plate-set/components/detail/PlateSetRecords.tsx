"use client";

import Link from "next/link";
import { Factory, History } from "lucide-react";

import { ADMIN_ROUTES, PRODUCTION_ORDER_STATUS_LABELS } from "@/constants";
import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";
import { PLATE_SET_CHANGE_ACTION_LABELS } from "@/constants/labels-quote-costing";
import { formatNumber } from "@/lib/format";

import { CELL, dateCell, textCell } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";

import { historyChangeOf, historyNoteOf } from "../../selectors";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { PlateSetHistoryEntry, PlateSetUse } from "../../types";

const F = PLATE_SET_LABELS.detail;
const H = PLATE_SET_LABELS.historyColumn;
const U = PLATE_SET_LABELS.usesColumn;
const DASH = "—";

const statusLabel = (status: string): string =>
  Object.entries(PRODUCTION_ORDER_STATUS_LABELS).find(([key]) => key === status)?.[1] ?? status;

/** Hai dòng lịch sử có thể trùng lúc và việc: khoá dòng là thứ tự. */
type HistoryRow = PlateSetHistoryEntry & { seq: number };

const historyColumns: ColumnDef<HistoryRow>[] = [
  dateCell<HistoryRow>("at", H.at, (row) => row.at, { withTime: true }),
  textCell<HistoryRow>("action", H.action, (row) => PLATE_SET_CHANGE_ACTION_LABELS[row.action], {
    color: "primary",
  }),
  textCell<HistoryRow>("change", H.change, (row) => historyChangeOf(row) || DASH),
  textCell<HistoryRow>("note", H.note, (row) => historyNoteOf(row) ?? DASH, { lineClamp: true }),
  textCell<HistoryRow>("by", H.by, (row) => row.byName ?? DASH),
];

const useColumns: ColumnDef<PlateSetUse>[] = [
  {
    key: "code",
    header: U.code,
    cell: (row) => (
      <Link
        href={ADMIN_ROUTES.productionOrders.detail(row.productionOrderId)}
        className={`${CELL.code} hover:underline`}
      >
        {row.code}
      </Link>
    ),
  },
  textCell<PlateSetUse>("sku", U.sku, (row) => row.sku ?? DASH),
  textCell<PlateSetUse>("status", U.status, (row) => statusLabel(row.status)),
  dateCell<PlateSetUse>("started", U.started, (row) => row.productionStartedAt),
  {
    key: "units",
    header: U.units,
    align: "right",
    cell: (row) => (
      <span className={CELL.number}>
        {row.unitsPrinted == null ? DASH : formatNumber(row.unitsPrinted)}
      </span>
    ),
  },
];

const empty = (text: string) => (
  <p className="text-ink-tertiary px-3 py-6 text-center text-[0.8125rem]">{text}</p>
);

/** Lệnh sản xuất đã in bằng bộ và lịch sử thay đổi — phần phụ, đóng sẵn lịch sử. */
export function PlateSetRecords({
  history,
  uses,
}: {
  history: readonly PlateSetHistoryEntry[];
  uses: readonly PlateSetUse[];
}) {
  return (
    <>
      <DetailSection title={F.uses} icon={Factory} bare defaultOpen>
        <DataTable
          columns={useColumns}
          data={[...uses]}
          rowKey={(row) => `${row.productionOrderId}:${row.sku ?? ""}:${row.plateSetId ?? ""}`}
          emptyState={empty(F.usesEmpty)}
        />
      </DetailSection>
      <DetailSection title={F.history} icon={History} bare defaultOpen={false}>
        <DataTable
          columns={historyColumns}
          data={history.map((entry, seq) => ({ ...entry, seq }))}
          rowKey={(row) => String(row.seq)}
          emptyState={empty(F.historyEmpty)}
        />
      </DetailSection>
    </>
  );
}
