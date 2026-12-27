"use client";

import { LIBRARY_SAMPLE_LABELS as S } from "@/constants";

import { LibraryDrawing } from "../../LibraryDrawing";
import { LibraryTextThumb } from "../../LibraryTextThumb";
import { PieceThumb } from "./PieceThumb";

import type { SampleDoc } from "@/features/design-library/sample/sample-doc";
import type { Pickable } from "./usePickables";

/** Một ô trong hộp chọn hình: hình của kho giữ màu gốc, hình của mẫu khác tô theo màu mẫu đang soạn. */
export function PickableTile({
  option: { label, isHidden, shown, colours: own },
  colours,
  onPick,
}: {
  option: Pickable;
  colours: SampleDoc["colours"];
  onPick: () => void;
}) {
  const { source } = shown;
  return (
    <li>
      <button
        type="button"
        onClick={onPick}
        className="border-border-default hover:border-brand focus-visible:ring-brand/30 w-full space-y-1.5 rounded-(--card-radius) border p-2 text-left outline-none focus-visible:ring-2"
      >
        <span className="bg-drawing-paper block aspect-square rounded-(--r-sm) p-2">
          {own && source.kind === "item" ? (
            <LibraryDrawing
              drawing={{ ...source.item, colours: [...own] }}
              label={label}
              className="size-full"
            />
          ) : own && source.kind === "text" ? (
            <LibraryTextThumb text={{ name: label, colours: [...own], parts: source.text.parts }} />
          ) : (
            <PieceThumb piece={{ ...shown, name: label }} colours={colours} />
          )}
        </span>
        <span aria-hidden className="text-ink-primary line-clamp-2 text-xs">
          {label}
        </span>
        {isHidden && <span className="text-ink-secondary block text-xs">({S.hiddenItem})</span>}
      </button>
    </li>
  );
}
