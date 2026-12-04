"use client";

import { UI_LABELS } from "@/constants";

import { useFactorWarehouse } from "@/features/warehouse-capacity/queries";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { FactorForm } from "./FactorForm";

const D = UI_LABELS.warehouseCapacity.factorDialog;

/**
 * Thiết lập xếp hàng vào bin của kho — hệ số sử dụng và khe hở giữa các thùng (docs 06 §4.6 bước 2, C43). Mở ra mới đọc bản kho mới nhất để gửi lại đủ trường +
 * `version` (`PUT /warehouses/{id}` thay toàn bộ). UI-only — Backend phải re-check warehouse-warehouses:UPDATE.
 */
export function FactorDialog({
  warehouseId,
  open,
  onOpenChange,
}: {
  warehouseId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const warehouse = useFactorWarehouse(warehouseId, open);
  const close = () => onOpenChange(false);
  let body;
  if (warehouse.data) {
    body = (
      <FactorForm
        warehouse={warehouse.data}
        onReload={() => void warehouse.refetch()}
        onClose={close}
      />
    );
  } else {
    body = (
      <FormDialogBody
        title={D.title}
        description={warehouse.isError ? D.loadFailed : D.loading}
        submitLabel={D.submit}
        canSubmit={false}
        isPending={false}
        error={null}
        onSubmit={() => undefined}
        onCancel={close}
      />
    );
  }
  return (
    <FormDialog open={open} onOpenChange={onOpenChange}>
      {open && body}
    </FormDialog>
  );
}
