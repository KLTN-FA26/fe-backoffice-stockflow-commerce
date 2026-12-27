"use client";

import { ArrowUp, Replace, X } from "lucide-react";

import { LIBRARY_SAMPLE_LABELS as S, SAMPLE_LIMITS as LIMITS } from "@/constants";

import { Button } from "@/components/ui/button";

import { PartNumberField } from "../../editor/PartNumberField";
import { InkField } from "./InkField";
import { PieceThumb } from "./PieceThumb";

import type { SampleRoom } from "@/features/design-library/types";
import type { DocPiece, SampleDoc } from "@/features/design-library/sample/sample-doc";

interface PieceCardProps {
  piece: DocPiece;
  colours: SampleDoc["colours"];
  onChange: (values: Partial<DocPiece>) => void;
  onReplace: () => void;
  onRemove: () => void;
  /** Vắng = đang đứng đầu. */
  onMoveUp?: () => void;
  /** Vắng = hình mẫu đang giữ, không còn biết màu gốc. */
  onOwnColours?: () => void;
}

/** Chỗ chữ nhập theo phần trăm bề rộng hình; `bulge` là số thường. */
const ROOM_FIELDS = [
  { key: "width", label: S.roomWidth, range: LIMITS.roomWidth, scale: 100, suffix: "%" },
  { key: "height", label: S.roomHeight, range: LIMITS.roomHeight, scale: 100, suffix: "%" },
  { key: "bulge", label: S.roomBulge, range: LIMITS.roomBulge, scale: 1, suffix: undefined },
] as const satisfies readonly { key: keyof SampleRoom; [field: string]: unknown }[];

/** Một hình của mẫu: hình đang dùng, màu cho từng màu trong hình, và chỗ cho chữ (khung, vòng). */
export function PieceCard({
  piece,
  colours,
  onChange,
  onReplace,
  onRemove,
  onMoveUp,
  onOwnColours,
}: PieceCardProps) {
  const { name, inks, room } = piece;
  return (
    <li className="flex gap-4 py-4 first:pt-0 last:pb-0">
      <span className="bg-drawing-paper size-24 shrink-0 rounded-(--r-sm) p-2">
        <PieceThumb piece={piece} colours={colours} />
      </span>
      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-ink-primary mr-auto min-w-0 truncate text-sm font-medium">
            {name}
          </span>
          {onMoveUp && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={S.movePieceUp(name)}
              onClick={onMoveUp}
            >
              <ArrowUp className="size-4" aria-hidden />
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`${S.change} ${name}`}
            onClick={onReplace}
          >
            <Replace className="size-3.5" aria-hidden /> {S.change}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={S.removePiece(name)}
            onClick={onRemove}
          >
            <X className="size-4" aria-hidden />
          </Button>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-3">
          {inks.map((ink, index) => (
            <InkField
              key={index}
              label={S.inkOf(index + 1)}
              accessibleLabel={`${name}: ${S.inkOf(index + 1)}`}
              value={ink}
              colours={colours}
              onChange={(next) => onChange({ inks: inks.with(index, next) })}
            />
          ))}
        </div>
        {onOwnColours && (
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto p-0"
            onClick={onOwnColours}
          >
            {S.useOwnColours}
          </Button>
        )}
        {room && (
          <fieldset className="min-w-0">
            <legend className="text-ink-primary text-[0.8125rem] font-medium">{S.room}</legend>
            <p className="text-ink-secondary mb-2 text-xs">{S.roomHint}</p>
            <div className="grid max-w-md grid-cols-3 gap-3">
              {ROOM_FIELDS.map(({ key, label, range, scale, suffix }) => (
                <PartNumberField
                  key={key}
                  label={label}
                  value={room[key] * scale}
                  range={range}
                  rangeText={S.roomRange[key]}
                  suffix={suffix}
                  onChange={(value) => onChange({ room: { ...room, [key]: value / scale } })}
                />
              ))}
            </div>
          </fieldset>
        )}
      </div>
    </li>
  );
}
