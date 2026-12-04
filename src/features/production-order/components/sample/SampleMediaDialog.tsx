"use client";

import { PRODUCTION_LABELS, SAMPLE_SKU_LABELS } from "@/constants";

import { todayIso } from "@/lib/date-range";

import { willExceedFreeRounds } from "@/features/production-order/sample-lifecycle";
import { skuOptionLabel } from "@/features/production-order/sample-skus";

import { Alert } from "@/components/shared/Alert";
import { DatePicker } from "@/components/shared/DatePicker";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FormField } from "@/components/shared/FormField";

import { MediaPicker } from "./MediaPicker";
import { ReprintReasonField } from "./ReprintReasonField";
import { useSampleForm } from "./useSampleForm";
import { useSampleSubmit } from "./useSampleSubmit";

import type { SampleRounds } from "@/features/production-order/sample-schemas";
import type { SampleUploadMode } from "@/features/production-order/sample-skus";

const S = PRODUCTION_LABELS.sample;
const K = SAMPLE_SKU_LABELS;

/** `first` = vòng 1, `reprint` = vòng in lại (bắt buộc lý do), `add` = thêm tệp cho vòng đang chờ khách. */
export type SampleMediaMode = SampleUploadMode;

const COPY = {
  first: { title: S.openTitle, description: S.openFirstDescription, submit: S.submitOpen },
  reprint: { title: S.openTitle, description: S.openNextDescription, submit: S.submitOpen },
  add: { title: S.addTitle, description: S.filesHint, submit: S.submitAdd },
} as const;

/**
 * Tải ảnh / video mẫu rồi mở vòng hoặc thêm vào vòng đang chờ (docs 17 §4.3 bước 9, BR-24). Mỗi tệp gắn một SKU (D137):
 * vòng 1 mọi SKU của đơn, vòng in lại chỉ SKU khách gửi trả, thêm tệp chỉ SKU còn chờ. Vòng in lại phải phân loại lý do:
 * lỗi in không tính vào số lần in mẫu miễn phí, khách đổi ý thì tính — vượt số lần thì cảnh báo, không chặn.
 */
export function SampleMediaDialog({
  mode,
  view,
  roundId,
  onClose,
}: {
  mode: SampleMediaMode;
  view: SampleRounds;
  roundId?: string;
  onClose: () => void;
}) {
  const { submit, error, busy, progress, states, retryFile } = useSampleSubmit({
    mode,
    view,
    roundId,
    onClose,
  });
  const form = useSampleForm(mode, view, roundId);
  const counts = mode === "first" || form.reason === "CUSTOMER_CHANGE";
  const skuList = form.skus.options.map(skuOptionLabel).join(", ");

  return (
    <FormDialog open onOpenChange={(next) => !next && !busy && onClose()}>
      <FormDialogBody
        title={COPY[mode].title}
        description={COPY[mode].description}
        submitLabel={progress ? S.uploading(progress.done, progress.total) : COPY[mode].submit}
        canSubmit={form.valid}
        isPending={busy}
        error={error}
        onSubmit={() => void submit(form.files, form.lineIds, form.reason, form.sentOn)}
        onCancel={onClose}
      >
        {mode !== "first" && form.skus.options.length > 0 && (
          <p className="text-ink-secondary text-xs">
            {mode === "reprint" ? K.reprintOnly(skuList) : K.addOnly(skuList)}
          </p>
        )}
        {mode === "reprint" && <ReprintReasonField value={form.reason} onChange={form.setReason} />}
        <MediaPicker
          files={form.files}
          onChange={form.setFiles}
          disabled={busy}
          states={states}
          onRetry={(file) => void retryFile(file)}
          skus={form.skus}
        />
        {mode !== "add" && (
          <FormField id="sample-sent-on" label={S.physicalOptional} error={form.sentOnError}>
            <DatePicker
              id="sample-sent-on"
              value={form.sentOn}
              onChange={form.setSentOn}
              max={todayIso()}
              clearable
            />
          </FormField>
        )}
        {form.missing && (
          <p role="status" className="text-ink-secondary text-xs">
            {form.missing}
          </p>
        )}
        {mode !== "add" && willExceedFreeRounds(view, counts) && (
          <Alert tone="warning">{S.willExceed}</Alert>
        )}
      </FormDialogBody>
    </FormDialog>
  );
}
