"use client";

import {
  LOAD_PLAN_MODE_HINTS,
  LOAD_PLAN_MODE_LABELS,
  LOAD_PLAN_SELECTION_MODES,
  UI_LABELS,
} from "@/constants";
import { SegmentedControl } from "@/components/shared/SegmentedControl";

import type { LoadPlanSelectionMode } from "@/constants";

const L = UI_LABELS.loadPlan.createForm;
const OPTIONS = LOAD_PLAN_SELECTION_MODES.map((mode) => ({
  value: mode,
  label: LOAD_PLAN_MODE_LABELS[mode],
}));

/**
 * Chế độ chọn xe (docs 09 §4.2): một hàng nút chọn năm chế độ (một loại xe là mặc định), dưới là MỘT dòng giải thích của
 * chế độ đang chọn — không còn năm ô lớn mỗi ô một câu. `name` đặt id cho dòng giải thích (nối `aria-describedby`).
 */
export function ModePicker({
  name,
  value,
  onChange,
}: {
  name: string;
  value: LoadPlanSelectionMode;
  onChange: (mode: LoadPlanSelectionMode) => void;
}) {
  const hintId = `${name}-hint`;
  return (
    <div className="space-y-1.5">
      <SegmentedControl
        value={value}
        onChange={onChange}
        options={OPTIONS}
        label={L.modeTitle}
        aria-describedby={hintId}
      />
      <p id={hintId} className="text-ink-tertiary text-xs">
        {LOAD_PLAN_MODE_HINTS[value]}
      </p>
    </div>
  );
}
