"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { useRecordLoadIncident } from "@/features/shipping/delivery-record-hooks";
import { deliveryRecordErrorMessage } from "@/features/shipping/delivery-record-errors";
import { shipmentByPackage } from "@/features/shipping/delivery-record-selectors";
import { loadIncidentInputSchema } from "@/features/shipping/incident-input-schema";

import type { IncidentType } from "@/constants";
import type { IncidentDraftFormInput, Load, LoadIncidentBody } from "@/features/shipping/types";

/**
 * Trạng thái hộp thoại "Ghi sự cố" của chuyến (BR-53): thùng chọn từ các lô trên chuyến, `shipmentId` tự gửi khi mọi thùng cùng
 * một lô; gửi `version` của chuyến. Lỗi BE hiện inline.
 */
export function useLoadIncidentForm(load: Load, onClose: () => void) {
  const byPackage = shipmentByPackage(load.shipments);
  const labels = new Map(
    load.shipments.flatMap((s) => s.packages.map((p) => [p.packageId, p.labelCode] as const)),
  );
  const mutation = useRecordLoadIncident();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<IncidentDraftFormInput, unknown, LoadIncidentBody>({
    resolver: zodResolver(loadIncidentInputSchema((id) => byPackage.get(id))),
    mode: "onChange",
    defaultValues: { cause: "", packageIds: [], photoUploadIds: [] },
  });
  const [type, selected] = useWatch({ control: form.control, name: ["type", "packageIds"] });

  const setType = (next: IncidentType) => {
    form.setValue("type", next, { shouldValidate: true });
    setServerError(null);
  };
  const toggle = (packageId: string, checked: boolean) => {
    form.setValue(
      "packageIds",
      checked ? [...selected, packageId] : selected.filter((id) => id !== packageId),
      { shouldValidate: true },
    );
    setServerError(null);
  };
  const submit = form.handleSubmit((body) => {
    setServerError(null);
    mutation.mutate(
      { loadId: load.loadId, version: load.version, body },
      {
        onSuccess: onClose,
        onError: (error) =>
          setServerError(deliveryRecordErrorMessage(error, (id) => labels.get(id))),
      },
    );
  });

  return { form, type, selected, setType, toggle, mutation, serverError, submit };
}
