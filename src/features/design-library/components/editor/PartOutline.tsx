"use client";

import { TEXT_TEMPLATE_LABELS as T, TEXT_TEMPLATE_LIMITS as LIMITS } from "@/constants";

import { Checkbox } from "@/components/ui/checkbox";

import { ColourField } from "./ColourField";
import { PartNumberField } from "./PartNumberField";

import type { DocPart } from "@/features/design-library/text/text-doc";

/** Viền quanh chữ: bật thì chọn màu và độ dày. */
export function PartOutline({
  part,
  palette,
  onChange,
}: {
  part: DocPart;
  palette: readonly string[];
  onChange: (outline: DocPart["outline"]) => void;
}) {
  const { outline } = part;
  // Màu viền ban đầu khác màu chữ, nếu không bật viền chỉ thấy chữ dày lên
  const first = palette.find((colour) => colour !== part.color) ?? LIMITS.newColour;
  return (
    <div className="space-y-2">
      <label className="text-ink-primary flex w-fit items-center gap-2 text-sm">
        <Checkbox
          checked={outline !== null}
          onCheckedChange={(on) =>
            onChange(on === true ? { color: first, widthMm: LIMITS.newOutlineMm } : null)
          }
        />
        {T.outline}
      </label>
      {outline && (
        <div className="grid grid-cols-2 gap-3">
          <ColourField
            label={T.outlineColour}
            value={outline.color}
            palette={palette}
            onChange={(color) => onChange({ ...outline, color })}
          />
          <PartNumberField
            label={T.outlineWidth}
            value={outline.widthMm}
            range={LIMITS.outlineMm}
            rangeText={T.outlineRange}
            suffix="mm"
            onChange={(widthMm) => onChange({ ...outline, widthMm })}
          />
        </div>
      )}
    </div>
  );
}
