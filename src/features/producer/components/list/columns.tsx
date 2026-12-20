"use client";

import { Pencil } from "lucide-react";

import {
  PRODUCER_CHANNEL_LABELS,
  PRODUCER_COLUMNS as C,
  PRODUCER_STATUS_LABELS,
  PRODUCER_STATUSES,
  PRODUCTION_LABELS,
} from "@/constants";

import { producerContact } from "@/features/producer/selectors";

import { HeaderOptionFilter } from "@/components/shared/ColumnHeaderFilter";
import {
  CELL,
  codeCell,
  stackCell,
  StackText,
  textCell,
  ToneDot,
} from "@/components/shared/column-helpers";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

import type { ReactNode } from "react";
import type { ProducerStatus } from "@/constants";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { Producer } from "@/features/producer/types";
import type { ProducerListState } from "./useProducerListState";

const L = PRODUCTION_LABELS.producer;

/** One line, cut with "…", the whole text in the tooltip. */
const Cut = ({ text }: { text: string }) => (
  <span title={text} className="block max-w-52 truncate">
    {text}
  </span>
);

export const PRODUCER_COLUMN_KEYS = [
  C.CODE,
  C.NAME,
  C.CHANNEL,
  C.CONTACT,
  C.LEAD_DAYS,
  C.STATUS,
  C.ACTIONS,
] as const;
export type ProducerColumn = (typeof PRODUCER_COLUMN_KEYS)[number];
/** Mã và thao tác luôn hiện (data-table-mode-a §4.2). */
export const LOCKED_PRODUCER_COLUMNS: readonly ProducerColumn[] = [C.CODE, C.ACTIONS];
export const PRODUCER_COLUMN_LABELS: Record<ProducerColumn, string> = L.column;

export const PRODUCER_STATUS_OPTIONS = PRODUCER_STATUSES.map((value) => ({
  value,
  label: PRODUCER_STATUS_LABELS[value],
}));

const isStatus = (value: string | null): value is ProducerStatus =>
  PRODUCER_STATUSES.some((status) => status === value);

/** Lọc trên header (backoffice-erp-ui A5): chỉ trạng thái — BE nhận một giá trị; kênh không có tham số BE nên không lọc. */
export const producerHeaderFilters = (
  s: ProducerListState,
): Partial<Record<string, ReactNode>> => ({
  [C.STATUS]: (
    <HeaderOptionFilter
      label={L.column.status}
      value={s.status}
      options={PRODUCER_STATUS_OPTIONS}
      onChange={(next) => s.setStatus(isStatus(next) ? next : null)}
      searchPlaceholder={L.optionSearch}
      emptyLabel={L.optionEmpty}
    />
  ),
});

/** Cột bảng đơn vị sản xuất; cột thao tác chỉ có khi được sửa (`producerActions().edit`). */
export function buildProducerColumns(
  onEdit: ((row: Producer) => void) | null,
): ColumnDef<Producer>[] {
  const col = L.column;
  const columns: ColumnDef<Producer>[] = [
    codeCell<Producer>(C.CODE, col.code, (row) => row.code),
    // Địa chỉ dưới tên (HOP-DONG-API 18/12 §9); đơn vị chưa có địa chỉ chưa khoá được vào phương án
    // Long names and addresses are cut with their tooltip: a real address never widens the list past 1440 px.
    stackCell<Producer>(
      C.NAME,
      col.name,
      (row) => <Cut text={row.name} />,
      (row) => <Cut text={row.address || L.noAddress} />,
    ),
    textCell<Producer>(C.CHANNEL, col.channel, (row) => PRODUCER_CHANNEL_LABELS[row.channel]),
    {
      key: C.CONTACT,
      header: col.contact,
      cell: (row) => {
        const contact = producerContact(row);
        return (
          <StackText
            main={contact.main && <Cut text={contact.main} />}
            sub={contact.sub && <Cut text={contact.sub} />}
          />
        );
      },
    },
    {
      key: C.LEAD_DAYS,
      header: col.leadDays,
      align: "right",
      cell: (row) => <span className={CELL.number}>{L.days(row.standardLeadDays)}</span>,
    },
    {
      key: C.STATUS,
      header: col.status,
      className: "whitespace-nowrap",
      cell: (row) => (
        <ToneDot
          tone={row.status === "ACTIVE" ? "positive" : "muted"}
          label={PRODUCER_STATUS_LABELS[row.status]}
        />
      ),
    },
  ];
  if (!onEdit) return columns;
  return [
    ...columns,
    rowActionsColumn<Producer>(
      (row) => ({
        label: L.rowActions(row.code),
        actions: [{ label: L.form.editTitle, icon: Pencil, onSelect: () => onEdit(row) }],
      }),
      C.ACTIONS,
    ),
  ];
}
