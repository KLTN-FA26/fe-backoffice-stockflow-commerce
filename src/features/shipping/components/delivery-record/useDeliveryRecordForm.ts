"use client";

import { useCallback, useEffect, useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { DELIVERY_RESULTS } from "@/constants";
import {
  useShipmentCartons,
  useRecordDeliveryOnBehalf,
} from "@/features/shipping/delivery-record-hooks";
import { deliveryRecordErrorMessage } from "@/features/shipping/delivery-record-errors";
import { deliveryRecordInputSchema } from "@/features/shipping/delivery-record-input-schema";
import {
  activeIncidentPackageIds,
  incidentDraftFor,
  needsCartons,
  syncedCartonOutcomes,
  uncoveredIncidentPackages,
} from "@/features/shipping/delivery-record-selectors";
import { useLoad } from "@/features/shipping/queries";

import type { DeliveryRecordFailureReason, DeliveryResult } from "@/constants";
import type {
  DeliveryRecordBody,
  DeliveryRecordFormInput,
  Shipment,
  ShipmentCarton,
} from "@/features/shipping/types";
import type { DeliveryFormState, UploadPath } from "./delivery-form-state";

const blankCarton = (carton: ShipmentCarton) => ({
  packageId: carton.packageId,
  outcome: "RECEIVED" as const,
  photoUploadIds: [],
  note: "",
});

/**
 * Trạng thái hộp thoại "Nhập thay kết quả giao" (GT-16): thùng của lô (`GET …/cartons`) điền sẵn "Nhận"; sự cố chưa huỷ đã có
 * của chuyến được tính là đã phủ (BR-53); file tải lên ngay khi chọn, id ghi vào form, còn file đang tải thì khoá nút lưu.
 * Gửi `version` của lô. Lỗi BE hiện inline (`deliveryRecordErrorMessage` nêu mã thùng).
 */
export function useDeliveryRecordForm(data: Shipment, onClose: () => void) {
  const { shipment } = data;
  const cartonsQuery = useShipmentCartons(shipment.shipmentId);
  const load = useLoad(shipment.loadId, { enabled: !!shipment.loadId });
  const cartons = cartonsQuery.data;
  const labels = new Map((cartons ?? []).map((c) => [c.packageId, c.labelCode]));
  const labelOf = (id: string) => labels.get(id);
  const covered = activeIncidentPackageIds(load.data?.incidents ?? []);
  const mutation = useRecordDeliveryOnBehalf({ onSuccess: onClose });
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const form = useForm<DeliveryRecordFormInput, unknown, DeliveryRecordBody>({
    resolver: zodResolver(
      deliveryRecordInputSchema({
        cartonIds: (cartons ?? []).map((c) => c.packageId),
        labelOf: (id) => labels.get(id) ?? id,
        coveredPackageIds: covered,
      }),
    ),
    mode: "onChange",
    defaultValues: {
      podUploadIds: [],
      reservation: "",
      failureNote: "",
      evidenceUploadIds: [],
      cartons: [],
      incidents: [],
      onBehalfNote: "",
    },
  });
  const incidents = useFieldArray({ control: form.control, name: "incidents" });
  const [result, failureReason, cartonValues, incidentValues] = useWatch({
    control: form.control,
    name: ["result", "failureReason", "cartons", "incidents"],
  });
  const withCartons = needsCartons(result, failureReason);
  const uncovered = uncoveredIncidentPackages(cartonValues, incidentValues, covered);

  useEffect(() => {
    if (cartons) form.setValue("cartons", cartons.map(blankCarton), { shouldValidate: true });
  }, [cartons, form]);
  useEffect(
    () =>
      form.subscribe({
        formState: { values: true },
        callback: ({ type }) => {
          if (type === "change") setServerError(null);
        },
      }),
    [form],
  );

  /** Khách từ chối cả lô (giao thất bại, `REFUSED`) → mọi thùng "Từ chối"; quay về có ngoại lệ → về "Nhận". */
  const syncOutcomes = (next: DeliveryResult | undefined, reason: string | undefined) => {
    // Dạng không có phần từng thùng: bỏ các sự cố nháp (ô ảnh của chúng đã gỡ, không gửi id ẩn)
    if (!needsCartons(next, reason) && form.getValues("incidents").length > 0)
      incidents.replace([]);
    const synced = syncedCartonOutcomes(next, reason, form.getValues("cartons"));
    if (synced) form.setValue("cartons", synced, { shouldValidate: true });
  };
  const pickResult = (next: DeliveryResult) => {
    form.setValue("result", next, { shouldValidate: true });
    syncOutcomes(next, form.getValues("failureReason"));
    setServerError(null);
  };
  const pickReason = (next: DeliveryRecordFailureReason) => {
    form.setValue("failureReason", next, { shouldValidate: true });
    syncOutcomes(form.getValues("result"), next);
    setServerError(null);
  };
  const addIncident = () => incidents.append(incidentDraftFor(uncovered, cartonValues));
  /**
   * Ô tải file báo id đã xong + còn file đang tải không. Ô của sự cố bị gỡ (bỏ sự cố) không ghi lại id: chỉ số của các sự cố
   * sau đã dồn lên, ghi theo chỉ số cũ sẽ xoá nhầm ảnh của sự cố khác.
   */
  const onUploads = useCallback(
    (key: string, path: UploadPath) => (ids: string[], isBusy: boolean, unmounting?: boolean) => {
      if (!(unmounting && path.startsWith("incidents."))) {
        form.setValue(path, ids, { shouldValidate: true });
      }
      setBusy((prev) => ({ ...prev, [key]: isBusy }));
    },
    [form],
  );
  const uploading = Object.values(busy).some(Boolean);

  const submit = form.handleSubmit((body) => {
    setServerError(null);
    mutation.mutate(
      { shipmentId: shipment.shipmentId, version: shipment.version, body },
      { onError: (error) => setServerError(deliveryRecordErrorMessage(error, labelOf)) },
    );
  });

  const shared: DeliveryFormState = {
    results: DELIVERY_RESULTS,
    result,
    failureReason,
    cartons: cartons ?? [],
    cartonsQuery,
    cartonValues,
    incidentFields: incidents.fields,
    removeIncident: incidents.remove,
    uncovered,
    labelOf,
    pickResult,
    pickReason,
    addIncident,
    onUploads,
  };

  return {
    ...shared,
    form,
    withCartons,
    mutation,
    serverError,
    uploading,
    canSubmit: form.formState.isValid && !uploading && (!withCartons || cartonsQuery.isSuccess),
    submit,
  };
}
