"use client";

import { useState } from "react";

import { UI_LABELS, VEHICLE_PERMISSIONS, WAREHOUSE_PERMISSIONS } from "@/constants";
import { useAssignedWarehouses, useCan, usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useWarehouseDirectory, warehouseOptionLabel } from "@/lib/references/warehouse-options";

import { vehicleActions } from "@/features/vehicle/lifecycle";
import {
  declarableWarehouses,
  useFleetVehicleTypes,
  vehicleTypeOptionLabel,
} from "@/features/vehicle/options";

import { HeaderActions, HeaderCreateButton } from "@/components/shared/HeaderActions";

import { buildVehicleColumns } from "./list/columns";
import { useVehicleListState } from "./list/useVehicleListState";
import { VehicleFilters } from "./list/VehicleFilters";
import { VehicleListBody } from "./list/VehicleListBody";
import { VehicleFleetSummary } from "./VehicleFleetSummary";
import { VehicleFormDialog } from "./VehicleFormDialog";
import { VehicleHistoryDialog } from "./VehicleHistoryDialog";
import { VehicleStatusDialog } from "./VehicleStatusDialog";
import { VehicleTransferDialog } from "./VehicleTransferDialog";

import type { VehicleColumn } from "./list/constants";
import type { Vehicle } from "@/features/vehicle/types";

const L = UI_LABELS.vehicle;

type Dialog =
  | { kind: "create" }
  | { kind: "edit"; vehicle: Vehicle }
  | { kind: "transfer"; vehicle: Vehicle }
  | { kind: "status"; vehicle: Vehicle; target: Vehicle["status"] };

function VehicleListContent() {
  const canRead = useCan(VEHICLE_PERMISSIONS.read);
  const canReadWarehouses = useCan(WAREHOUSE_PERMISSIONS.read);
  const can = usePermissionChecker();
  const assigned = useAssignedWarehouses();
  const s = useVehicleListState(canRead);
  const warehouses = useWarehouseDirectory(canRead && canReadWarehouses);
  const types = useFleetVehicleTypes(canRead);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const actionsOf = (row: Vehicle | null) => vehicleActions(row, { can });
  const allWarehouses = warehouses.data ?? [];
  const active = allWarehouses.filter((w) => w.active);
  const warehouseOpts = allWarehouses.map((w) => ({
    value: w.warehouseId,
    label: warehouseOptionLabel(w),
  }));
  const typeOpts = (types.data ?? []).map((t) => ({
    value: t.vehicleTypeId,
    label: vehicleTypeOptionLabel(t),
  }));
  const columns = buildVehicleColumns(
    {
      actionsOf,
      onEdit: (vehicle) => setDialog({ kind: "edit", vehicle }),
      onTransfer: (vehicle) => setDialog({ kind: "transfer", vehicle }),
      onStatus: (vehicle, target) => setDialog({ kind: "status", vehicle, target }),
      onHistory: (vehicle) => s.setOpenVehicleId(vehicle.vehicleId),
    },
    {
      warehouseId: s.warehouseId,
      vehicleTypeId: s.vehicleTypeId,
      warehouses: warehouseOpts,
      types: typeOpts,
      onWarehouse: s.setWarehouseId,
      onVehicleType: s.setVehicleTypeId,
    },
  ).filter((column) => s.columns.isVisible(column.key as VehicleColumn));
  const fieldOptions = {
    types: types.data ?? [],
    warehouses: declarableWarehouses(active, assigned),
    loading: types.isPending || warehouses.isPending,
    failed: types.isError || warehouses.isError,
    onRetry: () => {
      void types.refetch();
      void warehouses.refetch();
    },
  };
  const labelOf = (id: string | null, list: { value: string; label: string }[]) =>
    list.find((o) => o.value === id)?.label ?? "";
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
          <VehicleFilters
            s={s}
            warehouseLabel={labelOf(s.warehouseId, warehouseOpts)}
            typeLabel={labelOf(s.vehicleTypeId, typeOpts)}
          />
          {s.config.showFleet && (
            <VehicleFleetSummary
              selectedWarehouseId={s.warehouseId}
              onSelectWarehouse={s.setWarehouseId}
            />
          )}
        </>
      )}
      <VehicleListBody s={s} columns={columns} />
      {dialog?.kind === "create" && (
        <VehicleFormDialog
          defaultWarehouseId={s.warehouseId ?? undefined}
          options={fieldOptions}
          onClose={close}
        />
      )}
      {dialog?.kind === "edit" && (
        <VehicleFormDialog vehicle={dialog.vehicle} options={fieldOptions} onClose={close} />
      )}
      {dialog?.kind === "transfer" && (
        <VehicleTransferDialog
          vehicle={dialog.vehicle}
          warehouses={active.filter((w) => w.warehouseId !== dialog.vehicle.warehouseId)}
          onClose={close}
        />
      )}
      {dialog?.kind === "status" && (
        <VehicleStatusDialog vehicle={dialog.vehicle} target={dialog.target} onClose={close} />
      )}
      {s.openVehicleId && (
        <VehicleHistoryDialog
          vehicleId={s.openVehicleId}
          onClose={() => s.setOpenVehicleId(null)}
        />
      )}
    </div>
  );
}

/**
 * Xe của công ty theo kho (docs 09 BR-48, XR-1): biển số, loại xe, kho trực thuộc, trạng thái; "Kho nào có xe nào".
 * Xem cần `fulfillment-vehicles:READ`; khai báo / sửa / đổi trạng thái / chuyển kho cần `:UPDATE` (UI-only — Backend
 * phải re-check, và chỉ xe của kho mình). Không có xoá.
 */
export function VehicleList() {
  return (
    <PermissionBoundary permissions={[VEHICLE_PERMISSIONS.viewPage]} variant="list">
      <VehicleListContent />
    </PermissionBoundary>
  );
}
