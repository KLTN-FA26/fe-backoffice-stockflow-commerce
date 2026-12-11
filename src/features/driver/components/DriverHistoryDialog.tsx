"use client";

import { DRIVER_CHANGE_KIND_LABELS, UI_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format";

import { useDriver, useDriverChanges } from "@/features/driver/queries";
import { driverChangeDetail, driverDisplayName } from "@/features/driver/selectors";

import { Alert } from "@/components/shared/Alert";
import { CELL, EmptyCell } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Skeleton } from "@/components/ui/skeleton";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { DriverChange } from "@/features/driver/types";

const H = UI_LABELS.driver.historyDialog;

const COLUMNS: ColumnDef<DriverChange>[] = [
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
    cell: (c) => <span className={CELL.name}>{DRIVER_CHANGE_KIND_LABELS[c.kind]}</span>,
  },
  {
    key: "detail",
    header: H.detail,
    className: "min-w-64",
    cell: (c) => <span className={CELL.text}>{driverChangeDetail(c)}</span>,
  },
  {
    key: "by",
    header: H.by,
    cell: (c) => (c.changedBy ? <span className={CELL.text}>{c.changedBy}</span> : <EmptyCell />),
  },
];

/**
 * Nhật ký hồ sơ tài xế, mới nhất trước — mở từ bảng hoặc từ link thông báo chuyển kho (`?driverId=`). Bảng đặt thẳng
 * trong dialog, không lồng khung (backoffice-erp-ui B14).
 */
export function DriverHistoryDialog({
  driverId,
  onClose,
}: {
  driverId: string;
  onClose: () => void;
}) {
  const driver = useDriver(driverId);
  const changes = useDriverChanges(driverId);
  const failed = driver.isError || changes.isError;
  return (
    <FormDialog open onOpenChange={(next) => !next && onClose()} className="sm:max-w-[760px]">
      <FormDialogBody
        title={driver.data ? `${H.title} — ${driverDisplayName(driver.data)}` : H.title}
        submitLabel={UI_LABELS.common.back}
        canSubmit
        isPending={false}
        hideCancel
        error={null}
        onSubmit={onClose}
        onCancel={onClose}
      >
        {failed && <Alert tone="warning">{UI_LABELS.driver.loadFailedTitle}</Alert>}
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
