"use client";

import { PICK_LINE_LABELS } from "@/constants";
import { isConfirmableLine } from "@/features/fulfillment/pick-line-lifecycle";
import { FormDialog } from "@/components/shared/FormDialog";
import { Button } from "@/components/ui/button";
import { DialogTitle } from "@/components/ui/dialog";

import { BinShortPanel } from "./BinShortPanel";
import { PickLineConfirmCard } from "./PickLineConfirmCard";

import type { WalkScan } from "./useWalkScan";

const L = PICK_LINE_LABELS;

/**
 * Hộp quét của màn đi lượt: thẻ quét theo bin (vị trí → LPN thùng nào trước cũng được, tự sang thùng kế) hoặc panel báo
 * thiếu (theo bin / theo kệ). Mở khi bin còn thùng chờ lấy, tự đóng khi hết.
 */
export function WalkScanDialog({
  taskId,
  canShort,
  walk,
}: {
  taskId: string;
  /** Được báo thiếu (người được gán / làm thay) — UI-only, BE re-check. */
  canShort: boolean;
  walk: WalkScan;
}) {
  const { scan, active, binLines, shortMode, atLocation } = walk;
  return (
    <FormDialog open={!!active} onOpenChange={(next) => !next && walk.close()}>
      {active && scan && shortMode && (
        <>
          <DialogTitle className="sr-only">{L.walkScan.dialogTitle(scan.location)}</DialogTitle>
          <BinShortPanel
            taskId={taskId}
            scope={
              scan.shelf
                ? { kind: "shelf", shelf: scan.shelf }
                : { kind: "bin", location: scan.location }
            }
            lines={binLines.filter(isConfirmableLine)}
            scannedLocation={atLocation}
            onBack={walk.backFromShort}
            onDone={walk.shortDone}
          />
        </>
      )}
      {active && !shortMode && !scan?.shelf && (
        <>
          <DialogTitle className="sr-only">
            {L.walkScan.dialogTitle(scan?.location ?? active.locationCode)}
          </DialogTitle>
          <PickLineConfirmCard
            bare
            key={active.lineId}
            taskId={taskId}
            line={active}
            binLines={binLines}
            scannedLocation={atLocation}
            onLocation={walk.locationScanned}
            onConfirmed={walk.confirmed}
            extraActions={
              canShort && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="border-border-default w-full rounded-[var(--r-sm)]"
                  onClick={walk.startShort}
                >
                  {L.shortAction}
                </Button>
              )
            }
          />
        </>
      )}
    </FormDialog>
  );
}
