"use client";

import { FormProvider, useWatch } from "react-hook-form";

import { OUTCOME_CORRECTION_DIALOG_LABELS as D } from "@/constants";
import { DialogScrollArea } from "@/components/shared/DialogScrollArea";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { CartonOutcomeList } from "../delivery-record/CartonOutcomeList";
import { IncidentDraftList } from "../delivery-record/IncidentDraftList";
import { ResultFields } from "../delivery-record/ResultFields";
import { CorrectionReasonField } from "../shipment/CorrectionReasonField";
import { CorrectionPreview } from "./CorrectionPreview";
import { useOutcomeCorrectionForm } from "./useOutcomeCorrectionForm";

import type { Shipment } from "@/features/shipping/types";

/**
 * "Sửa kết quả giao" của Quản lý kho (hợp đồng P6, docs 09 §4.3 bước 10, §5.1): chọn kết quả mới (đã giao / có ngoại lệ / giao
 * thất bại theo chiều được phép); có ngoại lệ hoặc khách từ chối cả lô → bảng từng thùng điền sẵn từ kết quả hiện hành (nhận /
 * từ chối + lý do + ảnh / thiếu) và sự cố cho thùng thiếu / hư chưa có sự cố (BR-53); 1–5 file chứng cứ; lý do sửa bắt buộc; xem
 * trước số thùng nhận. Dùng lại ô và luật của "Nhập thay kết quả giao" (P5). Lỗi BE hiện inline. Backend phải re-check.
 */
export function OutcomeCorrectionDialog({
  data,
  onClose,
}: {
  data: Shipment;
  onClose: () => void;
}) {
  const state = useOutcomeCorrectionForm(data, onClose);
  const { form, mutation } = state;
  const { shipmentId, code, status } = data.shipment;
  const reason = useWatch({ control: form.control, name: "reason" }) ?? "";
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
            <CorrectionPreview
              status={status}
              result={state.result}
              before={state.receivedBefore}
              after={state.receivedAfter}
            />
            <ResultFields
              state={state}
              shipmentId={shipmentId}
              podHint={D.evidenceHint}
              evidenceHint={D.evidenceHint}
            />
            {state.withCartons && (
              <>
                <CartonOutcomeList state={state} shipmentId={shipmentId} />
                <IncidentDraftList state={state} shipmentId={shipmentId} />
              </>
            )}
            <CorrectionReasonField
              register={form.register("reason")}
              length={reason.length}
              error={form.formState.errors.reason?.message}
            />
            {state.uploading && <p className="text-ink-tertiary text-xs">{D.waiting}</p>}
          </DialogScrollArea>
        </FormProvider>
      </FormDialogBody>
    </FormDialog>
  );
}
