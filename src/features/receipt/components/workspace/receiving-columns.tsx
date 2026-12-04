"use client";

import { RECEIPT_COLUMNS as C, RECEIPT_TYPE, RECEIVING_LABELS, UI_LABELS } from "@/constants";
import {
  HeaderDateRangeFilter,
  HeaderOptionFilter,
  withHeaderFilters,
} from "@/components/shared/ColumnHeaderFilter";

import { buildReceiptColumns } from "../list/columns";
import { COLUMN_LABELS } from "../list/constants";

import type { GoodsReceiptRow } from "@/features/receipt/types";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { ReceivingFilters } from "./useReceivingFilters";

const L = RECEIVING_LABELS;
// Phiếu mua hàng cũ không còn lập (BE 4A-8) — chỉ lọc hai loại đang dùng
const TYPES = [RECEIPT_TYPE.PRODUCTION, RECEIPT_TYPE.RETURN] as const;
const TYPE_OPTIONS = TYPES.map((value) => ({ value, label: UI_LABELS.receipt.receiptType[value] }));

/**
 * Cột màn Nhận hàng + lọc trên header (backoffice-erp-ui A5): Loại phiếu chọn một (BE `receiptType`), Ngày nhận từ – đến
 * (BE `receivedFrom` / `receivedTo`). BE sắp theo ngày nhận mới nhất — không sắp phía FE trên một trang.
 */
export function receivingColumns({
  visible,
  filters,
  open,
  hrefOf,
}: {
  visible: readonly string[];
  filters: ReceivingFilters;
  open: (row: GoodsReceiptRow) => void;
  hrefOf: (row: GoodsReceiptRow) => string;
}): ColumnDef<GoodsReceiptRow>[] {
  return withHeaderFilters(
    buildReceiptColumns(open, hrefOf)
      .filter((column) => visible.includes(column.key))
      .map((column) => ({ ...column, sortable: false })),
    {
      [C.RECEIPT_TYPE]: (
        <HeaderOptionFilter
          label={COLUMN_LABELS[C.RECEIPT_TYPE] ?? C.RECEIPT_TYPE}
          value={filters.type}
          options={TYPE_OPTIONS}
          onChange={(value) => filters.setType(TYPES.find((type) => type === value) ?? null)}
          searchPlaceholder={L.typeSearch}
          emptyLabel={L.typeEmpty}
        />
      ),
      [C.RECEIVED_AT]: (
        <HeaderDateRangeFilter
          label={COLUMN_LABELS[C.RECEIVED_AT] ?? C.RECEIVED_AT}
          from={filters.from}
          to={filters.to}
          onChange={filters.setRange}
          quickKind="past"
        />
      ),
    },
  );
}
