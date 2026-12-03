"use client";

import { CheckCircle2 } from "lucide-react";

import { FULFILLMENT_PICK_PERMISSIONS, PICK_LINE_LABELS } from "@/constants";
import { canReportShort } from "@/features/fulfillment/pick-line-lifecycle";
import { usePickRoute } from "@/features/fulfillment/queries";
import { Button } from "@/components/ui/button";

import { PickRouteSection } from "./PickRouteSection";
import { useWalkScan } from "./useWalkScan";
import { WalkLocationScan } from "./WalkLocationScan";
import { WalkScanDialog } from "./WalkScanDialog";

import type { FulfillmentActor } from "@/features/fulfillment/lifecycle";
import type { PickWalk } from "@/features/fulfillment/pick-line-api";
import type { FulfillmentTask, PickLine } from "@/features/fulfillment/types";
import type { ReactNode } from "react";
import type { PickRouteMapSlot } from "./PickRouteSection";

const L = PICK_LINE_LABELS;

/**
 * Một lượt lấy hàng: lộ trình chỉ qua các thùng đã chọn (BE #579 `lineIds` / `cartons`, gọi lại sau mỗi lần quét với
 * cùng lựa chọn). Quét tem bin ở ô "Quét vị trí" / bấm bin trên bản đồ (điểm dừng trong danh sách khi không có bản đồ)
 * → hộp quét của bin; nút "Báo thiếu ở kệ …" trong khung kệ → báo thiếu nhiều thùng của kệ. Trả `{ main, side }`.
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
      {canConfirm && (
        <WalkLocationScan disabled={!!scan.active} onScan={(code) => scan.openAt(code, true)} />
      )}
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
    </>
  );
  const side = (
    <>
      {canConfirm && scan.lastDone && (
        <p role="status" className="text-positive flex items-center gap-1.5 text-[0.8125rem]">
          <CheckCircle2 className="size-4" /> {scan.lastDone}
        </p>
      )}
      <WalkScanDialog taskId={task.taskId} canShort={canShort} walk={scan} />
    </>
  );
  return { main, side };
}
