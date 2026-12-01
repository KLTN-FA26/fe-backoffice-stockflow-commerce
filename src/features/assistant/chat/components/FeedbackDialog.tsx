"use client";

import { useId, useState } from "react";
import { Loader2 } from "lucide-react";

import { ASSISTANT_LIMITS } from "@/constants/assistant";
import { ASSISTANT_CHAT_LABELS } from "@/constants/labels-assistant-chat";

import { FormDialog } from "@/components/shared/FormDialog";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const L = ASSISTANT_CHAT_LABELS.feedback;
const MAX = ASSISTANT_LIMITS.feedbackCommentMax;

/** Hộp góp ý khi chấm 👎: ô chữ ≤ 500 ký tự (`feedbackInput`), lỗi hiện ngay trong hộp. Lớp `--z-dialog-on-drawer`. */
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
  const tooLong = reason.trim().length > MAX;
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (tooLong || isPending) return;
        onSubmit(reason.trim() || undefined);
      }}
    >
      <DialogHeader className="border-border-default border-b px-[18px] py-4">
        <DialogTitle className="text-ink-primary text-[1.05rem] font-semibold">
          {L.dialogTitle}
        </DialogTitle>
        <DialogDescription className="text-ink-secondary text-[0.8125rem]">
          {L.dialogDescription}
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-2 px-[18px] py-[18px]">
        <Label htmlFor={id} className="text-ink-primary text-[0.8125rem] font-medium">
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
          className="text-[0.8125rem]"
        />
        <p
          id={`${id}-count`}
          className={tooLong ? "text-danger text-[0.75rem]" : "text-ink-tertiary text-[0.75rem]"}
        >
          {tooLong ? L.tooLong : `${reason.trim().length} / ${MAX}`}
        </p>
        {error && (
          <Notice tone="danger" live>
            {error}
          </Notice>
        )}
      </div>
      <DialogFooter className="border-border-default bg-bg-subtle mx-0 mb-0 rounded-b-[var(--r-xl)] border-t px-[18px] py-[14px]">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onCancel}
          className="rounded-(--action-radius)"
        >
          {L.cancel}
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={tooLong || isPending}
          className="rounded-(--action-radius)"
        >
          {isPending && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
          {L.submit}
        </Button>
      </DialogFooter>
    </form>
  );
}
