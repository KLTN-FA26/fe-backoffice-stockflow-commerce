"use client";

import { Check, Undo2, X } from "lucide-react";
import { useState } from "react";

import {
  ADJUSTMENT_ACTION_LABELS,
  INVENTORY_LABELS,
  STOCK_ADJUSTMENT_ACTION,
} from "@/constants/inventory";

import { usePermissionChecker } from "@/lib/auth";
import { useAuthStore } from "@/lib/auth/auth-store";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

import { allowedAdjustmentActions } from "../lifecycle";
import { AdjustmentActions } from "./AdjustmentActions";
import { AdjustmentProfile } from "./AdjustmentProfile";

import type { AdjustmentAction } from "@/constants/inventory";
import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { StockAdjustment } from "../types";

const ICONS = {
  [STOCK_ADJUSTMENT_ACTION.APPROVE]: Check,
  [STOCK_ADJUSTMENT_ACTION.REJECT]: X,
  [STOCK_ADJUSTMENT_ACTION.WITHDRAW]: Undo2,
} as const;

/**
 * Duyệt phiếu điều chỉnh ngay trên danh sách: menu "⋯" có Xem chi tiết (modal hồ sơ + nút duyệt) và thẳng các thao tác
 * Duyệt / Từ chối / Rút (hộp xác nhận của `AdjustmentActions`). Dòng lấy theo id từ `items` để modal thấy dữ liệu mới
 * sau khi mutation làm mới danh sách.
 */
export function useAdjustmentRowDialogs(items: readonly StockAdjustment[]) {
  const userId = useAuthStore((state) => state.user?.userId);
  const can = usePermissionChecker();
  // Giữ cả bản ghi được mở: phiếu vừa tạo có thể không nằm trong trang / bộ lọc đang xem
  const [viewed, setViewed] = useState<StockAdjustment | null>(null);
  const [pick, setPick] = useState<{ id: string; action: AdjustmentAction } | null>(null);
  const byId = (id: string | null | undefined) => items.find((row) => row.adjustmentId === id);
  const viewRow = viewed ? (byId(viewed.adjustmentId) ?? viewed) : undefined;
  const pickRow = byId(pick?.id);

  const rowActions = (row: StockAdjustment): RowAction[] =>
    // Backend phải re-check (docs 20 BR-08: người yêu cầu không tự duyệt) — đây chỉ là gating UI
    allowedAdjustmentActions(row.status, can, userId, row.requestedBy, row.reason).map(
      (action) => ({
        label: ADJUSTMENT_ACTION_LABELS[action],
        icon: ICONS[action],
        danger: action !== STOCK_ADJUSTMENT_ACTION.APPROVE,
        onSelect: () => setPick({ id: row.adjustmentId, action }),
      }),
    );

  const dialogs = (
    <>
      <Dialog open={Boolean(viewRow)} onOpenChange={(open) => !open && setViewed(null)}>
        <DialogContent className="border-border-default bg-bg-surface surface-soft surface-compact max-h-[90svh] gap-0 overflow-y-auto rounded-[var(--r-xl)] border p-5 shadow-[var(--sh-lg)] sm:max-w-2xl">
          <DialogTitle className="sr-only">
            {viewRow?.number ?? INVENTORY_LABELS.adjustmentTitle}
          </DialogTitle>
          {viewRow && (
            <AdjustmentProfile
              layout="dialog"
              item={viewRow}
              // Chân modal chỉ hiện khi người xem còn thao tác được với phiếu
              actions={
                rowActions(viewRow).length > 0 ? (
                  <AdjustmentActions adjustment={viewRow} />
                ) : undefined
              }
            />
          )}
        </DialogContent>
      </Dialog>
      {pick && pickRow && (
        <AdjustmentActions
          adjustment={pickRow}
          action={pick.action}
          onActionChange={(action) => !action && setPick(null)}
          hideButtons
        />
      )}
    </>
  );
  return { onView: setViewed, rowActions, dialogs };
}
