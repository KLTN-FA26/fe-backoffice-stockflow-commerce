"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  ADMIN_ROUTES,
  UI_LABELS,
  WAREHOUSE_COLUMNS as C,
  WAREHOUSE_LOCATION_PERMISSIONS,
  WAREHOUSE_PERMISSIONS,
} from "@/constants";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { canEnterWarehouse, useAssignedWarehouses, useCan, usePermissionChecker } from "@/lib/auth";

import { warehouseMapActions } from "@/features/warehouse-map/lifecycle";

import {
  ColumnFilterButton,
  HeaderOptionFilter,
  withHeaderFilters,
} from "@/components/shared/ColumnHeaderFilter";
import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";

import { WarehouseCreateDialog } from "./create/WarehouseCreateDialog";
import { buildWarehouseColumns } from "./list/columns";
import { WarehouseAddressDialog } from "./list/WarehouseAddressDialog";
import { useWarehouseListState } from "./list/useWarehouseListState";
import { WAREHOUSE_STATUS_OPTIONS, WarehouseFilters } from "./list/WarehouseFilters";
import { WarehouseListBody } from "./list/WarehouseListBody";

import type { Warehouse } from "@/features/warehouse-map/types";

const L = UI_LABELS.warehouseMap;

function WarehouseListContent() {
  const router = useRouter();
  const canRead = useCan(WAREHOUSE_PERMISSIONS.read);
  const canOpenMap = useCan(WAREHOUSE_LOCATION_PERMISSIONS.read);
  const assigned = useAssignedWarehouses();
  const actions = warehouseMapActions({ can: usePermissionChecker() });
  const s = useWarehouseListState(canRead);
  const [creating, setCreating] = useState(false);
  const [settingAddress, setSettingAddress] = useState<Warehouse | null>(null);

  return (
    // Giao diện kiểu Vercel (`.surface-soft`): không title hiển thị — tên trang nằm ở breadcrumb topbar
    <div className="surface-soft">
      <h1 className="sr-only">{L.listTitle}</h1>
      {/* Nút "Tạo mới" trên thanh breadcrumb (backoffice-erp-ui A1), không nằm trong toolbar */}
      {actions.createWarehouse && (
        <HeaderActions>
          <HeaderCreateButton
            aria-label={L.createAria}
            tooltip={L.createTitle}
            onClick={() => setCreating(true)}
          />
        </HeaderActions>
      )}
      {canRead && <WarehouseFilters s={s} />}
      <WarehouseListBody
        s={s}
        // Lọc header (A5): Trạng thái chọn một (BE `status`); Địa chỉ gõ chữ — BE không có tham số, lọc trang đang xem
        columns={withHeaderFilters(
          buildWarehouseColumns({
            canOpenMap,
            isAssigned: (prefix) => canEnterWarehouse(assigned, prefix),
            onSetAddress: actions.setAddress ? setSettingAddress : undefined,
          }),
          {
            [C.ADDRESS]: (
              <ColumnFilterButton
                label={L.column.address}
                value={s.addressQ}
                placeholder={L.columnSearch(L.column.address)}
                onChange={s.setAddressQ}
              />
            ),
            [C.STATUS]: (
              <HeaderOptionFilter
                label={L.column.status}
                value={s.status === "ALL" ? null : s.status}
                options={WAREHOUSE_STATUS_OPTIONS}
                onChange={(value) => s.setStatus(value ?? "ALL")}
                searchPlaceholder={L.statusSearch}
                emptyLabel={L.statusEmpty}
              />
            ),
          },
        )}
        onRowClick={
          canOpenMap ? (row) => router.push(ADMIN_ROUTES.warehouseMap.of(row.prefix)) : undefined
        }
      />
      {creating && <WarehouseCreateDialog onClose={() => setCreating(false)} />}
      {settingAddress && (
        <WarehouseAddressDialog
          key={`${settingAddress.id}-${settingAddress.version}`}
          warehouse={settingAddress}
          onClose={() => setSettingAddress(null)}
        />
      )}
    </div>
  );
}

/**
 * Danh mục kho (docs 06 §4.1 bước 1): prefix, tên, địa chỉ, khung bản đồ, trạng thái. Xem cần
 * `warehouse-warehouses:VIEW_PAGE` + `:READ`; nút "Tạo mới" trên breadcrumb (mở modal khai báo kho) cần `:CREATE`; "Đặt
 * địa chỉ" của kho chưa có toạ độ cần `:UPDATE` (gộp địa chỉ kho 05/12); mở bản đồ cần
 * `warehouse-locations:READ` (UI-only — Backend phải re-check `@RequiresPermission`).
 */
export function WarehouseList() {
  return (
    <PermissionBoundary permissions={[WAREHOUSE_PERMISSIONS.viewPage]} variant="list">
      <WarehouseListContent />
    </PermissionBoundary>
  );
}
