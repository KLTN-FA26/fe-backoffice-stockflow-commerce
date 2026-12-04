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
import { CartonTryScanCard } from "./carton-check/CartonTryScanCard";
import { CartonsSection } from "./carton-check/CartonsSection";
import { ShipmentsSection } from "./carton-check/ShipmentsSection";
import { ShippingLabelsDialog } from "./carton-check/ShippingLabelsDialog";
import { useLabelPrint } from "./carton-check/useLabelPrint";
import { FulfillmentLoadError } from "./FulfillmentLoadError";
import { FulfillmentPermissionGate } from "./FulfillmentPermissionGate";
import { taskCode } from "./primitives";
import { useFulfillmentActor } from "./useFulfillmentActor";

import type { CartonCheckSession } from "@/features/fulfillment/carton-check-types";
import type { FulfillmentActor } from "@/features/fulfillment/lifecycle";
import type { FulfillmentTask } from "@/features/fulfillment/types";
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

  return (
    <CartonCheckStationReady
      session={session}
      actor={actor}
      task={taskQuery.data}
      sessionError={sessionQuery.isError}
      onRefetch={() => void sessionQuery.refetch()}
      lpnLabelSlot={lpnLabelSlot}
      planLoadSlot={planLoadSlot}
      id={id}
    />
  );
}

function CartonCheckStationReady({
  id,
  session,
  actor,
  task,
  sessionError,
  onRefetch,
  lpnLabelSlot,
  planLoadSlot,
}: {
  id: string;
  session: CartonCheckSession;
  actor: FulfillmentActor;
  task: FulfillmentTask | undefined;
  sessionError: boolean;
  onRefetch: () => void;
  lpnLabelSlot?: CartonLpnLabelSlot;
  planLoadSlot?: PlanLoadSlot;
}) {
  const labelPrint = useLabelPrint(session);
  const access = cartonCheckAccess(session, actor);
  // Chưa lấy hàng xong thì chưa bắt đầu được (BE `PACKING_NOT_READY`) — chỉ biết khi đọc được task
  const waitingPick = access.canStart && !!task && task.pickStatus !== PICK_STATUS.PICKED;

  return (
    // Giao diện kiểu Vercel như chi tiết sản phẩm (globals.css `.surface-soft`); số đơn là h1 của ObjectHeader.
    // Phiên của kho khác kho trên URL → chuyển sang đúng kho (spec 2026-11-22 §2)
    <InWorkspaceWarehouse warehouseId={session.warehouseId} path={WORKSPACE_PATHS.packingTask(id)}>
      <div className="surface-soft surface-compact">
        {/* Object page ERP (B10–B11): đầu trang + khung hồ sơ, rồi vùng làm việc (thử quét, bảng thùng, thao tác) */}
        <CartonCheckProfile session={session} access={access} />
        {sessionError && (
          <Alert tone="warning" className="mb-3 print:hidden">
            {cartonCheck.notice.refetchFailed}{" "}
            <Button variant="link" size="sm" className="h-auto p-0" onClick={() => onRefetch()}>
              {common.retry}
            </Button>
          </Alert>
        )}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-5">
            <CartonCheckNotices session={session} access={access} waitingPick={waitingPick} />
            <CartonLinesSection session={session} />
            <CartonsSection
              session={session}
              access={access}
              labelPrint={labelPrint}
              lpnLabelSlot={lpnLabelSlot}
            />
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
          {/* Giống màn lấy hàng (PickingWorkArea): ô Thử quét + thẻ trạng thái nằm cột phải. Màn hẹp (một cột) lên đầu (S01-12);
              màn rộng cột phải dính khi cuộn bảng dòng / thùng — nút in và Đã kiểm thùng luôn trong tầm nhìn */}
          <div className="order-first space-y-5 xl:sticky xl:top-0 xl:order-none xl:self-start">
            {access.canTryScan && <CartonTryScanCard session={session} />}
            <CartonCheckStatusCard
              session={session}
              access={access}
              actor={actor}
              waitingPick={waitingPick}
              task={task}
              labelPrint={labelPrint}
              onStarted={() => labelPrint.issueOnly()}
            />
          </div>
        </div>
        {labelPrint.dialog && (
          <ShippingLabelsDialog
            taskId={session.taskId}
            lpns={labelPrint.dialog.lpns}
            autoGenerate={labelPrint.dialog.autoGenerate}
            onClose={labelPrint.closePrint}
          />
        )}
      </div>
    </InWorkspaceWarehouse>
  );
}

/**
 * Trạm kiểm thùng & dán nhãn giao hàng của một task (BE 4C-6, docs 08; BE-1 04/12/2026): bắt đầu phiên (phát nhãn), "In bộ mẫu
 * in", in lại nhãn, loại thùng hư hỏng và "Đã kiểm thùng" thành shipment (đủ thùng hoặc giao một phần). Không ai quét thùng
 * để kiểm; "Thử quét" chỉ cho biết mã là gì.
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
