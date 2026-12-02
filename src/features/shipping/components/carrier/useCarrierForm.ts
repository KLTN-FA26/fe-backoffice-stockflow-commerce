import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { CARRIER_FIELD_ERROR_MESSAGES, UI_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { carrierFormDefaults, carrierRequestBody } from "@/features/shipping/carrier-form";
import { useCreateCarrier, useUpdateCarrier } from "@/features/shipping/carrier-mutations";
import { carrierInputSchema } from "@/features/shipping/carrier-schemas";
import { shippingErrorMessage } from "@/features/shipping/errors";

import type { Carrier, CarrierFormInput, CarrierValues } from "@/features/shipping/types";

const STALE = UI_LABELS.shipping.waybill.carriers.form.stale;
const SERVER_FIELDS = ["code", "name", "contactName", "contactPhone", "status"] as const;

/**
 * State và luồng lưu của form hãng (BE `POST` / `PUT /fulfillment/carriers`: mã, tên, liên hệ, điện thoại, trạng thái —
 * BE #569 bỏ kiểu kết nối, khoá, mã dịch vụ, điểm lấy hàng). Lỗi 409 OPTIMISTIC_LOCK / CARRIER_CODE_EXISTS và lỗi từng ô của
 * BE hiện inline trong hộp thoại.
 */
export function useCarrierForm(initialCarrier: Carrier | null, onClose: () => void) {
  const create = useCreateCarrier();
  const update = useUpdateCarrier();
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const form = useForm<CarrierFormInput, unknown, CarrierValues>({
    resolver: zodResolver(carrierInputSchema),
    mode: "onChange",
    defaultValues: carrierFormDefaults(initialCarrier),
  });
  // Sửa bất kỳ ô nào → lỗi máy chủ của lần gửi trước không còn đúng
  useEffect(
    () =>
      form.subscribe({
        formState: { values: true },
        callback: ({ type: change }) => {
          if (change === "change") setServerError(null);
        },
      }),
    [form],
  );

  const onCarrierError = (error: unknown) => {
    if (!(error instanceof ApiError)) return setServerError(shippingErrorMessage(error));
    const fieldErrors = error.fieldErrors ?? {};
    setServerError(error.code === "OPTIMISTIC_LOCK" ? STALE : shippingErrorMessage(error));
    for (const name of SERVER_FIELDS) {
      // Câu gốc của BE là tiếng Anh: hiện câu tiếng Việt theo tên ô
      if (fieldErrors[name]) {
        form.setError(name, { type: "server", message: CARRIER_FIELD_ERROR_MESSAGES[name] });
      }
    }
  };

  const submit = form.handleSubmit(async (values) => {
    setServerError(null);
    setSubmitting(true);
    const body = carrierRequestBody(values, { version: initialCarrier?.version });
    try {
      if (initialCarrier) {
        await update.mutateAsync({ carrierId: initialCarrier.carrierId, body });
      } else {
        await create.mutateAsync(body);
      }
    } catch (error) {
      setSubmitting(false);
      return onCarrierError(error);
    }
    onClose();
  });

  return {
    form,
    submit: () => void submit(),
    serverError,
    pending: submitting,
    /** Hãng đã có ở BE (mở để sửa). */
    isEdit: initialCarrier !== null,
    canSubmit: form.formState.isValid,
  };
}
