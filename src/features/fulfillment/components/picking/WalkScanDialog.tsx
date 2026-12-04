"use client";

import { PICK_LINE_LABELS } from "@/constants";
import { isConfirmableLine } from "@/features/fulfillment/pick-line-lifecycle";
import { FormDialog } from "@/components/shared/FormDialog";
import { Button } from "@/components/ui/button";
import { DialogTitle } from "@/components/ui/dialog";

import { BinShortPanel } from "./BinShortPanel";
import { PickLineConfirmCard } from "./PickLineConfirmCard";

import type { PickLpnScan } from "./usePickLpnScan";
import type { WalkScan } from "./useWalkScan";

const L = PICK_LINE_LABELS;

/**
 * Hộp của màn đi lượt, mở khi bấm một bin: thẻ bin (các thùng ở bin + ô quét LPN — thùng nào cũng được, không quét vị
 * trí) hoặc panel báo thiếu (theo bin / theo kệ, vẫn quét vị trí). Mở khi bin còn thùng chờ lấy, tự đóng khi hết.
 */
export function WalkScanDialog({
  taskId,
  canShort,
  walk,
  lpnScan,
}: {
  taskId: string;
  /** Được báo thiếu (người được gán / làm thay) — UI-only, BE re-check. */
  canShort: boolean;
  walk: WalkScan;
  lpnScan: PickLpnScan;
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
            line={active}
            binLines={binLines}
            scan={lpnScan}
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
