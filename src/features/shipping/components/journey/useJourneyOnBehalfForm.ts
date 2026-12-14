"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { journeyChoices } from "@/features/shipping/journey";
import { journeyErrorMessage } from "@/features/shipping/journey-errors";
import { journeyOnBehalfInputSchema } from "@/features/shipping/journey-input-schema";
import { useRecordJourneyOnBehalf } from "@/features/shipping/ftl-mutations";

import type { JourneyChoice } from "@/features/shipping/journey";
import type {
  JourneyOnBehalfFormInput,
  JourneyOnBehalfValues,
  Load,
} from "@/features/shipping/types";

const fieldsOf = (choice: JourneyChoice | undefined) => ({
  milestone: choice?.milestone,
  shipmentId: choice?.shipmentId,
});

/**
 * Trạng thái hộp thoại nhập thay mốc (GT-16): lựa chọn lấy từ `journeyChoices` (cùng luật như app tài xế), mặc định lựa chọn đầu;
 * react-hook-form + zod (lý do bắt buộc ≤ 500); gửi `version` của chuyến. Lỗi BE hiện inline bằng câu tiếng Việt
 * (`TRIP_SHIPMENTS_PENDING` nêu tên lô).
 */
export function useJourneyOnBehalfForm(load: Load, onClose: () => void) {
  const choices = journeyChoices(load);
  const mutation = useRecordJourneyOnBehalf();
  const [serverError, setServerError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | undefined>(choices[0]?.key);
  const form = useForm<JourneyOnBehalfFormInput, unknown, JourneyOnBehalfValues>({
    resolver: zodResolver(journeyOnBehalfInputSchema),
    mode: "onChange",
    defaultValues: { ...fieldsOf(choices[0]), note: "" },
  });
  const milestone = useWatch({ control: form.control, name: "milestone" });

  const pick = (key: string) => {
    const choice = choices.find((item) => item.key === key);
    if (!choice) return;
    setSelected(key);
    setServerError(null);
    form.setValue("milestone", choice.milestone, { shouldValidate: true });
    form.setValue("shipmentId", choice.shipmentId, { shouldValidate: true });
  };

  const submit = form.handleSubmit((values) => {
    setServerError(null);
    mutation.mutate(
      { loadId: load.loadId, version: load.version, values },
      { onSuccess: onClose, onError: (error) => setServerError(journeyErrorMessage(error)) },
    );
  });

  return { form, choices, selected, milestone, mutation, serverError, pick, submit };
}
