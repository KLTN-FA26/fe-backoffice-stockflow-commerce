"use client";

import { cn } from "cn";
import { Pipette } from "lucide-react";

import { TEXT_TEMPLATE_LABELS as T } from "@/constants";

import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";

const SWATCH =
  "border-border-strong focus-visible:ring-brand/30 size-7 rounded-(--r-sm) border outline-none focus-visible:ring-2";

interface ColourFieldProps {
  label: string;
  value: string;
  /** Các màu mẫu đang dùng: bấm là dùng lại đúng màu đó, không sinh thêm màu. */
  palette: readonly string[];
  onChange: (colour: string) => void;
}

/** Chọn màu: các màu đang có của mẫu, hoặc một màu khác bằng bảng màu của trình duyệt. */
export function ColourField({ label, value, palette, onChange }: ColourFieldProps) {
  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-col gap-1">
      <span className={FIELD_LABEL_CLASS}>
        {label} <span className="text-ink-primary font-mono tabular-nums">{value}</span>
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        {palette.map((colour) => (
          <button
            key={colour}
            type="button"
            aria-label={T.pickColour(label, colour)}
            aria-pressed={colour === value}
            onClick={() => onChange(colour)}
            style={{ backgroundColor: colour }}
            className={cn(SWATCH, colour === value && "ring-brand ring-2 ring-offset-2")}
          />
        ))}
        <label
          className={cn(
            SWATCH,
            "text-ink-secondary hover:bg-bg-muted focus-within:ring-brand/30 relative flex cursor-pointer items-center justify-center focus-within:ring-2",
          )}
        >
          <Pipette className="size-3.5" aria-hidden />
          <input
            type="color"
            aria-label={T.otherColour(label)}
            value={value.toLowerCase()}
            onChange={(event) => onChange(event.target.value.toUpperCase())}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
      </div>
    </div>
  );
}
