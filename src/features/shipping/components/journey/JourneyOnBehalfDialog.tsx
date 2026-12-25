"use client";

import { SHIPPING_LIMITS, UI_LABELS } from "@/constants";
import {
  FIELD_LABEL_CLASS,
  fieldA11y,
  FORM_INPUT_CLASS,
  FormField,
} from "@/components/shared/FormField";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { SegmentedControl } from "@/components/shared/SegmentedControl";
import { Textarea } from "@/components/ui/textarea";

import { useJourneyOnBehalfForm } from "./useJourneyOnBehalfForm";

import type { JourneyChoice } from "@/features/shipping/journey";
import type { Load } from "@/features/shipping/types";

const J = UI_LABELS.shipping.journey;
const D = J.dialog;

/** Nhãn một lựa chọn: "Đã tới nơi · <mã lô>" cho ARRIVED, tên mốc cho mốc khác. */
export function journeyChoiceLabel(choice: JourneyChoice): string {
  const name = J.name[choice.milestone];
  return choice.shipmentCode ? `${name} · ${choice.shipmentCode}` : name;
}

/**
 * Nhập thay mốc hành trình (hợp đồng P4 `POST loads/{id}/tracking-milestones`, docs 09 §4.5, GT-16): chỉ mời các mốc làm được
 * lúc này — Rời kho; Đã tới nơi từng lô còn chờ kết quả; Về kho khi không còn lô chờ (BR-55) — và bắt buộc lý do. Mốc ghi rõ "Nhập
 * thay", không sửa / xoá. Lỗi BE hiện inline. Backend phải re-check (BR-51, BR-55).
 */
export function JourneyOnBehalfDialog({ load, onClose }: { load: Load; onClose: () => void }) {
  const state = useJourneyOnBehalfForm(load, onClose);
  const { form, choices, mutation } = state;
  const errors = form.formState.errors;
  const close = () => !mutation.isPending && onClose();

  return (
    <FormDialog open onOpenChange={(next) => !next && close()}>
      <FormDialogBody
        title={`${D.title} · ${load.code}`}
        description={D.description}
        submitLabel={D.submit}
        canSubmit={choices.length > 0 && form.formState.isValid}
        isPending={mutation.isPending}
        error={state.serverError}
        onSubmit={() => void state.submit()}
        onCancel={close}
      >
        {choices.length === 0 ? (
          <p className="text-ink-secondary text-[0.8125rem]">{D.none}</p>
        ) : (
          <div>
            <p className={`${FIELD_LABEL_CLASS} mb-1`}>
              {D.milestone} <span className="text-danger">*</span>
            </p>
            <SegmentedControl
              id="journey-milestone"
              label={D.milestone}
              value={state.selected}
              onChange={state.pick}
              options={choices.map((choice) => ({
                value: choice.key,
                label: journeyChoiceLabel(choice),
              }))}
            />
            {state.milestone === "RETURNED" && (
              <p className="text-ink-secondary mt-1.5 text-xs">{D.returnedHint}</p>
            )}
          </div>
        )}
        <FormField id="journey-note" label={D.note} required error={errors.note?.message}>
          <Textarea
            {...fieldA11y("journey-note", errors.note?.message)}
            {...form.register("note")}
            rows={2}
            maxLength={SHIPPING_LIMITS.journeyNoteMax}
            placeholder={D.notePlaceholder}
            className={FORM_INPUT_CLASS.replace("h-9", "min-h-16")}
          />
        </FormField>
      </FormDialogBody>
    </FormDialog>
  );
}
