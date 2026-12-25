"use client";

import { UI_LABELS } from "@/constants";
import { formatDateTime, formatPhone } from "@/lib/format";
import { useLoadAssignments } from "@/features/shipping/queries";
import { Alert } from "@/components/shared/Alert";
import { CELL, EmptyCell } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Skeleton } from "@/components/ui/skeleton";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { Load, LoadAssignment } from "@/features/shipping/types";

const H = UI_LABELS.shipping.assignment.history;
const C = H.columns;

const text = (value: string | null | undefined) =>
  value ? <span className={CELL.text}>{value}</span> : <EmptyCell />;

const COLUMNS: ColumnDef<LoadAssignment>[] = [
  {
    key: "at",
    header: C.at,
    cell: (row) => <span className={CELL.date}>{formatDateTime(row.actedAt)}</span>,
  },
  {
    key: "action",
    header: C.action,
    cell: (row) => <span className={CELL.name}>{H.action[row.action]}</span>,
  },
  {
    key: "vehicle",
    header: C.vehicle,
    cell: (row) =>
      row.vehiclePlate ? <span className={CELL.ref}>{row.vehiclePlate}</span> : <EmptyCell />,
  },
  {
    key: "driver",
    header: C.driver,
    cell: (row) =>
      text(
        [row.driverName, row.driverPhone && formatPhone(row.driverPhone)]
          .filter(Boolean)
          .join(" · "),
      ),
  },
  // Phân xe: ghi chú tuỳ chọn; bỏ phân xe: lý do bắt buộc (BR-49)
  {
    key: "detail",
    header: C.detail,
    className: "min-w-48",
    cell: (row) => text(row.reason ?? row.note),
  },
  { key: "by", header: C.by, cell: (row) => text(row.actedByName) },
];

/** Lịch sử phân xe / bỏ phân xe của chuyến (hợp đồng P2 `GET loads/{id}/assignments`, BR-49), mới nhất trước. */
export function AssignmentHistoryDialog({ load, onClose }: { load: Load; onClose: () => void }) {
  const history = useLoadAssignments(load.loadId);
  return (
    <FormDialog open onOpenChange={(next) => !next && onClose()} className="sm:max-w-[820px]">
      <FormDialogBody
        title={`${H.title} · ${load.code}`}
        submitLabel="Đóng"
        canSubmit
        isPending={false}
        hideCancel
        error={null}
        onSubmit={onClose}
        onCancel={onClose}
      >
        {history.isError && <Alert tone="warning">{H.loadFailed}</Alert>}
        {history.isPending && <Skeleton className="h-32 w-full" />}
        {history.data && (
          <DataTable
            columns={COLUMNS}
            data={history.data}
            rowKey={(row) => row.id}
            label={H.caption}
            emptyState={
              <p className="text-ink-tertiary py-6 text-center text-[0.8125rem]">{H.empty}</p>
            }
          />
        )}
      </FormDialogBody>
    </FormDialog>
  );
}
