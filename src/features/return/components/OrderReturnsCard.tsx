"use client";

import { useState } from "react";
import Link from "next/link";
import { useQueries } from "@tanstack/react-query";
import { Plus } from "lucide-react";

import { RETURN_LABELS, RETURN_REASON_LABELS } from "@/constants/labels-return";
import {
  RETURN_LATE_ORDER_STATUSES,
  RETURN_LIMITS,
  RETURN_OPENABLE_IN_DELIVERY_ORDER_STATUSES,
  RETURN_OPENABLE_ORDER_STATUSES,
  RETURN_ROUTES,
  RMA_PERMISSIONS,
} from "@/constants/returns";
import { useCan } from "@/lib/auth/components/Can";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { PanelState } from "@/components/shared/PanelState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { getReturn } from "../api";
import { returnKeys, useOrderReturns } from "../queries";

import { OpenReturnDialog } from "./OpenReturnDialog";
import { CodeLink, ReturnStatusDot, When } from "./primitives";

import type { OpenReturnShipment } from "./OpenReturnShipmentField";

const L = RETURN_LABELS.orderCard;

/** Cùng hình `OrderReturnsSlotProps` của `features/order` (feature không import chéo — khớp theo cấu trúc). */
export interface OrderReturnsCardProps {
  orderId: string;
  orderNumber: string;
  status: string;
  deliveredAt: string | null;
  lines: { lineId: string; sku: string; deliveredQuantity: number; customPrinted: boolean }[];
  /** Lô đã giao (WF-05 TH-1); vắng / rỗng = đơn giao không qua lô. */
  shipments?: OpenReturnShipment[];
  /** Hạn đổi / trả của hợp đồng; null = mặc định (BE `policyOf`). */
  returnWindowDays?: number | null;
}

/**
 * Mở được yêu cầu (BE `ReturnRequest.requireReturnable`): đơn đã giao / đang trả / hoàn tất / đã hoàn tiền; hoặc các lô
 * sau còn đang giao mà đã có ít nhất một lô giao xong (WF-05 TH-1).
 */
const openable = (status: string, deliveredShipments: number) =>
  (RETURN_OPENABLE_ORDER_STATUSES as readonly string[]).includes(status) ||
  (deliveredShipments > 0 &&
    (RETURN_OPENABLE_IN_DELIVERY_ORDER_STATUSES as readonly string[]).includes(status));

/**
 * Thẻ "Trả hàng" trên màn đơn: các yêu cầu của đơn và nút Sale mở thay khách (docs 17 §4.10 bước 37). Không hiện với
 * đơn chưa giao và chưa có yêu cầu nào. Backend phải re-check (`sales-rmas:CREATE`, BR-RMA-001/002).
 */
export function OrderReturnsCard(props: OrderReturnsCardProps) {
  const canRead = useCan(RMA_PERMISSIONS.read);
  const canCreate = useCan(RMA_PERMISSIONS.create);
  const [opening, setOpening] = useState(false);
  const query = useOrderReturns(props.orderId, canRead);
  const rows = query.data?.items ?? [];
  // Chi tiết (có dòng) của các yêu cầu khác — chỉ khi mở form, để tính số còn trả được mỗi dòng
  const details = useQueries({
    queries: rows.map((row) => ({
      queryKey: returnKeys.detail(row.id),
      queryFn: ({ signal }: { signal: AbortSignal }) => getReturn(row.id, signal),
      enabled: opening,
    })),
  });
  const shipments = props.shipments ?? [];
  const canOpen = openable(props.status, shipments.length);
  if (!canRead || (query.isSuccess && !canOpen && rows.length === 0)) return null;
  // Most orders not delivered yet have none: no frame that shows up and goes away again
  if (query.isPending && !canOpen) return <Skeleton className="h-24 w-full" />;

  const loaded = details.flatMap((detail) => (detail.data ? [detail.data] : []));
  const ready = details.every((detail) => !detail.isPending);

  return (
    <DetailPanel
      title={L.title}
      actions={
        <>
          {rows.length > 0 && (
            <Link
              href={`${RETURN_ROUTES.list}?tab=all&q=${encodeURIComponent(props.orderNumber)}`}
              className="text-accent-text text-[0.8125rem] hover:underline"
            >
              {L.viewAll}
            </Link>
          )}
          {canCreate && canOpen && (
            <Button size="sm" variant="outline" onClick={() => setOpening(true)}>
              <Plus className="size-3.5" /> {RETURN_LABELS.actions.openForCustomer}
            </Button>
          )}
        </>
      }
    >
      {rows.length === 0 ? (
        <PanelState
          pending={query.isPending}
          failed={query.isError && L.failed}
          empty={L.none}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <ul className="-my-1.5 divide-y divide-(--table-line) text-[0.8125rem]">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-1.5"
            >
              <CodeLink href={RETURN_ROUTES.detail(row.id)}>{row.rmaNumber}</CodeLink>
              <span className="text-ink-secondary">{RETURN_REASON_LABELS[row.reasonCode]}</span>
              <When iso={row.requestedAt} />
              <ReturnStatusDot status={row.status} />
            </li>
          ))}
        </ul>
      )}
      <OpenReturnDialog
        open={opening && ready}
        orderId={props.orderId}
        orderNumber={props.orderNumber}
        orderLines={props.lines}
        returns={loaded}
        shipments={shipments}
        windowDays={props.returnWindowDays ?? RETURN_LIMITS.windowDays}
        orderDeliveredAt={props.deliveredAt}
        lateByStatus={(RETURN_LATE_ORDER_STATUSES as readonly string[]).includes(props.status)}
        onClose={() => setOpening(false)}
      />
    </DetailPanel>
  );
}
