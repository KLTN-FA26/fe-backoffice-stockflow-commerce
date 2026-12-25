"use client";

import { useState } from "react";

import {
  FULFILLMENT_PACKAGE_PERMISSIONS,
  FULFILLMENT_PICK_PERMISSIONS,
  PICK_STATUS,
  UI_LABELS,
  WORKSPACE_PATHS,
} from "@/constants";
import { PACK_SHIPMENT_STATUS, PACK_STATUS } from "@/constants/statuses";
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
import { CartonCheckHeaderActions } from "./carton-check/CartonCheckHeaderActions";
import { CartonLinesSection } from "./carton-check/CartonLinesSection";
import { CartonTryScanCard } from "./carton-check/CartonTryScanCard";
import { CartonsSection } from "./carton-check/CartonsSection";
import { ShipmentsSection } from "./carton-check/ShipmentsSection";
import { TryScanToggle } from "./carton-check/TryScanToggle";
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
  // Kiểm xong thì ô "Thử quét" thu thành một nút cạnh bảng thùng, để bảng rộng hết trang
  const checked = session.status === PACK_STATUS.COMPLETED;
  const [scanOpen, setScanOpen] = useState(false);
  const showTryScan = access.canTryScan && (!checked || scanOpen);
  // Chưa lấy hàng xong thì chưa bắt đầu được (BE `PACKING_NOT_READY`) — chỉ biết khi đọc được task
  const waitingPick = access.canStart && !!task && task.pickStatus !== PICK_STATUS.PICKED;

  return (
    // Giao diện kiểu Vercel như chi tiết sản phẩm (globals.css `.surface-soft`); số đơn là h1 của ObjectHeader.
    // Phiên của kho khác kho trên URL → chuyển sang đúng kho (spec 2026-11-22 §2)
    <InWorkspaceWarehouse warehouseId={session.warehouseId} path={WORKSPACE_PATHS.packingTask(id)}>
      <div className="surface-soft surface-compact">
        {/* Object page ERP (B10–B11): đầu trang + khung hồ sơ, rồi vùng làm việc (thử quét, bảng thùng, thao tác) */}
        {/* Nút của trạm ở góc phải trên, cùng hàng số đơn — như "Biên bản bàn giao" của trang chuyến (anh chốt 05/12/2026) */}
        <CartonCheckProfile
          session={session}
          access={access}
          actions={
            <CartonCheckHeaderActions
              session={session}
              access={access}
              actor={actor}
              task={task}
              waitingPick={waitingPick}
              labelPrint={labelPrint}
              onStarted={() => labelPrint.issueOnly()}
            />
          }
        />
        {sessionError && (
          <Alert tone="warning" className="mb-3 print:hidden">
            {cartonCheck.notice.refetchFailed}{" "}
            <Button variant="link" size="sm" className="h-auto p-0" onClick={() => onRefetch()}>
              {common.retry}
            </Button>
          </Alert>
        )}
        <div
          className={
            showTryScan
              ? "grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_320px]"
              : "grid grid-cols-1 gap-5"
          }
        >
          <div className="min-w-0 space-y-5">
            <CartonCheckNotices session={session} access={access} waitingPick={waitingPick} />
            <CartonLinesSection session={session} />
            <CartonsSection
              session={session}
              access={access}
              labelPrint={labelPrint}
              lpnLabelSlot={lpnLabelSlot}
              actions={
                access.canTryScan &&
                checked && (
                  <TryScanToggle open={scanOpen} onToggle={() => setScanOpen((open) => !open)} />
                )
              }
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
          {/* Cột phải chỉ còn ô Thử quét (dính khi cuộn); nút in và "Đã kiểm thùng" đã lên góc phải trên, cùng hàng số đơn
              (anh chốt 05/12/2026). Kiểm xong thì chỉ hiện khi bấm nút "Thử quét". Màn hẹp (một cột) lên đầu (S01-12) */}
          {showTryScan && (
            <div className="order-first xl:sticky xl:top-0 xl:order-none xl:self-start">
              <CartonTryScanCard session={session} />
            </div>
          )}
        </div>
      </div>
    </InWorkspaceWarehouse>
  );
}

/**
 * Trạm kiểm thùng & dán nhãn giao hàng của một task (BE 4C-6, docs 08; BE-1 04/12/2026): bắt đầu phiên (phát nhãn), "Tạo mẫu
 * in" / "In mẫu in" (nút góc phải trên, anh chốt 05/12/2026), in lại nhãn, loại thùng hư hỏng và "Đã kiểm thùng" thành
 * shipment (đủ thùng hoặc giao một phần). Không ai quét thùng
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
