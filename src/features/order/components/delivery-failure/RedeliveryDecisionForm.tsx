"use client";

import {
  ORDER_DELIVERY_FAILURE_LABELS,
  ORDER_DELIVERY_FAILURE_REASONS,
  REDELIVERY_LABELS,
  REDELIVERY_LIMITS,
} from "@/constants";

import { FormDialogBody } from "@/components/shared/FormDialog";
import { Notice } from "@/components/shared/Notice";

import { OrderRefusalAlert } from "../OrderRefusalAlert";
import { NoteField, ReasonSelectField } from "../ReasonDialogFields";

import { RedeliveryFeeField } from "./RedeliveryFeeField";
import { RedeliveryModeField } from "./RedeliveryModeField";
import { useRedeliveryForm } from "./useRedeliveryForm";

import type { useDecideRedelivery } from "../../delivery-failure-mutations";
import type { RedeliveryMode } from "../../redelivery-schemas";
import type { RedeliveryCase } from "./useRedeliveryForm";

const D = REDELIVERY_LABELS.decide;
const CAUSE_OPTIONS = ORDER_DELIVERY_FAILURE_REASONS.map((value) => ({
  value,
  label: ORDER_DELIVERY_FAILURE_LABELS[value],
}));

/**
 * Form quyết định giao lại (§2.C): cách giao lại, đợt đi kèm (chỉ hiển thị), nguyên nhân thực tế, phí giao lại bắt buộc
 * (Sale tự nhập — quyết định 02/12/2026: không còn gợi ý phí), ghi chú, các câu nhắc. UI-only — Backend phải re-check (§3.1).
 */
export function RedeliveryDecisionForm({
  failure,
  initialMode,
  allowNextBatch,
  previousFee,
  mutation,
  onClose,
}: {
  failure: RedeliveryCase;
  initialMode: RedeliveryMode;
  allowNextBatch: boolean;
  /** Ca mở trên hàng của một chuyến giao lại trước: phí chuyến đó chốt theo nguyên nhân ghi ở ca này. */
  previousFee: string | null;
  mutation: ReturnType<typeof useDecideRedelivery>;
  onClose: () => void;
}) {
  const form = useRedeliveryForm(failure, initialMode, mutation, onClose);
  const { mode, cause, fee, note } = form.values;
  const errors = form.fieldErrors;
  const seq = failure.nextBatch?.seq ?? null;
  return (
    <FormDialogBody
      title={D.title(mode, failure.orderNumber)}
      description={D.description}
      submitLabel={D.submit}
      canSubmit={form.canSubmit}
      isPending={mutation.isPending}
      error={null}
      onSubmit={form.submit}
      onCancel={onClose}
    >
      <RedeliveryModeField
        value={mode}
        nextBatch={allowNextBatch ? failure.nextBatch : null}
        error={errors.mode?.message}
        onChange={form.changeMode}
      />
      <ReasonSelectField
        label={D.cause}
        options={CAUSE_OPTIONS}
        value={cause}
        error={errors.cause?.message}
        onChange={form.changeCause}
      />
      <RedeliveryFeeField
        value={fee}
        onChange={form.changeFee}
        onBlur={form.touchFee}
        lock={form.lock}
        error={errors.fee?.message}
      />
      <NoteField
        label={D.note}
        placeholder={D.notePlaceholder}
        value={note}
        max={REDELIVERY_LIMITS.noteMax}
        required
        autoFocus={false}
        hint={null}
        error={errors.note?.message}
        onChange={form.changeNote}
      />
      <Notice tone="info">
        <span className="block">
          {mode === "WITH_NEXT_BATCH" && seq !== null ? D.hintWithNextBatch(seq) : D.hintOwnTrip}
        </span>
        <span className="block">{D.hintFee}</span>
        {previousFee && <span className="block">{D.hintPreviousFee(previousFee)}</span>}
      </Notice>
      {form.refusal && <OrderRefusalAlert view={form.refusal} />}
    </FormDialogBody>
  );
}
