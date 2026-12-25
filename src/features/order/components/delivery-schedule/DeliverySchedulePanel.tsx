"use client";

import {
  DELIVERY_SCHEDULE_LABELS as L,
  ORDER_DELIVERY_BATCH_PERMISSIONS,
  ORDER_PERMISSIONS,
  SALES_CONTRACT_PERMISSIONS,
} from "@/constants";
import { HANDOVER_GRANT_MAX_PAGE_SIZE, PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";
import { liveGrantOf, useHandoverGrants } from "@/lib/references/handover-grants";
import { CodeText } from "@/components/shared/CodeText";

import { ridersOfBatch } from "../../delivery-failure-display";
import { mayHaveDeliveryFailures } from "../../delivery-failure-lifecycle";
import { useOrderDeliveryFailures } from "../../delivery-failure-queries";
import { isWindowMovable } from "../../delivery-window-rules";
import { useDeliverySchedule } from "../../queries";

import { DeliveryBatchRow } from "./DeliveryBatchRow";
import { DeliveryWindowAction } from "./DeliveryWindowAction";
import { HandoverGrantAction } from "./HandoverGrantAction";

import type { PermissionCode } from "@/lib/auth";
import type { OrderBatchFlowSlot } from "../../flow-slot";
import type { Order } from "../../types";

interface DeliverySchedulePanelProps {
  order: Pick<Order, "orderId" | "orderNumber" | "status" | "shipments" | "holdReason">;
  can: (code: PermissionCode) => boolean;
  /** Liên kết của đợt (chuyến xe / lô giao / kế hoạch) — nút split ở đầu thẻ đợt. */
  batchFlowSlot?: OrderBatchFlowSlot;
}

const SECTION =
  "border-border-default bg-bg-surface rounded-[var(--card-radius)] border p-[var(--card-pad)] shadow-(--card-shadow)";

/** Một trang lớn nhất BE cho (200): đủ mọi đợt của một đơn, kể cả các lần đã huỷ. */
const GRANTS_PER_ORDER = HANDOVER_GRANT_MAX_PAGE_SIZE;

/**
 * Lịch giao của đơn (docs 17 §4.5, §5.5): các đợt giao với cửa sổ hiệu lực (kèm cửa sổ hợp đồng + lịch sử khi đã dời),
 * trạng thái từng đợt, thùng theo SKU; Sale dời cửa sổ giao từng đợt (BR-28). Đọc cần `sales-order-delivery-batches:READ`
 * (BE PR #317: cả quản lý kho release) nên không có quyền thì không gọi API và không hiện panel; đơn không có lịch giao (không hợp đồng
 * ký) cũng không hiện. UI-only — Backend phải re-check (@RequiresPermission sales-order-delivery-batches:READ / sales-contracts:UPDATE).
 * K5: đợt đang chặn vì tiền trước giao → Sale "Cho giao trước" (lý do bắt buộc); nhật ký cho phép đọc bằng
 * `payment-installments:READ` (Sale, Kế toán có), không đọc được thì không có chip.
 */
export function DeliverySchedulePanel({ order, can, batchFlowSlot }: DeliverySchedulePanelProps) {
  const canRead = can(ORDER_DELIVERY_BATCH_PERMISSIONS.read);
  const canMove = can(SALES_CONTRACT_PERMISSIONS.update);
  const query = useDeliverySchedule(order.orderId, { enabled: canRead });
  const grants = useHandoverGrants(
    { orderId: order.orderId, page: 0, size: GRANTS_PER_ORDER },
    canRead && can(PAYMENT_INSTALLMENT_PERMISSIONS.read),
  );
  // D58: hàng hoàn giao kèm đợt sau → ghi trên đợt đó (§2.E mục 5); chỉ tải ca khi đơn có thể có hàng hoàn
  const failures = useOrderDeliveryFailures(order.orderId, {
    enabled: canRead && can(ORDER_PERMISSIONS.read) && mayHaveDeliveryFailures(order),
  });
  if (!canRead || query.isPending) return null;
  if (query.isError) {
    return (
      <section aria-label={L.title} className={SECTION}>
        <h2 className="text-ink-primary mb-2 text-sm font-semibold">{L.title}</h2>
        <p className="text-ink-tertiary text-xs">{L.failed}</p>
      </section>
    );
  }
  const { batches, contractNumber } = query.data;
  if (batches.length === 0) return null;
  const ordered = [...batches].sort((a, b) => a.seq - b.seq);
  return (
    <section aria-label={L.title} className={SECTION}>
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-ink-primary text-sm font-semibold">{L.title}</h2>
        {contractNumber && (
          <span className="text-ink-tertiary text-xs">
            <CodeText>{L.contract(contractNumber)}</CodeText>
          </span>
        )}
      </div>
      <ul className="divide-border-default divide-y">
        {ordered.map((batch) => {
          const movable = isWindowMovable(batch);
          const grant = liveGrantOf(
            grants.data?.items,
            batch.batchId,
            batch.payment?.handoverGrantId,
          );
          return (
            <DeliveryBatchRow
              key={batch.batchId}
              batch={batch}
              riders={ridersOfBatch(failures.data ?? [], batch.batchId)}
              action={
                <>
                  <HandoverGrantAction
                    orderId={order.orderId}
                    batch={batch}
                    grant={grant}
                    granted={batch.payment?.handoverGranted === true}
                    grantable={batch.payment?.handoverGrantable === true}
                    open={movable}
                    canUpdate={canMove}
                  />
                  {canMove && movable ? (
                    <DeliveryWindowAction order={order} batch={batch} batches={ordered} />
                  ) : null}
                </>
              }
              flow={batchFlowSlot?.({
                orderId: order.orderId,
                status: order.status,
                batchId: batch.batchId,
                batchSeq: batch.seq,
              })}
              lockedHint={canMove && !movable ? L.lockedHint : null}
            />
          );
        })}
      </ul>
      {!canMove && <p className="text-ink-tertiary mt-3 text-xs">{L.readOnly}</p>}
    </section>
  );
}
