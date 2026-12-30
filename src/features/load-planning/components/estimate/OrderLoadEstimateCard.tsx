"use client";

import { LOAD_ESTIMATE_LABELS, LOAD_ESTIMATE_PERMISSIONS } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { usePermissionChecker } from "@/lib/auth";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { ToneDot } from "@/components/shared/column-helpers";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";

import { useLoadEstimateOrderState } from "../../estimate-queries";

import { LoadEstimateButton } from "./LoadEstimateButton";

import type { ReactNode } from "react";
import type { EstimateOrderLine } from "./EstimatePanel";

const L = LOAD_ESTIMATE_LABELS.orderCard;

export interface OrderLoadEstimateCardProps {
  orderId: string;
  orderNumber: string;
  /** false = đơn chưa release (Đã xác nhận / Đang chờ hàng): ước tính mới gửi kèm kho xuất của đơn. */
  released: boolean;
  lines?: readonly EstimateOrderLine[];
}

/**
 * Lỗi không phải để báo mà để ẩn thẻ: 403 (quản lý kho của kho khác — phạm vi theo kho xuất của đơn) và 409
 * LOAD_ESTIMATE_WAREHOUSE_NOT_CHOSEN (đơn chưa có kho xuất — chưa có gì để ước tính). HOP-DONG-API-1 §E5, W-5.
 */
function hidesCard(error: ApiError | null): boolean {
  return (
    error instanceof ApiError &&
    (error.status === 403 || error.code === "LOAD_ESTIMATE_WAREHOUSE_NOT_CHOSEN")
  );
}

/**
 * Nội dung dòng "Xếp xe" trên trang đơn (HOP-DONG-API-1 §E5): chỉ người có `fulfillment-load-estimates:READ` — không có
 * thì không gọi API, không hiện gì (Sale không cần số xe — KE-HOACH §5.2). Đọc W-5: ước tính hiện hành ở kho xuất hiện tại
 * (mở ngăn kéo xem chi tiết), hoặc ước tính cũ đã hết hiệu lực vì Sale đổi kho (QUYET-DINH B1) kèm "Ước tính lại" cho người
 * có `:CREATE`. UI-only — Backend phải re-check từng lần gọi (quyền + phạm vi kho).
 */
export function OrderLoadEstimateCard({
  orderId,
  orderNumber,
  released,
  lines,
}: OrderLoadEstimateCardProps) {
  const can = usePermissionChecker();
  const canRead = can(LOAD_ESTIMATE_PERMISSIONS.read);
  const canCreate = can(LOAD_ESTIMATE_PERMISSIONS.create);
  const state = useLoadEstimateOrderState(orderId, canRead);
  if (!canRead) return null;
  if (state.isPending)
    return <Skeleton role="status" aria-label={L.loading} className="h-5 w-64" />;
  if (state.isError) {
    if (hidesCard(state.error)) return null;
    return (
      <p role="alert" className="text-danger text-[0.8125rem]">
        {L.loadFailed}{" "}
        <Button
          variant="link"
          size="sm"
          className="h-auto p-0"
          onClick={() => void state.refetch()}
        >
          {L.retry}
        </Button>
      </p>
    );
  }
  const { current, stale, shippingWarehouseId } = state.data;
  // Đơn chưa release: ngăn kéo gửi kèm kho xuất của đơn (BE bắt buộc với đơn CONFIRMED và so với kho xuất hiện tại — W-6)
  const drawerButton = (label?: string) => (
    <LoadEstimateButton
      orderId={orderId}
      orderNumber={orderNumber}
      warehouseId={released ? null : shippingWarehouseId}
      released={released}
      lines={lines}
      label={label}
    />
  );
  if (current)
    return (
      <EstimateLine action={drawerButton()}>
        {L.current(
          current.vehicles.length,
          current.createdAt ? formatDateTime(current.createdAt) : null,
        )}
      </EstimateLine>
    );
  if (stale)
    return (
      <EstimateLine action={canCreate && drawerButton(L.reEstimate)}>
        <ToneDot tone="warning" label={L.stale(stale.warehouseCode, formatDate(stale.createdAt))} />
      </EstimateLine>
    );
  return <EstimateLine action={canCreate && drawerButton()}>{L.none}</EstimateLine>;
}

/** How the estimate stands at the left, its button at the right, as every line of the order's delivery settings. */
function EstimateLine({ action, children }: { action: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
      <div className="min-w-0">{children}</div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
