"use client";

import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronsDown, ChevronsUp } from "lucide-react";

import { LOAD_PLANNING_LIMITS, UI_LABELS } from "@/constants";
import { SegmentedControl } from "@/components/shared/SegmentedControl";

import { RepeatButton } from "./RepeatButton";

import type { Axis } from "../../editor/types";

const N = UI_LABELS.loadPlan.editor.selection.nudge;

type Dir = -1 | 1;

const EDGE = "edge";
const STEP_OPTIONS = [
  ...LOAD_PLANNING_LIMITS.nudgeStepsMm.map((mm) => ({ value: String(mm), label: String(mm) })),
  { value: EDGE, label: N.edge },
];

/**
 * Bàn nhích chỉ có biểu tượng (mỗi nút có `aria-label` + tooltip `title` là tên hướng): chữ thập cho dọc xe (z: "Về phía
 * cửa" ↑ / "Vào phía đầu xe" ↓) và ngang xe (x: "Sang trái" ← / "Sang phải" →), cặp "Nâng lên / Hạ xuống" (y) bên cạnh.
 * Chọn bước 10 / 50 / 100 / 500 mm hoặc "Sát cạnh" trên một hàng; giữ nút để lặp; phím mũi tên / PageUp / PageDown làm cùng
 * việc (`use-editor-keys`). Dừng sát vật cản (gốc `moveGrid` + `moveY`).
 */
export function NudgePad({
  onNudge,
  step,
  onStep,
}: {
  onNudge: (axis: Axis, dir: Dir) => void;
  /** Bước nhích đang chọn (mm); `Infinity` = sát cạnh. */
  step: number;
  onStep: (step: number) => void;
}) {
  const cell = (label: string, icon: React.ReactNode, axis: Axis, dir: Dir, place = "") => (
    <RepeatButton
      size="icon"
      variant="outline"
      aria-label={label}
      title={label}
      className={`size-8 ${place}`}
      onFire={() => onNudge(axis, dir)}
    >
      {icon}
    </RepeatButton>
  );
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span id="nudge-step-label" className="text-ink-tertiary text-xs">
          {N.stepLabel}
        </span>
        <SegmentedControl
          labelledBy="nudge-step-label"
          value={Number.isFinite(step) ? String(step) : EDGE}
          onChange={(value) => onStep(value === EDGE ? Infinity : Number(value))}
          options={STEP_OPTIONS}
          className="[&_button]:min-h-6 [&_button]:px-2 [&_button]:text-xs"
        />
      </div>
      <div className="flex items-center gap-3">
        <div className="grid grid-cols-[repeat(3,2rem)] grid-rows-[repeat(3,2rem)] gap-0.5">
          {cell(N.toDoor, <ArrowUp aria-hidden />, "z", 1, "col-start-2 row-start-1")}
          {cell(N.left, <ArrowLeft aria-hidden />, "x", -1, "col-start-1 row-start-2")}
          <span aria-hidden className="bg-muted/40 col-start-2 row-start-2 rounded-sm" />
          {cell(N.right, <ArrowRight aria-hidden />, "x", 1, "col-start-3 row-start-2")}
          {cell(N.inward, <ArrowDown aria-hidden />, "z", -1, "col-start-2 row-start-3")}
        </div>
        <div className="grid grid-rows-2 gap-0.5">
          {cell(N.up, <ChevronsUp aria-hidden />, "y", 1)}
          {cell(N.down, <ChevronsDown aria-hidden />, "y", -1)}
        </div>
      </div>
    </div>
  );
}
