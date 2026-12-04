"use client";

import { Pencil } from "lucide-react";

import { CARRIER_COLUMNS, UI_LABELS } from "@/constants";
import { CELL, EmptyCell, ToneDot } from "@/components/shared/column-helpers";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { Carrier } from "@/features/shipping/types";

const C = UI_LABELS.shipping.waybill.carriers;

/**
 * Cột danh mục hãng: mã, tên, liên hệ, trạng thái; nút Sửa chỉ khi có quyền sửa hãng. Mã hãng là chữ thường (không xanh
 * như link: bấm vào không mở gì); trạng thái là chấm màu + nhãn như các danh sách khác.
 */
export function buildCarrierColumns(
  onEdit: ((carrier: Carrier) => void) | null,
): ColumnDef<Carrier>[] {
  const columns: ColumnDef<Carrier>[] = [
    {
      key: CARRIER_COLUMNS.CODE,
      header: C.column.code,
      cell: (row) => <span className={CELL.ref}>{row.code}</span>,
    },
    {
      key: CARRIER_COLUMNS.NAME,
      header: C.column.name,
      cell: (row) => <span className={CELL.name}>{row.name}</span>,
    },
    {
      key: CARRIER_COLUMNS.CONTACT,
      header: C.column.contact,
      cell: (row) => {
        const contact = [row.contactName, row.contactPhone].filter(Boolean).join(" · ");
        return contact ? <span className={CELL.text}>{contact}</span> : <EmptyCell />;
      },
    },
    {
      key: CARRIER_COLUMNS.STATUS,
      header: C.column.status,
      cell: (row) => (
        <ToneDot
          tone={row.status === "ACTIVE" ? "positive" : "muted"}
          label={C.status[row.status]}
        />
      ),
    },
  ];
  if (onEdit) {
    columns.push({
      ...rowActionsColumn<Carrier>((row) => ({
        label: `Thao tác — ${row.code}`,
        actions: [{ label: C.edit, icon: Pencil, onSelect: () => onEdit(row) }],
      })),
      key: CARRIER_COLUMNS.ACTIONS,
      header: C.column.actions,
    });
  }
  return columns;
}
