"use client";

import { useFormContext, useWatch } from "react-hook-form";

import {
  CARTON_OUTCOME_LABELS,
  CARTON_OUTCOMES,
  CARTON_REFUSAL_REASON_LABELS,
  CARTON_REFUSAL_REASONS,
  DELIVERY_RECORD_DIALOG_LABELS as D,
  DELIVERY_RECORD_LIMITS as LIM,
} from "@/constants";
import { fieldA11y, FORM_INPUT_CLASS } from "@/components/shared/FormField";
import { SegmentedControl } from "@/components/shared/SegmentedControl";
import { Input } from "@/components/ui/input";

import { FieldError, MONO } from "../primitives";
import { UploadIdsField } from "./UploadIdsField";

import type { DeliveryFormFields, DeliveryFormState } from "./delivery-form-state";
import type { ShipmentCarton } from "@/features/shipping/types";

/**
 * Một thùng trong hộp thoại nhập thay (BR-52): Nhận / Từ chối / Thiếu (khoá "Từ chối" khi khách từ chối cả lô); thùng từ chối
 * bắt buộc lý do theo tiêu chí + ≥ 1 ảnh; ghi chú tuỳ chọn.
 */
export function CartonOutcomeRow({
  state,
  carton,
  index,
  shipmentId,
  refusedAll,
}: {
  state: DeliveryFormState;
  carton: ShipmentCarton;
  index: number;
  shipmentId: string;
  refusedAll: boolean;
}) {
  const form = useFormContext<DeliveryFormFields>();
  const [outcome, refusalReason] = useWatch({
    control: form.control,
    name: [`cartons.${index}.outcome`, `cartons.${index}.refusalReason`],
  });
  const errors = form.formState.errors.cartons?.[index];
  const noteId = `carton-note-${carton.packageId}`;
  return (
    <li className="space-y-2 px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 text-[0.8125rem]">
          <p className={`text-ink-primary font-medium ${MONO}`}>{carton.labelCode}</p>
          <p className="text-ink-tertiary truncate text-xs">
            {[carton.lpn, carton.sku, carton.productName].filter(Boolean).join(" · ")}
          </p>
        </div>
        {!refusedAll && (
          <SegmentedControl
            label={`${carton.labelCode} — ${D.cartons}`}
            value={outcome}
            onChange={(next) =>
              form.setValue(`cartons.${index}.outcome`, next, { shouldValidate: true })
            }
            options={CARTON_OUTCOMES.map((value) => ({
              value,
              label: CARTON_OUTCOME_LABELS[value],
            }))}
          />
        )}
      </div>
      {outcome === "REFUSED" && (
        <>
          <div>
            <SegmentedControl
              label={`${carton.labelCode} — ${D.refusalReason}`}
              value={refusalReason}
              onChange={(next) =>
                form.setValue(`cartons.${index}.refusalReason`, next, { shouldValidate: true })
              }
              options={CARTON_REFUSAL_REASONS.map((value) => ({
                value,
                label: CARTON_REFUSAL_REASON_LABELS[value] ?? value,
              }))}
            />
            <FieldError>{errors?.refusalReason?.message}</FieldError>
          </div>
          <UploadIdsField
            shipmentId={shipmentId}
            kind="REFUSAL"
            label={`${D.photos} · ${carton.labelCode}`}
            required
            error={errors?.photoUploadIds?.message}
            onChange={state.onUploads(
              `carton-${carton.packageId}`,
              `cartons.${index}.photoUploadIds`,
            )}
          />
        </>
      )}
      {outcome !== "RECEIVED" && (
        <Input
          {...fieldA11y(noteId, errors?.note?.message)}
          {...form.register(`cartons.${index}.note`)}
          aria-label={`${D.note} · ${carton.labelCode}`}
          maxLength={LIM.cartonNoteMax}
          placeholder={D.note}
          className={FORM_INPUT_CLASS}
        />
      )}
    </li>
  );
}
