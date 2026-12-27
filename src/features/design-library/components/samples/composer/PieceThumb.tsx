"use client";

import { useSampleDrawing } from "@/features/design-library/queries";
import { inkHex } from "@/features/design-library/sample/sample-doc";

import { Skeleton } from "@/components/shared/Skeleton";

import { LibraryDrawing } from "../../LibraryDrawing";
import { LibraryTextThumb } from "../../LibraryTextThumb";

import type { SampleColour } from "@/constants";
import type { SampleRoom } from "@/features/design-library/types";
import type { DocPiece } from "@/features/design-library/sample/sample-doc";

const ROOM_STEPS = 48;

/** Đường bao chỗ chữ `|x/a|^n + |y/b|^n = 1`, giữa hình; các số tính theo bề rộng hình. */
function roomPath({ width: w, height: h, bulge }: SampleRoom, width: number, height: number) {
  const at = (value: number) => Math.sign(value) * Math.abs(value) ** (2 / bulge);
  const points = Array.from({ length: ROOM_STEPS }, (_, i) => {
    const angle = (2 * Math.PI * i) / ROOM_STEPS;
    const x = width / 2 + (at(Math.cos(angle)) * w * width) / 2;
    const y = height / 2 + (at(Math.sin(angle)) * h * width) / 2;
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  return `M${points.join("L")}Z`;
}

/** Hình của một phần, tô bằng màu của mẫu; có chỗ cho chữ thì vẽ thêm khung nét đứt. */
export function PieceThumb({
  piece: { name, inks, room, source },
  colours,
}: {
  piece: Pick<DocPiece, "name" | "inks" | "room" | "source">;
  colours: Record<SampleColour, string>;
}) {
  const kept = useSampleDrawing(source.kind === "kept" ? source.drawingKey : undefined);
  const hexes = inks.map((ink) => inkHex(colours, ink));
  if (source.kind === "text")
    return <LibraryTextThumb text={{ name, colours: hexes, parts: source.text.parts }} />;
  const drawing = source.kind === "item" ? source.item : kept.data;
  if (!drawing) return kept.isError ? null : <Skeleton className="size-full" />;
  const { width, height } = drawing;
  return (
    <span className="relative block size-full">
      <LibraryDrawing drawing={{ ...drawing, colours: hexes }} label={name} className="size-full" />
      {room && (
        <svg
          viewBox={`0 0 ${width} ${height}`}
          aria-hidden
          // Giấy sáng ở cả hai giao diện nên không lấy màu chữ (nền tối thì chữ trắng, mất nét)
          className="text-dot-info absolute inset-0 size-full"
        >
          <path
            d={roomPath(room, width, height)}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeDasharray="4 3"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      )}
    </span>
  );
}
