"use client";

import { UI_LABELS, WAREHOUSE_MAP_LIMITS as LIMITS } from "@/constants";

import { Section } from "./fields";
import { NumberField } from "./NumberField";

import type { Footprint } from "@/features/warehouse-map/types";

const E = UI_LABELS.warehouseMap.editor;
const I = UI_LABELS.warehouseMap.edit.inspector;

/**
 * Toạ độ + kích thước + góc xoay của kệ / khu vực — chỉnh tinh tới milimét sau khi kéo thả. Góc xoay
 * chỉ 0 / 90 / 180 / 270 (BR-09); (x, y) là góc trên-trái sau khi xoay như BE `Footprint`.
 */
export function PlacementFields({
  idPrefix,
  footprint,
  disabled,
  error,
  onChange,
}: {
  idPrefix: string;
  footprint: Footprint;
  disabled: boolean;
  error?: string;
  onChange: (footprint: Footprint) => void;
}) {
  const set = (key: keyof Footprint) => (value: number | null) => {
    if (value !== null) onChange({ ...footprint, [key]: value });
  };
  const field = (key: "x" | "y" | "width" | "length", label: string) => (
    <NumberField
      id={`${idPrefix}-${key}`}
      label={label}
      value={footprint[key]}
      onCommit={set(key)}
      disabled={disabled}
      suffix={E.meter}
    />
  );
  return (
    <Section title={I.placement} error={error}>
      <div className="grid grid-cols-2 gap-4">
        <fieldset className="min-w-0">
          <legend className="text-ink-primary mb-1.5 text-xs font-medium">{E.position}</legend>
          <div className="grid grid-cols-2 gap-2">
            {field("x", E.x)}
            {field("y", E.y)}
          </div>
        </fieldset>
        <fieldset className="min-w-0">
          <legend className="text-ink-primary mb-1.5 text-xs font-medium">{E.size}</legend>
          <div className="grid grid-cols-2 gap-2">
            {field("width", E.width)}
            {field("length", E.length)}
          </div>
        </fieldset>
      </div>
      <div className="flex items-center gap-3">
        <span id={`${idPrefix}-rotation`} className="text-ink-primary text-xs font-medium">
          {E.rotation}
        </span>
        {/* Thanh chọn liền khối — chỉ 4 góc hợp lệ (BR-09) */}
        <div
          role="group"
          aria-labelledby={`${idPrefix}-rotation`}
          className="border-border-default bg-bg-subtle inline-flex rounded-(--field-radius) border p-0.5"
        >
          {LIMITS.rotations.map((rotation) => (
            <button
              key={rotation}
              type="button"
              disabled={disabled}
              aria-pressed={footprint.rotation === rotation}
              onClick={() => onChange({ ...footprint, rotation })}
              className="text-ink-secondary hover:text-ink-primary aria-pressed:bg-bg-surface aria-pressed:text-ink-primary focus-visible:ring-border-strong h-7 min-w-11 rounded-[var(--r-sm)] px-2 font-[family-name:var(--font-mono)] text-xs tabular-nums outline-none focus-visible:ring-2 disabled:opacity-50 aria-pressed:font-semibold aria-pressed:shadow-(--sh-sm)"
            >
              {rotation}°
            </button>
          ))}
        </div>
      </div>
    </Section>
  );
}
