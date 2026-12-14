"use client";

import { TRANSPORT_INCIDENT_LABELS as L } from "@/constants";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { IncidentFields } from "./IncidentFields";
import { useLoadIncidentForm } from "./useLoadIncidentForm";

import type { Load } from "@/features/shipping/types";

/**
 * "Ghi sự cố vận chuyển" của chuyến (hợp đồng P5 `POST loads/{id}/incidents`, docs 09 §4.3 bước 9, BR-53): Quản lý kho chọn các
 * thùng mất / hư trên đường, loại, nguyên nhân. Ảnh để trống: hợp đồng chưa có đường tải file cho sự cố rời trên web.
 * Backend phải re-check.
 */
export function LoadIncidentDialog({ load, onClose }: { load: Load; onClose: () => void }) {
  const state = useLoadIncidentForm(load, onClose);
  const { form, mutation } = state;
  const errors = form.formState.errors;
  const close = () => !mutation.isPending && onClose();
  const options = load.shipments.flatMap((shipment) =>
    shipment.packages.map((pkg) => ({
      packageId: pkg.packageId,
      labelCode: pkg.labelCode,
      hint: shipment.code,
    })),
  );

  return (
    <FormDialog open onOpenChange={(next) => !next && close()}>
      <FormDialogBody
        title={`${L.dialogTitle} · ${load.code}`}
        description={L.dialogDescription}
        submitLabel={L.submit}
        canSubmit={form.formState.isValid}
        isPending={mutation.isPending}
        error={state.serverError}
        onSubmit={() => void state.submit()}
        onCancel={close}
      >
        <IncidentFields
          id="load-incident"
          type={state.type}
          onType={state.setType}
          typeError={errors.type?.message}
          cause={form.register("cause")}
          causeError={errors.cause?.message}
          options={options}
          selected={state.selected}
          onToggle={state.toggle}
          cartonsError={errors.packageIds?.message}
        />
      </FormDialogBody>
    </FormDialog>
  );
}
