"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { UI_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { assignmentInputSchema } from "@/features/shipping/assignment-input-schema";
import { useAssignLoad, useReassignLoad } from "@/features/shipping/assignment-mutations";
import { isSameAssignment } from "@/features/shipping/assignment-selectors";
import { shippingErrorMessage } from "@/features/shipping/errors";
import { useAssignmentOptions } from "@/features/shipping/queries";

import type { AssignmentFormInput, AssignmentValues, Load } from "@/features/shipping/types";

const D = UI_LABELS.shipping.assignment.dialog;
/** Lỗi mà danh sách ứng viên trên form đã cũ (xe / tài xế vừa bận, vừa hết hợp lệ) → tải lại ứng viên. */
const REFRESH_OPTIONS: ReadonlySet<string> = new Set([
  "LOAD_VEHICLE_BUSY",
  "LOAD_DRIVER_BUSY",
  "LOAD_VEHICLE_NOT_ELIGIBLE",
  "LOAD_DRIVER_NOT_ELIGIBLE",
]);

/**
 * Trạng thái form phân xe / đổi xe (BR-42, BR-49): ứng viên từ `assignment-options`, react-hook-form + zod, gửi `version` của
 * chuyến. Đổi xe mà giữ nguyên cả xe lẫn tài xế thì không gửi. Lỗi BE hiện inline; xe / tài xế vừa bận thì tải lại ứng viên.
 */
export function useAssignmentForm(load: Load, mode: "assign" | "reassign", onClose: () => void) {
  const options = useAssignmentOptions(load.loadId);
  const assign = useAssignLoad();
  const reassign = useReassignLoad();
  const mutation = mode === "assign" ? assign : reassign;
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<AssignmentFormInput, unknown, AssignmentValues>({
    resolver: zodResolver(assignmentInputSchema),
    mode: "onChange",
    defaultValues: {
      vehicleId: mode === "reassign" ? (load.assignedVehicle?.vehicleId ?? "") : "",
      driverUserId: mode === "reassign" ? (load.assignedDriver?.userId ?? "") : "",
      note: "",
    },
  });
  const [vehicleId, driverUserId] = useWatch({
    control: form.control,
    name: ["vehicleId", "driverUserId"],
  });

  const pick = (name: "vehicleId" | "driverUserId", value: string) => {
    setServerError(null);
    form.setValue(name, value, { shouldDirty: true, shouldValidate: true });
  };

  const submit = form.handleSubmit((values) => {
    if (mode === "reassign" && isSameAssignment(load, values)) {
      setServerError(D.unchanged);
      return;
    }
    setServerError(null);
    mutation.mutate(
      { loadId: load.loadId, version: load.version, values },
      {
        onSuccess: onClose,
        onError: (error) => {
          setServerError(shippingErrorMessage(error));
          if (error instanceof ApiError && REFRESH_OPTIONS.has(error.code)) void options.refetch();
        },
      },
    );
  });

  return { form, options, mutation, serverError, vehicleId, driverUserId, pick, submit };
}
