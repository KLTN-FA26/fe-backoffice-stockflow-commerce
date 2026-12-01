"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { FREIGHT_OVERRUN_LABELS as L } from "@/constants/labels-freight";
import { FREIGHT_NOTE_MAX } from "@/constants/numbers";

import { formatMoney } from "@/lib/format/money";

import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { Textarea } from "@/components/ui/textarea";

import {
  freightOverrunErrorMessage,
  useApproveFreightOverrun,
  useRejectFreightOverrun,
} from "../mutations";
import { freightOverrunApproveFormSchema, freightOverrunRejectFormSchema } from "../schemas";
import { overrunText } from "../selectors";

import type {
  FreightOverrunApproveValues,
  FreightOverrunRejectValues,
  FreightOverrunReview,
} from "../types";

interface DialogProps {
  review: FreightOverrunReview;
  onClose: () => void;
}

/**
 * Duyệt (VC-12, HOP-DONG-API §3.4 F6): ghi chú không bắt buộc. Gửi `version` đang xem — yêu cầu vừa đổi ở nơi khác → 409
 * OPTIMISTIC_LOCK / FREIGHT_OVERRUN_REVIEW_NOT_PENDING, màn tải lại.
 */
export function ApproveFreightOverrunDialog({ review, onClose }: DialogProps) {
  const approve = useApproveFreightOverrun();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<FreightOverrunApproveValues>({
    resolver: zodResolver(freightOverrunApproveFormSchema),
    mode: "onChange",
    defaultValues: { note: "" },
  });
  const noteError = form.formState.errors.note?.message;
  const submit = form.handleSubmit(({ note }) => {
    setError(null);
    approve.mutate(
      { id: review.id, body: { version: review.version, note } },
      { onSuccess: onClose, onError: (e) => setError(freightOverrunErrorMessage(e)) },
    );
  });
  return (
    <FormDialog open onOpenChange={(next) => !next && !approve.isPending && onClose()}>
      <FormDialogBody
        title={L.approveTitle}
        description={L.approveDescription(
          formatMoney(review.priceExclVat, "VND"),
          overrunText(review),
        )}
        submitLabel={L.approve}
        canSubmit={form.formState.isValid}
        isPending={approve.isPending}
        error={error}
        onSubmit={() => void submit()}
        onCancel={onClose}
      >
        <FormField
          id="freight-approve-note"
          label={L.approveNote}
          error={noteError}
          hint={L.approveNoteHint}
        >
          <Textarea
            {...fieldA11y("freight-approve-note", noteError, true)}
            rows={3}
            maxLength={FREIGHT_NOTE_MAX}
            className={FORM_TEXTAREA_CLASS}
            {...form.register("note")}
          />
        </FormField>
      </FormDialogBody>
    </FormDialog>
  );
}

/** Từ chối (VC-12, F7): lý do bắt buộc 1..500 ký tự — người gửi nhận được qua hộp thư. */
export function RejectFreightOverrunDialog({ review, onClose }: DialogProps) {
  const reject = useRejectFreightOverrun();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<FreightOverrunRejectValues>({
    resolver: zodResolver(freightOverrunRejectFormSchema),
    mode: "onChange",
    defaultValues: { reason: "" },
  });
  const reasonError = form.formState.errors.reason?.message;
  const submit = form.handleSubmit(({ reason }) => {
    setError(null);
    reject.mutate(
      { id: review.id, body: { version: review.version, reason } },
      { onSuccess: onClose, onError: (e) => setError(freightOverrunErrorMessage(e)) },
    );
  });
  return (
    <FormDialog open onOpenChange={(next) => !next && !reject.isPending && onClose()}>
      <FormDialogBody
        title={L.rejectTitle}
        description={L.rejectDescription}
        submitLabel={L.reject}
        danger
        canSubmit={form.formState.isValid}
        isPending={reject.isPending}
        error={error}
        onSubmit={() => void submit()}
        onCancel={onClose}
      >
        <FormField id="freight-reject-reason" label={L.rejectReason} required error={reasonError}>
          <Textarea
            {...fieldA11y("freight-reject-reason", reasonError)}
            rows={3}
            maxLength={FREIGHT_NOTE_MAX}
            autoFocus
            className={FORM_TEXTAREA_CLASS}
            {...form.register("reason")}
          />
        </FormField>
      </FormDialogBody>
    </FormDialog>
  );
}
