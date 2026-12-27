"use client";

import { useSampleDrawing } from "@/features/design-library/queries";
import { inkHex } from "@/features/design-library/sample/sample-doc";

import { Skeleton } from "@/components/shared/Skeleton";

import { LibraryDrawing } from "../LibraryDrawing";
import { LibraryTextThumb } from "../LibraryTextThumb";

import type { LibrarySample } from "@/features/design-library/types";

const EMPTY_WORDS = "Aa";

/** Hình nhỏ của mẫu trong danh sách: phần đứng đầu của mẫu, tô bằng bốn màu của mẫu. */
export function SampleThumb({ sample }: { sample: LibrarySample }) {
  const { name, colours, pieces } = sample;
  const drawn = pieces.find((piece) => "drawingKey" in piece);
  const key = drawn && "drawingKey" in drawn ? drawn.drawingKey : undefined;
  const { data, isError } = useSampleDrawing(key);
  const worded = pieces.find((piece) => "text" in piece);
  const inks = (drawn ?? worded)?.inks.map((ink) => inkHex(colours, ink)) ?? [];

  if (data)
    return (
      <LibraryDrawing drawing={{ ...data, colours: inks }} label={name} className="size-full" />
    );
  if (key && !isError) return <Skeleton className="size-full" />;
  if (!key && worded && "text" in worded)
    return <LibraryTextThumb text={{ name, colours: inks, parts: worded.text.parts }} />;
  return (
    <span aria-hidden className="text-xl font-bold" style={{ color: colours.B }}>
      {EMPTY_WORDS}
    </span>
  );
}
