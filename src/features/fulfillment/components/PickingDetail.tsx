"use client";

import { FULFILLMENT_PICK_PERMISSIONS, PICK_STATUS, WORKSPACE_PATHS } from "@/constants";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { InWorkspaceWarehouse, useWorkspaceHref } from "@/lib/workspace";
import { useFulfillmentTask } from "@/features/fulfillment/queries";
import { BackToOrderButton } from "@/components/backoffice/BackToOrder";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { TaskHeader, TaskProfile } from "./detail/TaskInfo";
import { FulfillmentLoadError } from "./FulfillmentLoadError";
import { FulfillmentPermissionGate } from "./FulfillmentPermissionGate";
import { PickCartonSummary } from "./picking/PickCartonSummary";
import { PickingWorkArea } from "./picking/PickingWorkArea";
import { PickSheetButton } from "./picking/PickSheetButton";
import { taskCode } from "./primitives";
import { useFulfillmentActor } from "./useFulfillmentActor";

import type { PickRouteMapSlot } from "./picking/PickRouteSection";

function PickingDetailBody({ id, routeMap }: { id: string; routeMap?: PickRouteMapSlot }) {
  const actor = useFulfillmentActor();
  const canRead = actor.can(FULFILLMENT_PICK_PERMISSIONS.read);
  const query = useFulfillmentTask(id, { enabled: canRead });
  const listHref = useWorkspaceHref()(WORKSPACE_PATHS.picking);
  // Breadcrumb hiện mã rút gọn thay vì UUID đầy đủ
  useBreadcrumbLabel(
    id,
    query.data ? taskCode(query.data.taskId, query.data.taskNumber) : undefined,
  );

  if (!canRead)
    return <FulfillmentLoadError scope="picking" error={null} kind="no-read" listHref={listHref} />;
  if (query.isPending) return <PageSkeleton variant="detail" />;
  if (query.isError) {
    return (
      <FulfillmentLoadError
        scope="picking"
        error={query.error}
        onRetry={() => void query.refetch()}
        listHref={listHref}
      />
    );
  }
  const task = query.data;
  const orderNumber = task.orderNumber ?? undefined;

  return (
    // Giao diện kiểu Vercel như chi tiết sản phẩm (globals.css `.surface-soft`); mã task là h1 của ObjectHeader.
    // Task của kho khác kho trên URL → chuyển sang đúng kho, không hiện dưới kho sai (spec 2026-11-22 §2)
    <InWorkspaceWarehouse warehouseId={task.warehouseId} path={WORKSPACE_PATHS.pickingTask(id)}>
      <div className="surface-soft surface-compact">
        {/* Màn làm việc của người lấy hàng: đầu trang (In phiếu; tiến độ nằm ở bảng dòng) → khung hồ sơ (gộp số thùng theo SKU) →
            bảng chọn thùng, hoặc lộ trình + thẻ quét khi đang đi một lượt */}
        {/* Lấy hàng xong → "Về đơn SO-…" luôn ở đầu trang (WEB-BACK-0303): người dùng tự quay lại đơn, không tự chuyển trang */}
        <TaskHeader
          task={task}
          actor={actor}
          orderNumber={orderNumber}
          actions={
            <>
              {task.pickStatus === PICK_STATUS.PICKED && (
                <BackToOrderButton orderId={task.orderId} orderNumber={orderNumber} />
              )}
              <PickSheetButton taskId={task.taskId} />
            </>
          }
        />
        <PickingWorkArea
          task={task}
          actor={actor}
          routeMap={routeMap}
          info={(lines) => (
            <TaskProfile
              task={task}
              actor={actor}
              orderNumber={orderNumber}
              summary={<PickCartonSummary task={task} lines={lines} />}
            />
          )}
        />
      </div>
    </InWorkspaceWarehouse>
  );
}

/**
 * Chi tiết lấy hàng của một task: xác nhận từng dòng, bắt đầu / hoàn tất lấy hàng, gán lại. `routeMap`: bản đồ lộ trình
 * do trang ghép từ feature bản đồ kho (feature này không import feature khác).
 */
export function PickingDetail({ id, routeMap }: { id: string; routeMap?: PickRouteMapSlot }) {
  return (
    <FulfillmentPermissionGate
      scope="picking"
      permissions={[FULFILLMENT_PICK_PERMISSIONS.viewPage]}
    >
      <PickingDetailBody id={id} routeMap={routeMap} />
    </FulfillmentPermissionGate>
  );
}
