"use client";

import { useState } from "react";
import { cn } from "cn";

import { FULFILLMENT_PICK_PERMISSIONS, PICK_LINE_LABELS, PICK_STATUS } from "@/constants";
import {
  canConfirmPickLines,
  canViewPutBacks,
  isConfirmableLine,
  pickLineAction,
} from "@/features/fulfillment/pick-line-lifecycle";
import { usePickLines } from "@/features/fulfillment/queries";
import { Button } from "@/components/ui/button";

import { ConfirmAllPickButton } from "./ConfirmAllPickButton";
import { PickLinesSection } from "./PickLinesSection";
import { ReallocateButton } from "./ReallocateButton";
import { usePickWalkArea } from "./PickWalkArea";
import { ShortPickAction } from "./ShortPickAction";
import { useConfirmPickRows } from "./useConfirmPickRows";
import { usePickWalk } from "./usePickWalk";

import type { FulfillmentActor } from "@/features/fulfillment/lifecycle";
import type { FulfillmentTask, PickLine } from "@/features/fulfillment/types";
import type { ReactNode } from "react";
import type { PickRouteMapSlot } from "./PickRouteSection";

const L = PICK_LINE_LABELS;

/**
 * Vùng làm việc của màn lấy hàng. Chọn lượt: bảng thùng có ô tick + ô số thùng → "Bắt đầu lấy". Đang đi lượt (URL
 * `walk` / `cartons`): lộ trình qua các thùng đã chọn + ô quét ở cột phải. Việc của nhiệm vụ (bắt đầu, hoàn tất…) ở đầu trang.
 */
export function PickingWorkArea({
  task,
  actor,
  info,
  routeMap,
}: {
  task: FulfillmentTask;
  actor: FulfillmentActor;
  /** Thông tin task (nhận dòng lấy hàng để đếm thùng theo SKU), đặt trên bảng dòng. */
  info: (lines: readonly PickLine[] | undefined) => ReactNode;
  routeMap?: PickRouteMapSlot;
}) {
  const canRead = actor.can(FULFILLMENT_PICK_PERMISSIONS.read);
  const lines = usePickLines(task.taskId, canRead);
  // UI-only — Backend phải re-check (picking:UPDATE + người được gán; phân bổ lại: task-assignment:UPDATE)
  const canConfirm = canConfirmPickLines(task, actor);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());
  const pickWalk = usePickWalk();
  const confirmRows = useConfirmPickRows(task.taskId);

  const data = lines.data;
  const picking = task.pickStatus === PICK_STATUS.PICKING;
  // Mỗi dòng tự xét (`pickLineAction`): phân bổ lại / bù thùng, hoặc báo thiếu thùng đã về khu chờ xuất
  // Đang lấy + là người được gán → xác nhận lấy ngay trên bảng (thay quét LPN), kèm thao tác sẵn có của dòng
  const canConfirmRows = picking && canConfirm;
  const lineActionOf = (line: PickLine) => {
    const confirmButton = canConfirmRows && isConfirmableLine(line) && !!line.lpn && (
      <Button
        type="button"
        // Nút viền: nút nền đậm của trang là "Bắt đầu lấy" / "Hoàn tất lấy hàng"
        variant="outline"
        size="sm"
        disabled={confirmRows.isBusy(line.lineId) || confirmRows.progress !== null}
        onClick={() => confirmRows.confirmLine(line)}
        className="h-7 rounded-(--action-radius) px-2.5 text-xs"
      >
        {L.confirmRow.action}
      </Button>
    );
    const extra = lineExtraAction(line);
    if (!confirmButton) return extra;
    return (
      <span className="flex items-center gap-2">
        {confirmButton}
        {extra}
      </span>
    );
  };
  function lineExtraAction(line: PickLine) {
    const action = pickLineAction(task, actor, line);
    if (action === "reallocate") return <ReallocateButton taskId={task.taskId} line={line} />;
    return action === "reportShort" ? (
      <ShortPickAction compact taskId={task.taskId} line={line} />
    ) : null;
  }

  // Đang đi một lượt → lộ trình + quét; không thì bảng chọn thùng
  const walking = picking && pickWalk.active && !!data && data.length > 0;
  const walkArea = usePickWalkArea({
    task,
    actor,
    lines: data,
    walk: pickWalk.walk,
    walking,
    canConfirm,
    routeMap,
    onChooseAgain: pickWalk.stop,
  });

  return (
    // Bảng dòng chiếm hết chiều ngang; đang đi lượt thì ô quét LPN ở cột phải, ngang mép trên lộ trình
    <>
      {info(data)}
      <div
        className={cn("grid grid-cols-1 gap-5", walking && "xl:grid-cols-[minmax(0,1fr)_320px]")}
      >
        <div className="min-w-0 space-y-5">
          {walking ? (
            walkArea.main
          ) : (
            <PickLinesSection
              canOpenPutBacks={canViewPutBacks(actor)}
              task={task}
              lines={data}
              isPending={lines.isPending}
              error={lines.error}
              onRetry={() => void lines.refetch()}
              canSelect={canConfirm}
              selectedIds={selectedIds}
              onSelectionChange={setSelectedIds}
              lineAction={lineActionOf}
              footer={
                canConfirmRows && data ? (
                  <ConfirmAllPickButton lines={data} rows={confirmRows} />
                ) : null
              }
              onStart={
                picking
                  ? (walk) => {
                      setSelectedIds(new Set());
                      pickWalk.start(walk);
                    }
                  : undefined
              }
            />
          )}
        </div>
        {walking && (
          <div className="order-first space-y-5 xl:sticky xl:top-0 xl:order-none xl:self-start">
            {walkArea.side}
          </div>
        )}
      </div>
    </>
  );
}
