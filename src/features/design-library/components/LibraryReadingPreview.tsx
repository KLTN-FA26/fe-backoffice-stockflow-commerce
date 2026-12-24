import { DESIGN_LIBRARY_LABELS as L, LIBRARY_PREVIEW_REPEAT } from "@/constants";

import { LibraryColours, LibraryDrawing } from "./LibraryDrawing";

import type { DesignLibraryKind } from "@/constants";
import type { LibraryDrawingData } from "@/features/design-library/types";

/** Xem trước một mẫu: nền lặp 3 × 3 để thấy mối nối, hình thì một lần; dưới là các màu trong file. */
export function LibraryReadingPreview({
  kind,
  drawing,
  label = L.previewLabel,
}: {
  kind: DesignLibraryKind;
  drawing: Pick<LibraryDrawingData, "width" | "height" | "shapes" | "colours">;
  label?: string;
}) {
  return (
    <div className="space-y-2">
      <div className="bg-drawing-paper flex h-56 items-center justify-center overflow-hidden rounded-(--field-radius) p-3">
        <LibraryDrawing
          drawing={drawing}
          label={label}
          repeat={kind === "BACKGROUND" ? LIBRARY_PREVIEW_REPEAT : undefined}
          className="size-full"
        />
      </div>
      <div className="text-ink-secondary flex items-center gap-2 text-[0.8125rem]">
        <span>{L.coloursOf}</span>
        <LibraryColours colours={drawing.colours} />
      </div>
    </div>
  );
}
