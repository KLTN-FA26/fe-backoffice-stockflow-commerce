import { openReferenceKindLabel } from "@/features/product";
import { CELL } from "@/components/shared/column-helpers";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { OpenReference } from "@/features/product";

export const uniqueOptions = (pairs: readonly (readonly [string, string])[]) =>
  [...new Map(pairs).entries()]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label, "vi"));

/** Cột bảng chứng từ còn mở — độ rộng tối thiểu để bảng cuộn ngang thay vì bóp chữ trên màn hẹp. */
export const OPEN_REFERENCE_COLUMNS: ColumnDef<OpenReference>[] = [
  {
    key: "kind",
    header: "Loại chứng từ",
    className: "min-w-44",
    cell: (row) => <span className={CELL.text}>{openReferenceKindLabel(row.kind)}</span>,
  },
  {
    key: "documentNumber",
    header: "Số chứng từ",
    className: "min-w-52",
    cell: (row) => <span className={CELL.sku}>{row.documentNumber}</span>,
  },
  {
    key: "sku",
    header: "SKU",
    className: "min-w-36",
    cell: (row) => <span className={CELL.ref}>{row.sku}</span>,
  },
];
