"use client";

import { FormProvider } from "react-hook-form";

import { DELIVERY_RECORD_DIALOG_LABELS as D, DELIVERY_RECORD_LIMITS as LIM } from "@/constants";
import { DialogScrollArea } from "@/components/shared/DialogScrollArea";
import { fieldA11y, FORM_INPUT_CLASS, FormField } from "@/components/shared/FormField";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Textarea } from "@/components/ui/textarea";

import { CartonOutcomeList } from "./CartonOutcomeList";
import { IncidentDraftList } from "./IncidentDraftList";
import { ResultFields } from "./ResultFields";
import { useDeliveryRecordForm } from "./useDeliveryRecordForm";

import type { Shipment } from "@/features/shipping/types";

/**
 * "Nhập thay kết quả giao" (hợp đồng P5, docs 09 §4.3, BR-50, BR-52, BR-53, GT-16): Quản lý kho ghi thay tài xế, cùng ô và điều
 * kiện như app — đã giao (POD + bảo lưu) / đã giao, có ngoại lệ (từng thùng + sự cố khi thiếu / hư + POD) / giao thất bại (lý do,
 * ảnh; khách từ chối cả lô thì từng thùng) — kèm lý do nhập thay bắt buộc. Mỗi lô ghi một lần. Lỗi BE hiện inline.
 * Backend phải re-check mọi luật.
 */
export function DeliveryRecordDialog({ data, onClose }: { data: Shipment; onClose: () => void }) {
  const state = useDeliveryRecordForm(data, onClose);
  const { form, mutation } = state;
  const { shipmentId, code } = data.shipment;
  const noteError = form.formState.errors.onBehalfNote?.message;
  const close = () => !mutation.isPending && onClose();

  return (
    <FormDialog open onOpenChange={(next) => !next && close()} className="sm:max-w-[760px]">
      <FormDialogBody
        title={`${D.title} · ${code}`}
        description={D.description}
        submitLabel={D.submit}
        canSubmit={state.canSubmit}
        isPending={mutation.isPending}
        error={state.serverError}
        onSubmit={() => void state.submit()}
        onCancel={close}
      >
        <FormProvider {...form}>
          <DialogScrollArea>
            <ResultFields state={state} shipmentId={shipmentId} />
            {state.withCartons && (
              <>
                <CartonOutcomeList state={state} shipmentId={shipmentId} />
                <IncidentDraftList state={state} shipmentId={shipmentId} />
              </>
            )}
            <FormField id="record-on-behalf-note" label={D.onBehalfNote} required error={noteError}>
              <Textarea
                {...fieldA11y("record-on-behalf-note", noteError)}
                {...form.register("onBehalfNote")}
                rows={2}
                maxLength={LIM.onBehalfNoteMax}
                placeholder={D.onBehalfNotePlaceholder}
                className={FORM_INPUT_CLASS.replace("h-9", "min-h-16")}
              />
            </FormField>
            {state.uploading && <p className="text-ink-tertiary text-xs">{D.waiting}</p>}
          </DialogScrollArea>
        </FormProvider>
      </FormDialogBody>
    </FormDialog>
  );
}
