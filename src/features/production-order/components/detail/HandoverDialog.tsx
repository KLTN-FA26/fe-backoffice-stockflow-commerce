"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { PRODUCTION_LABELS } from "@/constants";

import { productionOrderErrorMessage } from "@/features/production-order/errors";
import {
  handoverBodyOf,
  handoverInput,
  handoverLineErrors,
  handoverValuesOf,
  remainingCartonsOf,
} from "@/features/production-order/handover";
import { useHandOverCartons } from "@/features/production-order/mutations";

import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { fieldA11y, FormField } from "@/components/shared/FormField";
import { Textarea } from "@/components/ui/textarea";

import { HandoverLineFields } from "./HandoverLineFields";

import type { HandoverValues } from "@/features/production-order/handover";
import type { ProductionOrder } from "@/features/production-order/types";

const L = PRODUCTION_LABELS.handover;
const NOTE_ID = "handover-note";

/**
 * Bàn giao thùng đã in cho kho đếm (docs 17 §4.3 bước 11; `production-handovers:CREATE`): số thùng từng dòng, không quá
 * phần còn phải làm. Xong thì hệ thống mở phiếu nhập nháp, hiện ở "Chờ kho đếm". 409 vượt số → báo tại dòng.
 */
export function HandoverDialog({
  order,
  onClose,
}: {
  order: ProductionOrder;
  onClose: () => void;
}) {
  const handOver = useHandOverCartons();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<HandoverValues>({
    resolver: zodResolver(handoverInput),
    mode: "onChange",
    defaultValues: handoverValuesOf(order),
  });
  const noteError = form.formState.errors.note?.message;

  // Đơn tải lại sau 409 (người khác vừa bàn giao): số còn phải làm theo bản mới, số đang gõ giữ nguyên.
  useEffect(() => {
    form.getValues("lines").forEach((line, index) => {
      const remaining = remainingCartonsOf(order, line.productionOrderLineId);
      if (remaining !== line.remainingCartons)
        form.setValue(`lines.${index}.remainingCartons`, remaining);
    });
  }, [form, order]);

  const submit = form.handleSubmit((values) => {
    setError(null);
    const { body, rowOf } = handoverBodyOf(order.id, values);
    handOver.mutate(body, {
      onSuccess: onClose,
      onError: (failure) => {
        setError(productionOrderErrorMessage(failure));
        for (const { row, message } of handoverLineErrors(failure, rowOf))
          form.setError(`lines.${row}.cartons`, { type: "server", message });
      },
    });
  });

  return (
    <FormDialog open onOpenChange={(next) => !next && onClose()} className="sm:max-w-[600px]">
      <FormDialogBody
        title={L.title(order.code)}
        submitLabel={L.submit}
        canSubmit={form.formState.isValid}
        isPending={handOver.isPending}
        error={error}
        onSubmit={() => void submit()}
        onCancel={onClose}
      >
        <HandoverLineFields form={form} />
        <FormField id={NOTE_ID} label={L.note} error={noteError}>
          <Textarea
            {...fieldA11y(NOTE_ID, noteError)}
            rows={2}
            className={FORM_TEXTAREA_CLASS}
            {...form.register("note")}
          />
        </FormField>
      </FormDialogBody>
    </FormDialog>
  );
}
