"use client";

import { useRouter } from "next/navigation";

import { ADMIN_ROUTES, WORKSPACE_PATHS } from "@/constants";
import { MOVE_LABELS } from "@/constants/move";
import { INVENTORY_PERMISSIONS } from "@/constants/permissions";

import { useCan } from "@/lib/auth";
import { useWorkspaceWarehouse } from "@/lib/workspace";

import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";

/**
 * Nút "Tạo mới" (lệnh di chuyển) trên thanh breadcrumb của trang Di chuyển nội bộ (backoffice-erp-ui A1) — mở trang tạo
 * lệnh `moves/create`. Chỉ hiện khi có inventory-stock-items:UPDATE — cùng guard với BE `POST /inventory/movements`.
 * UI-only — Backend phải re-check (@RequiresPermission inventory-stock-items:UPDATE).
 */
export function MoveCreate() {
  const router = useRouter();
  const { prefix } = useWorkspaceWarehouse();
  const canMove = useCan(INVENTORY_PERMISSIONS.stockUpdate);
  if (!canMove) return null;
  return (
    <HeaderActions>
      <HeaderCreateButton
        aria-label={MOVE_LABELS.createAria}
        tooltip={MOVE_LABELS.formTitle}
        onClick={() =>
          router.push(ADMIN_ROUTES.warehouseMap.page(prefix, WORKSPACE_PATHS.moveCreate))
        }
      />
    </HeaderActions>
  );
}
