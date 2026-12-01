"use client";

import { useState } from "react";

import { MOVE_LABELS } from "@/constants/move";
import { INVENTORY_PERMISSIONS } from "@/constants/permissions";

import { useCan } from "@/lib/auth";

import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";

import { MoveCreateDialog } from "./MoveCreateDialog";

import type { DestinationMap } from "./destination-map";

/**
 * Nút "Tạo mới" (lệnh di chuyển) trên thanh breadcrumb của trang Di chuyển nội bộ (backoffice-erp-ui A1) — mở modal tạo
 * lệnh (như phiếu Kiểm kê). Chỉ hiện khi có inventory-stock-items:UPDATE — cùng guard với BE `POST /inventory/movements`.
 * UI-only — Backend phải re-check (@RequiresPermission inventory-stock-items:UPDATE).
 * `destinationMap`: bản đồ chọn đích do tầng route ghép (feature bản đồ kho); không truyền thì chỉ có ô nhập mã.
 */
export function MoveCreate({ destinationMap }: { destinationMap?: DestinationMap }) {
  const canMove = useCan(INVENTORY_PERMISSIONS.stockUpdate);
  const [open, setOpen] = useState(false);
  if (!canMove) return null;
  return (
    <>
      <HeaderActions>
        <HeaderCreateButton
          aria-label={MOVE_LABELS.createAria}
          tooltip={MOVE_LABELS.formTitle}
          onClick={() => setOpen(true)}
        />
      </HeaderActions>
      <MoveCreateDialog open={open} onOpenChange={setOpen} destinationMap={destinationMap} />
    </>
  );
}
