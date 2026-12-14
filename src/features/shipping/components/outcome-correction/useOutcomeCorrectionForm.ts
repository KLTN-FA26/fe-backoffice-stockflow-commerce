"use client";

import { useCallback, useEffect, useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { useShipmentCartons } from "@/features/shipping/delivery-record-hooks";
import {
  activeIncidentPackageIds,
  incidentDraftFor,
  needsCartons,
  syncedCartonOutcomes,
  uncoveredIncidentPackages,
} from "@/features/shipping/delivery-record-selectors";
import { outcomeCorrectionErrorMessage } from "@/features/shipping/outcome-correction-errors";
import { outcomeCorrectionInputSchema } from "@/features/shipping/outcome-correction-input-schema";
import {
  correctionResults,
  currentResult,
  photosOnFile,
  prefillCartons,
  receivedAfter,
} from "@/features/shipping/outcome-correction-selectors";
import { useLoad } from "@/features/shipping/queries";
import { useCorrectDeliveryOutcome } from "@/features/shipping/shipment-mutations";

import type { DeliveryRecordFailureReason, DeliveryResult } from "@/constants";
import type {
  OutcomeCorrectionBody,
  OutcomeCorrectionFormInput,
  Shipment,
} from "@/features/shipping/types";
import type { DeliveryFormState, UploadPath } from "../delivery-record/delivery-form-state";

/**
 * Trạng thái hộp thoại "Sửa kết quả giao" (P6, docs 09 §4.3 bước 10): kết quả mới chỉ trong các chiều 09 §5.1 cho phép; bảng
 * từng thùng điền sẵn từ kết quả hiện hành (`deliveryRecord.current`); sự cố chưa huỷ của chuyến tính là đã phủ (BR-53); file
 * tải lên ngay khi chọn (`kind` POD / ảnh thất bại), còn file đang tải thì khoá nút lưu; xem trước số thùng nhận trước → sau.
 * Gửi `version` của lô. Lỗi BE hiện inline (`outcomeCorrectionErrorMessage` nêu mã thùng).
 */
export function useOutcomeCorrectionForm(data: Shipment, onClose: () => void) {
  const { shipment } = data;
  const current = currentResult(data);
  const currentCartons = current.cartons;
  const results = correctionResults(shipment.status);
  const cartonsQuery = useShipmentCartons(shipment.shipmentId);
  const load = useLoad(shipment.loadId, { enabled: !!shipment.loadId });
  const cartons = cartonsQuery.data;
  const labels = new Map((cartons ?? []).map((c) => [c.packageId, c.labelCode]));
  const labelOf = (id: string) => labels.get(id);
  const covered = activeIncidentPackageIds(load.data?.incidents ?? []);
  const mutation = useCorrectDeliveryOutcome({ onSuccess: onClose });
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const form = useForm<OutcomeCorrectionFormInput, unknown, OutcomeCorrectionBody>({
    resolver: zodResolver(
      outcomeCorrectionInputSchema({
        cartonIds: (cartons ?? []).map((c) => c.packageId),
        labelOf: (id) => labels.get(id) ?? id,
        coveredPackageIds: covered,
        photosOnFile: photosOnFile(currentCartons),
        results,
        currentStatus: shipment.status,
        currentCartons,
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
      reason: "",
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
    if (!cartons) return;
    form.setValue("cartons", prefillCartons(cartons, currentCartons), { shouldValidate: true });
  }, [cartons, currentCartons, form]);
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
  /** Như nhập thay: ô của sự cố bị gỡ không ghi lại id (chỉ số các sự cố sau đã dồn lên). */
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
      { onError: (error) => setServerError(outcomeCorrectionErrorMessage(error, labelOf)) },
    );
  });

  const shared: DeliveryFormState = {
    results,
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
  const total = cartons?.length ?? shipment.packageCount;

  return {
    ...shared,
    form,
    withCartons,
    mutation,
    serverError,
    uploading,
    receivedBefore: current.received,
    receivedAfter: receivedAfter(result, cartonValues, total),
    canSubmit: form.formState.isValid && !uploading && (!withCartons || cartonsQuery.isSuccess),
    submit,
  };
}
