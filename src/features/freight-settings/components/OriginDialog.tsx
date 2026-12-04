"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { ADDRESS_GEO_SOURCE } from "@/constants";
import { PRICING_LABELS as L } from "@/constants/labels-pricing-settings";

import { pricingFormError } from "@/lib/validation/pricing-form-error";

import { SettingsPointField } from "@/components/backoffice/SettingsPointField";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { useConfirmDiscard } from "@/components/shared/useConfirmDiscard";

import { useSaveOrigin } from "../distance-mutations";
import { originInput } from "../distance-schemas";

import type { Origin, OriginInput } from "../distance-types";

interface OriginDialogProps {
  row: Origin;
  close: () => void;
}

export function OriginDialog({ row, close }: OriginDialogProps) {
  const form = useForm<OriginInput>({
    resolver: zodResolver(originInput),
    mode: "onChange",
    defaultValues: {
      version: row.version,
      address: row.address ?? "",
      latitude: row.latitude ?? NaN,
      longitude: row.longitude ?? NaN,
      geoSource: ADDRESS_GEO_SOURCE,
    },
  });
  const value = useWatch({ control: form.control });
  const latitude = value.latitude ?? NaN;
  const longitude = value.longitude ?? NaN;
  const located = Number.isFinite(latitude) && Number.isFinite(longitude);
  const mutation = useSaveOrigin();
  const [error, setError] = useState<string | null>(null);
  const { requestClose, discardDialog } = useConfirmDiscard(
    form.formState.isDirty,
    mutation.isPending,
    close,
  );
  const submit = form.handleSubmit((body) =>
    mutation.mutate(
      { warehouseId: row.warehouseId, body },
      {
        onSuccess: close,
        onError: (e) =>
          setError(
            pricingFormError<OriginInput>(
              form.setError,
              ["address", "latitude", "longitude", "geoSource"],
              e,
            ),
          ),
      },
    ),
  );
  return (
    <>
      <FormDialog open onOpenChange={(open) => !open && requestClose()}>
        <FormDialogBody
          title={L.origins}
          description={L.originDescription}
          submitLabel={L.save}
          canSubmit={form.formState.isValid}
          isPending={mutation.isPending}
          error={error}
          onSubmit={() => void submit()}
          onCancel={requestClose}
        >
          <p>{row.warehouseName}</p>
          <SettingsPointField
            id="origin-address"
            label={L.address}
            error={form.formState.errors.latitude?.message}
            value={value.address ?? ""}
            located={located}
            map={{ point: located ? { latitude, longitude } : null }}
            onChange={(address) =>
              form.setValue("address", address, { shouldDirty: true, shouldValidate: true })
            }
            onPoint={(p) => {
              form.setValue("latitude", p?.latitude ?? NaN, {
                shouldDirty: true,
                shouldValidate: true,
              });
              form.setValue("longitude", p?.longitude ?? NaN, {
                shouldDirty: true,
                shouldValidate: true,
              });
              form.setValue("geoSource", p?.geoSource ?? ADDRESS_GEO_SOURCE);
            }}
          />
        </FormDialogBody>
      </FormDialog>
      {discardDialog}
    </>
  );
}
