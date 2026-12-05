"use client";

import { useState } from "react";
import { PlayCircle } from "lucide-react";

import { UI_LABELS } from "@/constants";
import { cartonCheckErrorMessage } from "@/features/fulfillment/carton-check-errors";
import { useStartCartonCheck } from "@/features/fulfillment/carton-check-mutations";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";

import type { CartonCheckSession } from "@/features/fulfillment/carton-check-types";

/** Người được gán lấy hàng của nhiệm vụ khác người đang bấm → hộp hỏi lại (WF-04 #6); `null` = không cần hỏi. */
export interface StartCheckAssignee {
  label: string;
}

/** Nút cấp phiên của cột trạng thái: cao bằng nhau, rộng hết cột. */
export const CARTON_CHECK_BUTTON = "h-(--action-h) w-full rounded-(--action-radius)";

/**
 * Bắt đầu kiểm thùng (`packing-start`); người khác bắt đầu trước thì câu báo nêu tên người đó. Khi người bấm không phải
 * người được gán lấy hàng của nhiệm vụ (`otherAssignee`), hỏi lại một lần trước khi gọi — không chặn (docs 08 BR-06: quản lý
 * kho làm thay được).
 */
export function StartCheckButton({
  session,
  otherAssignee = null,
  onStarted,
  className = CARTON_CHECK_BUTTON,
}: {
  session: CartonCheckSession;
  /** Cỡ nút: mặc định rộng hết cột; ở góc phải trên thì cao bằng nút thao tác. */
  className?: string;
  otherAssignee?: StartCheckAssignee | null;
  /** Phiên vừa bắt đầu — màn trạm phát nhãn và mở hộp in (anh chốt 02/12: in khi bắt đầu phiên). */
  onStarted?: () => void;
}) {
  const start = useStartCartonCheck();
  const [asking, setAsking] = useState(false);
  const run = () =>
    start.mutate(session.taskId, {
      onSuccess: () => onStarted?.(),
      onError: (error) =>
        toast.error(cartonCheckErrorMessage(error, { starterName: session.startedByName })),
    });
  return (
    <>
      <Button
        type="button"
        size="sm"
        disabled={start.isPending}
        onClick={() => (otherAssignee ? setAsking(true) : run())}
        className={className}
      >
        <PlayCircle className="size-3.5" /> {UI_LABELS.cartonCheck.action.start}
      </Button>
      {otherAssignee && (
        <ConfirmDialog
          open={asking}
          onOpenChange={setAsking}
          variant="default"
          title={UI_LABELS.cartonCheck.startConfirm.title}
          description={UI_LABELS.cartonCheck.startConfirm.description(otherAssignee.label)}
          confirmLabel={UI_LABELS.cartonCheck.startConfirm.confirm}
          cancelLabel={UI_LABELS.cartonCheck.startConfirm.cancel}
          onConfirm={run}
        />
      )}
    </>
  );
}
