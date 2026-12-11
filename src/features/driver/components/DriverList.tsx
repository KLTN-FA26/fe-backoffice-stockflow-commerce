"use client";

import { useState } from "react";

import {
  DRIVER_LICENSE_CLASSES,
  DRIVER_PERMISSIONS,
  IDENTITY_PERMISSIONS,
  UI_LABELS,
  WAREHOUSE_PERMISSIONS,
} from "@/constants";
import { useAssignedWarehouses, useCan, usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useWarehouseDirectory, warehouseOptionLabel } from "@/lib/references/warehouse-options";

import { driverActions } from "@/features/driver/lifecycle";
import { creatableWarehouses } from "@/features/driver/options";
import { transferTargets } from "@/features/driver/selectors";

import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";

import { DriverFormDialog } from "./DriverFormDialog";
import { DriverHistoryDialog } from "./DriverHistoryDialog";
import { DriverStatusDialog } from "./DriverStatusDialog";
import { DriverTransferDialog } from "./DriverTransferDialog";
import { buildDriverColumns } from "./list/columns";
import { DriverFilters } from "./list/DriverFilters";
import { DriverListBody } from "./list/DriverListBody";
import { useDriverListState } from "./list/useDriverListState";

import type { DriverColumn } from "./list/constants";
import type { Driver } from "@/features/driver/types";

const L = UI_LABELS.driver;
const LICENSE_FILTER_OPTIONS = DRIVER_LICENSE_CLASSES.map((value) => ({ value, label: value }));

type Dialog =
  | { kind: "create" }
  | { kind: "edit"; driver: Driver }
  | { kind: "transfer"; driver: Driver }
  | { kind: "status"; driver: Driver; target: Driver["status"] };

function DriverListContent() {
  const canRead = useCan(DRIVER_PERMISSIONS.read);
  const canReadWarehouses = useCan(WAREHOUSE_PERMISSIONS.read);
  // Link sang màn Người dùng chỉ khi người xem đọc được người dùng — theo mã quyền, không theo vai trò
  const canSeeUsers = useCan(IDENTITY_PERMISSIONS.usersRead);
  const can = usePermissionChecker();
  const assigned = useAssignedWarehouses();
  const s = useDriverListState(canRead);
  const warehouses = useWarehouseDirectory(canRead && canReadWarehouses);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const actionsOf = (row: Driver | null) => driverActions(row, { can });
  const allWarehouses = warehouses.data ?? [];
  const active = allWarehouses.filter((w) => w.active);
  const warehouseOpts = allWarehouses.map((w) => ({
    value: w.warehouseId,
    label: warehouseOptionLabel(w),
  }));
  const columns = buildDriverColumns(
    {
      actionsOf,
      onEdit: (driver) => setDialog({ kind: "edit", driver }),
      onTransfer: (driver) => setDialog({ kind: "transfer", driver }),
      onStatus: (driver, target) => setDialog({ kind: "status", driver, target }),
      onHistory: (driver) => s.setOpenDriverId(driver.driverId),
    },
    {
      warehouseId: s.warehouseId,
      licenseClass: s.licenseClass,
      warehouses: warehouseOpts,
      licenseClasses: LICENSE_FILTER_OPTIONS,
      onWarehouse: s.setWarehouseId,
      onLicenseClass: s.setLicenseClass,
    },
  ).filter((column) => s.columns.isVisible(column.key as DriverColumn));
  const warehouseOptions = {
    // Quản lý kho chỉ gắn hồ sơ cho kho được gán (BR-48) — Backend phải re-check
    warehouses: creatableWarehouses(active, assigned),
    loading: warehouses.isPending,
    failed: warehouses.isError,
    onRetry: () => void warehouses.refetch(),
  };
  const close = () => setDialog(null);
  const create = actionsOf(null).create;

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {canRead && (
        <>
          <HeaderActions>
            <HeaderCreateButton
              onClick={() => create && setDialog({ kind: "create" })}
              disabled={!create}
              aria-label={L.createAria}
              tooltip={create ? L.createTooltip : L.createDenied}
            />
          </HeaderActions>
          <DriverFilters
            s={s}
            warehouseLabel={warehouseOpts.find((o) => o.value === s.warehouseId)?.label ?? ""}
          />
        </>
      )}
      <DriverListBody s={s} columns={columns} />
      {(dialog?.kind === "create" || dialog?.kind === "edit") && (
        <DriverFormDialog
          driver={dialog.kind === "edit" ? dialog.driver : undefined}
          defaultWarehouseId={s.warehouseId ?? undefined}
          options={warehouseOptions}
          canSeeUsers={canSeeUsers}
          onClose={close}
        />
      )}
      {dialog?.kind === "transfer" && (
        <DriverTransferDialog
          driver={dialog.driver}
          warehouses={transferTargets(dialog.driver, active)}
          canSeeUsers={canSeeUsers}
          onClose={close}
        />
      )}
      {dialog?.kind === "status" && (
        <DriverStatusDialog driver={dialog.driver} target={dialog.target} onClose={close} />
      )}
      {s.openDriverId && (
        <DriverHistoryDialog driverId={s.openDriverId} onClose={() => s.setOpenDriverId(null)} />
      )}
    </div>
  );
}

/**
 * Tài xế — hồ sơ tài xế theo kho (docs 09 §2–§3, BR-48; kế hoạch P1). Xem cần `fulfillment-drivers:READ`; gắn hồ sơ /
 * sửa / Ngưng / chuyển kho cần `:UPDATE` (UI-only — Backend phải re-check, và chỉ hồ sơ của kho mình). Không có xoá.
 */
export function DriverList() {
  return (
    <PermissionBoundary permissions={[DRIVER_PERMISSIONS.viewPage]} variant="list">
      <DriverListContent />
    </PermissionBoundary>
  );
}
