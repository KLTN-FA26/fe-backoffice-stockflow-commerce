"use client";

import { useMemo } from "react";

import { docOf, partBox, unionBox } from "@/features/design-library/text/text-doc";

import { Skeleton } from "@/components/shared/Skeleton";

import { useTextFaces, useTextKit } from "./text-fonts";
import { TextGlyphs, UNITS_PER_MM } from "./TextGlyphs";

import type { LibraryText } from "@/features/design-library/types";

/** Chừa lề quanh khung chữ: nét của phông viết tay và viền chữ vượt ra ngoài khung. */
const MARGIN = 0.08;

/** Hình nhỏ của một mẫu chữ trong danh sách. */
export function LibraryTextThumb({
  text,
}: {
  text: Pick<LibraryText, "name" | "colours" | "parts">;
}) {
  const kit = useTextKit();
  const doc = useMemo(() => docOf(text), [text]);
  const ready = useTextFaces(doc.parts);
  if (!ready) return <Skeleton className="size-full" />;
  const box = unionBox(doc.parts.map((part) => partBox(part, kit)));
  if (!box) return null;
  const margin = Math.max(box.width, box.height) * MARGIN;
  const view = [
    box.x - margin,
    box.y - margin,
    box.width + 2 * margin,
    box.height + 2 * margin,
  ].map((mm) => mm * UNITS_PER_MM);
  return (
    <svg viewBox={view.join(" ")} role="img" aria-label={text.name} className="size-full">
      {doc.parts.map((part) => (
        <TextGlyphs key={part.id} part={part} kit={kit} />
      ))}
    </svg>
  );
}
