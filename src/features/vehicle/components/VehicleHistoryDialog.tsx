"use client";

import { UI_LABELS, VEHICLE_CHANGE_KIND_LABELS, VEHICLE_STATUS_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format";

import { useVehicle, useVehicleChanges } from "@/features/vehicle/queries";

import { Alert } from "@/components/shared/Alert";
import { CELL, EmptyCell } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Skeleton } from "@/components/ui/skeleton";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { VehicleChange } from "@/features/vehicle/types";

const H = UI_LABELS.vehicle.historyDialog;

/** Một dòng nhật ký: chuyển kho ghi "từ kho → kho" và lý do; còn lại ghi trạng thái, kho, loại xe, ghi chú sau thay đổi. */
function detailOf(c: VehicleChange): string {
  if (c.kind === "TRANSFERRED") {
    return `${H.fromTo(c.fromWarehouseCode ?? "", c.warehouseCode ?? "")}. ${H.reason}: ${c.reason ?? ""}`;
  }
  return [c.plate, c.vehicleTypeCode, c.warehouseCode, VEHICLE_STATUS_LABELS[c.status], c.note]
    .filter(Boolean)
    .join(" · ");
}

const COLUMNS: ColumnDef<VehicleChange>[] = [
  {
    key: "when",
    header: H.when,
    cell: (c) =>
      c.changedAt ? (
        <span className={CELL.date}>{formatDateTime(c.changedAt)}</span>
      ) : (
        <EmptyCell />
      ),
  },
  {
    key: "kind",
    header: H.kind,
    cell: (c) => <span className={CELL.name}>{VEHICLE_CHANGE_KIND_LABELS[c.kind]}</span>,
  },
  {
    key: "detail",
    header: H.detail,
    className: "min-w-64",
    cell: (c) => <span className={CELL.text}>{detailOf(c)}</span>,
  },
  {
    key: "by",
    header: H.by,
    cell: (c) => (c.changedBy ? <span className={CELL.text}>{c.changedBy}</span> : <EmptyCell />),
  },
];

/** Nhật ký sửa của một xe (docs 09 BR-48), mới nhất trước — mở từ bảng hoặc từ link thông báo chuyển kho (`?vehicleId=`). */
export function VehicleHistoryDialog({
  vehicleId,
  onClose,
}: {
  vehicleId: string;
  onClose: () => void;
}) {
  const vehicle = useVehicle(vehicleId);
  const changes = useVehicleChanges(vehicleId);
  const failed = vehicle.isError || changes.isError;
  return (
    <FormDialog open onOpenChange={(next) => !next && onClose()} className="sm:max-w-[760px]">
      <FormDialogBody
        title={vehicle.data ? `${H.title} ${vehicle.data.plate}` : H.title}
        submitLabel={UI_LABELS.common.back}
        canSubmit
        isPending={false}
        hideCancel
        error={null}
        onSubmit={onClose}
        onCancel={onClose}
      >
        {failed && <Alert tone="warning">{UI_LABELS.vehicle.loadFailedTitle}</Alert>}
        {changes.isPending && !failed && <Skeleton className="h-32 w-full" />}
        {changes.data && (
          <DataTable
            columns={COLUMNS}
            data={changes.data}
            rowKey={(c) => c.changeId}
            caption={H.title}
            emptyState={
              <p className="text-ink-tertiary py-6 text-center text-[0.8125rem]">{H.empty}</p>
            }
          />
        )}
      </FormDialogBody>
    </FormDialog>
  );
}
