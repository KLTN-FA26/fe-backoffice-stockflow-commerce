"use client";

import { ASSISTANT_PRIORITIES } from "@/constants/assistant";
import { COLLECTION_COLUMNS as C } from "@/constants/assistant-lists";
import { ASSISTANT_PRIORITY_LABELS } from "@/constants/labels-assistant";
import { COLLECTIONS_LABELS } from "@/constants/labels-assistant-lists";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";

import { CELL, EmptyCell, ToneDot } from "@/components/shared/column-helpers";

import { labelOf, priorityTone } from "../../selectors";
import { CodeCell, multiHeaderFilter, OptionalText, textHeaderFilter } from "../list-cells";

import type { ReactNode } from "react";
import type { CollectionColumn } from "@/constants/assistant-lists";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { CollectionItem } from "../../types";
import type { CollectionFiltersState } from "./useCollectionFilters";

const col = COLLECTIONS_LABELS.column;

export const COLLECTION_COLUMN_ORDER: readonly CollectionColumn[] = Object.values(C);
/** Hợp đồng là mã của dòng (link sang đợt) — luôn hiện. */
export const LOCKED_COLLECTION_COLUMNS: readonly CollectionColumn[] = [C.CONTRACT];

export const PRIORITY_OPTIONS = ASSISTANT_PRIORITIES.map((value) => ({
  value,
  label: ASSISTANT_PRIORITY_LABELS[value],
}));

/** Cột bảng "Cần thu" (contract §2.2). Tiền: BE trả VND nguyên (contract §0), mono tabular căn phải. */
export function collectionColumns(): ColumnDef<CollectionItem>[] {
  return [
    {
      key: C.CONTRACT,
      header: col.contract,
      cell: (row) => <CodeCell code={row.contractNumber} href={row.href} />,
    },
    {
      key: C.ORDER,
      header: col.order,
      cell: (row) => <span className={CELL.ref}>{row.orderNumber}</span>,
    },
    {
      key: C.CUSTOMER,
      header: col.customer,
      cell: (row) => <OptionalText value={row.customer.name} />,
    },
    {
      key: C.SALESPERSON,
      header: col.salesperson,
      cell: (row) => <OptionalText value={row.salesperson?.name} />,
    },
    {
      key: C.INSTALLMENT,
      header: col.installment,
      cell: (row) => <span className={CELL.text}>{row.label}</span>,
    },
    {
      key: C.AMOUNT_DUE,
      header: col.amountDue,
      align: "right",
      sortable: true,
      compare: (a, b) => a.amountDue - b.amountDue,
      cell: (row) => <span className={CELL.number}>{formatMoney(row.amountDue)}</span>,
    },
    {
      key: C.DUE_DATE,
      header: col.dueDate,
      sortable: true,
      compare: (a, b) => a.dueDate.localeCompare(b.dueDate),
      cell: (row) => <span className={CELL.date}>{formatDate(row.dueDate)}</span>,
    },
    {
      key: C.DAYS_OVERDUE,
      header: col.daysOverdue,
      align: "right",
      sortable: true,
      compare: (a, b) => a.daysOverdue - b.daysOverdue,
      // 0 = tới hạn trong 7 ngày, chưa quá hạn
      cell: (row) =>
        row.daysOverdue > 0 ? (
          <span className={CELL.number}>{formatNumber(row.daysOverdue)}</span>
        ) : (
          <EmptyCell />
        ),
    },
    {
      key: C.PRIORITY,
      header: col.priority,
      cell: (row) => (
        <ToneDot
          tone={priorityTone(row.priority)}
          label={labelOf(ASSISTANT_PRIORITY_LABELS, row.priority)}
        />
      ),
    },
    {
      key: C.WHY,
      header: col.why,
      // Câu BE đã dịch (contract §2.2 `why`): hiện nguyên văn
      cell: (row) =>
        row.why.length > 0 ? (
          <ul className="flex min-w-56 flex-col gap-0.5">
            {row.why.map((reason) => (
              <li key={reason} className={CELL.text}>
                {reason}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyCell />
        ),
    },
  ];
}

/** Lọc trên header (backoffice-erp-ui A5): chữ cho mã / tên, chọn nhiều cho ưu tiên. Cùng state URL với toolbar. */
export function collectionHeaderFilters({
  filters,
  set,
  togglePriority,
}: CollectionFiltersState): Partial<Record<string, ReactNode>> {
  return {
    [C.CONTRACT]: textHeaderFilter(col.contract, filters.contract, (contract) => set({ contract })),
    [C.ORDER]: textHeaderFilter(col.order, filters.order, (order) => set({ order })),
    [C.CUSTOMER]: textHeaderFilter(col.customer, filters.customer, (customer) => set({ customer })),
    [C.SALESPERSON]: textHeaderFilter(col.salesperson, filters.salesperson, (salesperson) =>
      set({ salesperson }),
    ),
    [C.PRIORITY]: multiHeaderFilter(
      col.priority,
      PRIORITY_OPTIONS,
      filters.priority,
      togglePriority,
      () => set({ priority: [] }),
    ),
  };
}
