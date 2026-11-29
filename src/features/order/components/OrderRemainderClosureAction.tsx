"use client";

import { Scissors } from "lucide-react";

import {
  ORDER_ACTION_LABELS,
  ORDER_LIMITS,
  ORDER_REMAINDER_CLOSURE_LABELS,
  ORDER_PERMISSIONS,
  ORDER_REMAINDER_CLOSURE_REASONS,
  SHORTAGE_LABELS,
} from "@/constants";
import { ActionTrigger } from "@/components/shared/ObjectActions";

import { remainderClosureSchema } from "../input-schemas";
import { useCloseOrderRemainder } from "../mutations";
import { useShortagePreview } from "../shortage-card-queries";
import { closeRestWaitsForCheck } from "../shortage-card-lifecycle";

import { OrderReasonDialog } from "./OrderReasonDialog";
import { RemainderFeeFields } from "./RemainderFeeFields";
import { useAgreedFeeFields } from "./useAgreedFeeFields";
import { toReasonOptions, useOrderActionDialog } from "./useOrderActionDialog";

import type { PermissionCode } from "@/lib/auth";
import type { Order } from "../types";

type ActionOrder = Pick<Order, "orderId" | "orderNumber">;

export function OrderRemainderClosureAction({
  order,
  can,
}: {
  order: ActionOrder;
  can: (code: PermissionCode) => boolean;
}) {
  // UNH-CR-ORDER: chờ Kho kiểm xong như bước đóng trên thẻ (cùng query với khối "Thiếu thùng", dùng chung cache)
  const preview = useShortagePreview(order.orderId, { enabled: can(ORDER_PERMISSIONS.read) });
  const waiting = closeRestWaitsForCheck(preview.data);
  const dialog = useOrderActionDialog("remainderClosure");
  const { mutate, isPending } = useCloseOrderRemainder(dialog.hookOptions);
  // Phí đã thoả thuận (BE PR #150): tuỳ chọn; giữ trạng thái ở đây để hộp thoại gộp vào input trước khi validate
  const fee = useAgreedFeeFields();
  const labels = ORDER_ACTION_LABELS.remainderClosure;
  return (
    <>
      <ActionTrigger
        icon={Scissors}
        label={labels.button}
        danger
        disabled={waiting}
        title={waiting ? SHORTAGE_LABELS.closeRestWaitingCheck : undefined}
        onClick={() => {
          fee.reset();
          dialog.show();
        }}
      />
      {waiting && (
        <p className="text-ink-secondary px-2 text-xs">{SHORTAGE_LABELS.closeRestWaitingCheck}</p>
      )}
      {dialog.open && (
        <OrderReasonDialog
          title={labels.title}
          description={`${labels.description} (${order.orderNumber})`}
          submitLabel={labels.submit}
          reasonLabel={labels.reasonLabel}
          reasons={toReasonOptions(ORDER_REMAINDER_CLOSURE_REASONS, ORDER_REMAINDER_CLOSURE_LABELS)}
          noteLabel={labels.noteLabel}
          noteMax={ORDER_LIMITS.remainderClosureNoteMax}
          schema={remainderClosureSchema}
          extra={{
            values: fee.values,
            canSubmit: fee.canSubmit,
            render: (errors) => <RemainderFeeFields fee={fee} errors={errors} />,
          }}
          isPending={isPending}
          error={dialog.error}
          onSubmit={(values) => dialog.submit(mutate, { id: order.orderId, ...values })}
          onClose={dialog.close}
        />
      )}
    </>
  );
}
