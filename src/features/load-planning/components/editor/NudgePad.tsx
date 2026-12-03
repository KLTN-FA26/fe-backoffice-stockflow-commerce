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
 * Bàn nhích có chữ trên từng nút (mũi tên một mình khó đoán hướng trên khung 3D): "Về phía cửa" / "Vào phía đầu xe" (dọc
 * xe, z), "Sang trái / phải" (ngang xe, x), "Nâng lên / Hạ xuống" (y). Chọn bước 10 / 50 / 100 / 500 mm hoặc "Sát cạnh"; giữ
 * nút để lặp; phím mũi tên / PageUp / PageDown làm cùng việc (`use-editor-keys`). Dừng sát vật cản (gốc `moveGrid` + `moveY`).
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
  const cell = (label: string, icon: React.ReactNode, axis: Axis, dir: Dir, span = "") => (
    <RepeatButton
      size="sm"
      variant="outline"
      aria-label={label}
      className={`justify-start px-2 text-xs ${span}`}
      onFire={() => onNudge(axis, dir)}
    >
      {icon}
      {label}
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
      <div className="grid grid-cols-[1fr_1fr_auto] gap-1">
        {cell(N.toDoor, <ArrowUp aria-hidden />, "z", 1, "col-span-2")}
        {cell(N.up, <ChevronsUp aria-hidden />, "y", 1)}
        {cell(N.left, <ArrowLeft aria-hidden />, "x", -1)}
        {cell(N.right, <ArrowRight aria-hidden />, "x", 1)}
        {cell(N.down, <ChevronsDown aria-hidden />, "y", -1)}
        {cell(N.inward, <ArrowDown aria-hidden />, "z", -1, "col-span-2")}
      </div>
    </div>
  );
}
