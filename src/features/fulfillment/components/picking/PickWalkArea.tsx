"use client";

import { CheckCircle2 } from "lucide-react";

import { FULFILLMENT_PICK_PERMISSIONS, PICK_LINE_LABELS } from "@/constants";
import { canReportShort } from "@/features/fulfillment/pick-line-lifecycle";
import { usePickRoute } from "@/features/fulfillment/queries";
import { Button } from "@/components/ui/button";

import { PickRouteSection } from "./PickRouteSection";
import { TakenCartonsSection } from "./TakenCartonsSection";
import { usePickLpnScan } from "./usePickLpnScan";
import { useWalkScan } from "./useWalkScan";
import { WalkLpnScan } from "./WalkLpnScan";
import { WalkScanDialog } from "./WalkScanDialog";

import type { FulfillmentActor } from "@/features/fulfillment/lifecycle";
import type { PickWalk } from "@/features/fulfillment/pick-line-api";
import type { FulfillmentTask, PickLine } from "@/features/fulfillment/types";
import type { ReactNode } from "react";
import type { PickRouteMapSlot } from "./PickRouteSection";

const L = PICK_LINE_LABELS;

/**
 * Một lượt lấy hàng: lộ trình chỉ qua các thùng đã chọn (BE #579 `lineIds` / `cartons`, gọi lại sau mỗi lần xác nhận với
 * cùng lựa chọn) — chỉ là hướng dẫn. Xác nhận lấy hàng chỉ cần quét LPN ở ô "Quét mã LPN" (PICK-LPN-0303: thùng nào của
 * nhiệm vụ cũng được, không quét vị trí). Bấm bin trên bản đồ (điểm dừng trong danh sách khi không có bản đồ) → hộp của
 * bin (xem thùng, báo thiếu); nút "Báo thiếu ở kệ …" trong khung kệ → báo thiếu nhiều thùng của kệ. Trả `{ main, side }`.
 */
export function usePickWalkArea({
  task,
  actor,
  lines,
  walk,
  walking,
  canConfirm,
  routeMap,
  onChooseAgain,
}: {
  task: FulfillmentTask;
  actor: FulfillmentActor;
  lines: readonly PickLine[] | undefined;
  walk: PickWalk;
  /** Đang ở màn đi lượt — chỉ khi đó mới đọc lộ trình (bảng chọn thùng không cần). */
  walking: boolean;
  canConfirm: boolean;
  routeMap?: PickRouteMapSlot;
  onChooseAgain: () => void;
}): { main: ReactNode; side: ReactNode } {
  const canRead = actor.can(FULFILLMENT_PICK_PERMISSIONS.read);
  const route = usePickRoute(task.taskId, canRead && walking, walk);
  const scan = useWalkScan(route.data, lines);
  const lpnScan = usePickLpnScan({ taskId: task.taskId, lines, onConfirmed: scan.confirmed });
  // UI-only — Backend phải re-check (picking:UPDATE + người được gán / làm thay)
  const canShort = canReportShort(task, actor);
  const { warehouseId } = task;
  const shelfAction = canShort
    ? (shelf: { code: string; binCodes: readonly string[] }) => (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="border-border-default rounded-(--action-radius)"
          onClick={() => scan.openShelf(shelf)}
        >
          {L.binShort.shelfAction(shelf.code)}
        </Button>
      )
    : undefined;

  const main = (
    <>
      <PickRouteSection
        taskId={task.taskId}
        enabled={canRead}
        walk={walk}
        onChooseAgain={onChooseAgain}
        lpnOf={(id) => scan.byId.get(id)?.lpn}
        map={
          routeMap && warehouseId
            ? (path) =>
                routeMap(
                  warehouseId,
                  path,
                  canConfirm ? { onTargetClick: scan.openAt, shelfAction } : undefined,
                )
            : undefined
        }
        onShowLines={(ids) => {
          const location = ids[0] ? scan.byId.get(ids[0])?.locationCode : undefined;
          if (canConfirm && location) scan.openAt(location);
        }}
      />
      {lines && <TakenCartonsSection lines={lines} />}
    </>
  );
  // Ô quét LPN ở cột phải, cạnh lộ trình (PickingWorkArea)
  const side = (
    <>
      {canConfirm && <WalkLpnScan scan={lpnScan} disabled={!!scan.active} />}
      {canConfirm && scan.lastDone && (
        <p role="status" className="text-positive-ink flex items-center gap-1.5 text-[0.8125rem]">
          <CheckCircle2 className="size-4" /> {scan.lastDone}
        </p>
      )}
      <WalkScanDialog taskId={task.taskId} canShort={canShort} walk={scan} lpnScan={lpnScan} />
    </>
  );
  return { main, side };
}
