"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";

import { FULFILLMENT_PICK_PERMISSIONS, PICK_LINE_LABELS } from "@/constants";
import { canReportShort, isConfirmableLine } from "@/features/fulfillment/pick-line-lifecycle";
import { sameScannedCode } from "@/features/fulfillment/pick-line-selectors";
import { usePickRoute } from "@/features/fulfillment/queries";

import { FormDialog } from "@/components/shared/FormDialog";
import { Button } from "@/components/ui/button";
import { DialogTitle } from "@/components/ui/dialog";

import { BinShortPanel } from "./BinShortPanel";
import { PickLineConfirmCard } from "./PickLineConfirmCard";
import { PickRouteSection } from "./PickRouteSection";
import { WalkLocationScan } from "./WalkLocationScan";

import type { FulfillmentActor } from "@/features/fulfillment/lifecycle";
import type { PickWalk } from "@/features/fulfillment/pick-line-api";
import type { FulfillmentTask, PickLine } from "@/features/fulfillment/types";
import type { ReactNode } from "react";
import type { PickRouteMapSlot } from "./PickRouteSection";

const L = PICK_LINE_LABELS;

/**
 * Một lượt lấy hàng: lộ trình chỉ qua các thùng đã chọn (BE #579 `lineIds` / `cartons`, gọi lại sau mỗi lần quét với
 * cùng lựa chọn). Bấm bin cần tới trên bản đồ (hoặc điểm dừng trong danh sách khi không có bản đồ) → hộp quét của thùng ở
 * bin đó. Trả về `[main, side]` để trang đặt vào hai cột.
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
  // Bin đang mở hộp quét (bấm bin trên bản đồ / điểm dừng) + các thùng của bin đó trong lượt — giữ cả thùng vừa lấy để
  // hộp hiện dấu tích (lộ trình gọi lại sau mỗi lần quét chỉ còn dòng chờ lấy)
  const [scan, setScan] = useState<{ location: string; lineIds: readonly string[] } | null>(null);
  const [lastDone, setLastDone] = useState<string | null>(null);
  // Hộp của bin đang ở chế độ báo thiếu (thay cho dialog báo thiếu riêng chồng lên hộp quét — issue #420)
  const [shortMode, setShortMode] = useState(false);
  // Vị trí picker vừa quét đúng + lấy thùng — dòng kế cùng bin chỉ cần quét LPN
  const [atLocation, setAtLocation] = useState<string | null>(null);

  const byId = new Map(lines?.map((line) => [line.lineId, line]));
  const binLines = (scan?.lineIds ?? []).flatMap((id) => byId.get(id) ?? []);
  // Thùng gợi ý trong bin: chờ lấy đầu tiên; quét LPN thùng khác của bin vẫn được (`resolveLine`)
  const active = binLines.find(isConfirmableLine);
  // Mở hộp quét của một bin; false khi bin không có thùng chờ lấy trong lượt. `scanned`: picker vừa quét tem bin → hộp
  // nhận sẵn vị trí, chỉ còn quét LPN
  const openAt = (code: string, scanned = false): boolean => {
    const stop = route.data?.find((s) => sameScannedCode(code, s.locationCode));
    const location = stop?.locationCode ?? code;
    const ids =
      route.data?.filter((s) => s.locationCode === location).flatMap((s) => s.lineIds) ?? [];
    const hasOpen = ids.some((id) => {
      const line = byId.get(id);
      return !!line && isConfirmableLine(line);
    });
    if (!hasOpen) return false;
    setScan({ location, lineIds: ids });
    setShortMode(false);
    if (scanned) setAtLocation(location);
    return true;
  };
  const { warehouseId } = task;

  const main = (
    <>
      {canConfirm && <WalkLocationScan disabled={!!active} onScan={(code) => openAt(code, true)} />}
      <PickRouteSection
        taskId={task.taskId}
        enabled={canRead}
        walk={walk}
        onChooseAgain={onChooseAgain}
        lpnOf={(id) => byId.get(id)?.lpn}
        map={
          routeMap && warehouseId
            ? (path) => routeMap(warehouseId, path, canConfirm ? openAt : undefined)
            : undefined
        }
        onShowLines={(ids) => {
          const location = ids[0] ? byId.get(ids[0])?.locationCode : undefined;
          if (canConfirm && location) openAt(location);
        }}
      />
    </>
  );
  const side = (
    <>
      {canConfirm && lastDone && (
        <p role="status" className="text-positive flex items-center gap-1.5 text-[0.8125rem]">
          <CheckCircle2 className="size-4" /> {lastDone}
        </p>
      )}
      <FormDialog open={!!active} onOpenChange={(next) => !next && setScan(null)}>
        {active && scan && shortMode && (
          <>
            <DialogTitle className="sr-only">{L.walkScan.dialogTitle(scan.location)}</DialogTitle>
            <BinShortPanel
              taskId={task.taskId}
              location={scan.location}
              lines={binLines.filter(isConfirmableLine)}
              scannedLocation={atLocation}
              onBack={() => setShortMode(false)}
              onDone={() => {
                setShortMode(false);
                setLastDone(null);
                setAtLocation(scan.location);
              }}
            />
          </>
        )}
        {active && !shortMode && (
          <>
            <DialogTitle className="sr-only">
              {L.walkScan.dialogTitle(scan?.location ?? active.locationCode)}
            </DialogTitle>
            <PickLineConfirmCard
              bare
              key={active.lineId}
              taskId={task.taskId}
              line={active}
              binLines={binLines}
              scannedLocation={atLocation}
              // Vị trí vừa quét trong hộp → báo thiếu / thùng kế cùng bin không bắt quét lại
              onLocation={setAtLocation}
              // Bin còn thùng → hộp ở lại, sang thùng kế (vị trí đã quét, chỉ cần LPN); hết thùng → `active` rỗng, hộp đóng
              onConfirmed={(line) => {
                setLastDone(L.done(line.sequenceNo));
                setAtLocation(line.locationCode);
              }}
              extraActions={
                canReportShort(task, actor) && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="border-border-default w-full rounded-[var(--r-sm)]"
                    onClick={() => setShortMode(true)}
                  >
                    {L.shortAction}
                  </Button>
                )
              }
            />
          </>
        )}
      </FormDialog>
    </>
  );
  return { main, side };
}
