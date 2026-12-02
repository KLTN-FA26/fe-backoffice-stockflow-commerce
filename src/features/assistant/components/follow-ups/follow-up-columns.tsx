"use client";

import { FOLLOW_UP_REASONS } from "@/constants/assistant";
import { FOLLOW_UP_COLUMNS as C } from "@/constants/assistant-lists";
import { FOLLOW_UP_REASON_LABELS } from "@/constants/labels-assistant";
import { FOLLOW_UPS_LABELS } from "@/constants/labels-assistant-lists";
import { formatDate, formatNumber } from "@/lib/format";

import { CELL, EmptyCell } from "@/components/shared/column-helpers";

import { labelOf, priorityTone } from "../../selectors";
import { AssistantChip } from "../AssistantChip";
import {
  CodeCell,
  multiHeaderFilter,
  NAME_WIDTH,
  textHeaderFilter,
  TruncatedText,
} from "../list-cells";

import type { ReactNode } from "react";
import type { FollowUpColumn } from "@/constants/assistant-lists";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { FollowUpItem } from "../../types";
import type { FollowUpFiltersState } from "./useFollowUpFilters";

const L = FOLLOW_UPS_LABELS;
const col = L.column;

export const FOLLOW_UP_COLUMN_ORDER: readonly FollowUpColumn[] = Object.values(C);
/** Mã lệnh là mã của dòng (link sang lệnh) — luôn hiện. */
export const LOCKED_FOLLOW_UP_COLUMNS: readonly FollowUpColumn[] = [C.CODE];
/** Cột phải thấy ngay, không cuộn (vòng sửa 1, mục 1): hạn hoàn thành, số ngày trễ, đã nhận / tổng. */
export const REQUIRED_FOLLOW_UP_COLUMNS: readonly FollowUpColumn[] = [
  C.EXPECTED,
  C.DAYS_LATE,
  C.CARTONS,
];
/**
 * Cột mặc định vừa khung 1366px (data-table-mode-a: không cuộn ngang). "Đợt bị ảnh hưởng" (danh sách dài) tắt mặc
 * định — bật lại qua "Chọn cột hiển thị"; tên nhà sản xuất cắt "…" kèm `title`.
 */
export const DEFAULT_FOLLOW_UP_COLUMNS: readonly FollowUpColumn[] = [
  C.CODE,
  C.PRODUCER,
  C.REASON,
  C.EXPECTED,
  C.NEEDED_BY,
  C.DAYS_LATE,
  C.CARTONS,
];

export const REASON_OPTIONS = FOLLOW_UP_REASONS.map((value) => ({
  value,
  label: FOLLOW_UP_REASON_LABELS[value],
}));

const dateCell = (value: string | null | undefined) =>
  value ? <span className={CELL.date}>{formatDate(value)}</span> : <EmptyCell />;

type AffectedBatch = FollowUpItem["affects"][number];
const batchRef = (batch: AffectedBatch) =>
  [batch.orderNumber, typeof batch.batchSeq === "number" ? L.batch(batch.batchSeq) : null]
    .filter(Boolean)
    .join(" · ");

/** Đợt giao bị lệnh giữ lại (contract §3.3 `affects`): mã đơn / khách chỉ có khi người xem có `sales-orders:READ`. */
function AffectsCell({ row }: { row: FollowUpItem }) {
  const shown = row.affects.filter((batch) => batch.orderNumber || batch.customerName);
  if (shown.length === 0) return <EmptyCell />;
  return (
    <ul className="flex min-w-48 flex-col gap-1">
      {shown.map((batch, index) => (
        <li key={`${batch.orderNumber ?? ""}-${batch.batchSeq ?? index}`} className="flex flex-col">
          <span className={CELL.ref}>{batchRef(batch)}</span>
          {batch.customerName && <span className={CELL.sub}>{batch.customerName}</span>}
        </li>
      ))}
    </ul>
  );
}

/** Cột bảng "Cần đôn đốc" (contract §3.3). Chấm của chip lý do theo mức ưu tiên BE gán cho lý do đó. */
export function followUpColumns(): ColumnDef<FollowUpItem>[] {
  return [
    { key: C.CODE, header: col.code, cell: (row) => <CodeCell code={row.code} href={row.href} /> },
    {
      key: C.PRODUCER,
      header: col.producer,
      cell: (row) => <TruncatedText value={row.producer} width={NAME_WIDTH.producer} />,
    },
    {
      key: C.REASON,
      header: col.reason,
      cell: (row) => (
        <AssistantChip
          tone={priorityTone(row.priority)}
          label={labelOf(FOLLOW_UP_REASON_LABELS, row.reason)}
        />
      ),
    },
    {
      key: C.EXPECTED,
      header: col.expectedCompletion,
      sortable: true,
      compare: (a, b) => (a.expectedCompletion ?? "").localeCompare(b.expectedCompletion ?? ""),
      cell: (row) => dateCell(row.expectedCompletion),
    },
    {
      key: C.NEEDED_BY,
      header: col.neededBy,
      sortable: true,
      compare: (a, b) => (a.neededBy ?? "").localeCompare(b.neededBy ?? ""),
      cell: (row) => dateCell(row.neededBy),
    },
    {
      key: C.DAYS_LATE,
      header: col.daysLate,
      align: "right",
      sortable: true,
      compare: (a, b) => (a.daysLate ?? 0) - (b.daysLate ?? 0),
      cell: (row) =>
        row.daysLate ? (
          <span className={CELL.number}>{formatNumber(row.daysLate)}</span>
        ) : (
          <EmptyCell />
        ),
    },
    {
      key: C.CARTONS,
      header: col.cartons,
      align: "right",
      cell: (row) => (
        <span className={CELL.number}>
          {formatNumber(row.receivedCartons)} / {formatNumber(row.cartons)}
        </span>
      ),
    },
    { key: C.AFFECTS, header: col.affects, cell: (row) => <AffectsCell row={row} /> },
  ];
}

/** Lọc trên header (backoffice-erp-ui A5). Cùng state URL với toolbar. */
export function followUpHeaderFilters({
  filters,
  set,
  toggleReason,
}: FollowUpFiltersState): Partial<Record<string, ReactNode>> {
  return {
    [C.CODE]: textHeaderFilter(col.code, filters.code, (code) => set({ code })),
    [C.PRODUCER]: textHeaderFilter(col.producer, filters.producer, (producer) => set({ producer })),
    [C.REASON]: multiHeaderFilter(col.reason, REASON_OPTIONS, filters.reason, toggleReason, () =>
      set({ reason: [] }),
    ),
    [C.AFFECTS]: textHeaderFilter(col.affects, filters.affects, (affects) => set({ affects })),
  };
}
