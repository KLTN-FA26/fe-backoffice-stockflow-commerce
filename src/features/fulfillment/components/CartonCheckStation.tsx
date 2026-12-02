"use client";

import {
  FULFILLMENT_PACKAGE_PERMISSIONS,
  FULFILLMENT_PICK_PERMISSIONS,
  PICK_STATUS,
  UI_LABELS,
  WORKSPACE_PATHS,
} from "@/constants";
import { PACK_SHIPMENT_STATUS } from "@/constants/statuses";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { InWorkspaceWarehouse, useWorkspaceHref } from "@/lib/workspace";
import { cartonCheckAccess } from "@/features/fulfillment/carton-check-lifecycle";
import { useCartonCheckSession } from "@/features/fulfillment/carton-check-queries";
import { useFulfillmentTask } from "@/features/fulfillment/queries";
import { Alert } from "@/components/shared/Alert";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { Button } from "@/components/ui/button";

import { CartonCheckNotices } from "./carton-check/CartonCheckNotices";
import { CartonCheckProfile } from "./carton-check/CartonCheckProfile";
import { CartonCheckStatusCard } from "./carton-check/CartonCheckStatusCard";
import { CartonLinesSection } from "./carton-check/CartonLinesSection";
import { CartonScanSection } from "./carton-check/CartonScanSection";
import { CartonsSection } from "./carton-check/CartonsSection";
import { ShipmentsSection } from "./carton-check/ShipmentsSection";
import { FulfillmentLoadError } from "./FulfillmentLoadError";
import { FulfillmentPermissionGate } from "./FulfillmentPermissionGate";
import { taskCode } from "./primitives";
import { useFulfillmentActor } from "./useFulfillmentActor";

import type { CartonLpnLabelSlot } from "@/features/fulfillment/lpn-label-slot";
import type { PlanLoadSlot } from "@/features/fulfillment/plan-load-slot";

const { common, cartonCheck } = UI_LABELS;

function CartonCheckStationBody({
  id,
  lpnLabelSlot,
  planLoadSlot,
}: {
  id: string;
  lpnLabelSlot?: CartonLpnLabelSlot;
  planLoadSlot?: PlanLoadSlot;
}) {
  const actor = useFulfillmentActor();
  const canRead = actor.can(FULFILLMENT_PACKAGE_PERMISSIONS.read);
  const sessionQuery = useCartonCheckSession(id, { enabled: canRead });
  // Trạng thái lấy hàng tách khỏi phiên: thùng còn ở khu chờ xuất (task STAGED) thì chưa bắt đầu kiểm được
  const taskQuery = useFulfillmentTask(id, {
    enabled: canRead && actor.can(FULFILLMENT_PICK_PERMISSIONS.read),
  });
  const session = sessionQuery.data;
  const listHref = useWorkspaceHref()(WORKSPACE_PATHS.packing);
  useBreadcrumbLabel(
    id,
    session ? (session.orderNumber ?? taskCode(session.taskId, session.taskNumber)) : undefined,
  );

  if (!canRead)
    return <FulfillmentLoadError scope="packing" error={null} kind="no-read" listHref={listHref} />;
  if (sessionQuery.isPending) return <PageSkeleton variant="detail" />;
  if (sessionQuery.isError && !session) {
    return (
      <FulfillmentLoadError
        scope="packing"
        error={sessionQuery.error}
        onRetry={() => void sessionQuery.refetch()}
        listHref={listHref}
      />
    );
  }
  if (!session) return <PageSkeleton variant="detail" />;

  const access = cartonCheckAccess(session, actor);
  const task = taskQuery.data;
  // Chưa lấy hàng xong thì chưa bắt đầu được (BE `PACKING_NOT_READY`) — chỉ biết khi đọc được task
  const waitingPick = access.canStart && !!task && task.pickStatus !== PICK_STATUS.PICKED;

  return (
    // Giao diện kiểu Vercel như chi tiết sản phẩm (globals.css `.surface-soft`); số đơn là h1 của ObjectHeader.
    // Phiên của kho khác kho trên URL → chuyển sang đúng kho (spec 2026-11-22 §2)
    <InWorkspaceWarehouse warehouseId={session.warehouseId} path={WORKSPACE_PATHS.packingTask(id)}>
      <div className="surface-soft surface-compact">
        {/* Object page ERP (B10–B11): đầu trang + khung hồ sơ, rồi vùng làm việc (quét, bảng thùng, thao tác) */}
        <CartonCheckProfile session={session} access={access} />
        {sessionQuery.isError && (
          <Alert tone="warning" className="mb-3 print:hidden">
            {cartonCheck.notice.refetchFailed}{" "}
            <Button
              variant="link"
              size="sm"
              className="h-auto p-0"
              onClick={() => void sessionQuery.refetch()}
            >
              {common.retry}
            </Button>
          </Alert>
        )}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-5">
            <CartonCheckNotices session={session} access={access} waitingPick={waitingPick} />
            {/* Ô quét lên trên bảng dòng: trên máy tính bảng không phải cuộn qua bảng mới thấy chỗ quét (S01-12) */}
            {access.canWork && <CartonScanSection session={session} />}
            <CartonLinesSection session={session} />
            <CartonsSection session={session} access={access} lpnLabelSlot={lpnLabelSlot} />
            <ShipmentsSection session={session} />
            {/* WF-04 #8: còn lô chờ xuất chưa vào kế hoạch → nút lập kế hoạch xếp xe luôn có ở đây (chỗ ghép lọc lô chưa vào kế hoạch) */}
            {session.warehouseId &&
              planLoadSlot?.({
                warehouseId: session.warehouseId,
                shipments: session.shipments.filter(
                  (shipment) => shipment.status === PACK_SHIPMENT_STATUS.READY_TO_DISPATCH,
                ),
              })}
          </div>
          {/* Màn hẹp (một cột): thẻ trạng thái + nút Bắt đầu / Hoàn tất lên đầu, không nằm cuối trang (S01-12) */}
          <div className="order-first space-y-5 xl:order-none">
            <CartonCheckStatusCard
              session={session}
              access={access}
              actor={actor}
              waitingPick={waitingPick}
              task={task}
            />
          </div>
        </div>
      </div>
    </InWorkspaceWarehouse>
  );
}

/**
 * Trạm kiểm thùng & dán nhãn giao hàng của một task (BE 4C-6, docs 08): bắt đầu phiên, quét LPN từng thùng, dán nhãn và
 * in PDF nhãn giao hàng, in lại nhãn, loại thùng hư hỏng và hoàn tất thành shipment (đủ thùng hoặc giao một phần).
 * `lpnLabelSlot`: hộp thoại in lại nhãn LPN của thùng (docs 08 §6); `planLoadSlot`: nút lập kế hoạch xếp xe cho lô chờ
 * xuất chưa vào kế hoạch (WF-04 #8) — cả hai do chỗ ghép truyền vào.
 */
export function CartonCheckStation({
  id,
  lpnLabelSlot,
  planLoadSlot,
}: {
  id: string;
  lpnLabelSlot?: CartonLpnLabelSlot;
  planLoadSlot?: PlanLoadSlot;
}) {
  return (
    <FulfillmentPermissionGate
      scope="packing"
      permissions={[FULFILLMENT_PACKAGE_PERMISSIONS.viewPage]}
    >
      <CartonCheckStationBody id={id} lpnLabelSlot={lpnLabelSlot} planLoadSlot={planLoadSlot} />
    </FulfillmentPermissionGate>
  );
}
