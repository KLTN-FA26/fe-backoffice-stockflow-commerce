"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { INCIDENT_MANAGE_LABELS as M, TRANSPORT_INCIDENT_LABELS as L } from "@/constants";
import { useUpdateIncidentPackages } from "@/features/shipping/delivery-record-hooks";
import { deliveryRecordErrorMessage } from "@/features/shipping/delivery-record-errors";
import { tripCartonLabels } from "@/features/shipping/delivery-record-selectors";
import { incidentPackagesInputSchema } from "@/features/shipping/incident-input-schema";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { Checkbox } from "@/components/ui/checkbox";

import { FieldError, MONO } from "../primitives";

import type { IncidentPackagesFormInput } from "@/features/shipping/incident-input-schema";
import type { Load, TransportIncident } from "@/features/shipping/types";

/**
 * "Sửa thùng của sự cố" (hợp đồng P6 `PUT loads/{id}/incidents/{incidentId}/packages`, docs 09 §4.3 bước 10): chọn lại các thùng
 * của chuyến bị mất / hư (≥ 1). Bỏ thùng làm một thùng thiếu / hư mất sự cố phủ → BE 400 DELIVERY_INCIDENT_REQUIRED (câu nêu mã
 * thùng, hiện trong hộp). Backend phải re-check.
 */
export function IncidentPackagesDialog({
  load,
  incident,
  onClose,
}: {
  load: Load;
  incident: TransportIncident;
  onClose: () => void;
}) {
  const update = useUpdateIncidentPackages();
  const [serverError, setServerError] = useState<string | null>(null);
  const labels = tripCartonLabels(load);
  const form = useForm<IncidentPackagesFormInput>({
    resolver: zodResolver(incidentPackagesInputSchema),
    mode: "onChange",
    defaultValues: { packageIds: incident.packages.map((p) => p.packageId) },
  });
  const selected = useWatch({ control: form.control, name: "packageIds" });
  const toggle = (packageId: string, checked: boolean) => {
    const next = checked ? [...selected, packageId] : selected.filter((id) => id !== packageId);
    form.setValue("packageIds", next, { shouldValidate: true, shouldDirty: true });
    setServerError(null);
  };
  const submit = form.handleSubmit(({ packageIds }) => {
    setServerError(null);
    update.mutate(
      { loadId: load.loadId, incidentId: incident.incidentId, packageIds },
      {
        onSuccess: onClose,
        onError: (error) =>
          setServerError(deliveryRecordErrorMessage(error, (id) => labels.get(id))),
      },
    );
  });
  const close = () => !update.isPending && onClose();

  return (
    <FormDialog open onOpenChange={(next) => !next && close()}>
      <FormDialogBody
        title={`${M.editTitle} · ${load.code}`}
        description={M.editDescription}
        submitLabel={M.submit}
        canSubmit={form.formState.isValid && form.formState.isDirty}
        isPending={update.isPending}
        error={serverError}
        onSubmit={() => void submit()}
        onCancel={close}
      >
        <fieldset className="min-w-0">
          <legend className={`${FIELD_LABEL_CLASS} mb-1`}>
            {L.cartons} <span className="text-danger">*</span>
          </legend>
          <ul className="grid max-h-64 grid-cols-1 gap-1 overflow-y-auto">
            {load.shipments.flatMap((shipment) =>
              shipment.packages.map((pkg) => (
                <li key={pkg.packageId}>
                  <label className="text-ink-primary flex items-center gap-2 text-[0.8125rem]">
                    <Checkbox
                      checked={selected.includes(pkg.packageId)}
                      onCheckedChange={(checked) => toggle(pkg.packageId, checked === true)}
                      aria-label={`${L.cartons} ${pkg.labelCode}`}
                    />
                    <span className={MONO}>{pkg.labelCode}</span>
                    <span className="text-ink-tertiary truncate font-mono text-xs">
                      {shipment.code}
                    </span>
                  </label>
                </li>
              )),
            )}
          </ul>
          <FieldError>{form.formState.errors.packageIds?.message}</FieldError>
        </fieldset>
      </FormDialogBody>
    </FormDialog>
  );
}
