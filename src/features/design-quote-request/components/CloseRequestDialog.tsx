"use client";

import { useState } from "react";

import { DESIGN_QUOTE_REQUEST_LABELS as COPY } from "@/constants";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { closeRequestErrorMessage } from "../mutations";

import type { CloseRequestInput } from "../mutations";

/** Phần của mutation đóng mà ô hành động cần; danh sách giữ một hook đóng cho mọi dòng. */
export interface CloseRequestMutation {
  mutate: (input: CloseRequestInput, options?: { onSuccess?: () => void }) => void;
  isPending: boolean;
  isError: boolean;
  /** The last failure, for its sentence (`closeRequestErrorMessage`). */
  error?: Error | null;
  /** The last call: one hook serves every row, so a row reads only its own state. */
  variables?: CloseRequestInput;
  reset: () => void;
}

/** BE `DesignProjectQuoteRequestService.MAX_CLOSE_REASON`. */
const CLOSE_REASON_MAX = 1000;

/** Hộp hỏi lại khi đóng yêu cầu: lý do bắt buộc vì khách đọc được (BE #451); đóng hộp thì bỏ lý do gõ dở. */
export function CloseRequestDialog({
  requestId,
  close,
  open,
  onOpenChange,
}: {
  requestId: string;
  close: CloseRequestMutation;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const trimmed = reason.trim();
  const valid = trimmed.length > 0 && trimmed.length <= CLOSE_REASON_MAX;
  const invalid = touched && !valid;
  // One close hook for the whole list: only this request's close shows here.
  const mine = close.variables?.id === requestId;
  const change = (next: boolean) => {
    if (!next) {
      setReason("");
      setTouched(false);
    }
    onOpenChange(next);
  };

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={change}
      title={COPY.closeTitle}
      description={COPY.closeProjectDescription}
      confirmLabel={COPY.close}
      variant="default"
      closeOnConfirm={false}
      loading={close.isPending && mine}
      error={close.isError && mine ? closeRequestErrorMessage(close.error) : undefined}
      onConfirm={() => {
        if (!valid) {
          setTouched(true);
          return;
        }
        close.mutate({ id: requestId, reason: trimmed }, { onSuccess: () => change(false) });
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor={`close-reason-${requestId}`} className={FIELD_LABEL_CLASS}>
          {COPY.closeReasonLabel}
        </Label>
        <Textarea
          id={`close-reason-${requestId}`}
          value={reason}
          maxLength={CLOSE_REASON_MAX}
          rows={3}
          placeholder={COPY.closeReasonPlaceholder}
          aria-invalid={invalid ? true : undefined}
          aria-describedby={invalid ? `close-reason-${requestId}-error` : undefined}
          onChange={(event) => setReason(event.target.value)}
          onBlur={() => setTouched(true)}
          className={FORM_TEXTAREA_CLASS}
        />
        {invalid && (
          <p id={`close-reason-${requestId}-error`} role="alert" className="text-danger text-xs">
            {COPY.closeReasonRequired}
          </p>
        )}
      </div>
    </ConfirmDialog>
  );
}
