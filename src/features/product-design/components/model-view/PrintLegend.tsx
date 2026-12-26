import { MODEL3D_VIEW_LABELS as LABELS } from "@/constants/labels-model3d";

import type { ProductKind } from "../../model3d/model-types";

/**
 * How to read the grid, once: its lines and numbers, the prefix of each face of a bag or a box, the stretch on a tapered
 * cup, its two outlines.
 */
export function PrintLegend({ kind, tapered }: { kind: ProductKind; tapered: boolean }) {
  return (
    <div className="border-border-default bg-bg-subtle space-y-1 rounded-[var(--card-radius)] border p-[var(--card-pad)]">
      <h4 className="text-ink-primary text-sm font-semibold">{LABELS.legendTitle}</h4>
      <ul className="text-ink-secondary list-disc space-y-1 pl-5 text-[0.8125rem]">
        <li>{LABELS.legend.lines}</li>
        {kind === "bag" && <li>{LABELS.legend.bag}</li>}
        {kind === "box" && <li>{LABELS.legend.box}</li>}
        {tapered && <li>{LABELS.legend.cup}</li>}
        <li>{LABELS.legend.margins}</li>
      </ul>
    </div>
  );
}
