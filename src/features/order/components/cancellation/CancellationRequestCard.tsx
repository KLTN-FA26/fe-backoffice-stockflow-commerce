"use client";

import {
  CANCELLATION_REQUEST_LABELS,
  CANCELLATION_REQUEST_PERMISSIONS,
  PAGE_SIZE,
  PAYMENT_REFUND_PERMISSIONS,
} from "@/constants";

import { DetailPanel } from "@/components/shared/DetailPanel";
import { PanelState } from "@/components/shared/PanelState";
import { Skeleton } from "@/components/ui/skeleton";

import { allowedCancellationRequestActions } from "../../cancellation-request-lifecycle";
import { useCancellationRequests } from "../../queries";

import { CancellationApproveAction, CancellationRejectAction } from "./CancellationDecisionActions";
import { CancellationRequestSummary } from "./CancellationRequestSummary";
import { CancellationSettlementPanel } from "./CancellationSettlementPanel";

import type { PermissionCode } from "@/lib/auth";
import type { Order } from "../../types";

const L = CANCELLATION_REQUEST_LABELS.card;

interface CancellationRequestCardProps {
  order: Pick<Order, "orderId" | "orderNumber" | "status" | "currency" | "cancellation">;
  can: (code: PermissionCode) => boolean;
}

/**
 * Yêu cầu huỷ của khách cho đơn này (docs 17 §4.8 bước 28, §5.4): yêu cầu đang chờ có nút Duyệt / Từ chối (Sale) trên thanh
 * tiêu đề, các yêu cầu đã quyết hiện kèm ghi chú; đơn đã duyệt huỷ hiện kết quả tất toán BE tính. Chỉ hiện với người có
 * `sales-order-cancellations:READ` và khi đơn CÓ yêu cầu (không chiếm chỗ ở đơn khách chưa yêu cầu huỷ). UI-only — Backend
 * phải re-check (@RequiresPermission READ / UPDATE). What the order's own block above (`OrderCancellationPanel`) says about
 * the approved request is not said again here.
 */
export function CancellationRequestCard({ order, can }: CancellationRequestCardProps) {
  const canRead = can(CANCELLATION_REQUEST_PERMISSIONS.read);
  const query = useCancellationRequests(
    { orderId: order.orderId, size: PAGE_SIZE.sm },
    { enabled: canRead },
  );
  if (!canRead) return null;
  if (query.isPending) return <Skeleton className="h-24 w-full" />;
  if (query.isError) {
    return (
      <DetailPanel title={L.title}>
        <PanelState failed={L.failed} empty={null} onRetry={() => void query.refetch()} />
      </DetailPanel>
    );
  }
  const requests = query.data.items;
  if (requests.length === 0) return null;
  const canReadSettlement = can(PAYMENT_REFUND_PERMISSIONS.read);
  const isApproved = (request: (typeof requests)[number]) => request.status === "APPROVED";
  // One request waits at a time (BE), so its two buttons belong to the panel's title bar
  const pending = requests.find(
    (request) => allowedCancellationRequestActions(request.status, can).length > 0,
  );
  const decision = pending && {
    orderId: order.orderId,
    orderNumber: order.orderNumber,
    requestId: pending.requestId,
  };
  return (
    // Đích của `ADMIN_ROUTES.orders.cancellationRequest` (hàng đợi yêu cầu huỷ mở dòng → thẻ này)
    <DetailPanel
      id="cancellation-request"
      title={L.title}
      actions={
        decision && (
          <>
            <CancellationApproveAction
              {...decision}
              facts={{ ...pending, currency: order.currency }}
            />
            <CancellationRejectAction {...decision} />
          </>
        )
      }
    >
      <ul className="divide-y divide-(--table-line)">
        {requests.map((request) => (
          <li key={request.requestId} className="py-4 first:pt-0 last:pb-0">
            <CancellationRequestSummary
              request={request}
              reasonSaid={isApproved(request) && !!order.cancellation}
              feeSaid={isApproved(request) && canReadSettlement}
            />
          </li>
        ))}
      </ul>
      {requests.some(isApproved) && (
        <CancellationSettlementPanel
          orderId={order.orderId}
          currency={order.currency}
          enabled={canReadSettlement}
          feeExplained={!!order.cancellation?.feeReason}
        />
      )}
    </DetailPanel>
  );
}
