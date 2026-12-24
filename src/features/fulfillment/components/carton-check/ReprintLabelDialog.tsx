"use client";

import { useState } from "react";

import { CARTON_LABEL_REPRINT_REASONS, UI_LABELS } from "@/constants";
import { openPendingTab } from "@/lib/files/open-blob";
import { cartonCheckErrorMessage } from "@/features/fulfillment/carton-check-errors";
import { useReprintCartonLabel } from "@/features/fulfillment/carton-check-mutations";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { Label } from "@/components/ui/label";

import type { PendingTab } from "@/lib/files/open-blob";
import type {
  Carton,
  CartonCheckSession,
  CartonLabelReprintReason,
} from "@/features/fulfillment/carton-check-types";

/** Giá trị "không ghi lý do" của ô chọn (Select không nhận chuỗi rỗng). */
const NO_REASON = "none";

const R = UI_LABELS.cartonCheck.reprint;

/**
 * In lại nhãn rách / mất (docs 08 §4.3 bước 7, BR-08): phiên bản nhãn +1, nhãn cũ vô hiệu. Gửi `fromVersion` = phiên
 * bản đang dán nên bấm lại sau lỗi mạng không tạo thêm một phiên bản. Xong thì mở luôn PDF nhãn mới ở tab mới.
 */
export function ReprintLabelDialog({
  session,
  carton,
  onClose,
  onReprinted,
}: {
  session: CartonCheckSession;
  carton: Carton;
  onClose: () => void;
  /** Đã in lại: `tab` là tab mới mở sẵn lúc bấm, để mở PDF nhãn mới ở đó (anh chốt 05/12/2026). */
  onReprinted: (lpn: string, tab: PendingTab) => void;
}) {
  const reprint = useReprintCartonLabel();
  const [serverError, setServerError] = useState<string | null>(null);
  const [reason, setReason] = useState<CartonLabelReprintReason | typeof NO_REASON>(NO_REASON);

  const submit = () => {
    setServerError(null);
    // Tab mở ngay lúc bấm: sau khi chờ BE trình duyệt không cho mở tab mới nữa
    const tab = openPendingTab();
    reprint.mutate(
      {
        taskId: session.taskId,
        lpn: carton.lpn,
        fromVersion: carton.labelVersion,
        reason: reason === NO_REASON ? undefined : reason,
      },
      {
        onSuccess: () => onReprinted(carton.lpn, tab),
        onError: (error) => {
          tab.close();
          setServerError(
            cartonCheckErrorMessage(error, {
              context: "reprint",
              starterName: session.startedByName,
            }),
          );
        },
      },
    );
  };

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()}>
      <FormDialogBody
        title={R.title(carton.lpn)}
        description={R.description(carton.labelVersion)}
        submitLabel={R.submit}
        canSubmit
        isPending={reprint.isPending}
        error={serverError}
        onSubmit={submit}
        onCancel={onClose}
      >
        <div className="space-y-1">
          <Label htmlFor="reprint-reason" className={FIELD_LABEL_CLASS}>
            {R.reasonLabel}
          </Label>
          <Select
            value={reason}
            onValueChange={(value) =>
              setReason(CARTON_LABEL_REPRINT_REASONS.find((known) => known === value) ?? NO_REASON)
            }
          >
            <SelectTrigger id="reprint-reason" className={FORM_SELECT_CLASS}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_REASON}>{R.reasonNone}</SelectItem>
              {CARTON_LABEL_REPRINT_REASONS.map((value) => (
                <SelectItem key={value} value={value}>
                  {R.reasons[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-ink-tertiary text-xs">{R.reasonNote}</p>
        </div>
      </FormDialogBody>
    </FormDialog>
  );
}
