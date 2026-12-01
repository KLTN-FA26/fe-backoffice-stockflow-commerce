"use client";

import { XCircle } from "lucide-react";

import { DELIVERY_FAILURE_LABELS, REDELIVERY_LABELS } from "@/constants";

import { FormDialog } from "@/components/shared/FormDialog";
import { Button } from "@/components/ui/button";

import { useCancelUndelivered } from "../../delivery-failure-mutations";
import { DANGER_OUTLINE_BUTTON } from "../button-styles";
import { usePendingSafeDialog } from "../usePendingSafeDialog";

import { CancelForm } from "./CancelUndeliveredForm";

import type { CancelTarget } from "./CancelUndeliveredForm";

const L = DELIVERY_FAILURE_LABELS.cancel;

export type { CancelTarget };

/**
 * "Chấm dứt phần chưa giao" (§2.C'; docs 17 §4.15 bước 66): đóng TOÀN BỘ phần chưa giao của đơn, mọi ca chưa đóng chuyển
 * `CANCELLED`; phí huỷ đã thoả thuận (tuỳ chọn, 0 thì không gửi). Bản ghi `OPEN` lạc → "Đóng bản ghi": chỉ đóng bản ghi đó,
 * không căn cứ, không phí. Không hoàn tác được. UI-only — Backend phải re-check (`sales-order-cancellations:UPDATE`,
 * DELIVERY_FAILURE_REST_NOT_CLOSABLE).
 */
export function CancelUndeliveredAction({
  target,
  compact = false,
}: {
  target: CancelTarget;
  compact?: boolean;
}) {
  const mutation = useCancelUndelivered();
  const dialog = usePendingSafeDialog(mutation.isPending);
  const label = target.context.strayRecord ? REDELIVERY_LABELS.actions.closeRecord : L.button;
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={`${DANGER_OUTLINE_BUTTON} ${compact ? "" : "w-full"}`}
        aria-label={compact ? `${label} đơn ${target.orderNumber}` : undefined}
        onClick={dialog.show}
      >
        <XCircle className="size-3.5" aria-hidden="true" /> {label}
      </Button>
      <FormDialog
        open={dialog.open}
        onOpenChange={dialog.onOpenChange}
        className="sm:max-w-[600px]"
      >
        <CancelForm target={target} mutation={mutation} onClose={dialog.close} />
      </FormDialog>
    </>
  );
}
