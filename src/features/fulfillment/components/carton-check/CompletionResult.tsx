"use client";

import Link from "next/link";

import { ADMIN_ROUTES, LOAD_PLAN_PERMISSIONS, PACK_STATUS, UI_LABELS } from "@/constants";
import { useCan } from "@/lib/auth";
import { formatMoney } from "@/lib/format/money";
import { BackToOrderButton } from "@/components/backoffice/BackToOrder";
import { Alert } from "@/components/shared/Alert";
import { Button } from "@/components/ui/button";

import { MONO } from "../primitives";
import { PaymentDueLink } from "./PaymentDueLink";

import type { CartonCheckSession } from "@/features/fulfillment/carton-check-types";
import type { FulfillmentTask } from "@/features/fulfillment/types";

const C = UI_LABELS.cartonCheck.complete;
const N = UI_LABELS.cartonCheck.notice;

/**
 * Kết quả sau khi hoàn tất: shipment vừa tạo, kèm cảnh báo thu tiền. `paymentDue` của câu trả lời hoàn tất chỉ là cảnh
 * báo (docs 08 §4.4 bước 9, BR-11): hoàn tất vẫn thành công, bàn giao mới bị chặn tới khi đợt BEFORE_DELIVERY đã thu.
 */
export function CompletionResult({
  session,
  task,
}: {
  session: CartonCheckSession;
  task: FulfillmentTask;
}) {
  const shipment = session.shipments.find((candidate) => candidate.shipmentId === task.shipmentId);
  const due = task.paymentDue;
  // Việc kế tiếp của lô vừa tạo là lập kế hoạch xếp xe (docs 09) — người có quyền lập đi tiếp một chạm.
  // UI-only — Backend phải re-check (fulfillment-load-plans:CREATE)
  const canPlan = useCan(LOAD_PLAN_PERMISSIONS.create) && !!shipment;
  return (
    <div className="space-y-3">
      <Alert tone="info" title={C.resultTitle}>
        {shipment ? (
          <>
            <span className={MONO}>{shipment.code}</span> · {C.resultCartons(shipment.packageCount)}
            .{" "}
          </>
        ) : (
          <>{C.resultLoading} </>
        )}
        {task.packStatus === PACK_STATUS.COMPLETED ? C.resultFull : C.resultPartial}
      </Alert>
      {/* Một nút nền đậm: người lập được kế hoạch xếp xe thì đó là việc kế tiếp, "Về đơn" thành nút viền */}
      <div className="surface-soft surface-compact flex flex-wrap items-center gap-2">
        {canPlan && (
          <Button
            asChild
            size="sm"
            className="h-(--action-h) rounded-(--action-radius) px-(--action-px)"
          >
            <Link
              href={
                session.warehouseId
                  ? ADMIN_ROUTES.loadPlans.createFor(session.warehouseId, shipment.shipmentId)
                  : ADMIN_ROUTES.loadPlans.create
              }
            >
              {C.planLoad}
            </Link>
          </Button>
        )}
        {/* Kiểm thùng xong (đơn PACKED) → về đơn để làm bước kế tiếp, không tự chuyển trang (WEB-BACK-0303) */}
        <BackToOrderButton
          orderId={session.orderId}
          orderNumber={session.orderNumber}
          quiet={canPlan}
        />
      </div>
      {due && due.amountDueBeforeHandover > 0 && (
        <Alert tone="warning" title={N.paymentTitle}>
          {N.paymentDescription(formatMoney(due.amountDueBeforeHandover, due.currency))}
          <PaymentDueLink orderId={session.orderId} />
        </Alert>
      )}
    </div>
  );
}
