"use client";

import { useId, useState } from "react";

import { ASSISTANT_LIMITS } from "@/constants/assistant";
import { ASSISTANT_CHAT_LABELS } from "@/constants/labels-assistant-chat";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const L = ASSISTANT_CHAT_LABELS.feedback;
const MAX = ASSISTANT_LIMITS.feedbackCommentMax;

/**
 * Hộp góp ý khi chấm 👎: ô chữ ≤ 500 ký tự (`feedbackInput`), lỗi hiện ngay trong hộp. Khung chuẩn `FormDialogBody`
 * (header / footer dùng chung), lớp `--z-dialog-on-drawer` qua `FormDialog`.
 */
export function FeedbackDialog({
  open,
  onOpenChange,
  isPending,
  error,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isPending: boolean;
  error: string | null;
  onSubmit: (reason: string | undefined) => void;
}) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange}>
      {/* Con của dialog: Radix unmount khi đóng → ô góp ý tự trống lần mở sau */}
      <FeedbackForm
        isPending={isPending}
        error={error}
        onSubmit={onSubmit}
        onCancel={() => onOpenChange(false)}
      />
    </FormDialog>
  );
}

function FeedbackForm({
  isPending,
  error,
  onSubmit,
  onCancel,
}: {
  isPending: boolean;
  error: string | null;
  onSubmit: (reason: string | undefined) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [reason, setReason] = useState("");
  const length = reason.trim().length;
  const tooLong = length > MAX;
  return (
    <FormDialogBody
      title={L.dialogTitle}
      description={L.dialogDescription}
      submitLabel={L.submit}
      canSubmit={!tooLong}
      isPending={isPending}
      error={error}
      onSubmit={() => onSubmit(reason.trim() || undefined)}
      onCancel={onCancel}
    >
      <div className="space-y-1">
        <Label htmlFor={id} className={FIELD_LABEL_CLASS}>
          {L.comment}
        </Label>
        <Textarea
          id={id}
          autoFocus
          rows={4}
          value={reason}
          aria-invalid={tooLong}
          aria-describedby={`${id}-count`}
          onChange={(event) => setReason(event.target.value)}
          className={FORM_TEXTAREA_CLASS}
        />
        <p
          id={`${id}-count`}
          className={
            tooLong
              ? "text-danger text-[0.75rem] tabular-nums"
              : "text-ink-secondary text-[0.75rem] tabular-nums"
          }
        >
          {tooLong ? L.tooLong : `${length} / ${MAX}`}
        </p>
      </div>
    </FormDialogBody>
  );
}
