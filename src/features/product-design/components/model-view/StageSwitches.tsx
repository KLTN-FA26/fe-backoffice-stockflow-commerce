import { Grid3x3, Package, PackageOpen } from "lucide-react";
import { cn } from "cn";

import { MODEL3D_VIEW_LABELS as LABELS } from "@/constants/labels-model3d";

import { Button } from "@/components/ui/button";

/** What shows on the stage, over its top edge: a box's lid open or closed, and the numbered grid on or off. */
export function StageSwitches({
  showGrid,
  onGrid,
  canOpen,
  lidOpen,
  onLid,
}: {
  showGrid: boolean;
  onGrid: () => void;
  /** The file has a lid that opens: a cup, a bag and a box without that object get no button for it. */
  canOpen: boolean;
  lidOpen: boolean;
  onLid: () => void;
}) {
  const LidIcon = lidOpen ? Package : PackageOpen;
  return (
    <div className="absolute top-2 right-2 flex flex-wrap justify-end gap-2">
      {canOpen && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="bg-bg-surface/90 backdrop-blur-sm"
          onClick={onLid}
        >
          <LidIcon aria-hidden className="size-3.5" />
          {lidOpen ? LABELS.lidClose : LABELS.lidOpen}
        </Button>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-pressed={showGrid}
        title={showGrid ? LABELS.gridToggleHint.on : LABELS.gridToggleHint.off}
        className="bg-bg-surface/90 backdrop-blur-sm"
        onClick={onGrid}
      >
        <Grid3x3 aria-hidden className={cn("size-3.5", showGrid && "text-dot-info")} />
        {LABELS.gridToggle}
      </Button>
    </div>
  );
}
