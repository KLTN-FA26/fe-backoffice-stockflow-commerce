"use client";

import { useState } from "react";

import { PRINT_METHOD_LABELS as L, PRINT_METHOD_LIMITS } from "@/constants";

import { printMethodErrorMessage } from "@/features/print-method/errors";
import { useSetPrintMethodStatus } from "@/features/print-method/mutations";

import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { toast } from "@/components/shared/Toast";
import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import type { PrintMethod } from "@/features/print-method/types";

const NOTE_ID = "print-method-status-note";

/**
 * Bật / tắt cách in, kèm lý do tuỳ chọn ghi vào lịch sử (FE-02 §B1 `PrintVersionRequest`). Tắt là thao tác phá huỷ nhẹ
 * (bản nháp đang dùng phải chọn lại — FE-01 luật 19) → hộp xác nhận nút đỏ. `version` lấy đúng bản đang hiển thị.
 */
export function StatusDialog({ method, onClose }: { method: PrintMethod; onClose: () => void }) {
  const activate = method.status === "INACTIVE";
  const mutation = useSetPrintMethodStatus();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <ConfirmDialog
      open
      onOpenChange={(next) => !next && !mutation.isPending && onClose()}
      title={L.statusTitle(activate)}
      description={L.statusDescription(activate)}
      confirmLabel={activate ? L.activate : L.deactivate}
      variant={activate ? "default" : "danger"}
      loading={mutation.isPending}
      closeOnConfirm={false}
      error={error}
      onConfirm={() =>
        mutation.mutate(
          { id: method.id, activate, version: method.version, note: note.trim() || undefined },
          {
            onSuccess: () => {
              toast.success(activate ? L.activated : L.deactivated);
              onClose();
            },
            onError: (failure) => setError(printMethodErrorMessage(failure)),
          },
        )
      }
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={NOTE_ID} className={FIELD_LABEL_CLASS}>
          {L.statusNote}
        </Label>
        <Textarea
          id={NOTE_ID}
          value={note}
          maxLength={PRINT_METHOD_LIMITS.noteMax}
          rows={2}
          onChange={(event) => setNote(event.target.value)}
          className={`${FORM_TEXTAREA_CLASS} min-h-16 resize-none`}
        />
      </div>
    </ConfirmDialog>
  );
}
