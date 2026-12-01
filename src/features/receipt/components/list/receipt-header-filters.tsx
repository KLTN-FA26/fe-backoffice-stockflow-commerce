"use client";

import { RECEIPT_COLUMNS as C, RECEIPT_STATUSES, UI_LABELS } from "@/constants";
import {
  HeaderDateRangeFilter,
  HeaderFilterPopover,
  HeaderMultiOptionFilter,
} from "@/components/shared/ColumnHeaderFilter";
import { Label } from "@/components/ui/label";

import { ProductionOrderCombobox } from "../create/ProductionOrderCombobox";
import { COLUMN_LABELS, STATUS_OPTIONS } from "./constants";

import type { ReactNode } from "react";
import type { ReceiptListState } from "./useReceiptListState";

const label = (key: string) => (COLUMN_LABELS[key] ?? key).toLocaleLowerCase("vi");

/**
 * Lọc trên header cột (backoffice-erp-ui A5) — đều là tham số BE `GET /goods-receipts`, cùng khoá URL với chip
 * "Cấu hình": Trạng thái (chọn nhiều, `status`), Đơn sản xuất (chọn một, `productionOrderId`), Ngày nhận từ – đến
 * (`receivedFrom` / `receivedTo`). Ô tìm chính chỉ khớp số phiếu nên cột Số phiếu không có lọc riêng.
 */
export function receiptHeaderFilters(
  s: ReceiptListState,
  canPickOrder: boolean,
): Partial<Record<string, ReactNode>> {
  const { filters } = s;
  return {
    [C.STATUS]: (
      <HeaderMultiOptionFilter
        label={label(C.STATUS)}
        values={filters.status}
        options={STATUS_OPTIONS}
        onToggle={(value) => {
          const status = RECEIPT_STATUSES.find((x) => x === value);
          if (status) s.toggleStatus(status);
        }}
        onClear={() => void filters.setStatus([])}
        searchPlaceholder="Tìm trạng thái…"
        emptyLabel="Không có trạng thái"
      />
    ),
    [C.RECEIVED_AT]: (
      <HeaderDateRangeFilter
        label={label(C.RECEIVED_AT)}
        from={s.receivedFrom}
        to={s.receivedTo}
        onChange={({ from, to }) => {
          s.setFrom(from);
          s.setTo(to);
        }}
        quickKind="past"
      />
    ),
    // Ô chọn Đơn sản xuất (cùng ô với hộp Lập phiếu, S12-1) — cần xem được Đơn sản xuất. UI-only, BE re-check.
    ...(canPickOrder && {
      [C.PRODUCTION_ORDER]: (
        <HeaderFilterPopover
          label={label(C.PRODUCTION_ORDER)}
          active={!!s.productionOrder}
          onClear={() => s.setProductionOrder("")}
          className="w-80"
        >
          <div className="px-1 pt-1">
            <Label htmlFor="receipt-production-order" className="sr-only">
              {UI_LABELS.receipt.field.productionOrder}
            </Label>
            <ProductionOrderCombobox
              id="receipt-production-order"
              value={s.productionOrder}
              onChange={s.setProductionOrder}
              autoFocus={false}
            />
          </div>
        </HeaderFilterPopover>
      ),
    }),
  };
}

/** Khoảng ngày trên URL bị ngược (từ > đến) — lịch chặn khi chọn, nhưng link dán tay vẫn có thể sai. */
export function receiptRangeWarning(s: ReceiptListState): string | null {
  return s.receivedFrom && s.receivedTo && s.receivedFrom > s.receivedTo
    ? UI_LABELS.receipt.dateRangeInvalid
    : null;
}
